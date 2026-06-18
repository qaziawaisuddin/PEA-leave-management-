// backend/database/seed.js
//
// Loads seed.sql (sample teacher/HR/principal/administrator accounts, all
// with the password "Password123!") using the `pg` driver directly — see
// migrate.js for why this avoids depending on the `psql` CLI being present.
//
// Usage: node database/seed.js   (or: npm run seed)
// Only intended for local development or initial testing. Remove or replace
// these accounts before real staff start using the system.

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

  const sqlPath = path.join(__dirname, 'seed.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  const client = await pool.connect();
  try {
    console.log('Applying database/seed.sql ...');
    await client.query(sql);
    console.log('Seed data inserted successfully.');
  } catch (err) {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

run();
