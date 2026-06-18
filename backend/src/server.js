// backend/src/server.js

require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');

const authRoutes = require('./routes/authRoutes');
const leaveRoutes = require('./routes/leaveRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// --- Security & platform middleware ----------------------------------------
app.use(helmet()); // sensible security headers (HSTS, no-sniff, etc.)
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));

// Basic request log — replace with a structured logger (pino/winston) in production.
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

// --- Routes ------------------------------------------------------------------
app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'pea-leave-management-api' }));
app.use('/api/auth', authRoutes);
app.use('/api/leave-requests', leaveRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use((req, res) => res.status(404).json({ error: 'Route not found.' }));
app.use(errorHandler);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`PEA Leave Management API listening on port ${PORT}`);
});
