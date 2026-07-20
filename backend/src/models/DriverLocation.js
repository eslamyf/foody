const mongoose = require('mongoose');

const DriverLocationSchema = new mongoose.Schema({
  driverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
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
  updatedAt: {
    type: Date,
    default: Date.now,
    index: { expires: '5m' } // Automatically purge locations older than 5 minutes
  }
});

// Configure Geospatial Indexing
DriverLocationSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('DriverLocation', DriverLocationSchema);
