const jwt = require('jsonwebtoken');
const User = require('../models/User');
const logger = require('../utils/logger');
const { UnauthorizedError, ForbiddenError, NotFoundError } = require('../utils/errorResponse');

/**
 * Protect routes - Verify JWT Token and check account eligibility
 */
exports.protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    // Get token from header
    token = req.headers.authorization.split(' ')[1];
  }

  // Make sure token exists
  if (!token) {
    return next(new UnauthorizedError('Access token is missing or malformed'));
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Attach user to the request object (excluding password)
    req.user = await User.findById(decoded.id);
    
    if (!req.user) {
      return next(new NotFoundError('No user registered with this ID'));
    }

    if (req.user.status === 'suspended') {
      return next(new ForbiddenError('Your account has been suspended'));
    }

    if (!req.user.isVerified) {
      return next(new ForbiddenError('Please verify your account before accessing this route'));
    }

    next();
  } catch (err) {
    return next(new UnauthorizedError('Invalid or expired access token'));
  }
};

/**
 * Grant access to specific roles (Role-Based Access Control)
 * Support new roles: 'customer', 'restaurant', 'delivery', 'admin', 'super-admin'
 */
exports.authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }
    
    if (!roles.includes(req.user.role)) {
      logger.warn(`Security Warning: RBAC access denied. User ${req.user._id} (${req.user.role}) attempted to access: ${req.method} ${req.originalUrl}`);
      return next(
        new ForbiddenError(
          `User role '${req.user.role}' is not authorized to access this route`
        )
      );
    }
    
    next();
  };
};
