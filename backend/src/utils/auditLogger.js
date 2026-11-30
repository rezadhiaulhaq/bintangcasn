const { AuditLog } = require('../models');

async function logAudit({ userId = null, action, entityType = null, entityId = null, details = null, ipAddress = null, transaction = null }) {
  try {
    await AuditLog.create(
      {
        user_id: userId,
        action,
        entity_type: entityType,
        entity_id: entityId ? String(entityId) : null,
        details,
        ip_address: ipAddress,
      },
      transaction ? { transaction } : {}
    );
  } catch (err) {
    console.error('AuditLog write error:', err.message);
  }
}

module.exports = { logAudit };
