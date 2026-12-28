const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');
const Coupon = require('../models/Coupon');
const { BadRequestError, NotFoundError } = require('../utils/errorResponse');

/**
 * Validates cart items and calculates backend totals (Pricing Engine)
 * @param {string} restaurantId - Target restaurant ID
 * @param {array} items - Cart items from client payload
 * @param {string} couponCode - Optional coupon code
 * @param {object} customerCoordinates - Optional { lat, lng } to check delivery distance
 */
const calculatePricing = async (restaurantId, items, couponCode = null, customerCoordinates = null) => {
  // 1. Fetch restaurant
  const restaurant = await Restaurant.findById(restaurantId);
  if (!restaurant) {
    throw new NotFoundError('Restaurant not found');
  }

  // 2. Validate Restaurant status (Working Hours & Open state)
  if (!restaurant.isOpen) {
    throw new BadRequestError('This restaurant is currently closed');
  }

  // Validate working hours
  const now = new Date();
  const currentHour = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const { open, close } = restaurant.workingHours || { open: '09:00', close: '23:00' };
  
  if (currentHour < open || currentHour > close) {
    throw new BadRequestError(`Restaurant is outside working hours (${open} to ${close})`);
  }

  // 3. Validate Delivery Distance if coordinates provided
  if (customerCoordinates && customerCoordinates.lat && customerCoordinates.lng) {
    if (restaurant.location && restaurant.location.coordinates) {
      const [restLng, restLat] = restaurant.location.coordinates;
      const distance = getDistanceInMeters(restLat, restLng, customerCoordinates.lat, customerCoordinates.lng);
      
      const maxDistance = restaurant.maxDeliveryDistance || 5000; // 5km fallback
      if (distance > maxDistance) {
        throw new BadRequestError(`Your address is outside the delivery range of this restaurant (${(distance / 1000).toFixed(1)} km away. Max range: ${maxDistance / 1000} km)`);
      }
    }
  }

  let subTotal = 0;
  const validatedItems = [];

  // 4. Validate menu items, variants, stock, and prices
  for (const item of items) {
    const menuItem = await MenuItem.findById(item.menuItemId);
    if (!menuItem) {
      throw new NotFoundError(`Menu item not found: ${item.name || item.menuItemId}`);
    }

    if (String(menuItem.restaurantId) !== String(restaurantId)) throw new BadRequestError('Menu item does not belong to this restaurant');
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 50) throw new BadRequestError('Invalid item quantity');
    if (!menuItem.isActive || !menuItem.isAvailable) {
      throw new BadRequestError(`Menu item is currently unavailable: ${menuItem.name}`);
    }

    // Verify stock
    if (menuItem.stock !== -1) {
      if (menuItem.stock === 0) {
        throw new BadRequestError(`Item is out of stock: ${menuItem.name}`);
      }
      if (item.quantity > menuItem.stock) {
        throw new BadRequestError(`Insufficient stock for ${menuItem.name}. Available: ${menuItem.stock}`);
      }
    }

    // Calculate base item price
    let itemPrice = menuItem.price;

    // Check size variants
    if (item.selectedSize) {
      const sizeOption = menuItem.sizes.find(s => s.name.toLowerCase() === item.selectedSize.toLowerCase());
      if (!sizeOption) {
        throw new BadRequestError(`Invalid variant size '${item.selectedSize}' for item ${menuItem.name}`);
      }
      itemPrice += sizeOption.extraPrice;
    }

    // Check optional addons
    if (item.selectedAddOns && item.selectedAddOns.length > 0) {
      for (const addOnName of item.selectedAddOns) {
        const addOnOption = menuItem.addOns.find(a => a.name.toLowerCase() === addOnName.toLowerCase());
        if (!addOnOption) {
          throw new BadRequestError(`Invalid addon option '${addOnName}' for item ${menuItem.name}`);
        }
        itemPrice += addOnOption.price;
      }
    }

    const itemTotal = itemPrice * item.quantity;
    subTotal += itemTotal;

    validatedItems.push({
      menuItemId: menuItem._id,
      name: menuItem.name,
      quantity: item.quantity,
      selectedSize: item.selectedSize || null,
      selectedAddOns: item.selectedAddOns || [],
      price: itemPrice,
      totalPrice: itemTotal
    });
  }

  // 5. Compute Taxes, Service fees, and Delivery fees (Egypt Market standard model)
  const tax = Math.round((subTotal * 0.14) * 100) / 100; // 14% VAT
  const serviceFee = 10; // Flat service/platform fee
  const deliveryFee = restaurant.deliveryFee !== undefined ? restaurant.deliveryFee : 30;

  // 6. Validate and apply coupon
  let discount = 0;
  let couponInfo = null;

  if (couponCode) {
    const coupon = await Coupon.findOne({ code: couponCode.toUpperCase(), isActive: true });
    if (!coupon) {
      throw new BadRequestError('Invalid or inactive coupon code');
    }

    if (new Date() > coupon.expiryDate) {
      throw new BadRequestError('This coupon code has expired');
    }

    if (coupon.usageLimit !== null && coupon.usageCount >= coupon.usageLimit) {
      throw new BadRequestError('This coupon usage limit has been exceeded');
    }

    if (subTotal < coupon.minOrderAmount) {
      throw new BadRequestError(`Coupon requires a minimum order subtotal of ${coupon.minOrderAmount} EGP`);
    }

    if (coupon.discountType === 'fixed') {
      discount = coupon.discountValue;
    } else if (coupon.discountType === 'percentage') {
      discount = (subTotal * coupon.discountValue) / 100;
      if (coupon.maxDiscountAmount !== null && discount > coupon.maxDiscountAmount) {
        discount = coupon.maxDiscountAmount;
      }
    }

    // Keep discount within bounds
    discount = Math.min(discount, subTotal);
    discount = Math.round(discount * 100) / 100;

    couponInfo = {
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue
    };
  }

  const grandTotal = Math.round((subTotal + tax + serviceFee + deliveryFee - discount) * 100) / 100;

  return {
    restaurantId: restaurant._id,
    restaurantName: restaurant.name,
    items: validatedItems,
    subTotal: Math.round(subTotal * 100) / 100,
    tax,
    serviceFee,
    deliveryFee,
    discount,
    total: Math.max(0, grandTotal),
    coupon: couponInfo
  };
};

/**
 * Calculates straight line distance (Haversine formula) in meters between coordinates
 */
function getDistanceInMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth radius in meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // in meters
}

module.exports = {
  calculatePricing
};
