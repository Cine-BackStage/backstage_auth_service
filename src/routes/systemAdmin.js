/**
 * System Admin Authentication Routes
 * Routes for system administrator login and operations
 */

const express = require('express');
const router = express.Router();
const SystemAdminAuthController = require('../controllers/systemAdminAuthController');
const { authenticateSystemAdmin } = require('../middleware/auth');

/**
 * @route POST /api/auth/system-admin/login
 * @desc System admin login with username + password
 * @access Public
 */
router.post('/login', SystemAdminAuthController.login);

/**
 * @route GET /api/auth/system-admin/me
 * @desc Get current system admin info
 * @access Private (System Admin only)
 */
router.get('/me', authenticateSystemAdmin, SystemAdminAuthController.me);

module.exports = router;
