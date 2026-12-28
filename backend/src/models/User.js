const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const AddressSchema = new mongoose.Schema({
  label: String,
  street: String,
  city: String,
  coordinates: {
    lat: Number,
    lng: Number
  }
});

const UserSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please add a name']
  },
  email: {
    type: String,
    required: [true, 'Please add a valid email'],
    unique: true,
    match: [
      /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
      'Please add a valid email'
    ]
  },
  password: {
    type: String,
    required: [function(){return this.isNew;}, 'Please add a password'],
    minlength: 6,
    select: false
  },
  phone: {
    type: String,
    required: [true, 'Please add a phone number'],
    unique: true
  },
  role: {
    type: String,
    enum: ['customer', 'restaurant', 'delivery', 'admin', 'super-admin'],
    default: 'customer'
  },
  isOnline: {
    type: Boolean,
    default: false
  },
  vehicleInfo: {
    vehicleType: { type: String, enum: ['bike', 'car', 'scooter'], default: 'bike' },
    plateNumber: { type: String }
  },
  driverRating: {
    type: Number,
    min: 1,
    max: 5,
    default: 5.0
  },
  driverWallet: {
    type: Number,
    default: 0
  },
  addresses: [AddressSchema],
  status: {
    type: String,
    enum: ['active', 'suspended'],
    default: 'active'
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  verificationOTP: {
    type: String
  },
  verificationOTPExpires: {
    type: Date
  },
  refreshToken: {
    type: String
  },
  passwordResetToken: {
    type: String
  },
  passwordResetExpires: {
    type: Date
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Encrypt password using bcrypt before save
UserSchema.pre('save', async function () {
  if (!this.isModified('password') || !this.password) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Match password method
UserSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', UserSchema);
