const AppError = require('../utils/AppError');

const ensureValidatedContainer = (req) => {
  if (!req.validated) {
    req.validated = {};
  }
};

const validateBody = (validatorFn) => (req, res, next) => {
  const { errors, value } = validatorFn(req.body);
  if (errors && errors.length > 0) {
    return next(
      new AppError(400, 'Validation failed', {
        code: 'VALIDATION_ERROR',
        errors,
      })
    );
  }
  ensureValidatedContainer(req);
  req.validated.body = value;
  return next();
};

const validateParams = (validatorFn) => (req, res, next) => {
  const { errors, value } = validatorFn(req.params);
  if (errors && errors.length > 0) {
    return next(
      new AppError(400, 'Validation failed', {
        code: 'VALIDATION_ERROR',
        errors,
      })
    );
  }
  ensureValidatedContainer(req);
  req.validated.params = {
    ...(req.validated.params || {}),
    ...value,
  };
  return next();
};

const validateQuery = (validatorFn) => (req, res, next) => {
  const { errors, value } = validatorFn(req.query);
  if (errors && errors.length > 0) {
    return next(
      new AppError(400, 'Validation failed', {
        code: 'VALIDATION_ERROR',
        errors,
      })
    );
  }
  ensureValidatedContainer(req);
  req.validated.query = value;
  return next();
};

module.exports = {
  validateBody,
  validateParams,
  validateQuery,
};
