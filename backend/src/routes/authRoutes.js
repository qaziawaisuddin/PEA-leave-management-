// backend/src/routes/authRoutes.js

const express = require('express');
const rateLimit = require('express-rate-limit');
const { login, me, createStaffAccount } = require('../controllers/authController');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Slow down brute-force login attempts.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please try again in 15 minutes.' },
});

router.post('/login', loginLimiter, login);
router.get('/me', requireAuth, me);
router.post('/staff', requireAuth, requireRole('administrator'), createStaffAccount);

module.exports = router;
