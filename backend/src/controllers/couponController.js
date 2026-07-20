const Coupon = require('../models/Coupon');
const { NotFoundError, BadRequestError } = require('../utils/errorResponse');
const logger = require('../utils/logger');

/**
 * Create a new Coupon (Admin / Super Admin)
 * @route POST /api/coupons
 */
exports.createCoupon = async (req, res, next) => {
  try {
    const { code, discountType, discountValue, maxDiscountAmount, minOrderAmount, expiryDate, usageLimit } = req.body;

    const couponExists = await Coupon.findOne({ code: code.toUpperCase() });
    if (couponExists) {
      throw new BadRequestError('Coupon code already exists');
    }

    const coupon = await Coupon.create({
      code: code.toUpperCase(),
      discountType,
      discountValue,
      maxDiscountAmount,
      minOrderAmount,
      expiryDate,
      usageLimit
    });

    logger.info(`Security Alert: New Coupon created by Admin. Code: ${coupon.code} | Value: ${coupon.discountValue}`);

    res.status(201).json({
      success: true,
      coupon
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get all Coupons (Admin / Super Admin)
 * @route GET /api/coupons
 */
exports.getCoupons = async (req, res, next) => {
  try {
    const coupons = await Coupon.find().sort('-createdAt');
    res.status(200).json({
      success: true,
      count: coupons.length,
      coupons
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Validate and fetch single Coupon by code (Customer / Public)
 * @route GET /api/coupons/validate/:code
 */
exports.getCouponByCode = async (req, res, next) => {
  try {
    const coupon = await Coupon.findOne({ code: req.params.code.toUpperCase(), isActive: true });
    if (!coupon) {
      throw new NotFoundError('Invalid coupon code');
    }

    if (new Date() > coupon.expiryDate) {
      throw new BadRequestError('This coupon code has expired');
    }

    if (coupon.usageLimit !== null && coupon.usageCount >= coupon.usageLimit) {
      throw new BadRequestError('This coupon usage limit has been exceeded');
    }

    res.status(200).json({
      success: true,
      coupon: {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        minOrderAmount: coupon.minOrderAmount,
        maxDiscountAmount: coupon.maxDiscountAmount
      }
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Delete / Deactivate a Coupon (Admin / Super Admin)
 * @route DELETE /api/coupons/:id
 */
exports.deleteCoupon = async (req, res, next) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      throw new NotFoundError('Coupon not found');
    }

    // Soft delete / deactivation
    coupon.isActive = false;
    await coupon.save();

    logger.info(`Security Alert: Coupon ${coupon.code} deactivated by Admin`);

    res.status(200).json({
      success: true,
      message: 'Coupon deactivated successfully'
    });
  } catch (err) {
    next(err);
  }
};
