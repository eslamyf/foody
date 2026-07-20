const express = require('express');
const {
  toggleStatus,
  updateVehicle,
  updateLocation,
  getWallet,
  getDriverOrders
} = require('../controllers/driverController');
const { protect, authorize } = require('../middlewares/auth');

const router = express.Router();

// Enforce login for all driver routes
router.use(protect);
router.use(authorize('delivery', 'admin', 'super-admin'));

router.put('/status', toggleStatus);
router.put('/vehicle', updateVehicle);
router.put('/location', updateLocation);
router.get('/wallet', getWallet);
router.get('/orders', getDriverOrders);

module.exports = router;
