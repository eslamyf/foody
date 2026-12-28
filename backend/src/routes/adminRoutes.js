const express = require('express');
const { getStats, getUsers, setUserStatus } = require('../controllers/adminController');
const { protect, authorize } = require('../middlewares/auth');

const router = express.Router();
router.use(protect, authorize('admin', 'super-admin'));
router.get('/stats', getStats);
router.get('/users', getUsers);
router.patch('/users/:id/status', setUserStatus);

module.exports = router;
