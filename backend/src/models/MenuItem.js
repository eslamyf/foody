const mongoose = require('mongoose');

const MenuItemSchema = new mongoose.Schema({
  restaurantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Restaurant',
    required: true
  },
  name: {
    type: String,
    required: [true, 'Please add a menu item name']
  },
  description: {
    type: String,
    required: [true, 'Please add a description']
  },
  price: {
    type: Number,
    required: [true, 'Please add a price']
  },
  image: {
    type: String,
    default: 'no-food.jpg'
  },
  category: {
    type: String,
    required: [true, 'Please add a category']
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isAvailable: {
    type: Boolean,
    default: true
  },
  stock: {
    type: Number,
    default: -1 // -1 means unlimited
  },
  sizes: [{
    name: String,
    extraPrice: Number
  }],
  addOns: [{
    name: String,
    price: Number
  }],
  createdAt: {
    type: Date,
    default: Date.now
  }
});

MenuItemSchema.index({restaurantId:1,isActive:1});
module.exports = mongoose.model('MenuItem', MenuItemSchema);
