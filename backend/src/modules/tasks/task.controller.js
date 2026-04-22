const taskService = require('./task.service')

// GET /api/tasks?search=&page=1&limit=10
const getAllTasks = async (req, res) => {
  try {
    const search = req.query.search || ''
    const page   = Math.max(1, parseInt(req.query.page)  || 1)
    const limit  = Math.min(50, Math.max(1, parseInt(req.query.limit) || 10)) // cap at 50
    const result = await taskService.getAllTasks(req.user, search, page, limit)
    res.status(200).json({ success: true, ...result })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// GET /api/tasks/members
const getOrgMembers = async (req, res) => {
  try {
    const members = await taskService.getOrgMembers(req.user)
    res.status(200).json({ success: true, members })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// GET /api/tasks/member-count
const getOrgMemberCount = async (req, res) => {
  try {
    const count = await taskService.getOrgMemberCount(req.user)
    res.status(200).json({ success: true, count })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// GET /api/tasks/trash
const getTrashedTasks = async (req, res) => {
  try {
    const tasks = await taskService.getTrashedTasks(req.user)
    res.status(200).json({ success: true, tasks })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// POST /api/tasks
const createTask = async (req, res) => {
  try {
    const { title, description, status, priority, due_date, assigned_to } = req.body
    if (!title) return res.status(400).json({ success: false, message: 'Title is required' })
    const task = await taskService.createTask({ title, description, status, priority, due_date, assigned_to }, req.user)
    res.status(201).json({ success: true, task })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// GET /api/tasks/:id
const getTaskById = async (req, res) => {
  try {
    const task = await taskService.getTaskById(req.params.id, req.user)
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' })
    res.status(200).json({ success: true, task })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// PUT /api/tasks/:id
const updateTask = async (req, res) => {
  try {
    const task = await taskService.updateTask(req.params.id, req.body, req.user)
    if (!task) return res.status(404).json({ success: false, message: 'Task not found or not allowed' })
    res.status(200).json({ success: true, task })
  } catch (err) {
    res.status(403).json({ success: false, message: err.message })
  }
}

// DELETE /api/tasks/:id  — soft delete (moves to trash)
const deleteTask = async (req, res) => {
  try {
    await taskService.deleteTask(req.params.id, req.user)
    res.status(200).json({ success: true, message: 'Task moved to trash' })
  } catch (err) {
    res.status(403).json({ success: false, message: err.message })
  }
}

// POST /api/tasks/:id/restore  — restore from trash
const restoreTask = async (req, res) => {
  try {
    const task = await taskService.restoreTask(req.params.id, req.user)
    res.status(200).json({ success: true, task, message: 'Task restored successfully' })
  } catch (err) {
    res.status(403).json({ success: false, message: err.message })
  }
}

// DELETE /api/tasks/:id/permanent  — hard delete (admin only)
const permanentDeleteTask = async (req, res) => {
  try {
    await taskService.permanentDeleteTask(req.params.id, req.user)
    res.status(200).json({ success: true, message: 'Task permanently deleted' })
  } catch (err) {
    res.status(403).json({ success: false, message: err.message })
  }
}

// GET /api/tasks/:id/comments
const getComments = async (req, res) => {
  try {
    const comments = await taskService.getComments(req.params.id, req.user)
    res.status(200).json({ success: true, comments })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// POST /api/tasks/:id/comments
const addComment = async (req, res) => {
  try {
    const { content } = req.body
    if (!content?.trim()) return res.status(400).json({ success: false, message: 'Comment content is required' })
    const comment = await taskService.addComment(req.params.id, content, req.user)
    res.status(201).json({ success: true, comment })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// DELETE /api/tasks/comments/:commentId
const deleteComment = async (req, res) => {
  try {
    await taskService.deleteComment(req.params.commentId, req.user)
    res.status(200).json({ success: true, message: 'Comment deleted' })
  } catch (err) {
    res.status(403).json({ success: false, message: err.message })
  }
}

// GET /api/tasks/:id/timeline
const getTimeline = async (req, res) => {
  try {
    const timeline = await taskService.getTaskTimeline(req.params.id, req.user)
    res.status(200).json({ success: true, timeline })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

module.exports = {
  getAllTasks, createTask, getTaskById, updateTask, deleteTask,
  getTrashedTasks, restoreTask, permanentDeleteTask,
  getOrgMembers, getOrgMemberCount,
  getComments, addComment, deleteComment, getTimeline,
}
