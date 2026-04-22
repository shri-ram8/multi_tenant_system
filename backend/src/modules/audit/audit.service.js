const db = require('../../config/db')

// Called internally by task service — not directly by user
const log = async ({ action, task_id, user_id, organization_id, details }) => {
  await db.query(
    `INSERT INTO audit_logs (action, task_id, user_id, organization_id, details)
     VALUES ($1, $2, $3, $4, $5)`,
    [action, task_id, user_id, organization_id, details]
  )
}

// Admin fetches all logs for their org
const getLogsByOrg = async (organizationId) => {
  const result = await db.query(
    `SELECT al.*, u.name as user_name, u.email as user_email
     FROM audit_logs al
     JOIN users u ON al.user_id = u.id
     WHERE al.organization_id = $1
     ORDER BY al.created_at DESC`,
    [organizationId]
  )
  return result.rows
}

module.exports = { log, getLogsByOrg }
