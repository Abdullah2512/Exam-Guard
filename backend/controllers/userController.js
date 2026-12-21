const userService = require('../services/userService');
const { sendSuccess } = require('../utils/response');

const getRequestContext = (req) => ({
  ipAddress: req.ip || null,
  userAgent: req.get('user-agent') || null,
});

const listRoles = async (req, res, next) => {
  try {
    const roles = await userService.listRoles();
    return sendSuccess(res, 200, 'Roles retrieved successfully', roles);
  } catch (error) {
    return next(error);
  }
};

const getRoleByKey = async (req, res, next) => {
  try {
    const role = await userService.getRoleByKey(req.validated.params.roleKey);
    return sendSuccess(res, 200, 'Role retrieved successfully', role);
  } catch (error) {
    return next(error);
  }
};

const getMyProfile = async (req, res, next) => {
  try {
    const user = await userService.getUserById(req.user.id);
    return sendSuccess(res, 200, 'Profile retrieved successfully', user);
  } catch (error) {
    return next(error);
  }
};

const updateMyProfile = async (req, res, next) => {
  try {
    const user = await userService.updateOwnProfile(
      req.user.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Profile updated successfully', user);
  } catch (error) {
    return next(error);
  }
};

const listUsers = async (req, res, next) => {
  try {
    const { items, meta } = await userService.listUsers(req.validated.query);
    return sendSuccess(res, 200, 'Users retrieved successfully', items, meta);
  } catch (error) {
    return next(error);
  }
};

const getUserById = async (req, res, next) => {
  try {
    const user = await userService.getUserById(req.validated.params.id);
    return sendSuccess(res, 200, 'User retrieved successfully', user);
  } catch (error) {
    return next(error);
  }
};

const createUser = async (req, res, next) => {
  try {
    const user = await userService.createUser(
      req.user.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 201, 'User created successfully', user);
  } catch (error) {
    return next(error);
  }
};

const updateUser = async (req, res, next) => {
  try {
    const user = await userService.updateUser(
      req.user.id,
      req.validated.params.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'User updated successfully', user);
  } catch (error) {
    return next(error);
  }
};

const updateUserStatus = async (req, res, next) => {
  try {
    const user = await userService.updateUserStatus(
      req.user.id,
      req.validated.params.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'User account status updated successfully', user);
  } catch (error) {
    return next(error);
  }
};

const replaceUserRoles = async (req, res, next) => {
  try {
    const user = await userService.replaceUserRoles(
      req.user.id,
      req.validated.params.id,
      req.validated.body.roles,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'User roles updated successfully', user);
  } catch (error) {
    return next(error);
  }
};

const assignUserRole = async (req, res, next) => {
  try {
    const user = await userService.assignUserRole(
      req.user.id,
      req.validated.params.id,
      req.validated.body.roleKey,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Role assigned to user successfully', user);
  } catch (error) {
    return next(error);
  }
};

const revokeUserRole = async (req, res, next) => {
  try {
    const user = await userService.revokeUserRole(
      req.user.id,
      req.validated.params.id,
      req.validated.params.roleKey,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Role revoked from user successfully', user);
  } catch (error) {
    return next(error);
  }
};

const deactivateUser = async (req, res, next) => {
  try {
    const user = await userService.deactivateUser(
      req.user.id,
      req.validated.params.id,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'User deactivated successfully', user);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  listRoles,
  getRoleByKey,
  getMyProfile,
  updateMyProfile,
  listUsers,
  getUserById,
  createUser,
  updateUser,
  updateUserStatus,
  replaceUserRoles,
  assignUserRole,
  revokeUserRole,
  deactivateUser,
};
