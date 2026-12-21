const AppError = require('../utils/AppError');

// Deny-by-default RBAC middleware: user must hold at least one allowed role.
const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user || !Array.isArray(req.user.roles)) {
    return next(new AppError(401, 'Authentication required', { code: 'AUTH_REQUIRED' }));
  }

  if (allowedRoles.length === 0) {
    return next(new AppError(403, 'Access denied', { code: 'FORBIDDEN' }));
  }

  const hasRole = req.user.roles.some((role) => allowedRoles.includes(role));
  if (!hasRole) {
    return next(
      new AppError(403, 'You do not have permission to perform this action', {
        code: 'FORBIDDEN',
      })
    );
  }

  return next();
};

// Object-level authorization: allows the owner (matching req.params[paramName])
// or a user holding one of allowedRoles.
const authorizeSelfOrRoles = (paramName = 'id', ...allowedRoles) => (req, res, next) => {
  if (!req.user || !Array.isArray(req.user.roles)) {
    return next(new AppError(401, 'Authentication required', { code: 'AUTH_REQUIRED' }));
  }

  const targetId =
    (req.validated && req.validated.params && req.validated.params[paramName]) ||
    (req.params && req.params[paramName]);

  if (targetId && req.user.id === targetId) {
    return next();
  }

  const hasRole = req.user.roles.some((role) => allowedRoles.includes(role));
  if (!hasRole) {
    return next(
      new AppError(403, 'You do not have permission to access this resource', {
        code: 'FORBIDDEN',
      })
    );
  }

  return next();
};

// Permission-based middleware using the centralized ROLE_PERMISSIONS map.
const requirePermission = (...requiredPermissions) => (req, res, next) => {
  if (!req.user || !Array.isArray(req.user.permissions)) {
    return next(new AppError(401, 'Authentication required', { code: 'AUTH_REQUIRED' }));
  }

  if (requiredPermissions.length === 0) {
    return next(new AppError(403, 'Access denied', { code: 'FORBIDDEN' }));
  }

  const hasAll = requiredPermissions.every((perm) => req.user.permissions.includes(perm));
  if (!hasAll) {
    return next(
      new AppError(403, 'You do not have permission to perform this action', {
        code: 'FORBIDDEN',
      })
    );
  }

  return next();
};

module.exports = {
  authorize,
  authorizeSelfOrRoles,
  requirePermission,
};
