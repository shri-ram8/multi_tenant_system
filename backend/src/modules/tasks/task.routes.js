const express = require('express')
const router = express.Router()
const taskController = require('./task.controller')
const auth = require('../../middleware/auth')
const rbac = require('../../middleware/rbac')
const { validateCreateTask, validateUpdateTask } = require('../../middleware/validate')

// All task routes require authentication
router.use(auth)

// ─── Special routes — must be defined BEFORE /:id to avoid param conflicts ───

router.get('/members',      rbac('admin', 'manager'), taskController.getOrgMembers)
router.get('/member-count',                           taskController.getOrgMemberCount)
router.get('/trash',                                  taskController.getTrashedTasks)

// ─── Comment delete (uses /comments/:id, not /:taskId/comments/:id) ──────────
router.delete('/comments/:commentId', taskController.deleteComment)

// ─── Core CRUD ────────────────────────────────────────────────────────────────

router.get('/',    taskController.getAllTasks)
router.post('/',   validateCreateTask, taskController.createTask)
router.get('/:id', taskController.getTaskById)
router.put('/:id', validateUpdateTask, taskController.updateTask)

// Soft delete → moves to trash
router.delete('/:id', taskController.deleteTask)

// ─── Trash operations ─────────────────────────────────────────────────────────

// Restore from trash
router.post('/:id/restore', taskController.restoreTask)

// Permanently delete (admin only)
router.delete('/:id/permanent', rbac('admin'), taskController.permanentDeleteTask)

// ─── Comments & Timeline ──────────────────────────────────────────────────────

router.get('/:id/comments',  taskController.getComments)
router.post('/:id/comments', taskController.addComment)
router.get('/:id/timeline',  taskController.getTimeline)

module.exports = router
