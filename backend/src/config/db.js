// backend/src/config/db.js
// Single shared PostgreSQL connection pool used by every controller.

const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl:
    process.env.DATABASE_SSL === 'true'
      ? { rejectUnauthorized: false } // managed providers (Supabase/Neon/Railway) terminate TLS upstream
      : false,
  max: 10,
  idleTimeoutMillis: 30000,
});

pool.on('error', (err) => {
  // A background, idle client failing should not crash the whole API process.
  console.error('Unexpected PostgreSQL pool error:', err);
});

module.exports = pool;
