const db = require('../../config/db')
const bcrypt = require('bcryptjs')

const getOrgById = async (orgId) => {
  const result = await db.query(
    'SELECT * FROM organizations WHERE id = $1',
    [orgId]
  )
  return result.rows[0]
}

// Admin adds a new member to their organization
const addMember = async ({ name, email, password }, organizationId) => {
  const existing = await db.query('SELECT id FROM users WHERE email = $1', [email])
  if (existing.rows.length > 0) throw new Error('Email already registered')

  const hashedPassword = await bcrypt.hash(password, 10)

  const result = await db.query(
    `INSERT INTO users (name, email, password, role, organization_id)
     VALUES ($1, $2, $3, 'member', $4)
     RETURNING id, name, email, role, organization_id`,
    [name, email, hashedPassword, organizationId]
  )
  return result.rows[0]
}

const getMembersByOrg = async (organizationId) => {
  const result = await db.query(
    `SELECT id, name, email, role, created_at 
     FROM users WHERE organization_id = $1 ORDER BY created_at ASC`,
    [organizationId]
  )
  return result.rows
}

module.exports = { getOrgById, addMember, getMembersByOrg }
