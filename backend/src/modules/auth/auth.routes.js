const express = require('express')
const router = express.Router()
const passport = require('passport')
const authController = require('./auth.controller')
const auth = require('../../middleware/auth')
const {
  validateRegisterAdmin,
  validateRegisterMember,
  validateLogin
} = require('../../middleware/validate')

// Public routes
router.post('/register/admin',  validateRegisterAdmin,  authController.registerAdmin)
router.post('/register/member', validateRegisterMember, authController.registerMember)
router.get('/validate-invite/:code',                    authController.validateInvite)
router.post('/login',           validateLogin,          authController.login)

// Refresh token — issues a new access token using a valid refresh token
router.post('/refresh', authController.refresh)

// Protected route
router.get('/me', auth, authController.getMe)

// Google OAuth routes
router.get('/google', authController.googleAuth)
router.get('/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: '/login' }),
  authController.googleCallback
)

module.exports = router
