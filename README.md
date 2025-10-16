# Backstage Authentication Service

A standalone authentication microservice for the Backstage Cinema Management System. Provides secure multi-tenant JWT-based authentication for employees and system administrators.

## Features

- **Multi-tenant Authentication**: Support for multiple cinema companies with complete data isolation
- **JWT Token Management**: Secure token generation, validation, and refresh
- **Role-based Access Control (RBAC)**: Support for different employee roles (CASHIER, MANAGER, ADMIN, MAINTENANCE, SECURITY)
- **Permission-based Authorization**: Fine-grained permission control
- **System Admin Access**: Cross-tenant administrative operations
- **Subscription Validation**: Automatic company subscription status checking
- **Rate Limiting**: Protection against brute force attacks
- **Security Best Practices**: Helmet, CORS, bcrypt password hashing

## Architecture

This microservice is designed to be deployed separately from the main Backstage backend, enabling:
- Independent scaling of authentication operations
- Centralized authentication logic
- Easier security auditing and compliance
- Microservice architecture benefits

## Tech Stack

- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Database**: PostgreSQL via Prisma ORM
- **Authentication**: JWT (jsonwebtoken)
- **Password Hashing**: bcryptjs
- **Validation**: Joi
- **Security**: Helmet, CORS, express-rate-limit

## Installation

### Prerequisites

- Node.js 18.x or higher
- npm 9.x or higher
- PostgreSQL database (shared with main backend)
- Access to the Backstage database

### Setup

1. Clone the repository:
```bash
git clone https://github.com/Cine-BackStage/backstage_auth_service.git
cd backstage_auth_service
```

2. Install dependencies:
```bash
npm install
```

3. Configure environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. Generate Prisma client:
```bash
npm run build
```

5. Push Prisma schema to database (if needed):
```bash
npm run db:push
```

6. Start the service:
```bash
# Development
npm run dev

# Production
npm start
```

## Environment Variables

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `NODE_ENV` | Environment (development/production) | development | No |
| `PORT` | Server port | 3001 | No |
| `DATABASE_URL` | PostgreSQL connection string | - | Yes |
| `JWT_SECRET` | Secret key for JWT signing | - | Yes |
| `JWT_EXPIRES_IN` | Token expiration time | 8h | No |
| `CORS_ORIGIN` | Allowed CORS origins | * | No |

### Example .env

```env
NODE_ENV=production
PORT=3001
DATABASE_URL=postgresql://user:password@localhost:5432/backstage_cinema
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=8h
CORS_ORIGIN=https://your-frontend-domain.com
```

## API Endpoints

### Health Check

```http
GET /health
```

Returns service health status.

**Response:**
```json
{
  "success": true,
  "message": "Backstage Authentication Service is running",
  "version": "1.0.0",
  "timestamp": "2025-10-16T12:00:00.000Z"
}
```

### Employee Authentication

#### Login

```http
POST /api/auth/login
```

Authenticate an employee and receive a JWT token.

**Request Body:**
```json
{
  "companyId": "uuid-of-company",  // Optional - will search all companies if omitted
  "employeeId": "EMP001",
  "password": "employee-password"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "employee": {
      "cpf": "12345678901",
      "companyId": "uuid-of-company",
      "employeeId": "EMP001",
      "role": "CASHIER",
      "fullName": "John Doe",
      "email": "john.doe@example.com",
      "permissions": {},
      "company": {
        "id": "uuid-of-company",
        "name": "Cinema XYZ",
        "tradeName": "XYZ Movies"
      },
      "lastLogin": "2025-10-16T12:00:00.000Z"
    }
  }
}
```

#### Refresh Token

```http
POST /api/auth/refresh
Authorization: Bearer <current-token>
```

Refresh an existing JWT token.

**Response:**
```json
{
  "success": true,
  "message": "Token refreshed successfully",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

#### Logout

```http
POST /api/auth/logout
```

Logout endpoint (client-side token removal).

**Response:**
```json
{
  "success": true,
  "message": "Logout successful. Please remove the token from client storage."
}
```

#### Validate Token

```http
POST /api/auth/validate
```

Validate a JWT token.

**Request Body:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response:**
```json
{
  "success": true,
  "message": "Token is valid",
  "data": {
    "valid": true,
    "payload": {
      "cpf": "12345678901",
      "companyId": "uuid-of-company",
      "employeeId": "EMP001",
      "role": "CASHIER",
      "permissions": {},
      "company": {
        "id": "uuid-of-company",
        "name": "Cinema XYZ"
      },
      "iat": 1697456789,
      "exp": 1697485589
    }
  }
}
```

#### Get Current User

```http
GET /api/auth/me
Authorization: Bearer <token>
```

Get information about the currently authenticated user.

**Response:**
```json
{
  "success": true,
  "data": {
    "type": "employee",
    "user": {
      "cpf": "12345678901",
      "companyId": "uuid-of-company",
      "employeeId": "EMP001",
      "role": "CASHIER",
      "permissions": {},
      "fullName": "John Doe",
      "email": "john.doe@example.com",
      "isActive": true
    },
    "company": {
      "id": "uuid-of-company",
      "name": "Cinema XYZ",
      "cnpj": "12.345.678/0001-90",
      "isActive": true,
      "subscription": {
        "plan": "PREMIUM",
        "isActive": true,
        "maxEmployees": 50,
        "maxRooms": 10
      }
    }
  }
}
```

### System Admin Authentication

#### Admin Login

```http
POST /api/auth/system-admin/login
```

Authenticate a system administrator.

**Request Body:**
```json
{
  "username": "sysadmin",
  "password": "admin-password"
}
```

**Response:**
```json
{
  "success": true,
  "message": "System admin login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "admin": {
      "id": "uuid-of-admin",
      "username": "sysadmin",
      "email": "admin@cinema-system.com",
      "lastLogin": "2025-10-16T12:00:00.000Z"
    }
  }
}
```

#### Get Current Admin

```http
GET /api/auth/system-admin/me
Authorization: Bearer <admin-token>
```

Get information about the currently authenticated system admin.

**Response:**
```json
{
  "success": true,
  "data": {
    "type": "system_admin",
    "admin": {
      "id": "uuid-of-admin",
      "username": "sysadmin",
      "email": "admin@cinema-system.com"
    }
  }
}
```

## Multi-Tenant Authentication Flow

### Employee Login Flow

1. **Employee provides credentials**: `companyId` (optional), `employeeId`, and `password`
2. **Service validates credentials**:
   - If `companyId` provided, search only in that company
   - If no `companyId`, search across all active companies
3. **Company validation**: Check if company is active
4. **Subscription validation**: Verify company subscription status
5. **Password verification**: Compare provided password with stored hash
6. **Token generation**: Create JWT with employee and company context
7. **Update last login**: Record login timestamp
8. **Return token**: Send token and employee details to client

### Token Structure

#### Employee Token Payload
```json
{
  "cpf": "12345678901",
  "companyId": "uuid-of-company",
  "employeeId": "EMP001",
  "role": "CASHIER",
  "permissions": {},
  "company": {
    "id": "uuid-of-company",
    "name": "Cinema XYZ"
  },
  "iat": 1697456789,
  "exp": 1697485589
}
```

#### System Admin Token Payload
```json
{
  "adminId": "uuid-of-admin",
  "username": "sysadmin",
  "email": "admin@cinema-system.com",
  "type": "system_admin",
  "permissions": ["all_companies", "system_management"],
  "iat": 1697456789,
  "exp": 1697485589
}
```

## Security Features

### Password Security
- Passwords hashed with bcrypt (12 salt rounds)
- No plain text passwords stored or transmitted
- Secure password comparison

### Token Security
- JWT signed with secret key
- Configurable expiration time
- Token refresh capability
- Token validation endpoint

### Rate Limiting
- General API: 100 requests per 15 minutes per IP
- Authentication endpoints: 10 attempts per 15 minutes per IP
- Protection against brute force attacks

### Request Security
- Helmet middleware for HTTP headers
- CORS configuration
- Input validation with Joi
- SQL injection protection via Prisma ORM

### Multi-tenant Security
- Strict company-level data isolation
- Subscription validation on every request
- Company status checking
- Employee status verification

## Database Schema

The service uses the following database tables:

### Company
- Primary tenant identifier
- Company information and status
- Links to subscription

### CompanySubscription
- Subscription plan details
- Employee and room limits
- Subscription status and dates

### Person
- Personal information (CPF, name, email, phone)
- Shared across employees and customers

### Employee
- Company-scoped employee records
- Role and permissions
- Password hash
- Multi-tenant composite key: `(cpf, companyId)`

### SystemAdmin
- Cross-tenant administrators
- System-wide access
- Separate from company employees

## Docker Deployment

### Build Image

```bash
docker build -t backstage-auth-service .
```

### Run Container

```bash
docker run -d \
  -p 3001:3001 \
  -e DATABASE_URL="postgresql://user:pass@host:5432/db" \
  -e JWT_SECRET="your-secret-key" \
  --name auth-service \
  backstage-auth-service
```

### Docker Compose

```yaml
version: '3.8'

services:
  auth-service:
    build: .
    ports:
      - "3001:3001"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=postgresql://user:pass@db:5432/backstage
      - JWT_SECRET=${JWT_SECRET}
      - JWT_EXPIRES_IN=8h
    depends_on:
      - db
    restart: unless-stopped
```

## Development

### Running Tests

```bash
npm test
```

### Linting

```bash
npm run lint
```

### Database Management

```bash
# Open Prisma Studio
npm run db:studio

# Push schema changes
npm run db:push

# Create migration
npm run db:migrate
```

## Integration with Backstage Backend

The authentication service is designed to work alongside the main Backstage backend:

1. **Shared Database**: Both services connect to the same PostgreSQL database
2. **Token Validation**: Other services can validate tokens using the same JWT secret
3. **Microservice Communication**: Services communicate via HTTP/REST
4. **Consistent Data Model**: Prisma schema matches the main backend

### Example Integration

```javascript
// In other microservices
const jwt = require('jsonwebtoken');

function validateToken(token) {
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    throw new Error('Invalid token');
  }
}
```

## Monitoring and Logging

- Health check endpoint for monitoring: `/health`
- Morgan logging in development mode
- Combined logging in production
- Error logging to console
- Request/response logging

## Troubleshooting

### Common Issues

**Issue**: "Company not found or inactive"
- **Solution**: Verify company exists and `isActive` is true in database

**Issue**: "Company subscription is inactive"
- **Solution**: Check subscription status in `CompanySubscription` table

**Issue**: "Invalid credentials"
- **Solution**: Verify employeeId and password are correct

**Issue**: "Token expired"
- **Solution**: Use refresh token endpoint to get new token

### Debug Mode

Run with debug logging:
```bash
NODE_ENV=development npm run dev
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues, questions, or contributions:
- GitHub Issues: https://github.com/Cine-BackStage/backstage_auth_service/issues
- Documentation: This README
- Main Backend: https://github.com/Cine-BackStage/backstage_backend

## Version History

### v1.0.0 (2025-10-16)
- Initial release
- Multi-tenant employee authentication
- System admin authentication
- JWT token management
- Role and permission-based authorization
- Subscription validation
- Rate limiting and security features
