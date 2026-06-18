// backend/src/utils/auditLog.js

const pool = require('../config/db');

/**
 * Records a single audit trail entry. Failures here are logged but never
 * thrown — an audit-log write should never block the underlying action.
 */
async function recordAudit({ actorId, actorRole, action, entityType, entityId, metadata, ipAddress }) {
  try {
    await pool.query(
      `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, metadata, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [actorId || null, actorRole || null, action, entityType, entityId || null, metadata ? JSON.stringify(metadata) : null, ipAddress || null]
    );
  } catch (err) {
    console.error('Failed to write audit log entry:', err);
  }
}

module.exports = { recordAudit };
