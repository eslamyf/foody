const mongoose = require('mongoose');
const Order = require('../models/Order');
const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');
const Coupon = require('../models/Coupon');
const User = require('../models/User');
const { calculatePricing } = require('../services/pricingService');
const { BadRequestError, NotFoundError, ForbiddenError } = require('../utils/errorResponse');
const logger = require('../utils/logger');

// Allowed status transition map (State Machine logic)
const STATUS_TRANSITIONS = {
  pending: ['confirmed', 'accepted', 'rejected', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready'],
  ready: ['picked_up', 'cancelled'],
  picked_up: ['on_the_way', 'cancelled'],
  on_the_way: ['delivered', 'cancelled'],
  delivered: ['refunded'],
  cancelled: [],
  rejected: [],
  refunded: []
};

/**
 * Place a new Order (Database Transactional with Standalone Fallback & Duplicates Guard)
 * @route POST /api/orders
 */
exports.createOrder = async (req, res, next) => {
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
    const { restaurantId, items, couponCode, deliveryAddress, paymentMethod } = req.body;

    if (!items || items.length === 0) {
      throw new BadRequestError('Cart is empty. Please add items before placing an order.');
    }

    // 1. Guard against duplicate orders in a short time frame (2 minutes)
    const duplicateWindow = new Date(Date.now() - 2 * 60 * 1000); // 2 minutes ago
    
    let recentOrderQuery = Order.findOne({
      customerId: req.user.id,
      restaurantId,
      createdAt: { $gte: duplicateWindow },
      status: { $ne: 'cancelled' }
    });

    if (useTransaction) {
      recentOrderQuery = recentOrderQuery.session(session);
    }
    const recentOrder = await recentOrderQuery;

    if (recentOrder) {
      const isIdentical = recentOrder.items.length === items.length &&
        recentOrder.items.every(recentItem => 
          items.some(newItem => 
            newItem.menuItemId.toString() === recentItem.menuItemId.toString() &&
            newItem.quantity === recentItem.quantity
          )
        );

      if (isIdentical) {
        throw new BadRequestError('Duplicate order detected. You placed an identical order within the last 2 minutes.');
      }
    }

    // 2. Validate Cart and calculate pricing using the Pricing Engine
    const customerCoordinates = deliveryAddress?.coordinates || null;
    const priceDetails = await calculatePricing(restaurantId, items, couponCode, customerCoordinates);

    // 3. Deduct Stock & Increment Coupon usages inside the transaction
    for (const item of priceDetails.items) {
      let menuItemQuery = MenuItem.findById(item.menuItemId);
      if (useTransaction) {
        menuItemQuery = menuItemQuery.session(session);
      }
      const menuItem = await menuItemQuery;

      if (menuItem.stock !== -1) {
        menuItem.stock -= item.quantity;
        if (useTransaction) {
          await menuItem.save({ session });
        } else {
          await menuItem.save();
        }
        logger.info(`Stock updated: Item ${menuItem.name} stock reduced by ${item.quantity}. Remaining: ${menuItem.stock}`);
      }
    }

    if (couponCode) {
      let couponQuery = Coupon.findOne({ code: couponCode.toUpperCase() });
      if (useTransaction) {
        couponQuery = couponQuery.session(session);
      }
      const coupon = await couponQuery;
      if (coupon) {
        coupon.usageCount += 1;
        if (useTransaction) {
          await coupon.save({ session });
        } else {
          await coupon.save();
        }
      }
    }

    // Generate readable order reference
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    let orderCountQuery = Order.countDocuments();
    if (useTransaction) {
      orderCountQuery = orderCountQuery.session(session);
    }
    const orderCount = await orderCountQuery;
    const orderNumber = `FDY-${dateStr}-${String(orderCount + 1).padStart(4, '0')}`;

    // 4. Create Order
    let order;
    const orderPayload = {
      orderNumber,
      customerId: req.user.id,
      restaurantId,
      items: priceDetails.items,
      subTotal: priceDetails.subTotal,
      tax: priceDetails.tax,
      serviceFee: priceDetails.serviceFee,
      deliveryFee: priceDetails.deliveryFee,
      discount: priceDetails.discount,
      total: priceDetails.total,
      paymentMethod: paymentMethod || 'cash',
      paymentStatus: 'pending',
      status: 'pending',
      deliveryAddress
    };

    if (useTransaction) {
      order = await Order.create([orderPayload], { session });
    } else {
      order = await Order.create([orderPayload]);
    }

    const newOrder = order[0];

    if (useTransaction) {
      await session.commitTransaction();
      session.endSession();
    }

    logger.info(`Security Event: Order placed successfully. OrderID: ${newOrder._id} | Total: ${newOrder.total} EGP`);

    // 5. Broadcast live Socket.io events
    if (req.io) {
      req.io.to(restaurantId.toString()).emit('newOrderAlert', {
        restaurantId,
        orderId: newOrder._id,
        orderNumber: newOrder.orderNumber,
        total: newOrder.total,
        message: 'New order has been placed!'
      });
      req.io.emit(`customerOrders:${req.user.id}`, { orderId: newOrder._id, status: 'pending' });
    }

    res.status(201).json({
      success: true,
      order: newOrder
    });
  } catch (err) {
    if (useTransaction && session) {
      await session.abortTransaction();
      session.endSession();
    }
    next(err);
  }
};

/**
 * Calculate checkout price details (Pricing Engine validation)
 * @route POST /api/orders/checkout-price
 */
exports.getCheckoutPrice = async (req, res, next) => {
  try {
    const { restaurantId, items, couponCode, deliveryAddress } = req.body;
    
    if (!items || items.length === 0) {
      throw new BadRequestError('Cart is empty');
    }

    const customerCoordinates = deliveryAddress?.coordinates || null;
    const priceDetails = await calculatePricing(restaurantId, items, couponCode, customerCoordinates);

    res.status(200).json({
      success: true,
      priceDetails
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get Customer orders (with Search, Filter, Sort, Pagination)
 * @route GET /api/orders/customer
 */
exports.getCustomerOrders = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const query = { customerId: req.user.id };

    // Apply filtering
    if (req.query.status) {
      query.status = req.query.status;
    }

    const totalOrders = await Order.countDocuments(query);

    const orders = await Order.find(query)
      .populate('restaurantId', 'name logo address')
      .sort(req.query.sort || '-createdAt')
      .skip(skip)
      .limit(limit);

    res.status(200).json({
      success: true,
      count: orders.length,
      total: totalOrders,
      pages: Math.ceil(totalOrders / limit),
      orders
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get Restaurant Orders (with Search, Filter, Sort, Pagination)
 * @route GET /api/orders/restaurant/:restaurantId
 */
exports.getRestaurantOrders = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findById(req.params.restaurantId);
    if (!restaurant) {
      throw new NotFoundError('Restaurant not found');
    }

    // Check ownership
    if (restaurant.ownerId.toString() !== req.user.id && req.user.role !== 'admin' && req.user.role !== 'super-admin') {
      throw new ForbiddenError('Not authorized to access these orders');
    }

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const query = { restaurantId: req.params.restaurantId };

    if (req.query.status) {
      query.status = req.query.status;
    }

    const totalOrders = await Order.countDocuments(query);

    const orders = await Order.find(query)
      .populate('customerId', 'name phone')
      .sort(req.query.sort || '-createdAt')
      .skip(skip)
      .limit(limit);

    res.status(200).json({
      success: true,
      count: orders.length,
      total: totalOrders,
      pages: Math.ceil(totalOrders / limit),
      orders
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Update Order Status (State Machine Validation & Socket Alerts)
 * @route PUT /api/orders/:id/status
 */
exports.updateOrderStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      throw new NotFoundError('Order not found');
    }

    // Authorization checks
    const restaurant = await Restaurant.findById(order.restaurantId);
    const isOwner = restaurant && restaurant.ownerId.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin' || req.user.role === 'super-admin';
    const isDriver = req.user.role === 'delivery' && order.driverId?.toString() === req.user.id;

    if (!isOwner && !isAdmin && !isDriver) {
      throw new ForbiddenError('Not authorized to change the status of this order');
    }

    // State Machine validation
    const currentStatus = order.status;
    const allowedNextStatuses = STATUS_TRANSITIONS[currentStatus];

    if (!allowedNextStatuses || !allowedNextStatuses.includes(status)) {
      throw new BadRequestError(`Invalid status transition from '${currentStatus}' to '${status}'.`);
    }

    // If cancelled, return stock
    if (status === 'cancelled' || status === 'rejected') {
      for (const item of order.items) {
        const menuItem = await MenuItem.findById(item.menuItemId);
        if (menuItem && menuItem.stock !== -1) {
          menuItem.stock += item.quantity;
          await menuItem.save();
          logger.info(`Stock restored: Item ${menuItem.name} stock increased by ${item.quantity}.`);
        }
      }
    }

    order.status = status;
    await order.save();

    logger.info(`Security Alert: Order ${order._id} status updated from '${currentStatus}' to '${status}'`);

    // Broadcast live Socket.io events
    if (req.io) {
      req.io.emit(`orderUpdate:${order._id}`, { orderId: order._id, status: order.status });
      req.io.to(order.customerId.toString()).emit('orderStatusChanged', {
        orderId: order._id,
        orderNumber: order.orderNumber,
        status: order.status
      });
    }

    // Trigger logistics engine to assign driver
    if (status === 'ready') {
      const { autoAssignDriver } = require('../services/dispatchService');
      autoAssignDriver(order, req.io);
    }

    res.status(200).json({
      success: true,
      order
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Assign Driver to Order
 * @route PUT /api/orders/:id/assign
 */
exports.assignDriver = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    if (order.driverId) {
      throw new BadRequestError('Order already has an assigned driver');
    }

    if (order.status !== 'ready') {
      throw new BadRequestError('Order is not ready for pickup yet');
    }

    order.driverId = req.user.id;
    order.status = 'picked_up';
    await order.save();

    logger.info(`Security Alert: Driver ${req.user.id} assigned to order ${order._id}`);

    if (req.io) {
      req.io.emit(`orderUpdate:${order._id}`, { orderId: order._id, status: order.status, driverId: req.user.id });
      req.io.to(order.customerId.toString()).emit('orderStatusChanged', {
        orderId: order._id,
        orderNumber: order.orderNumber,
        status: order.status,
        driverId: req.user.id
      });
    }

    res.status(200).json({
      success: true,
      order
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Fetch Sales & Performance Statistics for Restaurant Owners
 * @route GET /api/orders/restaurant-stats/:restaurantId
 */
exports.getRestaurantStats = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findById(req.params.restaurantId);
    if (!restaurant) {
      throw new NotFoundError('Restaurant not found');
    }

    if (restaurant.ownerId.toString() !== req.user.id && req.user.role !== 'admin') {
      throw new ForbiddenError('Not authorized to access statistics');
    }

    const stats = await Order.aggregate([
      { $match: { restaurantId: restaurant._id, status: 'delivered' } },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$subTotal' },
          totalOrders: { $sum: 1 },
          avgOrderValue: { $avg: '$subTotal' }
        }
      }
    ]);

    const orderTrends = await Order.aggregate([
      { $match: { restaurantId: restaurant._id } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    res.status(200).json({
      success: true,
      stats: stats[0] || { totalRevenue: 0, totalOrders: 0, avgOrderValue: 0 },
      trends: orderTrends
    });
  } catch (err) {
    next(err);
  }
};
