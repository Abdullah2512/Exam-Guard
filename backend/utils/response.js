const sendSuccess = (res, statusCode, message, data = null, meta = undefined) => {
  const payload = {
    success: true,
    message,
    data,
  };

  if (meta !== undefined) {
    payload.meta = meta;
  }

  return res.status(statusCode).json(payload);
};

const sendError = (res, statusCode, message, errors = undefined, code = undefined) => {
  const payload = {
    success: false,
    message,
  };

  if (code) {
    payload.code = code;
  }

  if (Array.isArray(errors) && errors.length > 0) {
    payload.errors = errors;
  }

  return res.status(statusCode).json(payload);
};

module.exports = {
  sendSuccess,
  sendError,
};
