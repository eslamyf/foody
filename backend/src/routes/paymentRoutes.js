const express = require('express');
const {
  processPayment,
  handleWebhook,
  handleStripeWebhook,
  processRefund
} = require('../controllers/paymentController');
const { protect, authorize } = require('../middlewares/auth');

const router = express.Router();

// General checkout routes
router.post('/process', protect, processPayment);

// Webhook endpoints (Public for gateway triggers)
router.post('/webhook', handleWebhook); // Paymob callback
router.post('/stripe-webhook', handleStripeWebhook); // Stripe callback

// Admin-only refund control routes
router.post('/refund', protect, authorize('admin', 'super-admin'), processRefund);

module.exports = router;
