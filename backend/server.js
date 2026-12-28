const http = require('http');
const socketio = require('socket.io');
const dotenv = require('dotenv');
const jwt = require('jsonwebtoken');
const connectDB = require('./src/config/db');
const createApp = require('./src/app');

// Load environment variables
dotenv.config();
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) { console.error('JWT_SECRET must be set (min 32 chars)'); process.exit(1); }

// Connect to Database
connectDB();

const allowedOrigins = [
  'http://localhost:4210',
  'http://localhost:4200',
  process.env.CLIENT_ORIGIN
].filter(Boolean);

// Create dummy server to initialize Socket.io
const server = http.createServer();

// Initialize Socket.io with strict CORS and settings
const io = socketio(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// Socket.io JWT Authentication Middleware
io.use((socket, next) => {
  // Extract token from auth payload or headers
  const token = socket.handshake.auth?.token || socket.handshake.headers['x-auth-token'];
  
  if (!token) {
    console.log(`Socket connection rejected: No token provided.`);
    return next(new Error('Authentication error: Token required'));
  }
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.user = decoded; // Attach user identity to socket instance
    next();
  } catch (err) {
    console.log(`Socket connection rejected: Invalid token.`);
    return next(new Error('Authentication error: Invalid or expired token'));
  }
});

// Socket.io Room & Real-Time Event Handlers
io.on('connection', (socket) => {
  console.log(`Secured WebSocket Connection established: ${socket.id} (UserID: ${socket.user.id})`);
  
  // Handshake room joins
  socket.on('joinRoom', ({ userId, restaurantId } = {}) => {
    const role = socket.user.role;
    // Enforce that a user can only join their own private room
    if (socket.user.id === userId) {
      socket.join(userId);
      console.log(`User ${userId} joined private room.`);
    }
    
    // Joint room for delivery drivers
    if (role === 'delivery') {
      socket.join('delivery_drivers');
      console.log(`Driver ${socket.user.id} joined 'delivery_drivers' pool room.`);
    }

    // Joint room for restaurant owners
    if (role === 'restaurant' && restaurantId) {
      socket.join(restaurantId);
      console.log(`Restaurant owner joined room: ${restaurantId}`);
    }
  });
  
  // Driver updates location during active order delivery
  socket.on('updateLocation', ({ driverId, orderId, lat, lng } = {}) => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
    // Restrict driver location updates to the actual driver credentials
    if (socket.user.id === driverId) {
      io.to(String(orderId)).emit(`driverLocationUpdate:${orderId}`, { driverId, lat, lng });
    }
  });

  socket.on('disconnect', () => {
    console.log(`Secured Socket disconnected: ${socket.id}`);
  });
});

// Create Express app using the factory and pass Socket.io instance
const app = createApp(io);

// Attach the Express app to the HTTP server
server.on('request', app);

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Secured Server running on port ${PORT}`);
});
