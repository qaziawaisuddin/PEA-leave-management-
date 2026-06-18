// backend/src/controllers/leaveController.js

const pool = require('../config/db');
const { evaluateLeaveRequest } = require('../utils/leaveRules');
const { generateLeavePdf } = require('../services/pdfService');
const { sendLeaveRequestEmail, sendDecisionEmail } = require('../services/emailService');
const { recordAudit } = require('../utils/auditLog');
const fs = require('fs');
const path = require('path');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function getStaffHistory(staffId, leaveStartDate) {
  const year = new Date(leaveStartDate).getFullYear();
  const month = new Date(leaveStartDate).getMonth();

  const casualResult = await pool.query(
    `SELECT COALESCE(SUM(number_of_days), 0) AS total
     FROM leave_requests
     WHERE staff_id = $1 AND leave_category = 'Casual Leave'
       AND status != 'rejected'
       AND EXTRACT(YEAR FROM leave_start_date) = $2`,
    [staffId, year]
  );

  const shortResult = await pool.query(
    `SELECT COUNT(*) AS total
     FROM leave_requests
     WHERE staff_id = $1 AND leave_category = 'Short Leave'
       AND status != 'rejected'
       AND EXTRACT(YEAR FROM leave_start_date) = $2
       AND EXTRACT(MONTH FROM leave_start_date) = $3`,
    [staffId, year, month + 1]
  );

  return {
    casualDaysUsedThisYear: Number(casualResult.rows[0].total),
    shortLeavesThisMonth: Number(shortResult.rows[0].total),
  };
}

// ---------------------------------------------------------------------------
// POST /api/leave-requests   (teacher submits a new request)
// ---------------------------------------------------------------------------
async function createLeaveRequest(req, res, next) {
  try {
    const user = req.user; // set by requireAuth — staff can only submit for themselves
    const {
      leaveCategory,
      leaveStartDate,
      rejoinDate,
      reason,
      payStatusRequested, // 'paid' | 'unpaid' — may be overridden by rules
    } = req.body;

    if (!leaveCategory || !leaveStartDate || !rejoinDate || !reason) {
      return res.status(400).json({ error: 'Leave category, dates, and reason are all required.' });
    }

    const dateOfRequest = new Date().toISOString().slice(0, 10);
    const history = await getStaffHistory(user.id, leaveStartDate);
    const certificateProvided = Boolean(req.files && req.files.length);

    const evaluation = evaluateLeaveRequest({
      leaveCategory,
      leaveStartDate,
      rejoinDate,
      dateOfRequest,
      isProbation: user.isProbation,
      certificateProvided,
      history,
    });

    // A blocking flag (e.g. missing mandatory certificate) stops submission outright.
    const blockingFlag = evaluation.flags.find((f) => f.severity === 'blocking');
    if (blockingFlag) {
      return res.status(422).json({ error: blockingFlag.message, flags: evaluation.flags });
    }

    const payStatus = evaluation.payStatusOverride || payStatusRequested || 'paid';

    const insertResult = await pool.query(
      `INSERT INTO leave_requests
        (staff_id, staff_name, employee_id, official_email, department, leave_category,
         date_of_request, leave_start_date, rejoin_date, number_of_days, pay_status, reason,
         flagged_rules, requires_certificate, certificate_provided)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       RETURNING *`,
      [
        user.id, user.fullName, user.employeeId, user.email, user.department, leaveCategory,
        dateOfRequest, leaveStartDate, rejoinDate, evaluation.numberOfDays, payStatus, reason,
        JSON.stringify(evaluation.flags), evaluation.requiresCertificate, certificateProvided,
      ]
    );
    const leaveRequest = insertResult.rows[0];

    // Persist any uploaded attachments and link them to this request.
    const attachmentRows = [];
    if (req.files && req.files.length) {
      for (const file of req.files) {
        const { rows } = await pool.query(
          `INSERT INTO leave_attachments (leave_request_id, original_filename, stored_filename, mime_type, size_bytes)
           VALUES ($1,$2,$3,$4,$5) RETURNING *`,
          [leaveRequest.id, file.originalname, file.filename, file.mimetype, file.size]
        );
        attachmentRows.push({ ...rows[0], full_path: file.path });
      }
    }

    // Generate the official PDF copy and store its path on the record.
    const pdfBuffer = await generateLeavePdf(leaveRequest);
    const pdfDir = path.join(__dirname, '..', 'uploads', 'pdf');
    fs.mkdirSync(pdfDir, { recursive: true });
    const pdfPath = path.join(pdfDir, `${leaveRequest.id}.pdf`);
    fs.writeFileSync(pdfPath, pdfBuffer);
    await pool.query('UPDATE leave_requests SET pdf_path = $1 WHERE id = $2', [pdfPath, leaveRequest.id]);

    // Fire off the notification email. Failure to email should not lose the
    // already-saved leave request — log it and let HR see it in the dashboard regardless.
    try {
      await sendLeaveRequestEmail({ leaveRequest, pdfBuffer, supportingAttachments: attachmentRows });
    } catch (emailErr) {
      console.error('Leave request saved, but email notification failed:', emailErr);
    }

    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'LEAVE_REQUEST_CREATED',
      entityType: 'leave_requests',
      entityId: leaveRequest.id,
      metadata: { leaveCategory, flags: evaluation.flags },
      ipAddress: req.ip,
    });

    res.status(201).json({ leaveRequest, flags: evaluation.flags });
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// GET /api/leave-requests   (role-aware listing)
// ---------------------------------------------------------------------------
async function listLeaveRequests(req, res, next) {
  try {
    const user = req.user;
    const { status } = req.query;

    let query = 'SELECT * FROM leave_requests';
    const params = [];

    if (user.role === 'teacher') {
      params.push(user.id);
      query += ` WHERE staff_id = $${params.length}`;
    } else if (status) {
      params.push(status);
      query += ` WHERE status = $${params.length}`;
    }

    query += ' ORDER BY created_at DESC';

    const { rows } = await pool.query(query, params);
    res.json({ leaveRequests: rows });
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// PATCH /api/leave-requests/:id/decision   (HR / Principal approve or reject)
// ---------------------------------------------------------------------------
async function decideLeaveRequest(req, res, next) {
  try {
    const { id } = req.params;
    const { decision, hrComments, principalComments } = req.body; // decision: 'approved' | 'rejected'

    if (!['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({ error: "Decision must be 'approved' or 'rejected'." });
    }

    const { rows } = await pool.query(
      `UPDATE leave_requests
       SET status = $1, hr_comments = $2, principal_comments = $3, decided_by = $4, decided_at = now()
       WHERE id = $5
       RETURNING *`,
      [decision, hrComments || null, principalComments || null, req.user.id, id]
    );

    if (!rows.length) {
      return res.status(404).json({ error: 'Leave request not found.' });
    }
    const leaveRequest = rows[0];

    try {
      await sendDecisionEmail({ leaveRequest });
    } catch (emailErr) {
      console.error('Decision saved, but notification email failed:', emailErr);
    }

    await recordAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: decision === 'approved' ? 'LEAVE_APPROVED' : 'LEAVE_REJECTED',
      entityType: 'leave_requests',
      entityId: leaveRequest.id,
      ipAddress: req.ip,
    });

    res.json({ leaveRequest });
  } catch (err) {
    next(err);
  }
}

async function getLeaveRequest(req, res, next) {
  try {
    const { rows } = await pool.query('SELECT * FROM leave_requests WHERE id = $1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Leave request not found.' });

    const request = rows[0];
    // Teachers may only view their own requests.
    if (req.user.role === 'teacher' && request.staff_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only view your own leave requests.' });
    }
    res.json({ leaveRequest: request });
  } catch (err) {
    next(err);
  }
}

module.exports = { createLeaveRequest, listLeaveRequests, decideLeaveRequest, getLeaveRequest };
