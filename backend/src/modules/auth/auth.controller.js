const authService = require('./auth.service')
const passport = require('passport')

// POST /api/auth/register/admin
const registerAdmin = async (req, res) => {
  try {
    const { name, email, password, organization_name } = req.body
    if (!name || !email || !password || !organization_name) {
      return res.status(400).json({ success: false, message: 'All fields are required' })
    }
    const result = await authService.registerAdmin({ name, email, password, organization_name })
    res.status(201).json({ success: true, ...result })
  } catch (err) {
    res.status(400).json({ success: false, message: err.message })
  }
}

// POST /api/auth/register/member
const registerMember = async (req, res) => {
  try {
    const { name, email, password, invite_code, role } = req.body
    if (!name || !email || !password || !invite_code) {
      return res.status(400).json({ success: false, message: 'All fields are required including invite code' })
    }
    const result = await authService.registerMember({ name, email, password, invite_code, role })
    res.status(201).json({ success: true, ...result })
  } catch (err) {
    res.status(400).json({ success: false, message: err.message })
  }
}

// GET /api/auth/validate-invite/:code
const validateInvite = async (req, res) => {
  try {
    const { code } = req.params
    const org = await authService.validateInviteCode(code)
    res.status(200).json({ success: true, organization: org })
  } catch (err) {
    res.status(400).json({ success: false, message: err.message })
  }
}

// POST /api/auth/login
const login = async (req, res) => {
  try {
    const { email, password } = req.body
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' })
    }
    const result = await authService.login({ email, password })
    res.status(200).json({ success: true, ...result })
  } catch (err) {
    res.status(401).json({ success: false, message: err.message })
  }
}

// POST /api/auth/refresh
// Body: { refreshToken: "..." }
// Returns: { accessToken, refreshToken }
// Frontend calls this when it gets a 401 TOKEN_EXPIRED response
const refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body
    if (!refreshToken) {
      return res.status(400).json({ success: false, message: 'Refresh token is required' })
    }
    const tokens = await authService.refreshTokens(refreshToken)
    res.status(200).json({ success: true, ...tokens })
  } catch (err) {
    res.status(401).json({ success: false, message: err.message })
  }
}

// GET /api/auth/me
const getMe = async (req, res) => {
  try {
    const user = await authService.getUserById(req.user.id)
    res.status(200).json({ success: true, user })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// GET /api/auth/google
const googleAuth = passport.authenticate('google', { scope: ['profile', 'email'] })

// GET /api/auth/google/callback
const googleCallback = (req, res) => {
  try {
    const { accessToken } = req.user
    res.redirect(`${process.env.FRONTEND_URL}/oauth-callback?token=${accessToken}`)
  } catch (err) {
    res.redirect(`${process.env.FRONTEND_URL}/login?error=oauth_failed`)
  }
}

module.exports = { registerAdmin, registerMember, validateInvite, login, refresh, getMe, googleAuth, googleCallback }
