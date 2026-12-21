const pool = require('../config/db');
const { sanitizeIpAddress } = require('../utils/validators');

const createAuditLog = async (
  {
    actorUserId = null,
    action,
    entityType,
    entityId = null,
    ipAddress = null,
    userAgent = null,
    metadata = {},
  },
  client = pool
) => {
  const safeIp = sanitizeIpAddress(ipAddress);
  const safeUserAgent =
    typeof userAgent === 'string' && userAgent.trim().length > 0
      ? userAgent.trim().slice(0, 512)
      : null;
  const safeMetadata =
    metadata && typeof metadata === 'object' && !Array.isArray(metadata) ? metadata : {};

  const result = await client.query(
    `INSERT INTO audit_logs (
        actor_user_id, action, entity_type, entity_id,
        ip_address, user_agent, metadata
     )
     VALUES ($1, $2, $3, $4, $5::inet, $6, $7::jsonb)
     RETURNING id, actor_user_id, action, entity_type, entity_id, event_at`,
    [actorUserId, action, entityType, entityId, safeIp, safeUserAgent, JSON.stringify(safeMetadata)]
  );

  return result.rows[0];
};

module.exports = {
  createAuditLog,
};
