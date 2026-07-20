const express = require('express');
const {
  createOrder,
  getCheckoutPrice,
  getCustomerOrders,
  getRestaurantOrders,
  updateOrderStatus,
  assignDriver,
  getRestaurantStats
} = require('../controllers/orderController');
const { protect, authorize } = require('../middlewares/auth');

const router = express.Router();

// All routes require authentication
router.use(protect);

router.post('/', authorize('customer'), createOrder);
router.post('/checkout-price', authorize('customer'), getCheckoutPrice);
router.get('/customer', authorize('customer'), getCustomerOrders);
router.get('/restaurant/:restaurantId', authorize('restaurant', 'admin', 'super-admin'), getRestaurantOrders);
router.get('/restaurant-stats/:restaurantId', authorize('restaurant', 'admin', 'super-admin'), getRestaurantStats);
router.put('/:id/status', authorize('restaurant', 'delivery', 'admin', 'super-admin'), updateOrderStatus);
router.put('/:id/assign', authorize('delivery'), assignDriver);

module.exports = router;
