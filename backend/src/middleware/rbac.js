// Role hierarchy: admin > manager > member
// Usage: rbac('admin')           — admin only
//        rbac('admin', 'manager') — admin or manager

const rbac = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required' })
  }
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: `Access denied: requires ${allowedRoles.join(' or ')} role`,
    })
  }
  next()
}

module.exports = rbac
