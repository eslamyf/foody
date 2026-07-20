const Restaurant = require('../models/Restaurant');
const User = require('../models/User');
const DriverLocation = require('../models/DriverLocation');
const Order = require('../models/Order');
const logger = require('../utils/logger');

/**
 * Automatically dispatches and matches a nearby driver to a ready order
 * @param {object} order - Mongoose Order document
 * @param {object} io - Socket.io instance for live alerts
 */
const autoAssignDriver = async (order, io) => {
  try {
    logger.info(`Logistics Engine: Initiating driver auto-assignment for Order: ${order.orderNumber}`);

    // 1. Fetch Restaurant coordinates
    const restaurant = await Restaurant.findById(order.restaurantId);
    if (!restaurant || !restaurant.location || !restaurant.location.coordinates) {
      logger.error(`Logistics Engine: Restaurant location coordinates missing for Order: ${order.orderNumber}`);
      return;
    }

    const [restLng, restLat] = restaurant.location.coordinates;

    // 2. Find online drivers within 10km sorted by proximity
    const maxSearchRadius = 10000; // 10 km
    const nearbyLocations = await DriverLocation.find({
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [restLng, restLat]
          },
          $maxDistance: maxSearchRadius
        }
      }
    });

    if (nearbyLocations.length === 0) {
      logger.warn(`Logistics Engine: No nearby drivers found for Order: ${order.orderNumber}. Will retry dispatch.`);
      return;
    }

    // 3. Filter candidates to ensure they are online, active, and not currently delivering another order
    let matchedDriver = null;
    
    for (const locationRecord of nearbyLocations) {
      const driver = await User.findById(locationRecord.driverId);
      if (!driver || !driver.isOnline || driver.status !== 'active') {
        continue; // Driver is offline or suspended
      }

      // Check if driver has an active delivery already
      const activeDelivery = await Order.findOne({
        driverId: driver._id,
        status: { $in: ['picked_up', 'on_the_way'] }
      });

      if (activeDelivery) {
        continue; // Driver is busy delivering
      }

      // Driver meets requirements. Select the best match!
      matchedDriver = driver;
      break;
    }

    if (!matchedDriver) {
      logger.warn(`Logistics Engine: All nearby drivers are busy or offline for Order: ${order.orderNumber}`);
      return;
    }

    // 4. Assign driver and update order status
    order.driverId = matchedDriver._id;
    // Keep order status as ready or set to matched depending on model, let's keep status ready until picked up
    await order.save();

    logger.info(`Logistics Engine: Order ${order.orderNumber} successfully auto-assigned to Driver ${matchedDriver.name} (ID: ${matchedDriver._id})`);

    // 5. Alert driver in real-time via Socket.io
    if (io) {
      io.to(matchedDriver._id.toString()).emit('driverJobDispatchAlert', {
        orderId: order._id,
        orderNumber: order.orderNumber,
        restaurantName: restaurant.name,
        restaurantAddress: restaurant.address.street,
        deliveryAddress: order.deliveryAddress.street,
        total: order.total
      });
      // Alert customer that driver has been assigned
      io.to(order.customerId.toString()).emit('orderStatusChanged', {
        orderId: order._id,
        orderNumber: order.orderNumber,
        status: order.status,
        driverId: matchedDriver._id,
        driverName: matchedDriver.name,
        driverPhone: matchedDriver.phone
      });
    }

  } catch (err) {
    logger.error('Logistics Engine error during auto-assignment:', err);
  }
};

module.exports = {
  autoAssignDriver
};
