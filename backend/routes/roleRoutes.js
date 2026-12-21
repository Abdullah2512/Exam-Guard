const express = require('express');
const userController = require('../controllers/userController');
const authenticate = require('../middleware/authenticate');
const { authorize } = require('../middleware/authorize');
const { validateParams } = require('../middleware/validate');
const { ROLES } = require('../config/constants');
const { validateRoleKeyParam } = require('../utils/validators');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize(ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR), userController.listRoles);
router.get(
  '/:roleKey',
  authorize(ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR),
  validateParams(validateRoleKeyParam),
  userController.getRoleByKey
);

module.exports = router;
