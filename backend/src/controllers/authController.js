// backend/src/controllers/authController.js

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { recordAudit } = require('../utils/auditLog');

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const { rows } = await pool.query(
      'SELECT * FROM users WHERE official_email = $1 AND is_active = TRUE',
      [email.toLowerCase().trim()]
    );
    const user = rows[0];

    // Deliberately generic message — never reveal whether the email exists.
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = jwt.sign(
      {
        id: user.id,
        role: user.role,
        employeeId: user.employee_id,
        fullName: user.full_name,
        email: user.official_email,
        department: user.department,
        isProbation: user.is_probation,
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'LOGIN',
      entityType: 'users',
      entityId: user.id,
      ipAddress: req.ip,
    });

    res.json({
      token,
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.official_email,
        role: user.role,
        department: user.department,
        employeeId: user.employee_id,
        isProbation: user.is_probation,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function me(req, res) {
  res.json({ user: req.user });
}

// Administrator-only: schools control who gets an account — there is no public sign-up.
async function createStaffAccount(req, res, next) {
  try {
    const { employeeId, fullName, officialEmail, temporaryPassword, role, department, isProbation } = req.body;

    if (!employeeId || !fullName || !officialEmail || !temporaryPassword || !role || !department) {
      return res.status(400).json({ error: 'All fields are required to create a staff account.' });
    }

    const passwordHash = await bcrypt.hash(temporaryPassword, 10);

    const { rows } = await pool.query(
      `INSERT INTO users (employee_id, full_name, official_email, password_hash, role, department, is_probation)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, employee_id, full_name, official_email, role, department, is_probation`,
      [employeeId, fullName, officialEmail.toLowerCase().trim(), passwordHash, role, department, !!isProbation]
    );

    await recordAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'STAFF_ACCOUNT_CREATED',
      entityType: 'users',
      entityId: rows[0].id,
      ipAddress: req.ip,
    });

    res.status(201).json({ user: rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'An account with that employee ID or email already exists.' });
    }
    next(err);
  }
}

module.exports = { login, me, createStaffAccount };
