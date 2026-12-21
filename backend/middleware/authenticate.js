const AppError = require('../utils/AppError');
const { verifyAccessToken } = require('../utils/jwt');
const { getPermissionsForRoles } = require('../config/constants');
const userModel = require('../models/userModel');

const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') {
    return null;
  }

  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer' || !parts[1]) {
    return null;
  }

  return parts[1];
};

const authenticate = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new AppError(401, 'Authentication token is required', {
        code: 'AUTH_REQUIRED',
      });
    }

    const payload = verifyAccessToken(token);
    const user = await userModel.findUserAuthContextById(payload.sub);

    if (!user) {
      throw new AppError(401, 'Invalid authentication token', {
        code: 'INVALID_TOKEN',
      });
    }

    if (user.accountStatus === 'locked') {
      throw new AppError(403, 'Account is locked. Please contact an administrator', {
        code: 'ACCOUNT_LOCKED',
      });
    }

    if (user.accountStatus === 'inactive') {
      throw new AppError(403, 'Account is inactive. Please contact an administrator', {
        code: 'ACCOUNT_INACTIVE',
      });
    }

    if (user.accountStatus !== 'active') {
      throw new AppError(403, 'Account is not active yet', {
        code: 'ACCOUNT_NOT_ACTIVE',
      });
    }

    req.user = {
      id: user.id,
      email: user.email,
      givenName: user.givenName,
      familyName: user.familyName,
      accountStatus: user.accountStatus,
      roles: user.roles,
      permissions: getPermissionsForRoles(user.roles),
    };

    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = authenticate;
