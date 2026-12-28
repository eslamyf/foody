const crypto = require('crypto');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY || 'sk_test_mock');
const Payment = require('../models/Payment');
const Order = require('../models/Order');
const Booking = require('../models/Booking');
const User = require('../models/User');
const { BadRequestError, NotFoundError, ForbiddenError } = require('../utils/errorResponse');
const logger = require('../utils/logger');

/**
 * Process payment and return checkout URL or details (Paymob / Stripe / Cash)
 * @route POST /api/payments/process
 */
exports.processPayment = async (req, res, next) => {
  try {
    const { orderId, bookingId, paymentMethod } = req.body;
    // Amount is derived server-side from the owned order/booking — never trusted from client.
    let amount;
    if (orderId) { const o = await Order.findById(orderId); if (!o) throw new NotFoundError('Order not found'); if (String(o.customerId) !== String(req.user.id)) throw new ForbiddenError('Not your order'); amount = o.total; }
    else if (bookingId) { const b = await Booking.findById(bookingId); if (!b) throw new NotFoundError('Booking not found'); if (String(b.customerId) !== String(req.user.id)) throw new ForbiddenError('Not your booking'); amount = b.totalAmount ?? b.amount ?? b.depositAmount; if (!amount) throw new BadRequestError('Booking has no payable amount'); }

    if (!orderId && !bookingId) {
      throw new BadRequestError('Please provide either orderId or bookingId');
    }

    // Cash on Delivery flow
    if (paymentMethod === 'cash') {
      const payment = await Payment.create({
        orderId,
        bookingId,
        customerId: req.user.id,
        amount,
        paymentMethod: 'cash',
        paymentStatus: 'pending',
        gateway: 'cod'
      });

      if (orderId) {
        await Order.findByIdAndUpdate(orderId, { paymentStatus: 'pending' });
      }
      if (bookingId) {
        await Booking.findByIdAndUpdate(bookingId, { status: 'pending' });
      }

      logger.info(`Payment processed (COD). PaymentID: ${payment._id} | OrderID: ${orderId || 'NA'}`);

      return res.status(200).json({
        success: true,
        paymentMethod: 'cash',
        payment
      });
    }

    // STRIPE PAYMENT INTEGRATION
    if (paymentMethod === 'stripe') {
      const clientUrl = process.env.CLIENT_ORIGIN || 'http://localhost:4200';
      
      const sessionPayload = {
        payment_method_types: ['card'],
        line_items: [{
          price_data: {
            currency: 'egp',
            product_data: {
              name: orderId ? `Order #${orderId}` : `Booking #${bookingId}`,
              description: 'Foody Secure Payment'
            },
            unit_amount: Math.round(amount * 100) // in cents
          },
          quantity: 1
        }],
        mode: 'payment',
        success_url: `${clientUrl}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${clientUrl}/payment-fail`,
        metadata: { orderId: orderId || '', bookingId: bookingId || '' }
      };

      const session = await stripe.checkout.sessions.create(sessionPayload);

      const payment = await Payment.create({
        orderId,
        bookingId,
        customerId: req.user.id,
        amount,
        currency: 'EGP',
        paymentMethod: 'stripe',
        paymentStatus: 'pending',
        transactionId: session.id,
        gateway: 'stripe'
      });

      logger.info(`Stripe checkout session initialized. SessionID: ${session.id} | User: ${req.user.id}`);

      return res.status(200).json({
        success: true,
        paymentMethod: 'stripe',
        iframeUrl: session.url, // Return checkout link directly
        payment
      });
    }

    // PAYMOB INTEGRATION (existing code)
    const authRes = await fetch('https://accept.paymob.com/api/auth/tokens', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: process.env.PAYMOB_API_KEY })
    });

    if (!authRes.ok) {
      throw new BadRequestError('Paymob authentication gateway error');
    }

    const authData = await authRes.json();
    const token = authData.token;

    const orderRes = await fetch('https://accept.paymob.com/api/ecommerce/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        auth_token: token,
        delivery_needed: false,
        amount_cents: Math.round(amount * 100),
        currency: 'EGP',
        items: []
      })
    });

    if (!orderRes.ok) {
      throw new BadRequestError('Paymob order registration gateway error');
    }

    const orderData = await orderRes.json();
    const paymobOrderId = orderData.id;

    const customer = await User.findById(req.user.id);
    const street = customer.addresses?.[0]?.street || 'NA';
    const city = customer.addresses?.[0]?.city || 'Cairo';
    const nameParts = customer.name.split(' ');
    const firstName = nameParts[0] || 'Guest';
    const lastName = nameParts[1] || 'User';

    const billingData = {
      apartment: 'NA',
      floor: 'NA',
      building: 'NA',
      street: street,
      room: 'NA',
      city: city,
      state: 'NA',
      country: 'EG',
      first_name: firstName,
      last_name: lastName,
      email: customer.email,
      phone_number: customer.phone || '01000000000'
    };

    const integrationId = paymentMethod === 'card'
      ? process.env.PAYMOB_CARD_INTEGRATION_ID
      : process.env.PAYMOB_WALLET_INTEGRATION_ID;

    const keyRes = await fetch('https://accept.paymob.com/api/acceptance/payment_keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        auth_token: token,
        amount_cents: Math.round(amount * 100),
        expiration: 3600,
        order_id: paymobOrderId,
        billing_data: billingData,
        currency: 'EGP',
        integration_id: integrationId
      })
    });

    if (!keyRes.ok) {
      throw new BadRequestError('Paymob payment key generation error');
    }

    const keyData = await keyRes.json();
    const paymentKey = keyData.token;

    const payment = await Payment.create({
      orderId,
      bookingId,
      customerId: req.user.id,
      amount,
      currency: 'EGP',
      paymentMethod,
      paymentStatus: 'pending',
      transactionId: paymobOrderId,
      gateway: 'paymob'
    });

    const iframeUrl = `https://accept.paymob.com/api/acceptance/iframes/${process.env.PAYMOB_IFRAME_ID}?payment_token=${paymentKey}`;

    logger.info(`Paymob payment initialized. OrderID: ${orderId || 'NA'} | Key: ${paymobOrderId}`);

    res.status(200).json({
      success: true,
      paymentMethod,
      iframeUrl,
      payment
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Handle Stripe Webhook Events
 * @route POST /api/payments/stripe-webhook
 */
exports.handleStripeWebhook = async (req, res, next) => {
  try {
    const signature = req.headers['stripe-signature'];
    const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;
    let event = req.body;

    if (!endpointSecret || !signature) return res.status(400).send('Webhook signature required');
    {
      try {
        event = stripe.webhooks.constructEvent(req.rawBody || req.body, signature, endpointSecret);
      } catch (err) {
        logger.warn(`Security Warning: Stripe Webhook verification failed. Error: ${err.message}`);
        return res.status(400).send(`Webhook Error: ${err.message}`);
      }
    }

    logger.info(`Stripe Webhook Event Received: ${event.type}`);

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const payment = await Payment.findOne({ transactionId: session.id });

      if (payment) {
        payment.paymentStatus = 'success';
        await payment.save();

        if (payment.orderId) {
          const order = await Order.findById(payment.orderId);
          if (order) {
            order.paymentStatus = 'paid';
            order.status = 'confirmed';
            await order.save();
            logger.info(`Stripe Payment Success. Order ${order.orderNumber} is now Confirmed/Paid.`);
            
            // Broadcast live Socket.io updates
            if (req.io) {
              req.io.to(order.customerId.toString()).emit(`orderUpdate:${order._id}`, { orderId: order._id, status: order.status, paymentStatus: order.paymentStatus });
              req.io.to(order.customerId.toString()).emit('orderStatusChanged', {
                orderId: order._id,
                orderNumber: order.orderNumber,
                status: order.status
              });
            }
          }
        }

        if (payment.bookingId) {
          const booking = await Booking.findById(payment.bookingId);
          if (booking) {
            booking.status = 'confirmed';
            await booking.save();
            logger.info(`Stripe Payment Success. Booking ${booking._id} is now Confirmed.`);
          }
        }
      }
    }

    res.status(200).json({ received: true });
  } catch (err) {
    next(err);
  }
};

/**
 * Handle Paymob HMAC SHA512 Webhook Callback
 * @route POST /api/payments/webhook
 */
exports.handleWebhook = async (req, res, next) => {
  try {
    const obj = req.body.obj;
    if (!obj) {
      throw new BadRequestError('Invalid payload: missing obj');
    }

    const getVal = (val) => (val === undefined || val === null ? '' : String(val));

    const hmacString = [
      getVal(obj.amount_cents),
      getVal(obj.created_at),
      getVal(obj.currency),
      getVal(obj.error_occured),
      getVal(obj.has_parent_transaction),
      getVal(obj.id),
      getVal(obj.integration_id),
      getVal(obj.is_3d_secure),
      getVal(obj.is_auth),
      getVal(obj.is_capture),
      getVal(obj.is_voided),
      getVal(obj.is_refunded),
      getVal(obj.owner),
      getVal(obj.pending),
      getVal(obj.source_data?.pan),
      getVal(obj.source_data?.sub_type),
      getVal(obj.source_data?.type),
      getVal(obj.success)
    ].join('');

    const calculatedHmac = crypto
      .createHmac('sha512', process.env.PAYMOB_HMAC_SECRET)
      .update(hmacString)
      .digest('hex');

    const requestHmac = req.query.hmac;

    const _a=Buffer.from(calculatedHmac),_b=Buffer.from(String(requestHmac||'')); if (_a.length!==_b.length || !crypto.timingSafeEqual(_a,_b)) {
      logger.warn('Security Warning: Paymob Webhook HMAC signature verification mismatch!');
      return res.status(401).json({ success: false, message: 'HMAC signature mismatch' });
    }

    const paymobOrderId = obj.order?.id || obj.order;
    const isSuccess = getVal(obj.success) === 'true';

    const payment = await Payment.findOne({ transactionId: paymobOrderId });
    if (!payment) {
      throw new NotFoundError('Payment record not found for transaction');
    }

    payment.paymentStatus = isSuccess ? 'success' : 'failed';
    await payment.save();

    if (payment.orderId) {
      const order = await Order.findById(payment.orderId);
      if (order) {
        order.paymentStatus = isSuccess ? 'paid' : 'failed';
        if (isSuccess) {
          order.status = 'confirmed';
        }
        await order.save();

        if (req.io) {
          req.io.to(order.customerId.toString()).emit(`orderUpdate:${order._id}`, { orderId: order._id, status: order.status, paymentStatus: order.paymentStatus });
          req.io.to(order.customerId.toString()).emit('orderStatusChanged', {
            orderId: order._id,
            orderNumber: order.orderNumber,
            status: order.status
          });
        }
      }
    }

    if (payment.bookingId) {
      const booking = await Booking.findById(payment.bookingId);
      if (booking) {
        booking.status = isSuccess ? 'confirmed' : 'cancelled';
        await booking.save();
      }
    }

    res.status(200).json({ success: true, message: 'Webhook verified and processed successfully' });
  } catch (err) {
    next(err);
  }
};

/**
 * Refund a completed transaction (Admin only)
 * @route POST /api/payments/refund
 */
exports.processRefund = async (req, res, next) => {
  try {
    const { paymentId, amount } = req.body;

    const payment = await Payment.findById(paymentId);
    if (!payment) {
      throw new NotFoundError('Payment record not found');
    }

    if (payment.paymentStatus !== 'success') {
      throw new BadRequestError('Only successful payments can be refunded');
    }

    const refundAmount = amount || payment.amount;
    if (!Number.isFinite(refundAmount) || refundAmount <= 0 || refundAmount > payment.amount) throw new BadRequestError('Invalid refund amount');
    if (payment.gateway !== 'stripe') throw new BadRequestError('Automatic refund is only available for Stripe payments; process this refund manually in the gateway dashboard');

    if (payment.gateway === 'stripe') {
      // Process Stripe refund
      // Search session to get payment intent ID if stored as transactionId, or refund via checkout session ID
      const session = await stripe.checkout.sessions.retrieve(payment.transactionId);
      const paymentIntentId = session.payment_intent;

      await stripe.refunds.create({
        payment_intent: paymentIntentId,
        amount: Math.round(refundAmount * 100) // in cents
      });

      logger.info(`Stripe transaction refunded. Amount: ${refundAmount} EGP | PaymentIntent: ${paymentIntentId}`);
    } else {
      // COD or Paymob refund fallbacks
      logger.info(`Manual refund processed for COD/Paymob. Amount: ${refundAmount} EGP`);
    }

    // Update payment record
    payment.paymentStatus = 'refunded';
    await payment.save();

    // Update Order / Booking status
    if (payment.orderId) {
      await Order.findByIdAndUpdate(payment.orderId, {
        paymentStatus: 'refunded',
        status: 'refunded'
      });
      logger.info(`Order ${payment.orderId} status set to Refunded.`);
    }

    if (payment.bookingId) {
      await Booking.findByIdAndUpdate(payment.bookingId, {
        status: 'cancelled'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Transaction refunded successfully',
      refundedAmount: refundAmount
    });
  } catch (err) {
    next(err);
  }
};
