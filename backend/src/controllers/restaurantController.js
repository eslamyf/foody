const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');
const { NotFoundError, ForbiddenError, BadRequestError } = require('../utils/errorResponse');
const logger = require('../utils/logger');

/**
 * Get all restaurants (with search, category, geolocation, pagination, and sorting)
 * @route GET /api/restaurants
 */
exports.getRestaurants = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const query = { isOpen: true };

    // Geolocation Query ($near 2dsphere index query)
    if (req.query.lat && req.query.lng) {
      const lat = parseFloat(req.query.lat);
      const lng = parseFloat(req.query.lng);
      const radius = parseInt(req.query.radius, 10) || 10000; // Default 10km radius

      query.location = {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [lng, lat] // [longitude, latitude] in GeoJSON
          },
          $maxDistance: radius
        }
      };
    }

    // Keyword Search
    if (req.query.search) {
      query.name = { $regex: req.query.search, $options: 'i' };
    }

    // Category Filter
    if (req.query.category) {
      query.category = { $in: [req.query.category] };
    }

    // Execute query
    let mongoQuery = Restaurant.find(query);

    // Apply Sorting (default: highest rating first)
    if (req.query.sort) {
      const sortBy = req.query.sort.split(',').join(' ');
      mongoQuery = mongoQuery.sort(sortBy);
    } else if (!req.query.lat) {
      // If no geo search, sort by rating
      mongoQuery = mongoQuery.sort('-rating');
    }

    const total = await Restaurant.countDocuments(query);
    const restaurants = await mongoQuery.skip(skip).limit(limit);

    res.status(200).json({
      success: true,
      count: restaurants.length,
      total,
      pages: Math.ceil(total / limit),
      restaurants
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get Single Restaurant Details
 * @route GET /api/restaurants/:id
 */
exports.getRestaurantDetails = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) {
      throw new NotFoundError('Restaurant not found');
    }

    res.status(200).json({
      success: true,
      restaurant
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get Restaurant Menu (grouped by category optionally)
 * @route GET /api/restaurants/:id/menu
 */
exports.getRestaurantMenu = async (req, res, next) => {
  try {
    const menuItems = await MenuItem.find({ restaurantId: req.params.id, isActive: true });
    
    res.status(200).json({
      success: true,
      count: menuItems.length,
      menuItems
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Create New Restaurant (Admin / Vendor)
 * @route POST /api/restaurants
 */
exports.createRestaurant = async (req, res, next) => {
  try {
    // If not admin, force ownerId to current user
    if (req.user.role !== 'admin' && req.user.role !== 'super-admin') {
      req.body.ownerId = req.user.id;
    }

    // Build location coordinate values from flat address if provided
    if (req.body.address?.coordinates) {
      req.body.location = {
        type: 'Point',
        coordinates: [req.body.address.coordinates.lng, req.body.address.coordinates.lat] // [lng, lat]
      };
    }

    const restaurant = await Restaurant.create(req.body);
    logger.info(`Restaurant created. ID: ${restaurant._id} | Owner: ${restaurant.ownerId}`);

    res.status(201).json({
      success: true,
      restaurant
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Update Restaurant details
 * @route PUT /api/restaurants/:id
 */
exports.updateRestaurant = async (req, res, next) => {
  try {
    let restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) {
      throw new NotFoundError('Restaurant not found');
    }

    // Verify ownership
    if (restaurant.ownerId.toString() !== req.user.id && req.user.role !== 'admin' && req.user.role !== 'super-admin') {
      throw new ForbiddenError('Not authorized to update this restaurant');
    }

    // Update location coordinate values if flat coordinates change
    if (req.body.address?.coordinates) {
      req.body.location = {
        type: 'Point',
        coordinates: [req.body.address.coordinates.lng, req.body.address.coordinates.lat]
      };
    }

    delete req.body.ownerId; delete req.body.rating; delete req.body.reviewsCount;
    restaurant = await Restaurant.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    logger.info(`Restaurant ${restaurant._id} updated by user ${req.user.id}`);

    res.status(200).json({
      success: true,
      restaurant
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Add Menu Item to Restaurant
 * @route POST /api/restaurants/:id/menu
 */
exports.addMenuItem = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) {
      throw new NotFoundError('Restaurant not found');
    }

    // Check ownership
    if (restaurant.ownerId.toString() !== req.user.id && req.user.role !== 'admin' && req.user.role !== 'super-admin') {
      throw new ForbiddenError('Not authorized to add menu items to this restaurant');
    }

    req.body.restaurantId = req.params.id;
    const menuItem = await MenuItem.create(req.body);

    logger.info(`Menu item ${menuItem.name} added to restaurant ${restaurant._id}`);

    res.status(201).json({
      success: true,
      menuItem
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Update Menu Item
 * @route PUT /api/menu/:id
 */
exports.updateMenuItem = async (req, res, next) => {
  try {
    let menuItem = await MenuItem.findById(req.params.id);
    if (!menuItem) {
      throw new NotFoundError('Menu item not found');
    }

    const restaurant = await Restaurant.findById(menuItem.restaurantId);
    if (!restaurant) {
      throw new NotFoundError('Associated restaurant not found');
    }

    // Check ownership
    if (restaurant.ownerId.toString() !== req.user.id && req.user.role !== 'admin' && req.user.role !== 'super-admin') {
      throw new ForbiddenError('Not authorized to update this menu item');
    }

    delete req.body.restaurantId;
    menuItem = await MenuItem.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    logger.info(`Menu item ${menuItem._id} updated by user ${req.user.id}`);

    res.status(200).json({
      success: true,
      menuItem
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Delete Menu Item (Soft delete by setting isActive: false)
 * @route DELETE /api/menu/:id
 */
exports.deleteMenuItem = async (req, res, next) => {
  try {
    const menuItem = await MenuItem.findById(req.params.id);
    if (!menuItem) {
      throw new NotFoundError('Menu item not found');
    }

    const restaurant = await Restaurant.findById(menuItem.restaurantId);
    if (!restaurant) {
      throw new NotFoundError('Associated restaurant not found');
    }

    // Check ownership
    if (restaurant.ownerId.toString() !== req.user.id && req.user.role !== 'admin' && req.user.role !== 'super-admin') {
      throw new ForbiddenError('Not authorized to delete this menu item');
    }

    // Soft delete
    menuItem.isActive = false;
    await menuItem.save();

    logger.info(`Menu item ${menuItem._id} soft-deleted by user ${req.user.id}`);

    res.status(200).json({
      success: true,
      message: 'Menu item deleted successfully'
    });
  } catch (err) {
    next(err);
  }
};
