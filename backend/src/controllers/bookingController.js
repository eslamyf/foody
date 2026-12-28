const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Restaurant = require('../models/Restaurant');
const { NotFoundError, BadRequestError, ForbiddenError } = require('../utils/errorResponse');
const logger = require('../utils/logger');

// @desc    Create new table booking (with double-booking prevention)
// @route   POST /api/bookings
// @access  Private (Customer)
exports.createBooking = async (req, res, next) => {
  // Standalone Mongo compatibility check
  const client = mongoose.connection.client;
  const isStandalone = client && client.topology && 
    (client.topology.description.type === 'Single' || client.topology.description.type === 'Unknown');
  
  const useTransaction = !isStandalone;
  let session = null;

  if (useTransaction) {
    session = await mongoose.startSession();
    session.startTransaction();
  }

  try {
    const { restaurantId, bookingDate, bookingTime, numberOfGuests, notes, orderId } = req.body;

    // 1. Check if restaurant exists
    let restaurantQuery = Restaurant.findById(restaurantId);
    if (useTransaction) {
      restaurantQuery = restaurantQuery.session(session);
    }
    const restaurant = await restaurantQuery;

    if (!restaurant) {
      if (useTransaction) {
        await session.abortTransaction();
        session.endSession();
      }
      throw new NotFoundError('Restaurant not found');
    }

    // 2. Validate booking window
    const bookingDateTime = new Date(`${bookingDate.split('T')[0]}T${bookingTime}:00`);
    if (bookingDateTime.getTime() < Date.now()) {
      if (useTransaction) {
        await session.abortTransaction();
        session.endSession();
      }
      throw new BadRequestError('Cannot book a table in the past');
    }

    // 3. Aggregate current booked capacity for this date and time slot
    const parsedDate = new Date(bookingDate);
    const startOfDay = new Date(parsedDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(parsedDate);
    endOfDay.setHours(23, 59, 59, 999);

    const aggMatch = {
      restaurantId: new mongoose.Types.ObjectId(restaurantId),
      bookingDate: { $gte: startOfDay, $lte: endOfDay },
      bookingTime: bookingTime,
      status: { $in: ['pending', 'confirmed'] }
    };

    let aggregateResult;
    if (useTransaction) {
      aggregateResult = await Booking.aggregate([
        { $match: aggMatch },
        { $group: { _id: null, totalGuests: { $sum: '$numberOfGuests' } } }
      ]).session(session);
    } else {
      aggregateResult = await Booking.aggregate([
        { $match: aggMatch },
        { $group: { _id: null, totalGuests: { $sum: '$numberOfGuests' } } }
      ]);
    }

    const totalGuestsBooked = aggregateResult.length > 0 ? aggregateResult[0].totalGuests : 0;
    const maxCapacity = restaurant.maxHourlyCapacity || 50;

    if (totalGuestsBooked + numberOfGuests > maxCapacity) {
      if (useTransaction) {
        await session.abortTransaction();
        session.endSession();
      }
      throw new BadRequestError(`Overbooking prevented. Restaurant hourly capacity is ${maxCapacity} guests. Current bookings: ${totalGuestsBooked}. Requested seats: ${numberOfGuests}.`);
    }

    // 4. Create the booking
    const bookingPayload = {
      customerId: req.user.id,
      restaurantId,
      bookingDate: parsedDate,
      bookingTime,
      numberOfGuests,
      orderId,
      notes,
      status: 'pending'
    };

    let booking;
    if (useTransaction) {
      booking = await Booking.create([bookingPayload], { session });
    } else {
      booking = await Booking.create([bookingPayload]);
    }

    const newBooking = booking[0];

    // Commit Transaction
    if (useTransaction) {
      await session.commitTransaction();
      session.endSession();
    }

    logger.info(`Booking created. ID: ${newBooking._id} | Guests: ${newBooking.numberOfGuests}`);

    // 5. Notify restaurant owner room via WebSockets
    if (req.io) {
      req.io.to(restaurantId).emit('newBookingAlert', {
        restaurantId,
        bookingId: newBooking._id,
        numberOfGuests: newBooking.numberOfGuests,
        bookingTime: newBooking.bookingTime,
        message: 'New table booking request received!'
      });
    }

    res.status(201).json({
      success: true,
      booking: newBooking
    });
  } catch (err) {
    if (useTransaction && session) {
      await session.abortTransaction();
      session.endSession();
    }
    next(err);
  }
};

// @desc    Get customer bookings
// @route   GET /api/bookings/customer
// @access  Private (Customer)
exports.getCustomerBookings = async (req, res, next) => {
  try {
    const bookings = await Booking.find({ customerId: req.user.id })
      .populate('restaurantId', 'name logo')
      .sort('-bookingDate');

    res.status(200).json({
      success: true,
      count: bookings.length,
      bookings
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get restaurant bookings
// @route   GET /api/bookings/restaurant/:restaurantId
// @access  Private (Restaurant Owner / Admin)
exports.getRestaurantBookings = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findById(req.params.restaurantId);
    if (!restaurant) {
      throw new NotFoundError('Restaurant not found');
    }

    if (restaurant.ownerId.toString() !== req.user.id && req.user.role !== 'admin') {
      throw new ForbiddenError('Not authorized to view these bookings');
    }

    const bookings = await Booking.find({ restaurantId: req.params.restaurantId })
      .populate('customerId', 'name phone')
      .sort('-bookingDate');

    res.status(200).json({
      success: true,
      count: bookings.length,
      bookings
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update booking status
// @route   PUT /api/bookings/:id/status
// @access  Private (Restaurant Owner / Admin)
exports.updateBookingStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    let booking = await Booking.findById(req.params.id);

    if (!booking) {
      throw new NotFoundError('Booking not found');
    }

    const _rest = await Restaurant.findById(booking.restaurantId);
    if (!_rest || (String(_rest.ownerId) !== String(req.user.id) && !['admin','super-admin'].includes(req.user.role))) throw new ForbiddenError('Not authorized for this booking');
    const _trans = { pending:['confirmed','cancelled'], confirmed:['completed','cancelled'], completed:[], cancelled:[] };
    if (!(_trans[booking.status]||[]).includes(status)) throw new BadRequestError(`Invalid booking status transition ${booking.status} -> ${status}`);
    // Verify 2-hour cancellation window if customer is deactivating
    if (status === 'cancelled') {
      const bookingDateTime = new Date(`${booking.bookingDate.toISOString().split('T')[0]}T${booking.bookingTime}:00`);
      const hoursDiff = (bookingDateTime.getTime() - Date.now()) / (1000 * 60 * 60);
      
      if (hoursDiff < 2) {
        throw new BadRequestError('Bookings can only be cancelled up to 2 hours before the scheduled time slot.');
      }
    }

    booking.status = status;
    await booking.save();

    logger.info(`Booking status updated: ID: ${booking._id} | Status: ${booking.status}`);

    if (req.io) {
      req.io.to(booking.customerId.toString()).emit(`bookingUpdate:${booking._id}`, { bookingId: booking._id, status: booking.status });
      req.io.to(booking.customerId.toString()).emit(`bookingStatusChanged`, { bookingId: booking._id, status: booking.status });
    }

    res.status(200).json({
      success: true,
      booking
    });
  } catch (err) {
    next(err);
  }
};
