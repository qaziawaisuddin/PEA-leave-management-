// backend/src/routes/dashboardRoutes.js

const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { getDashboardStats } = require('../controllers/dashboardController');

const router = express.Router();

router.get('/', requireAuth, requireRole('hr', 'principal', 'administrator'), getDashboardStats);

module.exports = router;
