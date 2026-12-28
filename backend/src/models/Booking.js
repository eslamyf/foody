const mongoose = require('mongoose');

const BookingSchema = new mongoose.Schema({
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  restaurantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Restaurant',
    required: true
  },
  bookingDate: {
    type: Date,
    required: [true, 'Please add a booking date']
  },
  bookingTime: {
    type: String,
    required: [true, 'Please add a booking time slot (e.g. 19:00)']
  },
  numberOfGuests: {
    type: Number,
    required: [true, 'Please add the number of guests'],
    min: [1, 'Number of guests must be at least 1']
  },
  tableNumber: {
    type: Number
  },
  orderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order'
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled', 'completed'],
    default: 'pending'
  },
  notes: {
    type: String
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

BookingSchema.index({restaurantId:1,bookingDate:1});BookingSchema.index({customerId:1,createdAt:-1});
module.exports = mongoose.model('Booking', BookingSchema);
