const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const Order = require('../models/Order');

// GET /api/admin/stats — real aggregates, admin only (route-guarded)
exports.getStats = async (req, res, next) => {
  try {
    const [totalUsers, activeShops, volume] = await Promise.all([
      User.countDocuments(),
      Restaurant.countDocuments(),
      Order.aggregate([
        { $match: { paymentStatus: 'paid' } },
        { $group: { _id: null, total: { $sum: '$total' } } }
      ])
    ]);
    const totalVolume = volume[0]?.total || 0;
    res.json({ success: true, data: { totalUsers, activeShops, totalVolume, platformProfit: Math.round(totalVolume * 0.15 * 100) / 100 } });
  } catch (err) { next(err); }
};

// GET /api/admin/users — paginated, no sensitive fields
exports.getUsers = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
    const [users, total] = await Promise.all([
      User.find().select('name email role status createdAt').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      User.countDocuments()
    ]);
    res.json({ success: true, data: users, pagination: { page, limit, total } });
  } catch (err) { next(err); }
};

// PATCH /api/admin/users/:id/status { status: 'active'|'suspended' }
exports.setUserStatus = async (req, res, next) => {
  try {
    const { status } = req.body || {};
    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({ success: false, message: 'status must be active or suspended' });
    }
    if (String(req.params.id) === String(req.user.id)) {
      return res.status(400).json({ success: false, message: 'You cannot suspend your own account' });
    }
    const user = await User.findByIdAndUpdate(req.params.id, { status }, { new: true })
      .select('name email role status createdAt').lean();
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, data: user });
  } catch (err) { next(err); }
};
