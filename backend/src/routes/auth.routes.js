const express = require('express');
const authController = require('../controllers/auth.controller');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const {
  registerSchema,
  loginSchema,
  claimSuperAdminSchema,
  updatePreferencesSchema,
} = require('../validators/auth.validator');

const router = express.Router();

router.post('/register', validate(registerSchema), authController.register);
router.post('/login', validate(loginSchema), authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);
router.get('/me', authenticate, authController.me);
router.patch(
  '/preferences',
  authenticate,
  validate(updatePreferencesSchema),
  authController.updatePreferences
);

router.get('/super-admin/status', authController.superAdminStatus);
router.post('/super-admin/claim', validate(claimSuperAdminSchema), authController.claimSuperAdmin);

module.exports = router;
