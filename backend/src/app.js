const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');
const fs = require('fs');
const path = require('path');
const errorHandler = require('./middlewares/error');
const { globalLimiter } = require('./middlewares/rateLimiter');

/**
 * Express Application Factory
 * Decouples server setup & WebSocket servers from routes & middleware
 * @param {object} io - Socket.io server instance
 */
const createApp = (io) => {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

  // 1. Request logging (Morgan) to standard logs directory
  const logsDir = path.join(__dirname, '../logs');
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }
  const accessLogStream = fs.createWriteStream(path.join(logsDir, 'combined.log'), { flags: 'a' });
  app.use(morgan('combined', { stream: accessLogStream }));
  if (process.env.NODE_ENV !== 'production') app.use(morgan('dev'));

  // 2. Global Rate Limiter
  app.use(globalLimiter);

  // 3. Security Headers (Helmet)
  app.use(helmet({
    contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], frameAncestors: ["'none'"] } },
    crossOriginResourcePolicy: { policy: 'same-site' }
  }));

  const allowedOrigins = [
    'http://localhost:4210',
    'http://localhost:4200',
    process.env.CLIENT_ORIGIN
  ].filter(Boolean);

  // 4. CORS configuration
  app.use(cors({
    origin: function (origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.indexOf(origin) === -1) {
        const msg = 'The CORS policy for this site does not allow access from the specified Origin.';
        return callback(new Error(msg), false);
      }
      return callback(null, true);
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-auth-token'],
    credentials: true
  }));

  // 5. Body Parsers & Cookie Parser
  app.use(express.json({ limit: '100kb', verify: (req,res,buf)=>{ req.rawBody = buf; } }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));
  app.use(cookieParser());

  // 6. Data Sanitization against NoSQL injection
  app.use(mongoSanitize());

  // 7. Inject socket instance into req object for controller usage
  app.use((req, res, next) => {
    req.io = io;
    next();
  });

  // Health check endpoint
  app.get('/api/status', (req, res) => {
    res.json({ status: 'ok', message: 'Foody Secured Backend is running!' });
  });

  // API Routes
  app.use('/api/auth', require('./routes/authRoutes'));
  app.use('/api/restaurants', require('./routes/restaurantRoutes'));
  app.use('/api/orders', require('./routes/orderRoutes'));
  app.use('/api/bookings', require('./routes/bookingRoutes'));
  app.use('/api/payments', require('./routes/paymentRoutes'));
  app.use('/api/coupons', require('./routes/couponRoutes'));
  app.use('/api/drivers', require('./routes/driverRoutes'));
  app.use('/api/health', require('./routes/healthRoutes'));
  app.use('/api/admin', require('./routes/adminRoutes'));

  app.use('/api', (req, res) => res.status(404).json({ success: false, message: 'API route not found' }));
  // Global Error Handler
  app.use(errorHandler);

  return app;
};

module.exports = createApp;
