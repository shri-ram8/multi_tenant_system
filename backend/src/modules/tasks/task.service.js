const db = require('../../config/db')
const auditService = require('../audit/audit.service')

// ─── Permission Helpers ───────────────────────────────────────────────────────
// Roles: admin > manager > member
// admin     — full access to all tasks in org
// manager   — can edit/delete all tasks, cannot change org settings
// member    — can only manage their own tasks or update status on assigned tasks

const isPrivileged = (role) => role === 'admin' || role === 'manager'

// ─── Get All Tasks (with pagination + search) ─────────────────────────────────

const getAllTasks = async (user, search = '', page = 1, limit = 10) => {
  const offset = (page - 1) * limit
  const searchParam = search ? `%${search.toLowerCase()}%` : null

  const baseSelect = `
    SELECT t.*,
           creator.name  AS creator_name,
           assignee.name AS assignee_name
    FROM tasks t
    JOIN  users creator  ON t.created_by  = creator.id
    LEFT JOIN users assignee ON t.assigned_to = assignee.id
    WHERE t.organization_id = $1
      AND t.deleted_at IS NULL`

  const orderClause = `
    ORDER BY
      CASE WHEN t.due_date IS NOT NULL AND t.due_date < CURRENT_DATE AND t.status != 'done' THEN 0 ELSE 1 END,
      CASE t.priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 WHEN 'low' THEN 2 END,
      t.created_at DESC`

  let query, countQuery, params, countParams

  if (isPrivileged(user.role)) {
    // Admin/Manager see ALL tasks in the org
    const searchClause = searchParam ? ` AND (LOWER(t.title) LIKE $2 OR LOWER(t.description) LIKE $2)` : ''
    query = `${baseSelect}${searchClause}${orderClause} LIMIT $${searchParam ? 3 : 2} OFFSET $${searchParam ? 4 : 3}`
    countQuery = `SELECT COUNT(*) FROM tasks t WHERE t.organization_id = $1 AND t.deleted_at IS NULL${searchClause}`
    params      = searchParam ? [user.organization_id, searchParam, limit, offset] : [user.organization_id, limit, offset]
    countParams = searchParam ? [user.organization_id, searchParam] : [user.organization_id]
  } else {
    // Members see own + assigned tasks only
    const searchClause = searchParam ? ` AND (LOWER(t.title) LIKE $3 OR LOWER(t.description) LIKE $3)` : ''
    query = `${baseSelect} AND (t.created_by = $2 OR t.assigned_to = $2)${searchClause}${orderClause} LIMIT $${searchParam ? 4 : 3} OFFSET $${searchParam ? 5 : 4}`
    countQuery = `SELECT COUNT(*) FROM tasks t WHERE t.organization_id = $1 AND t.deleted_at IS NULL AND (t.created_by = $2 OR t.assigned_to = $2)${searchClause}`
    params      = searchParam ? [user.organization_id, user.id, searchParam, limit, offset] : [user.organization_id, user.id, limit, offset]
    countParams = searchParam ? [user.organization_id, user.id, searchParam] : [user.organization_id, user.id]
  }

  const [taskResult, countResult] = await Promise.all([
    db.query(query, params),
    db.query(countQuery, countParams),
  ])

  const total = parseInt(countResult.rows[0].count)
  return {
    tasks:      taskResult.rows,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  }
}

// ─── Org Members ─────────────────────────────────────────────────────────────

const getOrgMembers = async (user) => {
  const result = await db.query(
    `SELECT id, name, email, role FROM users WHERE organization_id = $1 ORDER BY name ASC`,
    [user.organization_id]
  )
  return result.rows
}

const getOrgMemberCount = async (user) => {
  const result = await db.query(
    `SELECT COUNT(*) as count FROM users WHERE organization_id = $1`,
    [user.organization_id]
  )
  return parseInt(result.rows[0].count)
}

// ─── Create Task ─────────────────────────────────────────────────────────────

const createTask = async ({ title, description, status = 'todo', priority = 'medium', due_date, assigned_to }, user) => {
  if (assigned_to) {
    const check = await db.query(
      'SELECT id, name FROM users WHERE id = $1 AND organization_id = $2',
      [assigned_to, user.organization_id]
    )
    if (check.rows.length === 0) throw new Error('Assigned user not found in your organization')
  }

  const result = await db.query(
    `INSERT INTO tasks (title, description, status, priority, due_date, created_by, assigned_to, organization_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [title, description, status, priority, due_date || null, user.id, assigned_to || null, user.organization_id]
  )
  const task = result.rows[0]

  // Detailed audit log
  const parts = [`Task "${title}" created with priority ${priority}`]
  if (assigned_to) parts.push(`assigned to user #${assigned_to}`)
  if (due_date) parts.push(`due ${due_date}`)

  await auditService.log({
    action: 'CREATE',
    task_id: task.id,
    user_id: user.id,
    organization_id: user.organization_id,
    details: parts.join(', '),
  })

  return task
}

// ─── Get Single Task ─────────────────────────────────────────────────────────

const getTaskById = async (taskId, user) => {
  const result = await db.query(
    `SELECT t.*, creator.name AS creator_name, assignee.name AS assignee_name
     FROM tasks t
     JOIN  users creator  ON t.created_by  = creator.id
     LEFT JOIN users assignee ON t.assigned_to = assignee.id
     WHERE t.id = $1 AND t.organization_id = $2 AND t.deleted_at IS NULL`,
    [taskId, user.organization_id]
  )
  return result.rows[0]
}

// ─── Update Task ─────────────────────────────────────────────────────────────

const updateTask = async (taskId, updates, user) => {
  const task = await getTaskById(taskId, user)
  if (!task) throw new Error('Task not found')

  const privileged = isPrivileged(user.role)
  const isCreator  = task.created_by  === user.id
  const isAssignee = task.assigned_to === user.id

  if (!privileged && !isCreator && !isAssignee)
    throw new Error('You do not have permission to update this task')

  // Assignees (non-privileged, non-creator) can only change status
  if (!privileged && !isCreator && isAssignee) {
    const extraFields = Object.keys(updates).filter(k => k !== 'status')
    if (extraFields.length > 0)
      throw new Error('Assigned members can only update the task status')
  }

  // Build a diff for the detailed audit log
  const changes = []
  if (updates.title       && updates.title !== task.title)         changes.push(`title changed to "${updates.title}"`)
  if (updates.status      && updates.status !== task.status)       changes.push(`status changed from "${task.status}" → "${updates.status}"`)
  if (updates.priority    && updates.priority !== task.priority)   changes.push(`priority changed from "${task.priority}" → "${updates.priority}"`)
  if (updates.due_date !== undefined) {
    const newDate = updates.due_date || null
    const oldDate = task.due_date ? task.due_date.toISOString().split('T')[0] : null
    if (newDate !== oldDate) changes.push(`due date changed from "${oldDate || 'none'}" → "${newDate || 'none'}"`)
  }

  let assigned_to = task.assigned_to
  if (privileged && updates.assigned_to !== undefined) {
    if (updates.assigned_to) {
      const check = await db.query(
        'SELECT id, name FROM users WHERE id = $1 AND organization_id = $2',
        [updates.assigned_to, user.organization_id]
      )
      if (check.rows.length === 0) throw new Error('Assigned user not found in your organization')
      if (updates.assigned_to !== task.assigned_to) {
        changes.push(`assigned to user #${updates.assigned_to}`)
      }
    } else if (task.assigned_to) {
      changes.push('assignment removed')
    }
    assigned_to = updates.assigned_to || null
  }

  const { title, description, status, priority, due_date } = updates
  const result = await db.query(
    `UPDATE tasks
     SET title       = COALESCE($1, title),
         description = COALESCE($2, description),
         status      = COALESCE($3, status),
         priority    = COALESCE($4, priority),
         due_date    = CASE WHEN $5::text IS NOT NULL THEN $5::date ELSE due_date END,
         assigned_to = $6,
         updated_at  = NOW()
     WHERE id = $7 AND organization_id = $8
     RETURNING *`,
    [title, description, status, priority, due_date || null, assigned_to, taskId, user.organization_id]
  )

  const auditDetail = changes.length > 0
    ? `Task "${task.title}": ${changes.join('; ')}`
    : `Task "${task.title}" updated (no field changes detected)`

  await auditService.log({
    action: 'UPDATE',
    task_id: taskId,
    user_id: user.id,
    organization_id: user.organization_id,
    details: auditDetail,
  })

  return result.rows[0]
}

// ─── Soft Delete ─────────────────────────────────────────────────────────────

const deleteTask = async (taskId, user) => {
  const task = await getTaskById(taskId, user)
  if (!task) throw new Error('Task not found')

  if (!isPrivileged(user.role) && task.created_by !== user.id)
    throw new Error('You can only delete your own tasks')

  // Soft delete — set deleted_at instead of removing the row
  await db.query(
    'UPDATE tasks SET deleted_at = NOW() WHERE id = $1 AND organization_id = $2',
    [taskId, user.organization_id]
  )

  await auditService.log({
    action: 'DELETE',
    task_id: taskId,
    user_id: user.id,
    organization_id: user.organization_id,
    details: `Task "${task.title}" moved to trash by ${user.role} (soft delete)`,
  })
}

// ─── Trash (soft-deleted tasks) ──────────────────────────────────────────────

const getTrashedTasks = async (user) => {
  const query = isPrivileged(user.role)
    ? `SELECT t.*, creator.name AS creator_name
       FROM tasks t
       JOIN users creator ON t.created_by = creator.id
       WHERE t.organization_id = $1 AND t.deleted_at IS NOT NULL
       ORDER BY t.deleted_at DESC`
    : `SELECT t.*, creator.name AS creator_name
       FROM tasks t
       JOIN users creator ON t.created_by = creator.id
       WHERE t.organization_id = $1 AND t.created_by = $2 AND t.deleted_at IS NOT NULL
       ORDER BY t.deleted_at DESC`

  const params = isPrivileged(user.role) ? [user.organization_id] : [user.organization_id, user.id]
  const result = await db.query(query, params)
  return result.rows
}

const restoreTask = async (taskId, user) => {
  // Fetch from trash (deleted_at IS NOT NULL)
  const result = await db.query(
    `SELECT * FROM tasks WHERE id = $1 AND organization_id = $2 AND deleted_at IS NOT NULL`,
    [taskId, user.organization_id]
  )
  const task = result.rows[0]
  if (!task) throw new Error('Task not found in trash')

  if (!isPrivileged(user.role) && task.created_by !== user.id)
    throw new Error('You can only restore your own tasks')

  await db.query(
    'UPDATE tasks SET deleted_at = NULL, updated_at = NOW() WHERE id = $1 AND organization_id = $2',
    [taskId, user.organization_id]
  )

  await auditService.log({
    action: 'UPDATE',
    task_id: taskId,
    user_id: user.id,
    organization_id: user.organization_id,
    details: `Task "${task.title}" restored from trash`,
  })

  return task
}

const permanentDeleteTask = async (taskId, user) => {
  // Only admins can permanently delete
  if (user.role !== 'admin') throw new Error('Only admins can permanently delete tasks')

  const result = await db.query(
    `SELECT * FROM tasks WHERE id = $1 AND organization_id = $2 AND deleted_at IS NOT NULL`,
    [taskId, user.organization_id]
  )
  const task = result.rows[0]
  if (!task) throw new Error('Task not found in trash')

  await db.query('DELETE FROM tasks WHERE id = $1 AND organization_id = $2', [taskId, user.organization_id])

  await auditService.log({
    action: 'DELETE',
    task_id: null,
    user_id: user.id,
    organization_id: user.organization_id,
    details: `Task "${task.title}" permanently deleted by admin`,
  })
}

// ─── Comments ────────────────────────────────────────────────────────────────

const getComments = async (taskId, user) => {
  const task = await getTaskById(taskId, user)
  if (!task) throw new Error('Task not found')

  const result = await db.query(
    `SELECT c.*, u.name AS user_name, u.role AS user_role
     FROM task_comments c
     JOIN users u ON c.user_id = u.id
     WHERE c.task_id = $1 AND c.organization_id = $2
     ORDER BY c.created_at ASC`,
    [taskId, user.organization_id]
  )
  return result.rows
}

const addComment = async (taskId, content, user) => {
  const task = await getTaskById(taskId, user)
  if (!task) throw new Error('Task not found')

  const result = await db.query(
    `INSERT INTO task_comments (task_id, user_id, organization_id, content)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [taskId, user.id, user.organization_id, content.trim()]
  )
  return result.rows[0]
}

const deleteComment = async (commentId, user) => {
  const result = await db.query(
    `SELECT * FROM task_comments WHERE id = $1 AND organization_id = $2`,
    [commentId, user.organization_id]
  )
  const comment = result.rows[0]
  if (!comment) throw new Error('Comment not found')

  if (!isPrivileged(user.role) && comment.user_id !== user.id)
    throw new Error('You can only delete your own comments')

  await db.query('DELETE FROM task_comments WHERE id = $1', [commentId])
}

// ─── Activity Timeline ───────────────────────────────────────────────────────

const getTaskTimeline = async (taskId, user) => {
  const task = await getTaskById(taskId, user)
  if (!task) throw new Error('Task not found')

  const result = await db.query(
    `SELECT al.*, u.name AS user_name
     FROM audit_logs al
     JOIN users u ON al.user_id = u.id
     WHERE al.task_id = $1 AND al.organization_id = $2
     ORDER BY al.created_at ASC`,
    [taskId, user.organization_id]
  )
  return result.rows
}

module.exports = {
  getAllTasks,
  createTask,
  getTaskById,
  updateTask,
  deleteTask,
  getTrashedTasks,
  restoreTask,
  permanentDeleteTask,
  getOrgMembers,
  getOrgMemberCount,
  getComments,
  addComment,
  deleteComment,
  getTaskTimeline,
}
