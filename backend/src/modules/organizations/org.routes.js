const express = require('express')
const router = express.Router()
const orgController = require('./org.controller')
const auth = require('../../middleware/auth')
const rbac = require('../../middleware/rbac')

router.use(auth)

// Get your own organization info
router.get('/me', orgController.getMyOrg)

// Admin only — invite a member to org
router.post('/invite', rbac('admin'), orgController.inviteMember)

// Admin only — get all members of org
router.get('/members', rbac('admin'), orgController.getMembers)

module.exports = router
