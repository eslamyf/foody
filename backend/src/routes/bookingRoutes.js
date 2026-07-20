const express = require('express');
const {
  createBooking,
  getCustomerBookings,
  getRestaurantBookings,
  updateBookingStatus
} = require('../controllers/bookingController');
const { protect, authorize } = require('../middlewares/auth');

const router = express.Router();

// Require login for all booking endpoints
router.use(protect);

router.post('/', authorize('customer'), createBooking);
router.get('/customer', authorize('customer'), getCustomerBookings);
router.get('/restaurant/:restaurantId', authorize('restaurant', 'admin'), getRestaurantBookings);
router.put('/:id/status', authorize('restaurant', 'admin'), updateBookingStatus);

module.exports = router;
