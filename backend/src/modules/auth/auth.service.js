const bcrypt = require('bcryptjs')
const db = require('../../config/db')
const crypto = require('crypto')
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../../middleware/auth')

// Generate a random invite code like "ACME-X7K2"
const generateInviteCode = (orgName) => {
  const prefix = orgName.replace(/[^a-zA-Z]/g, '').substring(0, 4).toUpperCase()
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase()
  return `${prefix}-${suffix}`
}

// Issue both access + refresh tokens for a user
const issueTokens = (user) => ({
  accessToken:  signAccessToken(user),
  refreshToken: signRefreshToken(user),
})

// Register ADMIN — creates a new organization
const registerAdmin = async ({ name, email, password, organization_name }) => {
  const existing = await db.query('SELECT id FROM users WHERE email = $1', [email])
  if (existing.rows.length > 0) throw new Error('Email already registered')

  const hashedPassword = await bcrypt.hash(password, 10)
  const invite_code = generateInviteCode(organization_name)

  const client = await db.connect()
  try {
    await client.query('BEGIN')

    const orgResult = await client.query(
      'INSERT INTO organizations (name, invite_code) VALUES ($1, $2) RETURNING *',
      [organization_name, invite_code]
    )
    const organization = orgResult.rows[0]

    const userResult = await client.query(
      `INSERT INTO users (name, email, password, role, organization_id)
       VALUES ($1, $2, $3, 'admin', $4) RETURNING id, name, email, role, organization_id`,
      [name, email, hashedPassword, organization.id]
    )
    const user = userResult.rows[0]

    await client.query('COMMIT')

    const tokens = issueTokens(user)
    return { ...tokens, user, organization }
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

// Register MEMBER — joins an existing organization via invite code
// Role must be 'member' or 'manager'
const registerMember = async ({ name, email, password, invite_code, role = 'member' }) => {
  const existing = await db.query('SELECT id FROM users WHERE email = $1', [email])
  if (existing.rows.length > 0) throw new Error('Email already registered')

  // Only allow valid non-admin roles on self-registration
  const allowedRoles = ['member', 'manager']
  const assignedRole = allowedRoles.includes(role) ? role : 'member'

  const orgResult = await db.query(
    'SELECT * FROM organizations WHERE invite_code = $1',
    [invite_code.trim().toUpperCase()]
  )
  if (orgResult.rows.length === 0) throw new Error('Invalid invite code')

  const organization = orgResult.rows[0]
  const hashedPassword = await bcrypt.hash(password, 10)

  const userResult = await db.query(
    `INSERT INTO users (name, email, password, role, organization_id)
     VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, role, organization_id`,
    [name, email, hashedPassword, assignedRole, organization.id]
  )
  const user = userResult.rows[0]

  const tokens = issueTokens(user)
  return { ...tokens, user, organization }
}

// Validate invite code (frontend shows org name before signup)
const validateInviteCode = async (invite_code) => {
  const result = await db.query(
    'SELECT id, name, invite_code FROM organizations WHERE invite_code = $1',
    [invite_code.trim().toUpperCase()]
  )
  if (result.rows.length === 0) throw new Error('Invalid invite code')
  return result.rows[0]
}

// Login — returns access + refresh tokens
const login = async ({ email, password }) => {
  const result = await db.query('SELECT * FROM users WHERE email = $1', [email])
  const user = result.rows[0]

  if (!user) throw new Error('Invalid email or password')

  const isMatch = await bcrypt.compare(password, user.password)
  if (!isMatch) throw new Error('Invalid email or password')

  const tokens = issueTokens(user)
  const { password: _, ...userWithoutPassword } = user
  return { ...tokens, user: userWithoutPassword }
}

// Refresh — verifies refresh token, issues new access token
// Returns a new access token (and optionally a new refresh token for rotation)
const refreshTokens = async (refreshToken) => {
  let payload
  try {
    payload = verifyRefreshToken(refreshToken)
  } catch (err) {
    throw new Error('Invalid or expired refresh token')
  }

  if (payload.type !== 'refresh') throw new Error('Invalid token type')

  // Fetch fresh user data in case role or org changed
  const result = await db.query(
    `SELECT u.id, u.name, u.email, u.role, u.organization_id
     FROM users u WHERE u.id = $1`,
    [payload.id]
  )
  const user = result.rows[0]
  if (!user) throw new Error('User no longer exists')

  // Issue new access token + rotated refresh token
  return {
    accessToken:  signAccessToken(user),
    refreshToken: signRefreshToken(user), // rotate refresh token on each use
  }
}

// Get user by ID (includes org name + invite code)
const getUserById = async (id) => {
  const result = await db.query(
    `SELECT u.id, u.name, u.email, u.role, u.organization_id, u.created_at,
            o.name as organization_name, o.invite_code
     FROM users u
     JOIN organizations o ON u.organization_id = o.id
     WHERE u.id = $1`,
    [id]
  )
  return result.rows[0]
}

// Google OAuth — find or create user (always admin, creates new org)
const findOrCreateGoogleUser = async ({ googleId, email, name }) => {
  const existing = await db.query('SELECT * FROM users WHERE email = $1', [email])

  if (existing.rows.length > 0) {
    const user = existing.rows[0]
    return issueTokens(user)
  }

  const client = await db.connect()
  try {
    await client.query('BEGIN')

    const orgName = `${name}'s Organization`
    const invite_code = generateInviteCode(name)

    const orgResult = await client.query(
      'INSERT INTO organizations (name, invite_code) VALUES ($1, $2) RETURNING *',
      [orgName, invite_code]
    )
    const organization = orgResult.rows[0]

    const userResult = await client.query(
      `INSERT INTO users (name, email, password, role, organization_id)
       VALUES ($1, $2, $3, 'admin', $4) RETURNING id, name, email, role, organization_id`,
      [name, email, 'GOOGLE_OAUTH_NO_PASSWORD', organization.id]
    )
    const user = userResult.rows[0]

    await client.query('COMMIT')

    return { ...issueTokens(user), user }
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

module.exports = {
  registerAdmin,
  registerMember,
  validateInviteCode,
  login,
  refreshTokens,
  getUserById,
  findOrCreateGoogleUser,
}
