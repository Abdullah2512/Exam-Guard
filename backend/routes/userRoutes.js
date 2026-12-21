const express = require('express');
const userController = require('../controllers/userController');
const authenticate = require('../middleware/authenticate');
const { authorize, authorizeSelfOrRoles } = require('../middleware/authorize');
const { validateBody, validateParams, validateQuery } = require('../middleware/validate');
const { noStore } = require('../middleware/securityHeaders');
const { ROLES } = require('../config/constants');
const {
  validateUpdateOwnProfileBody,
  validateCreateUserBody,
  validateUpdateUserBody,
  validateUpdateUserStatusBody,
  validateReplaceRolesBody,
  validateAssignRoleBody,
  validateUserIdParam,
  validateRoleKeyParam,
  validateListUsersQuery,
} = require('../utils/validators');

const router = express.Router();

router.use(authenticate, noStore);

// Self-service profile routes (must come before /:id)
router.get('/me', userController.getMyProfile);
router.patch('/me', validateBody(validateUpdateOwnProfileBody), userController.updateMyProfile);

// Admin user listing and creation
router.get(
  '/',
  authorize(ROLES.ADMINISTRATOR),
  validateQuery(validateListUsersQuery),
  userController.listUsers
);
router.post(
  '/',
  authorize(ROLES.ADMINISTRATOR),
  validateBody(validateCreateUserBody),
  userController.createUser
);

// Single user read (self or administrator)
router.get(
  '/:id',
  validateParams(validateUserIdParam),
  authorizeSelfOrRoles('id', ROLES.ADMINISTRATOR),
  userController.getUserById
);

// Admin user updates and lifecycle
router.patch(
  '/:id',
  authorize(ROLES.ADMINISTRATOR),
  validateParams(validateUserIdParam),
  validateBody(validateUpdateUserBody),
  userController.updateUser
);
router.patch(
  '/:id/status',
  authorize(ROLES.ADMINISTRATOR),
  validateParams(validateUserIdParam),
  validateBody(validateUpdateUserStatusBody),
  userController.updateUserStatus
);
router.delete(
  '/:id',
  authorize(ROLES.ADMINISTRATOR),
  validateParams(validateUserIdParam),
  userController.deactivateUser
);

// Admin role assignment management
router.put(
  '/:id/roles',
  authorize(ROLES.ADMINISTRATOR),
  validateParams(validateUserIdParam),
  validateBody(validateReplaceRolesBody),
  userController.replaceUserRoles
);
router.post(
  '/:id/roles',
  authorize(ROLES.ADMINISTRATOR),
  validateParams(validateUserIdParam),
  validateBody(validateAssignRoleBody),
  userController.assignUserRole
);
router.delete(
  '/:id/roles/:roleKey',
  authorize(ROLES.ADMINISTRATOR),
  validateParams(validateUserIdParam),
  validateParams(validateRoleKeyParam),
  userController.revokeUserRole
);

module.exports = router;
