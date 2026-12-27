const express = require('express');
const router = express.Router();
const auth = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/auth');
const { dbRateLimiter } = require('../middleware/security');
const routes = require('../constants/routes');

const authLimiter = dbRateLimiter({ windowMs: 15 * 60 * 1000, max: 10, name: 'auth' });

router.post(routes.auth.register, authLimiter, auth.register);
router.post(routes.auth.login, authLimiter, auth.login);
router.post(routes.auth.login2fa, authLimiter, auth.login2FA);
router.post(routes.auth.google, authLimiter, auth.googleLogin);
router.post(routes.auth.apple, authLimiter, auth.appleLogin);
router.post(routes.auth.refresh, auth.refresh);
router.post(routes.auth.logout, auth.logout);
router.post(routes.auth.logoutAll, authenticate, auth.logoutAll);
router.get(routes.auth.me, authenticate, auth.me);
router.put(routes.auth.me, authenticate, auth.updateProfile);
router.post(routes.auth.setup2fa, authenticate, auth.setup2FA);
router.post(routes.auth.enable2fa, authenticate, auth.enable2FA);
router.post(routes.auth.disable2fa, authenticate, auth.disable2FA);
router.post(routes.auth.export, authenticate, auth.exportData);
router.post(routes.auth.delete, authenticate, auth.deleteAccount);
router.get(routes.users.list, authenticate, auth.listUsers);

module.exports = router;