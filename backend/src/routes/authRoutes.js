const express = require('express');
const {
  register,
  verifyOtp,
  resendOtp,
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
  changePassword,
  getMe,
  updateProfile
} = require('../controllers/authController');

const { protect } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { authLimiter } = require('../middlewares/rateLimiter');
const {
  registerSchema,
  loginSchema,
  verifyOtpSchema,
  resendOtpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema
} = require('../middlewares/authValidation');

const router = express.Router();

// Apply auth rate limiter to sensitive authentication routes
router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/verify-otp', authLimiter, validate(verifyOtpSchema), verifyOtp);
router.post('/resend-otp', authLimiter, validate(resendOtpSchema), resendOtp);
router.post('/login', authLimiter, validate(loginSchema), login);
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), forgotPassword);
router.put('/reset-password/:token', authLimiter, validate(resetPasswordSchema), resetPassword);

// Token refreshing and logout (HTTP-only cookies based)
router.post('/refresh', refresh);
router.post('/logout', logout);

// Authenticated routes
router.get('/me', protect, getMe);
router.put('/me', protect, updateProfile); // profile updating (retains same logic from phase 1)
router.put('/change-password', protect, validate(changePasswordSchema), changePassword);

module.exports = router;
