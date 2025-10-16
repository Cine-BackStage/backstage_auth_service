/**
 * Authentication Middleware
 * Multi-tenant authentication and authorization middleware
 */

const AuthService = require('../services/AuthService');
const { db } = require('../database/prisma');

/**
 * Multi-tenant employee authentication middleware
 * Validates JWT token and enforces company-level access control
 */
const authenticateEmployee = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access token required'
      });
    }

    const token = authHeader.substring(7);
    const decoded = AuthService.verifyToken(token);

    // Validate required token fields for multi-tenancy
    if (!decoded.cpf || !decoded.companyId) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token format - missing company context'
      });
    }

    // Verify employee still exists and is active in the company
    const employee = await db.employee.findFirst({
      where: {
        cpf: decoded.cpf,
        companyId: decoded.companyId,
        isActive: true
      },
      include: {
        person: true,
        company: {
          include: {
            subscription: true
          }
        }
      }
    });

    if (!employee) {
      return res.status(401).json({
        success: false,
        message: 'Employee not found or inactive'
      });
    }

    // Validate company access and subscription
    try {
      await AuthService.validateCompanyAccess(employee.companyId);
    } catch (error) {
      return res.status(403).json({
        success: false,
        message: error.message
      });
    }

    // Attach employee and company info to request
    req.employee = {
      cpf: employee.cpf,
      companyId: employee.companyId,
      employeeId: employee.employeeId,
      role: employee.role,
      permissions: employee.permissions || {},
      fullName: employee.person.fullName,
      email: employee.person.email,
      isActive: employee.isActive
    };

    req.company = {
      id: employee.company.id,
      name: employee.company.name,
      cnpj: employee.company.cnpj,
      isActive: employee.company.isActive,
      subscription: employee.company.subscription
    };

    // Add tenant context for all database queries
    req.tenantId = employee.companyId;

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * System admin authentication middleware
 * For cross-tenant administrative operations
 */
const authenticateSystemAdmin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access token required'
      });
    }

    const token = authHeader.substring(7);
    const decoded = AuthService.verifyToken(token);

    // System admin tokens have different structure
    if (!decoded.adminId || decoded.type !== 'system_admin') {
      return res.status(401).json({
        success: false,
        message: 'System admin token required'
      });
    }

    // Verify system admin exists and is active
    const admin = await db.systemAdmin.findFirst({
      where: {
        id: decoded.adminId,
        isActive: true
      }
    });

    if (!admin) {
      return res.status(401).json({
        success: false,
        message: 'System admin not found or inactive'
      });
    }

    req.systemAdmin = {
      id: admin.id,
      username: admin.username,
      email: admin.email
    };

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Role-based authorization middleware for multi-tenant environment
 * @param {...string} allowedRoles - Roles allowed to access the resource
 */
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.employee) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    if (!allowedRoles.includes(req.employee.role)) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions',
        required: allowedRoles,
        current: req.employee.role
      });
    }

    next();
  };
};

/**
 * Permission-based authorization middleware
 * @param {string|Array} requiredPermissions - Required permission(s)
 * @param {boolean} requireAll - Whether all permissions are required (default: false)
 */
const authorizePermissions = (requiredPermissions, requireAll = false) => {
  return (req, res, next) => {
    if (!req.employee) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    const { permissions } = req.employee;

    // Admin role has all permissions
    if (req.employee.role === 'ADMIN' || permissions.all) {
      return next();
    }

    const permissionsToCheck = Array.isArray(requiredPermissions)
      ? requiredPermissions
      : [requiredPermissions];

    const hasPermissions = requireAll
      ? permissionsToCheck.every(permission => permissions[permission])
      : permissionsToCheck.some(permission => permissions[permission]);

    if (!hasPermissions) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions',
        required: permissionsToCheck,
        requireAll
      });
    }

    next();
  };
};

module.exports = {
  authenticateEmployee,
  authenticateSystemAdmin,
  authorizeRoles,
  authorizePermissions
};
