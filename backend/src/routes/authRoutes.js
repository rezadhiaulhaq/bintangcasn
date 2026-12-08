const express = require('express');
const rateLimit = require('express-rate-limit');
const authController = require('../controllers/authController');
const { authenticate } = require('../middlewares/auth');
const { validateBody } = require('../middlewares/validate');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, message: 'Terlalu banyak percobaan login. Coba lagi dalam 15 menit.' },
});

const authActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: { success: false, message: 'Terlalu banyak permintaan. Silakan coba lagi dalam 15 menit.' },
});

router.post('/register', authActionLimiter, validateBody(authController.registerSchema), authController.register);
router.post('/send-register-otp', authActionLimiter, validateBody(authController.sendRegisterOtpSchema), authController.sendRegisterOtp);
router.post('/register-and-buy', authActionLimiter, validateBody(authController.registerAndBuySchema), authController.registerAndBuy);
router.get('/verify-email', authController.verifyEmail);
router.post('/verify-email', authController.verifyEmail);
router.post('/resend-verification', authActionLimiter, authController.resendVerification);
router.post('/login', loginLimiter, validateBody(authController.loginSchema), authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authenticate, authController.logout);
router.post('/forgot-password', authActionLimiter, authController.forgotPassword);
router.post('/reset-password', authController.resetPassword);
router.get('/me', authenticate, authController.me);
router.put('/profile', authenticate, validateBody(authController.updateProfileSchema), authController.updateProfile);
router.put('/change-password', authenticate, validateBody(authController.changePasswordSchema), authController.changePassword);

module.exports = router;
