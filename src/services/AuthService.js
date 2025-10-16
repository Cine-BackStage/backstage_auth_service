/**
 * Authentication Service
 * Handles JWT token generation, password hashing, and authentication logic
 */

const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { db } = require('../database/prisma');

class AuthService {
  /**
   * Generate JWT token for multi-tenant employee
   * @param {Object} employee - Employee object with company information
   * @returns {string} JWT token
   */
  static generateToken(employee) {
    const payload = {
      cpf: employee.cpf,
      companyId: employee.companyId,
      employeeId: employee.employeeId,
      role: employee.role,
      permissions: employee.permissions || {},
      company: {
        id: employee.companyId,
        name: employee.company?.name
      }
    };

    return jwt.sign(payload, process.env.JWT_SECRET || 'fallback-secret', {
      expiresIn: process.env.JWT_EXPIRES_IN || '8h'
    });
  }

  /**
   * Generate JWT token for system admin
   * @param {Object} admin - System admin object
   * @returns {string} JWT token
   */
  static generateSystemAdminToken(admin) {
    const payload = {
      adminId: admin.id,
      username: admin.username,
      email: admin.email,
      type: 'system_admin',
      permissions: ['all_companies', 'system_management']
    };

    return jwt.sign(payload, process.env.JWT_SECRET || 'fallback-secret', {
      expiresIn: process.env.JWT_EXPIRES_IN || '8h'
    });
  }

  /**
   * Verify and decode JWT token
   * @param {string} token - JWT token
   * @returns {Object} Decoded token payload
   */
  static verifyToken(token) {
    try {
      return jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret');
    } catch (error) {
      throw new Error('Invalid or expired token');
    }
  }

  /**
   * Hash password for storage
   * @param {string} password - Plain text password
   * @returns {string} Hashed password
   */
  static async hashPassword(password) {
    const saltRounds = 12;
    return await bcrypt.hash(password, saltRounds);
  }

  /**
   * Compare password with hash
   * @param {string} password - Plain text password
   * @param {string} hash - Hashed password
   * @returns {boolean} Password match result
   */
  static async comparePassword(password, hash) {
    return await bcrypt.compare(password, hash);
  }

  /**
   * Validate company access and subscription
   * @param {string} companyId - Company UUID
   * @returns {Object} Company with subscription info
   */
  static async validateCompanyAccess(companyId) {
    const company = await db.company.findFirst({
      where: {
        id: companyId,
        isActive: true
      },
      include: {
        subscription: true
      }
    });

    if (!company) {
      throw new Error('Company not found or inactive');
    }

    // Check subscription status
    if (company.subscription && !company.subscription.isActive) {
      throw new Error('Company subscription is inactive');
    }

    // Check subscription expiry
    if (company.subscription?.endDate && new Date() > company.subscription.endDate) {
      throw new Error('Company subscription has expired');
    }

    return company;
  }

  /**
   * Authenticate employee login
   * @param {string} companyId - Company UUID (optional)
   * @param {string} employeeId - Employee ID
   * @param {string} password - Plain text password
   * @returns {Object} Authenticated employee with token
   */
  static async authenticateEmployee(companyId, employeeId, password) {
    let employee;

    if (companyId) {
      // Search in specific company
      employee = await db.employee.findFirst({
        where: {
          companyId,
          employeeId,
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
    } else {
      // Search across all active companies
      const allCompanies = await db.company.findMany({
        where: { isActive: true },
        select: { id: true }
      });

      for (const company of allCompanies) {
        try {
          employee = await db.employee.findFirst({
            where: {
              companyId: company.id,
              employeeId,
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

          if (employee) break;
        } catch (e) {
          continue;
        }
      }
    }

    if (!employee) {
      throw new Error('Invalid credentials');
    }

    // Check company is active
    if (!employee.company.isActive) {
      throw new Error('Company account is inactive');
    }

    // Verify password
    const isValidPassword = await this.comparePassword(password, employee.passwordHash);
    if (!isValidPassword) {
      throw new Error('Invalid credentials');
    }

    // Update last login
    await db.employee.update({
      where: {
        cpf_companyId: { cpf: employee.cpf, companyId: employee.companyId }
      },
      data: { lastLogin: new Date() }
    });

    return employee;
  }

  /**
   * Authenticate system admin login
   * @param {string} username - Admin username
   * @param {string} password - Plain text password
   * @returns {Object} Authenticated admin with token
   */
  static async authenticateSystemAdmin(username, password) {
    const admin = await db.systemAdmin.findFirst({
      where: {
        username,
        isActive: true
      }
    });

    if (!admin) {
      throw new Error('Invalid credentials');
    }

    // Verify password
    const isValidPassword = await this.comparePassword(password, admin.passwordHash);
    if (!isValidPassword) {
      throw new Error('Invalid credentials');
    }

    // Update last login
    await db.systemAdmin.update({
      where: { id: admin.id },
      data: { lastLogin: new Date() }
    });

    return admin;
  }

  /**
   * Refresh JWT token
   * @param {string} token - Current JWT token
   * @returns {string} New JWT token
   */
  static refreshToken(token) {
    try {
      const decoded = this.verifyToken(token);

      // Generate new token with same payload
      if (decoded.type === 'system_admin') {
        return jwt.sign(
          {
            adminId: decoded.adminId,
            username: decoded.username,
            email: decoded.email,
            type: decoded.type,
            permissions: decoded.permissions
          },
          process.env.JWT_SECRET || 'fallback-secret',
          { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
        );
      } else {
        return jwt.sign(
          {
            cpf: decoded.cpf,
            companyId: decoded.companyId,
            employeeId: decoded.employeeId,
            role: decoded.role,
            permissions: decoded.permissions,
            company: decoded.company
          },
          process.env.JWT_SECRET || 'fallback-secret',
          { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
        );
      }
    } catch (error) {
      throw new Error('Invalid or expired token');
    }
  }
}

module.exports = AuthService;
