/**
 * Employee Authentication Routes
 * Routes for employee login, token management, and user info
 */

const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/authController');
const { authenticateEmployee, authenticateSystemAdmin } = require('../middleware/auth');

/**
 * @route POST /api/auth/login
 * @desc Employee login with companyId + employeeId + password
 * @access Public
 */
router.post('/login', AuthController.login);

/**
 * @route POST /api/auth/refresh
 * @desc Refresh JWT token
 * @access Public (requires valid token in header)
 */
router.post('/refresh', AuthController.refresh);

/**
 * @route POST /api/auth/logout
 * @desc Logout (client-side token invalidation)
 * @access Public
 */
router.post('/logout', AuthController.logout);

/**
 * @route POST /api/auth/validate
 * @desc Validate JWT token
 * @access Public
 */
router.post('/validate', AuthController.validate);

/**
 * @route GET /api/auth/me
 * @desc Get current authenticated user info
 * @access Private (Employee or System Admin)
 */
router.get('/me', (req, res, next) => {
  // Try employee authentication first, then system admin
  authenticateEmployee(req, res, (err) => {
    if (err || !req.employee) {
      // If employee auth fails, try system admin auth
      authenticateSystemAdmin(req, res, (err2) => {
        if (err2 || !req.systemAdmin) {
          return res.status(401).json({
            success: false,
            message: 'Authentication required'
          });
        }
        next();
      });
    } else {
      next();
    }
  });
}, AuthController.me);

module.exports = router;
