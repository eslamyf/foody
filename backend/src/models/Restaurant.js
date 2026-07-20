const mongoose = require('mongoose');

const RestaurantSchema = new mongoose.Schema({
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  name: {
    type: String,
    required: [true, 'Please add a restaurant name'],
    unique: true
  },
  logo: {
    type: String,
    default: 'no-logo.jpg'
  },
  coverImage: {
    type: String,
    default: 'no-cover.jpg'
  },
  category: {
    type: [String],
    required: true
  },
  address: {
    street: { type: String, required: true },
    city: { type: String, required: true }
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      required: true,
      default: 'Point'
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true
    }
  },
  maxHourlyCapacity: {
    type: Number,
    default: 50
  },
  maxDeliveryDistance: {
    type: Number,
    default: 5000 // 5km in meters
  },
  rating: {
    type: Number,
    min: [0, 'Rating must be at least 0'],
    max: [5, 'Rating must be at most 5'],
    default: 0
  },
  reviewsCount: {
    type: Number,
    default: 0
  },
  isOpen: {
    type: Boolean,
    default: true
  },
  workingHours: {
    open: { type: String, default: '09:00' },
    close: { type: String, default: '23:00' }
  },
  deliveryFee: {
    type: Number,
    default: 0
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Configure Geospatial Index for nearby restaurant queries
RestaurantSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Restaurant', RestaurantSchema);
