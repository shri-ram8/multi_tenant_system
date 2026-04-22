const express = require('express')
const cors = require('cors')
const passport = require('passport')
const rateLimit = require('express-rate-limit')
require('dotenv').config()

// Load passport Google strategy
require('./config/passport')

const app = express()

// ─── Rate Limiting ────────────────────────────────────────────────────────────

// Strict limiter for auth routes — prevents brute-force login attacks
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,                   // 20 attempts per window
  message: { success: false, message: 'Too many requests from this IP, please try again after 15 minutes' },
  standardHeaders: true,
  legacyHeaders: false,
})

// General API limiter — prevents spam on all other routes
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300,                  // 300 requests per window
  message: { success: false, message: 'Too many requests, please slow down' },
  standardHeaders: true,
  legacyHeaders: false,
})

// ─── Core Middleware ──────────────────────────────────────────────────────────

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }))
app.use(express.json())
app.use(passport.initialize())

// Apply general rate limit to all API routes
app.use('/api', generalLimiter)

// ─── Routes ───────────────────────────────────────────────────────────────────

// Apply strict auth limiter only to login and register
app.use('/api/auth/login',            authLimiter)
app.use('/api/auth/register',         authLimiter)
app.use('/api/auth',                  require('./modules/auth/auth.routes'))
app.use('/api/tasks',                 require('./modules/tasks/task.routes'))
app.use('/api/audit',                 require('./modules/audit/audit.routes'))

// Health check
app.get('/', (req, res) => {
  res.json({ success: true, message: 'Task Manager API is running' })
})

// ─── 404 Handler ─────────────────────────────────────────────────────────────

app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.path} not found` })
})

// ─── Centralized Error Handler ────────────────────────────────────────────────
// All errors thrown anywhere in the app land here
// Controllers can call next(err) or throw — both work

app.use((err, req, res, next) => {
  // Log full stack in development, clean message in production
  if (process.env.NODE_ENV !== 'production') {
    console.error(`[ERROR] ${req.method} ${req.path}:`, err.stack)
  } else {
    console.error(`[ERROR] ${req.method} ${req.path}: ${err.message}`)
  }

  // Handle known error types with clean responses
  if (err.name === 'ValidationError') {
    return res.status(400).json({ success: false, message: err.message })
  }
  if (err.name === 'UnauthorizedError' || err.message === 'No token provided') {
    return res.status(401).json({ success: false, message: 'Authentication required' })
  }
  if (err.code === '23505') {
    // PostgreSQL unique constraint violation
    return res.status(409).json({ success: false, message: 'A record with this value already exists' })
  }
  if (err.code === '23503') {
    // PostgreSQL foreign key violation
    return res.status(400).json({ success: false, message: 'Referenced record does not exist' })
  }

  // Generic fallback
  const statusCode = err.statusCode || err.status || 500
  res.status(statusCode).json({
    success: false,
    message: statusCode === 500 ? 'An unexpected error occurred' : err.message,
  })
})

const PORT = process.env.PORT || 5000
app.listen(PORT, () => {
  console.log(`🚀 Backend running on http://localhost:${PORT}`)
})
