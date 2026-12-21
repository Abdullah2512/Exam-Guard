const authService = require('../services/authService');
const { sendSuccess } = require('../utils/response');

const getRequestContext = (req) => ({
  ipAddress: req.ip || null,
  userAgent: req.get('user-agent') || null,
});

const register = async (req, res, next) => {
  try {
    const result = await authService.register(req.validated.body, getRequestContext(req));
    return sendSuccess(res, 201, 'Registration successful', result);
  } catch (error) {
    return next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const result = await authService.login(req.validated.body, getRequestContext(req));
    return sendSuccess(res, 200, 'Login successful', result);
  } catch (error) {
    return next(error);
  }
};

const logout = async (req, res, next) => {
  try {
    const result = await authService.logout(req.user.id, getRequestContext(req));
    return sendSuccess(
      res,
      200,
      'Logout recorded successfully. Please discard your access token on the client.',
      result
    );
  } catch (error) {
    return next(error);
  }
};

const me = async (req, res, next) => {
  try {
    const user = await authService.getCurrentUser(req.user.id);
    return sendSuccess(res, 200, 'Authenticated user retrieved successfully', user);
  } catch (error) {
    return next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const result = await authService.changePassword(
      req.user.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Password changed successfully', result);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  register,
  login,
  logout,
  me,
  changePassword,
};
