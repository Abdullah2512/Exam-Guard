const jwt = require('jsonwebtoken');
const AppError = require('./AppError');
const { SECURITY } = require('../config/constants');

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || typeof secret !== 'string' || secret.trim().length === 0) {
    throw new AppError(500, 'Authentication service is not configured properly', {
      code: 'JWT_SECRET_MISSING',
    });
  }
  return secret;
};

const getJwtExpiresIn = () => {
  const value = process.env.JWT_EXPIRES_IN;
  if (typeof value === 'string' && value.trim().length > 0) {
    return value.trim();
  }
  return SECURITY.DEFAULT_JWT_EXPIRES_IN;
};

const signAccessToken = (user) => {
  const secret = getJwtSecret();
  const expiresIn = getJwtExpiresIn();

  const payload = {
    sub: user.id,
    email: user.email,
    roles: Array.isArray(user.roles) ? user.roles : [],
    typ: 'access',
  };

  const token = jwt.sign(payload, secret, {
    algorithm: SECURITY.JWT_ALGORITHM,
    expiresIn,
  });

  const decoded = jwt.decode(token);
  const expiresAt = decoded && decoded.exp ? new Date(decoded.exp * 1000).toISOString() : null;

  return {
    accessToken: token,
    tokenType: 'Bearer',
    expiresIn,
    expiresAt,
  };
};

const verifyAccessToken = (token) => {
  const secret = getJwtSecret();
  const payload = jwt.verify(token, secret, {
    algorithms: [SECURITY.JWT_ALGORITHM],
  });

  if (!payload || typeof payload !== 'object' || !payload.sub || payload.typ !== 'access') {
    throw new AppError(401, 'Invalid authentication token', { code: 'INVALID_TOKEN' });
  }

  return payload;
};

module.exports = {
  signAccessToken,
  verifyAccessToken,
};
