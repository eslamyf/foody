const express = require('express');
const {
  createCoupon,
  getCoupons,
  getCouponByCode,
  deleteCoupon
} = require('../controllers/couponController');
const { protect, authorize } = require('../middlewares/auth');

const router = express.Router();

// Public / Customer validation route (must be authenticated user)
router.get('/validate/:code', protect, getCouponByCode);

// Admin-only management endpoints
router.post('/', protect, authorize('admin', 'super-admin'), createCoupon);
router.get('/', protect, authorize('admin', 'super-admin'), getCoupons);
router.delete('/:id', protect, authorize('admin', 'super-admin'), deleteCoupon);

module.exports = router;
