/**
 * System Admin Authentication Controller
 * Handles system administrator login and authentication operations
 */

const Joi = require('joi');
const AuthService = require('../services/AuthService');

class SystemAdminAuthController {
  /**
   * System admin login
   * POST /api/auth/system-admin/login
   */
  static async login(req, res) {
    try {
      const schema = Joi.object({
        username: Joi.string().required().min(3).max(50),
        password: Joi.string().required().min(6)
      });

      const { error, value } = schema.validate(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          message: 'Validation error',
          details: error.details.map(d => d.message)
        });
      }

      const { username, password } = value;

      // Authenticate system admin
      const admin = await AuthService.authenticateSystemAdmin(username, password);

      // Generate JWT token
      const token = AuthService.generateSystemAdminToken(admin);

      res.json({
        success: true,
        message: 'System admin login successful',
        data: {
          token,
          admin: {
            id: admin.id,
            username: admin.username,
            email: admin.email,
            lastLogin: admin.lastLogin
          }
        }
      });
    } catch (error) {
      console.error('System admin login error:', error);
      res.status(401).json({
        success: false,
        message: error.message || 'Authentication failed'
      });
    }
  }

  /**
   * Get current system admin info
   * GET /api/auth/system-admin/me
   */
  static async me(req, res) {
    try {
      // This endpoint requires authenticateSystemAdmin middleware
      if (!req.systemAdmin) {
        return res.status(401).json({
          success: false,
          message: 'Not authenticated as system admin'
        });
      }

      res.json({
        success: true,
        data: {
          type: 'system_admin',
          admin: req.systemAdmin
        }
      });
    } catch (error) {
      console.error('Get system admin info error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve system admin information'
      });
    }
  }
}

module.exports = SystemAdminAuthController;
