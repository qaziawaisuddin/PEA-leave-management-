// backend/database/migrate.js
//
// Applies schema.sql using the same `pg` driver the app already depends on,
// instead of shelling out to the `psql` CLI. This means migrations work on
// any host (Render, Railway, a bare VPS, your laptop) without needing the
// PostgreSQL client tools installed separately — only Node + `pg`, which is
// already in package.json.
//
// Usage: node database/migrate.js   (or: npm run migrate)

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

async function run() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set. Add it to your .env file or host environment variables.');
    process.exit(1);
  }

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
  });

  const sqlPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  const client = await pool.connect();
  try {
    console.log('Applying database/schema.sql ...');
    await client.query(sql);
    console.log('Schema applied successfully.');
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

run();
