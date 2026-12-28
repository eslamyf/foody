const logger = require('../utils/logger');

const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;
  error.stack = err.stack;

  // Log to winston
  logger.error(`${err.message || 'Error occurred'}`, {
    metadata: {
      path: req.originalUrl,
      method: req.method,
      stack: err.stack,
      body: req.body ? Object.fromEntries(Object.entries(req.body).map(([k,v]) => [/pass|token|secret|otp/i.test(k) ? k : k, /pass|token|secret|otp/i.test(k) ? '[redacted]' : v])) : undefined,
      query: req.query,
      params: req.params
    }
  });

  // Mongoose bad ObjectId (CastError)
  if (err.name === 'CastError') {
    const message = `Resource not found with id of ${err.value}`;
    error = { message, statusCode: 404 };
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    const field = err.keyValue ? Object.keys(err.keyValue)[0] : 'field';
    const message = field === 'email' ? 'Email already exists' : `${field.charAt(0).toUpperCase() + field.slice(1)} already exists`;
    error = { message, statusCode: 400 };
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map(val => val.message).join(', ');
    error = { message, statusCode: 400 };
  }

  const statusCode = error.statusCode || err.statusCode || 500;
  const responseMessage = statusCode >= 500 && process.env.NODE_ENV === 'production' ? 'Server Error' : (error.message || 'Server Error');

  res.status(statusCode).json({
    success: false,
    message: responseMessage
  });
};

module.exports = errorHandler;
