const passport = require('passport')
const GoogleStrategy = require('passport-google-oauth20').Strategy
const authService = require('../modules/auth/auth.service')

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL,
  },
  async (accessToken, refreshToken, profile, done) => {
    try {
      const email = profile.emails[0].value
      const name = profile.displayName

      const result = await authService.findOrCreateGoogleUser({
        googleId: profile.id,
        email,
        name,
      })

      return done(null, result)
    } catch (err) {
      return done(err, null)
    }
  }))
}

module.exports = passport