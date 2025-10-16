/**
 * Employee Authentication Controller
 * Handles employee login, token refresh, and authentication operations
 */

const Joi = require('joi');
const AuthService = require('../services/AuthService');

class AuthController {
  /**
   * Employee login
   * POST /api/auth/login
   */
  static async login(req, res) {
    try {
      const schema = Joi.object({
        companyId: Joi.string().uuid().optional(),
        employeeId: Joi.string().required(),
        password: Joi.string().required()
      });

      const { error, value } = schema.validate(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          message: 'Validation error',
          details: error.details.map(d => d.message)
        });
      }

      const { companyId, employeeId, password } = value;

      // Authenticate employee
      const employee = await AuthService.authenticateEmployee(companyId, employeeId, password);

      // Generate JWT token
      const token = AuthService.generateToken(employee);

      res.json({
        success: true,
        message: 'Login successful',
        data: {
          token,
          employee: {
            cpf: employee.cpf,
            companyId: employee.companyId,
            employeeId: employee.employeeId,
            role: employee.role,
            fullName: employee.person.fullName,
            email: employee.person.email,
            permissions: employee.permissions,
            company: {
              id: employee.company.id,
              name: employee.company.name,
              tradeName: employee.company.tradeName
            },
            lastLogin: employee.lastLogin
          }
        }
      });
    } catch (error) {
      console.error('Employee login error:', error);
      res.status(401).json({
        success: false,
        message: error.message || 'Authentication failed'
      });
    }
  }

  /**
   * Refresh JWT token
   * POST /api/auth/refresh
   */
  static async refresh(req, res) {
    try {
      const authHeader = req.headers.authorization;

      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          success: false,
          message: 'Access token required'
        });
      }

      const token = authHeader.substring(7);
      const newToken = AuthService.refreshToken(token);

      res.json({
        success: true,
        message: 'Token refreshed successfully',
        data: {
          token: newToken
        }
      });
    } catch (error) {
      console.error('Token refresh error:', error);
      res.status(401).json({
        success: false,
        message: error.message || 'Token refresh failed'
      });
    }
  }

  /**
   * Logout (client-side token invalidation)
   * POST /api/auth/logout
   */
  static async logout(req, res) {
    try {
      // In a stateless JWT system, logout is handled client-side
      // This endpoint is provided for consistency and can be extended
      // to support token blacklisting if needed

      res.json({
        success: true,
        message: 'Logout successful. Please remove the token from client storage.'
      });
    } catch (error) {
      console.error('Logout error:', error);
      res.status(500).json({
        success: false,
        message: 'Logout failed'
      });
    }
  }

  /**
   * Validate token
   * POST /api/auth/validate
   */
  static async validate(req, res) {
    try {
      const schema = Joi.object({
        token: Joi.string().required()
      });

      const { error, value } = schema.validate(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          message: 'Validation error',
          details: error.details.map(d => d.message)
        });
      }

      const decoded = AuthService.verifyToken(value.token);

      res.json({
        success: true,
        message: 'Token is valid',
        data: {
          valid: true,
          payload: decoded
        }
      });
    } catch (error) {
      res.status(401).json({
        success: false,
        message: 'Token is invalid or expired',
        data: {
          valid: false
        }
      });
    }
  }

  /**
   * Get current authenticated user info
   * GET /api/auth/me
   */
  static async me(req, res) {
    try {
      // This endpoint requires authentication middleware
      // req.employee or req.systemAdmin will be set by middleware

      if (req.employee) {
        return res.json({
          success: true,
          data: {
            type: 'employee',
            user: req.employee,
            company: req.company
          }
        });
      }

      if (req.systemAdmin) {
        return res.json({
          success: true,
          data: {
            type: 'system_admin',
            user: req.systemAdmin
          }
        });
      }

      res.status(401).json({
        success: false,
        message: 'Not authenticated'
      });
    } catch (error) {
      console.error('Get current user error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve user information'
      });
    }
  }
}

module.exports = AuthController;
