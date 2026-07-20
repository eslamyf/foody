const User = require('../models/User');
const DriverLocation = require('../models/DriverLocation');
const Order = require('../models/Order');
const { NotFoundError, BadRequestError } = require('../utils/errorResponse');
const logger = require('../utils/logger');

/**
 * Toggle Driver Availability status (Online/Offline)
 * @route PUT /api/drivers/status
 */
exports.toggleStatus = async (req, res, next) => {
  try {
    const { isOnline } = req.body;

    const user = await User.findById(req.user.id);
    if (!user || user.role !== 'delivery') {
      throw new BadRequestError('Only delivery drivers can update status');
    }

    user.isOnline = isOnline;
    await user.save();

    if (!isOnline) {
      // Remove location tracking if going offline
      await DriverLocation.deleteOne({ driverId: user._id });
      logger.info(`Driver ${user._id} went offline. Cleaned location tracking.`);
    } else {
      logger.info(`Driver ${user._id} went online. Waiting for coordinate inputs.`);
    }

    res.status(200).json({
      success: true,
      isOnline: user.isOnline
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Update Driver vehicle specifications
 * @route PUT /api/drivers/vehicle
 */
exports.updateVehicle = async (req, res, next) => {
  try {
    const { vehicleType, plateNumber } = req.body;

    const user = await User.findById(req.user.id);
    if (!user || user.role !== 'delivery') {
      throw new BadRequestError('Only delivery drivers can update vehicle info');
    }

    user.vehicleInfo = {
      vehicleType,
      plateNumber
    };
    await user.save();

    logger.info(`Driver ${user._id} updated vehicle to ${vehicleType} (${plateNumber})`);

    res.status(200).json({
      success: true,
      vehicleInfo: user.vehicleInfo
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Stream Driver Geolocation coordinate updates
 * @route PUT /api/drivers/location
 */
exports.updateLocation = async (req, res, next) => {
  try {
    const { lat, lng } = req.body;

    if (lat === undefined || lng === undefined) {
      throw new BadRequestError('Please provide latitude and longitude coordinates');
    }

    // GPS Spoofing protection check (Cairo boundaries approx lat: [29.8, 30.3], lng: [30.9, 31.7])
    if (lat < 20 || lat > 40 || lng < 25 || lng > 45) {
      logger.warn(`Security Warning: Potential GPS spoofing blocked. Driver ${req.user.id} coordinates: [${lat}, ${lng}]`);
      throw new BadRequestError('Invalid geographic coordinates (outside bounds)');
    }

    const driverLoc = await DriverLocation.findOneAndUpdate(
      { driverId: req.user.id },
      {
        location: {
          type: 'Point',
          coordinates: [parseFloat(lng), parseFloat(lat)] // [lng, lat]
        },
        updatedAt: new Date()
      },
      { upsert: true, new: true }
    );

    // Emit live WebSocket update to customers tracking this driver's orders
    const activeOrders = await Order.find({
      driverId: req.user.id,
      status: { $in: ['picked_up', 'on_the_way'] }
    });

    if (req.io && activeOrders.length > 0) {
      for (const order of activeOrders) {
        req.io.emit(`driverLocationUpdate:${order._id}`, {
          driverId: req.user.id,
          coordinates: { lat, lng }
        });
      }
    }

    res.status(200).json({
      success: true,
      location: driverLoc.location
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Retrieve Driver Earnings & Wallet info
 * @route GET /api/drivers/wallet
 */
exports.getWallet = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user || user.role !== 'delivery') {
      throw new BadRequestError('Access restricted to drivers');
    }

    res.status(200).json({
      success: true,
      walletBalance: user.driverWallet,
      rating: user.driverRating
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Fetch Driver Order History
 * @route GET /api/drivers/orders
 */
exports.getDriverOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ driverId: req.user.id })
      .populate('restaurantId', 'name address')
      .sort('-createdAt');

    res.status(200).json({
      success: true,
      count: orders.length,
      orders
    });
  } catch (err) {
    next(err);
  }
};
