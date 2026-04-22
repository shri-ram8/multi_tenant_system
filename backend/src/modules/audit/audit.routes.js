const express = require('express')
const router = express.Router()
const auditController = require('./audit.controller')
const auth = require('../../middleware/auth')
const rbac = require('../../middleware/rbac')

router.use(auth)

// Only admins can view audit logs
router.get('/', rbac('admin'), auditController.getLogs)

module.exports = router
