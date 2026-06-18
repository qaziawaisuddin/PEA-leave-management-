// backend/src/routes/leaveRoutes.js

const express = require('express');
const { body, validationResult } = require('express-validator');
const { requireAuth, requireRole } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const {
  createLeaveRequest,
  listLeaveRequests,
  decideLeaveRequest,
  getLeaveRequest,
} = require('../controllers/leaveController');

const router = express.Router();

const validateLeaveInput = [
  body('leaveCategory').notEmpty().withMessage('Leave category is required.'),
  body('leaveStartDate').isISO8601().withMessage('Leave start date must be a valid date.'),
  body('rejoinDate').isISO8601().withMessage('Date of joining back must be a valid date.'),
  body('reason').trim().notEmpty().withMessage('Reason of absence is required.'),
];

function handleValidation(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: errors.array()[0].msg, details: errors.array() });
  }
  next();
}

router.use(requireAuth);

router.post('/', upload.array('attachments', 5), validateLeaveInput, handleValidation, createLeaveRequest);
router.get('/', listLeaveRequests);
router.get('/:id', getLeaveRequest);
router.patch('/:id/decision', requireRole('hr', 'principal', 'administrator'), decideLeaveRequest);

module.exports = router;
