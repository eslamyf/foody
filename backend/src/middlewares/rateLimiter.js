const rateLimit = require('express-rate-limit');
const logger = require('../utils/logger');

/**
 * Global rate limiter: applied to all API routes
 */
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again after 15 minutes'
  },
  handler: (req, res, next, options) => {
    logger.warn(`Security Event: Global Rate Limit Exceeded by IP: ${req.ip} on route: ${req.originalUrl}`);
    res.status(429).json(options.message);
  }
});

/**
 * Strict rate limiter: applied to auth pathways (login, register, OTP requests)
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 sensitive auth requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again after 15 minutes.'
  },
  handler: (req, res, next, options) => {
    logger.warn(`Security Alert: Auth Rate Limit Exceeded by IP: ${req.ip} on route: ${req.originalUrl}`);
    res.status(429).json(options.message);
  }
});

module.exports = {
  globalLimiter,
  authLimiter
};
