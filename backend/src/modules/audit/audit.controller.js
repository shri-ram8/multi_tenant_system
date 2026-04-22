const auditService = require('./audit.service')

// GET /api/audit — admin only, org-scoped (rbac middleware enforces admin check in routes)
const getLogs = async (req, res) => {
  try {
    // Double-check role in controller as defense-in-depth
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied: admins only' })
    }
    const logs = await auditService.getLogsByOrg(req.user.organization_id)
    res.status(200).json({ logs })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
}

module.exports = { getLogs }
