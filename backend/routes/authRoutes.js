const express = require('express');
const authController = require('../controllers/authController');
const authenticate = require('../middleware/authenticate');
const { validateBody } = require('../middleware/validate');
const { createRateLimiter } = require('../middleware/rateLimit');
const { noStore } = require('../middleware/securityHeaders');
const {
  validateRegisterBody,
  validateLoginBody,
  validateChangePasswordBody,
} = require('../utils/validators');

const router = express.Router();

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many authentication attempts. Please try again later.',
});

router.use(noStore);

router.post('/register', authLimiter, validateBody(validateRegisterBody), authController.register);
router.post('/login', authLimiter, validateBody(validateLoginBody), authController.login);

router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.me);
router.patch(
  '/change-password',
  authenticate,
  authLimiter,
  validateBody(validateChangePasswordBody),
  authController.changePassword
);

module.exports = router;
