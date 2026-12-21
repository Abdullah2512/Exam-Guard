const AppError = require('../utils/AppError');
const { sendError } = require('../utils/response');

const UNIQUE_CONSTRAINT_MESSAGES = {
  users_email_lower_uq: 'An account with this email address already exists',
  student_profiles_student_number_key: 'This student number is already assigned to another user',
  instructor_profiles_employee_number_key: 'This employee number is already assigned to another user',
  user_roles_pkey: 'This role is already assigned to the user',
};

const FK_CONSTRAINT_MESSAGES = {
  student_profiles_program_id_fkey: 'Referenced academic program does not exist',
  instructor_profiles_department_id_fkey: 'Referenced department does not exist',
  user_roles_role_id_fkey: 'Referenced role does not exist',
};

const mapDatabaseError = (err) => {
  switch (err.code) {
    case '23505': {
      const msg =
        UNIQUE_CONSTRAINT_MESSAGES[err.constraint] ||
        'A record with the provided unique value already exists';
      return { statusCode: 409, message: msg, code: 'CONFLICT' };
    }
    case '23503': {
      const msg =
        FK_CONSTRAINT_MESSAGES[err.constraint] ||
        'Referenced resource does not exist or cannot be modified';
      return { statusCode: 400, message: msg, code: 'REFERENCE_ERROR' };
    }
    case '23514':
      return {
        statusCode: 400,
        message: 'Input violates a data integrity constraint',
        code: 'CONSTRAINT_VIOLATION',
      };
    case '22P02':
      return {
        statusCode: 400,
        message: 'Invalid identifier or value format',
        code: 'INVALID_FORMAT',
      };
    default:
      return null;
  }
};

const notFoundHandler = (req, res, next) => {
  next(
    new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`, {
      code: 'NOT_FOUND',
    })
  );
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  // Operational AppError
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.message, err.errors, err.code);
  }

  // Malformed JSON or oversized payload from express.json()
  if (err.type === 'entity.parse.failed') {
    return sendError(res, 400, 'Invalid JSON request body', undefined, 'INVALID_JSON');
  }
  if (err.type === 'entity.too.large') {
    return sendError(res, 413, 'Request payload is too large', undefined, 'PAYLOAD_TOO_LARGE');
  }

  // JWT errors
  if (err.name === 'TokenExpiredError') {
    return sendError(res, 401, 'Authentication token has expired', undefined, 'TOKEN_EXPIRED');
  }
  if (err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError') {
    return sendError(res, 401, 'Invalid authentication token', undefined, 'INVALID_TOKEN');
  }

  // PostgreSQL errors
  if (err && typeof err.code === 'string') {
    const mapped = mapDatabaseError(err);
    if (mapped) {
      return sendError(res, mapped.statusCode, mapped.message, undefined, mapped.code);
    }
  }

  // Unexpected errors: log server-side without exposing secrets or stack traces to clients
  if (process.env.NODE_ENV !== 'test') {
    console.error('[ExamGuard Error]', err.message);
    if (process.env.NODE_ENV !== 'production' && err.stack) {
      console.error(err.stack);
    }
  }

  return sendError(res, 500, 'An unexpected server error occurred', undefined, 'INTERNAL_ERROR');
};

module.exports = {
  notFoundHandler,
  errorHandler,
};
