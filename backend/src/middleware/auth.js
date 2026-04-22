const jwt = require('jsonwebtoken')

// ─── Access Token Middleware ──────────────────────────────────────────────────
// Verifies the short-lived access token on every protected route
// Attaches decoded user payload to req.user

const auth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'No token provided' })
    }

    const token = authHeader.split(' ')[1]
    const decoded = jwt.verify(token, process.env.JWT_SECRET)

    // decoded contains: { id, email, role, organization_id, type: 'access' }
    if (decoded.type !== 'access') {
      return res.status(401).json({ success: false, message: 'Invalid token type' })
    }

    req.user = decoded
    next()
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Token expired', code: 'TOKEN_EXPIRED' })
    }
    return res.status(401).json({ success: false, message: 'Invalid token' })
  }
}

// ─── Token Helpers ────────────────────────────────────────────────────────────

// Short-lived access token (15 minutes)
const signAccessToken = (user) =>
  jwt.sign(
    { id: user.id, email: user.email, role: user.role, organization_id: user.organization_id, type: 'access' },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  )

// Long-lived refresh token (7 days)
const signRefreshToken = (user) =>
  jwt.sign(
    { id: user.id, type: 'refresh' },
    process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET + '_refresh',
    { expiresIn: '7d' }
  )

// Verify a refresh token and return the payload
const verifyRefreshToken = (token) => {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET + '_refresh')
}

module.exports = auth
module.exports.signAccessToken  = signAccessToken
module.exports.signRefreshToken = signRefreshToken
module.exports.verifyRefreshToken = verifyRefreshToken
