const express = require('express');
const {
  getRestaurants,
  getRestaurantDetails,
  getRestaurantMenu,
  createRestaurant,
  updateRestaurant,
  addMenuItem,
  updateMenuItem,
  deleteMenuItem
} = require('../controllers/restaurantController');
const { protect, authorize } = require('../middlewares/auth');

const router = express.Router();

// Public routes
router.get('/', getRestaurants);
router.get('/:id', getRestaurantDetails);
router.get('/:id/menu', getRestaurantMenu);

// Protected routes (Admin / Restaurant Owner)
router.post('/', protect, authorize('restaurant', 'admin', 'super-admin'), createRestaurant);
router.put('/menu/:id', protect, authorize('restaurant', 'admin', 'super-admin'), updateMenuItem);
router.delete('/menu/:id', protect, authorize('restaurant', 'admin', 'super-admin'), deleteMenuItem);
router.put('/:id', protect, authorize('restaurant', 'admin', 'super-admin'), updateRestaurant);

// Menu item management routes
router.post('/:id/menu', protect, authorize('restaurant', 'admin', 'super-admin'), addMenuItem);

module.exports = router;
