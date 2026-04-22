import { useState, useEffect, useCallback } from 'react'
import { Plus, Pencil, Trash2, X, Check, UserCircle, CheckCircle2, AlertCircle,
         Calendar, Search, MessageSquare, ChevronDown, ChevronUp, Clock, Send,
         RotateCcw, Flame } from 'lucide-react'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/AuthContext'
import api from '../api/axios'

const statusConfig = {
  todo:        { label: 'Todo',        bg: '#f3f4f6', color: '#374151', dbg: '#1f2937', dc: '#9ca3af' },
  in_progress: { label: 'In Progress', bg: '#fef3c7', color: '#92400e', dbg: '#2d2006', dc: '#fbbf24' },
  done:        { label: 'Done',        bg: '#d1fae5', color: '#065f46', dbg: '#052e16', dc: '#34d399' },
}
const priorityConfig = {
  high:   { label: 'High',   bg: '#fef2f2', color: '#dc2626', dot: '#dc2626', dbg: '#2d0a0a', dc: '#f87171' },
  medium: { label: 'Medium', bg: '#fffbeb', color: '#d97706', dot: '#d97706', dbg: '#2d1f06', dc: '#fbbf24' },
  low:    { label: 'Low',    bg: '#f0fdf4', color: '#16a34a', dot: '#16a34a', dbg: '#052e16', dc: '#4ade80' },
}

const isOverdue = (t) => t.due_date && t.status !== 'done' && new Date(t.due_date) < new Date(new Date().toDateString())
const fmtDate   = (d) => d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : null
const fmtTime   = (d) => new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const isPrivileged = (role) => role === 'admin' || role === 'manager'

// ─── Loading Skeleton ─────────────────────────────────────────────────────────
function TaskSkeleton({ dm }) {
  const s = getStyles(dm)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {[1, 2, 3].map(i => (
        <div key={i} style={{ ...s.card, padding: '20px 24px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ ...shimmer(dm), width: '60%', height: '16px', borderRadius: '6px' }} />
            <div style={{ ...shimmer(dm), width: '40%', height: '12px', borderRadius: '6px' }} />
            <div style={{ display: 'flex', gap: '8px' }}>
              <div style={{ ...shimmer(dm), width: '70px', height: '22px', borderRadius: '20px' }} />
              <div style={{ ...shimmer(dm), width: '80px', height: '22px', borderRadius: '20px' }} />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

const shimmer = (dm) => ({
  background: dm
    ? 'linear-gradient(90deg, #374151 25%, #4b5563 50%, #374151 75%)'
    : 'linear-gradient(90deg, #f3f4f6 25%, #e5e7eb 50%, #f3f4f6 75%)',
  backgroundSize: '200% 100%',
  animation: 'shimmer 1.4s infinite',
})

export default function Tasks() {
  const { user, darkMode: dm } = useAuth()
  const [tasks, setTasks]           = useState([])
  const [trashedTasks, setTrashedTasks] = useState([])
  const [members, setMembers]       = useState([])
  const [loading, setLoading]       = useState(true)
  const [view, setView]             = useState('active')  // 'active' | 'trash'
  const [filter, setFilter]         = useState('all')
  const [search, setSearch]         = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 })
  const [showModal, setShowModal]   = useState(false)
  const [editTask, setEditTask]     = useState(null)
  const [form, setForm]             = useState({ title: '', description: '', status: 'todo', priority: 'medium', due_date: '', assigned_to: '' })
  const [saving, setSaving]         = useState(false)
  const [markingDone, setMarkingDone] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [restoringId, setRestoringId] = useState(null)
  const [error, setError]           = useState('')
  const [expandedTask, setExpandedTask] = useState(null)
  const [comments, setComments]     = useState({})
  const [timeline, setTimeline]     = useState({})
  const [commentInput, setCommentInput] = useState('')
  const [sendingComment, setSendingComment] = useState(false)
  const [activeTab, setActiveTab]   = useState('comments')

  const s = getStyles(dm)

  const fetchTasks = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (search) params.set('search', search)
    params.set('page', pagination.page)
    params.set('limit', pagination.limit)

    api.get(`/tasks?${params.toString()}`)
      .then(res => {
        setTasks(res.data.tasks || [])
        if (res.data.pagination) setPagination(p => ({ ...p, ...res.data.pagination }))
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [search, pagination.page, pagination.limit])

  const fetchTrashedTasks = useCallback(() => {
    if (view !== 'trash') return
    setLoading(true)
    api.get('/tasks/trash')
      .then(res => setTrashedTasks(res.data.tasks || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [view])

  useEffect(() => {
    if (view === 'active') fetchTasks()
    else fetchTrashedTasks()
  }, [view, fetchTasks, fetchTrashedTasks])

  useEffect(() => {
    if (isPrivileged(user?.role)) {
      api.get('/tasks/members').then(res => setMembers(res.data.members || [])).catch(() => {})
    }
  }, [user?.role])

  // Debounce search — reset to page 1 on new search
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput)
      setPagination(p => ({ ...p, page: 1 }))
    }, 350)
    return () => clearTimeout(t)
  }, [searchInput])

  const fetchComments = async (taskId) => {
    try {
      const res = await api.get(`/tasks/${taskId}/comments`)
      setComments(prev => ({ ...prev, [taskId]: res.data.comments }))
    } catch {}
  }

  const fetchTimeline = async (taskId) => {
    try {
      const res = await api.get(`/tasks/${taskId}/timeline`)
      setTimeline(prev => ({ ...prev, [taskId]: res.data.timeline }))
    } catch {}
  }

  const toggleExpand = (taskId) => {
    if (expandedTask === taskId) { setExpandedTask(null); return }
    setExpandedTask(taskId)
    setActiveTab('comments')
    setCommentInput('')
    fetchComments(taskId)
    fetchTimeline(taskId)
  }

  const handleSendComment = async (taskId) => {
    if (!commentInput.trim()) return
    setSendingComment(true)
    try {
      await api.post(`/tasks/${taskId}/comments`, { content: commentInput })
      setCommentInput('')
      fetchComments(taskId)
    } catch (err) {
      alert(err.response?.data?.message || 'Could not post comment')
    } finally { setSendingComment(false) }
  }

  const handleDeleteComment = async (taskId, commentId) => {
    try {
      await api.delete(`/tasks/comments/${commentId}`)
      fetchComments(taskId)
    } catch {}
  }

  const openCreate = () => {
    setEditTask(null)
    setForm({ title: '', description: '', status: 'todo', priority: 'medium', due_date: '', assigned_to: '' })
    setError(''); setShowModal(true)
  }

  const openEdit = (task) => {
    setEditTask(task)
    setForm({
      title: task.title, description: task.description || '',
      status: task.status, priority: task.priority || 'medium',
      due_date: task.due_date ? task.due_date.split('T')[0] : '',
      assigned_to: task.assigned_to || '',
    })
    setError(''); setShowModal(true)
  }

  const handleSave = async () => {
    if (!form.title.trim()) { setError('Title is required'); return }
    setSaving(true); setError('')
    try {
      const payload = {
        title: form.title, description: form.description,
        status: form.status, priority: form.priority, due_date: form.due_date || null,
        ...(isPrivileged(user?.role) && { assigned_to: form.assigned_to || null }),
      }
      if (editTask) await api.put(`/tasks/${editTask.id}`, payload)
      else          await api.post('/tasks', payload)
      setShowModal(false); fetchTasks()
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong')
    } finally { setSaving(false) }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Move this task to trash?')) return
    setDeletingId(id)
    try { await api.delete(`/tasks/${id}`); fetchTasks() }
    catch (err) { alert(err.response?.data?.message || 'Could not delete task') }
    finally { setDeletingId(null) }
  }

  const handleRestore = async (id) => {
    setRestoringId(id)
    try { await api.post(`/tasks/${id}/restore`); fetchTrashedTasks() }
    catch (err) { alert(err.response?.data?.message || 'Could not restore task') }
    finally { setRestoringId(null) }
  }

  const handlePermanentDelete = async (id) => {
    if (!window.confirm('Permanently delete this task? This cannot be undone.')) return
    setDeletingId(id)
    try { await api.delete(`/tasks/${id}/permanent`); fetchTrashedTasks() }
    catch (err) { alert(err.response?.data?.message || 'Could not permanently delete') }
    finally { setDeletingId(null) }
  }

  const handleMarkDone = async (task) => {
    setMarkingDone(task.id)
    try { await api.put(`/tasks/${task.id}`, { status: 'done' }); fetchTasks() }
    catch (err) { alert(err.response?.data?.message || 'Could not mark as done') }
    finally { setMarkingDone(null) }
  }

  const canEdit     = (t) => isPrivileged(user?.role) || t.created_by === user?.id
  const canDelete   = (t) => isPrivileged(user?.role) || t.created_by === user?.id
  const canMarkDone = (t) => user?.role === 'member' && t.assigned_to === user?.id && t.status !== 'done'

  const overdueCount = tasks.filter(isOverdue).length
  const filtered = filter === 'all'     ? tasks
    : filter === 'overdue' ? tasks.filter(isOverdue)
    : tasks.filter(t => t.status === filter)

  const tabs = [
    { key: 'all',         label: 'All',         count: tasks.length },
    { key: 'todo',        label: 'Todo',        count: tasks.filter(t => t.status === 'todo').length },
    { key: 'in_progress', label: 'In Progress', count: tasks.filter(t => t.status === 'in_progress').length },
    { key: 'done',        label: 'Done',        count: tasks.filter(t => t.status === 'done').length },
    ...(overdueCount > 0 ? [{ key: 'overdue', label: '⚠ Overdue', count: overdueCount }] : []),
  ]

  return (
    <div style={s.page}>
      <style>{`
        @keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
      `}</style>
      <Navbar />
      <main style={s.main}>

        {/* Header */}
        <div style={s.topBar}>
          <div>
            <h1 style={s.heading}>Tasks</h1>
            <p style={s.subheading}>
              {view === 'active' ? `${pagination.total} total` : `${trashedTasks.length} in trash`}
              {overdueCount > 0 && view === 'active' && <span style={s.overdueText}> · {overdueCount} overdue</span>}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              style={{ ...s.trashBtn, ...(view === 'trash' ? s.trashBtnActive : {}) }}
              onClick={() => setView(view === 'trash' ? 'active' : 'trash')}
            >
              <Trash2 size={14} />{view === 'trash' ? 'Back to Tasks' : 'Trash'}
            </button>
            {view === 'active' && (
              <button style={s.createBtn} onClick={openCreate} disabled={saving}>
                <Plus size={16} /> New Task
              </button>
            )}
          </div>
        </div>

        {/* ── ACTIVE TASKS VIEW ── */}
        {view === 'active' && (
          <>
            {/* Search */}
            <div style={s.searchWrap}>
              <Search size={15} color={dm ? '#6b7280' : '#9ca3af'} style={{ flexShrink: 0 }} />
              <input
                style={s.searchInput}
                placeholder="Search tasks by title or description..."
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
              />
              {searchInput && (
                <button style={s.clearSearch} onClick={() => { setSearchInput(''); setSearch('') }}>
                  <X size={13} />
                </button>
              )}
            </div>

            {overdueCount > 0 && (
              <div style={s.overdueBanner}>
                <AlertCircle size={15} color="#dc2626" />
                <span>{overdueCount} task{overdueCount > 1 ? 's are' : ' is'} overdue — please review.</span>
              </div>
            )}

            <div style={s.tabs}>
              {tabs.map(f => (
                <button key={f.key}
                  style={{ ...s.tab, ...(filter === f.key ? s.tabActive : {}), ...(f.key === 'overdue' ? s.tabOverdue : {}) }}
                  onClick={() => setFilter(f.key)}>
                  {f.label}
                  <span style={{ ...s.tabCount, ...(filter === f.key ? s.tabCountActive : {}) }}>{f.count}</span>
                </button>
              ))}
            </div>

            {loading ? <TaskSkeleton dm={dm} /> : filtered.length === 0 ? (
              <div style={s.emptyState}>
                <div style={s.emptyIcon}>📋</div>
                <p style={s.emptyTitle}>{search ? `No tasks match "${search}"` : 'No tasks here yet'}</p>
                <p style={s.emptySubtitle}>{search ? 'Try a different search term' : 'Create your first task to get started'}</p>
                {!search && <button style={s.createBtn} onClick={openCreate}><Plus size={14} /> Create Task</button>}
              </div>
            ) : (
              <>
                <div style={s.list}>
                  {filtered.map(task => {
                    const st      = statusConfig[task.status] || statusConfig.todo
                    const pr      = priorityConfig[task.priority] || priorityConfig.medium
                    const isDone  = task.status === 'done'
                    const overdue = isOverdue(task)
                    const isExp   = expandedTask === task.id
                    const taskComments = comments[task.id] || []
                    const taskTimeline = timeline[task.id] || []

                    return (
                      <div key={task.id} style={{ ...s.card, ...(isDone ? s.cardDone : {}), ...(overdue ? s.cardOverdue : {}) }}>
                        <div style={{ ...s.priorityStripe, background: pr.dot }} />
                        <div style={s.cardBody}>
                          <div style={s.cardLeft}>
                            <div style={s.cardTitleRow}>
                              <span style={{ ...s.cardTitle, ...(isDone ? s.cardTitleDone : {}) }}>{task.title}</span>
                              <span style={{ ...s.badge, background: dm ? pr.dbg : pr.bg, color: dm ? pr.dc : pr.color }}>
                                <span style={{ ...s.dot, background: pr.dot }} />{pr.label}
                              </span>
                              <span style={{ ...s.badge, background: dm ? st.dbg : st.bg, color: dm ? st.dc : st.color }}>{st.label}</span>
                            </div>
                            {task.description && <p style={s.cardDesc}>{task.description}</p>}
                            <div style={s.cardMetaRow}>
                              <p style={s.cardMeta}>By <strong>{task.creator_name || 'Unknown'}</strong> · {new Date(task.created_at).toLocaleDateString()}</p>
                              {task.assignee_name && (
                                <span style={s.assigneeBadge}><UserCircle size={12} />{task.assignee_name}</span>
                              )}
                              {task.due_date && (
                                <span style={{ ...s.dueBadge, ...(overdue ? s.dueBadgeOverdue : {}) }}>
                                  <Calendar size={11} />{overdue ? 'Overdue · ' : 'Due · '}{fmtDate(task.due_date)}
                                </span>
                              )}
                            </div>
                          </div>
                          <div style={s.cardActions}>
                            {canMarkDone(task) && (
                              <button style={{ ...s.markDoneBtn, ...(markingDone === task.id ? s.btnDisabled : {}) }}
                                onClick={() => handleMarkDone(task)} disabled={markingDone === task.id}>
                                <CheckCircle2 size={14} />{markingDone === task.id ? 'Saving...' : 'Mark Done'}
                              </button>
                            )}
                            <button style={s.iconBtn} onClick={() => toggleExpand(task.id)} title="Comments & Timeline">
                              <MessageSquare size={14} color={isExp ? '#6366f1' : (dm ? '#9ca3af' : '#6b7280')} />
                            </button>
                            {canEdit(task) && (
                              <button style={s.iconBtn} onClick={() => openEdit(task)} title="Edit" disabled={saving}>
                                <Pencil size={14} color={dm ? '#9ca3af' : '#6b7280'} />
                              </button>
                            )}
                            {canDelete(task) && (
                              <button
                                style={{ ...s.iconBtn, ...s.iconBtnRed, ...(deletingId === task.id ? s.btnDisabled : {}) }}
                                onClick={() => handleDelete(task.id)}
                                disabled={deletingId === task.id}
                                title="Move to Trash"
                              >
                                <Trash2 size={14} color={deletingId === task.id ? '#9ca3af' : '#ef4444'} />
                              </button>
                            )}
                            <button style={s.expandBtn} onClick={() => toggleExpand(task.id)}>
                              {isExp ? <ChevronUp size={14} color={dm ? '#9ca3af' : '#6b7280'} /> : <ChevronDown size={14} color={dm ? '#9ca3af' : '#6b7280'} />}
                            </button>
                          </div>
                        </div>

                        {/* Expanded panel */}
                        {isExp && (
                          <div style={s.expandPanel}>
                            <div style={s.panelTabs}>
                              <button style={{ ...s.panelTab, ...(activeTab === 'comments' ? s.panelTabActive : {}) }} onClick={() => setActiveTab('comments')}>
                                <MessageSquare size={13} /> Comments ({taskComments.length})
                              </button>
                              <button style={{ ...s.panelTab, ...(activeTab === 'timeline' ? s.panelTabActive : {}) }} onClick={() => setActiveTab('timeline')}>
                                <Clock size={13} /> Activity Timeline ({taskTimeline.length})
                              </button>
                            </div>

                            {activeTab === 'comments' && (
                              <div style={s.commentsSection}>
                                {taskComments.length === 0 ? (
                                  <p style={s.emptyPanel}>No comments yet. Be the first to comment!</p>
                                ) : (
                                  <div style={s.commentList}>
                                    {taskComments.map(c => (
                                      <div key={c.id} style={s.comment}>
                                        <div style={s.commentAvatar}>{c.user_name?.charAt(0)}</div>
                                        <div style={s.commentBody}>
                                          <div style={s.commentHeader}>
                                            <span style={s.commentAuthor}>{c.user_name}</span>
                                            <span style={s.commentTime}>{fmtTime(c.created_at)}</span>
                                            {(isPrivileged(user?.role) || c.user_id === user?.id) && (
                                              <button style={s.deleteCommentBtn} onClick={() => handleDeleteComment(task.id, c.id)}>
                                                <X size={11} />
                                              </button>
                                            )}
                                          </div>
                                          <p style={s.commentText}>{c.content}</p>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                                <div style={s.commentInputRow}>
                                  <div style={s.commentAvatar}>{user?.name?.charAt(0)}</div>
                                  <input
                                    style={s.commentInput}
                                    placeholder="Write a comment..."
                                    value={commentInput}
                                    onChange={e => setCommentInput(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSendComment(task.id)}
                                  />
                                  <button style={{ ...s.sendBtn, ...(sendingComment || !commentInput.trim() ? s.btnDisabled : {}) }}
                                    onClick={() => handleSendComment(task.id)} disabled={sendingComment || !commentInput.trim()}>
                                    <Send size={14} />
                                  </button>
                                </div>
                              </div>
                            )}

                            {activeTab === 'timeline' && (
                              <div style={s.timeline}>
                                {taskTimeline.length === 0 ? (
                                  <p style={s.emptyPanel}>No activity recorded yet.</p>
                                ) : (
                                  taskTimeline.map((event, i) => (
                                    <div key={event.id} style={s.timelineItem}>
                                      <div style={s.timelineLine}>
                                        <div style={{ ...s.timelineDot, background: event.action === 'CREATE' ? '#10b981' : event.action === 'DELETE' ? '#ef4444' : '#6366f1' }} />
                                        {i < taskTimeline.length - 1 && <div style={s.timelineConnector} />}
                                      </div>
                                      <div style={s.timelineContent}>
                                        <p style={s.timelineDetail}>{event.details}</p>
                                        <p style={s.timelineMeta}>{event.user_name} · {fmtTime(event.created_at)}</p>
                                      </div>
                                    </div>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>

                {/* Pagination */}
                {pagination.totalPages > 1 && (
                  <div style={s.pagination}>
                    <button
                      style={{ ...s.pageBtn, ...(pagination.page <= 1 ? s.pageBtnDisabled : {}) }}
                      onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))}
                      disabled={pagination.page <= 1}
                    >← Prev</button>
                    <span style={s.pageInfo}>Page {pagination.page} of {pagination.totalPages} · {pagination.total} tasks</span>
                    <button
                      style={{ ...s.pageBtn, ...(pagination.page >= pagination.totalPages ? s.pageBtnDisabled : {}) }}
                      onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))}
                      disabled={pagination.page >= pagination.totalPages}
                    >Next →</button>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* ── TRASH VIEW ── */}
        {view === 'trash' && (
          <>
            <div style={s.trashHeader}>
              <Flame size={16} color="#ef4444" />
              <span style={{ fontSize: '14px', color: dm ? '#9ca3af' : '#6b7280' }}>
                Tasks in trash can be restored or permanently deleted.
                {user?.role === 'admin' && ' Only admins can permanently delete.'}
              </span>
            </div>
            {loading ? <TaskSkeleton dm={dm} /> : trashedTasks.length === 0 ? (
              <div style={s.emptyState}>
                <div style={s.emptyIcon}>🗑️</div>
                <p style={s.emptyTitle}>Trash is empty</p>
                <p style={s.emptySubtitle}>Deleted tasks will appear here</p>
              </div>
            ) : (
              <div style={s.list}>
                {trashedTasks.map(task => (
                  <div key={task.id} style={{ ...s.card, opacity: 0.8 }}>
                    <div style={{ ...s.priorityStripe, background: '#ef4444' }} />
                    <div style={s.cardBody}>
                      <div style={s.cardLeft}>
                        <p style={{ ...s.cardTitle, textDecoration: 'line-through', color: dm ? '#6b7280' : '#9ca3af' }}>{task.title}</p>
                        <p style={s.cardMeta}>By {task.creator_name} · Deleted {fmtDate(task.deleted_at)}</p>
                      </div>
                      <div style={s.cardActions}>
                        <button
                          style={{ ...s.restoreBtn, ...(restoringId === task.id ? s.btnDisabled : {}) }}
                          onClick={() => handleRestore(task.id)}
                          disabled={restoringId === task.id}
                        >
                          <RotateCcw size={13} />{restoringId === task.id ? 'Restoring...' : 'Restore'}
                        </button>
                        {user?.role === 'admin' && (
                          <button
                            style={{ ...s.iconBtn, ...s.iconBtnRed, ...(deletingId === task.id ? s.btnDisabled : {}) }}
                            onClick={() => handlePermanentDelete(task.id)}
                            disabled={deletingId === task.id}
                            title="Permanently Delete"
                          >
                            <Trash2 size={14} color={deletingId === task.id ? '#9ca3af' : '#ef4444'} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {/* Create / Edit Modal */}
      {showModal && (
        <div style={s.overlay} onClick={() => setShowModal(false)}>
          <div style={s.modal} onClick={e => e.stopPropagation()}>
            <div style={s.modalHeader}>
              <h2 style={s.modalTitle}>{editTask ? 'Edit Task' : 'New Task'}</h2>
              <button style={s.closeBtn} onClick={() => setShowModal(false)} disabled={saving}><X size={18} /></button>
            </div>
            {error && <div style={s.errorBox}>{error}</div>}
            <div style={s.field}>
              <label style={s.label}>Title *</label>
              <input style={s.input} placeholder="Task title" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
            </div>
            <div style={s.field}>
              <label style={s.label}>Description</label>
              <textarea style={{ ...s.input, ...s.textarea }} placeholder="Optional description" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
            </div>
            <div style={s.row}>
              <div style={{ ...s.field, flex: 1 }}>
                <label style={s.label}>Priority</label>
                <select style={s.input} value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>
                  <option value="high">🔴 High</option>
                  <option value="medium">🟡 Medium</option>
                  <option value="low">🟢 Low</option>
                </select>
              </div>
              <div style={{ ...s.field, flex: 1 }}>
                <label style={s.label}>Status</label>
                <select style={s.input} value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                  <option value="todo">Todo</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                </select>
              </div>
            </div>
            <div style={s.field}>
              <label style={s.label}>Due Date</label>
              <input style={s.input} type="date" value={form.due_date} onChange={e => setForm({ ...form, due_date: e.target.value })} />
            </div>
            {isPrivileged(user?.role) && (
              <div style={s.field}>
                <label style={s.label}>Assign to</label>
                <select style={s.input} value={form.assigned_to} onChange={e => setForm({ ...form, assigned_to: e.target.value })}>
                  <option value="">— Unassigned —</option>
                  {members.map(m => <option key={m.id} value={m.id}>{m.name} ({m.role})</option>)}
                </select>
              </div>
            )}
            <div style={s.modalFooter}>
              <button style={s.cancelBtn} onClick={() => setShowModal(false)} disabled={saving}>Cancel</button>
              <button style={{ ...s.saveBtn, ...(saving ? s.btnDisabled : {}) }} onClick={handleSave} disabled={saving}>
                {saving
                  ? <><span style={s.spinner} />Saving...</>
                  : <><Check size={15} />{editTask ? 'Save Changes' : 'Create Task'}</>
                }
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const getStyles = (dm) => ({
  page:             { minHeight: '100vh', background: dm ? '#111827' : '#f8fafc' },
  main:             { maxWidth: '1280px', margin: '0 auto', padding: '32px 24px' },
  topBar:           { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '16px' },
  heading:          { fontSize: '24px', fontWeight: '700', color: dm ? '#f9fafb' : '#111827', margin: '0 0 4px' },
  subheading:       { fontSize: '14px', color: dm ? '#9ca3af' : '#6b7280', margin: 0 },
  overdueText:      { color: '#dc2626', fontWeight: '600' },
  createBtn:        { display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 18px', background: '#6366f1', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' },
  trashBtn:         { display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 16px', background: dm ? '#1f2937' : '#fff', color: dm ? '#9ca3af' : '#6b7280', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, borderRadius: '8px', fontSize: '13px', fontWeight: '500', cursor: 'pointer' },
  trashBtnActive:   { background: dm ? '#2d0a0a' : '#fef2f2', color: '#ef4444', borderColor: '#fca5a5' },
  trashHeader:      { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', padding: '10px 14px', background: dm ? '#2d0a0a' : '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px' },
  searchWrap:       { display: 'flex', alignItems: 'center', gap: '10px', background: dm ? '#1f2937' : '#fff', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, borderRadius: '10px', padding: '10px 14px', marginBottom: '14px' },
  searchInput:      { flex: 1, border: 'none', outline: 'none', fontSize: '14px', background: 'transparent', color: dm ? '#f9fafb' : '#111827' },
  clearSearch:      { background: 'none', border: 'none', cursor: 'pointer', color: dm ? '#6b7280' : '#9ca3af', display: 'flex', padding: '2px' },
  overdueBanner:    { display: 'flex', alignItems: 'center', gap: '8px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '10px 16px', marginBottom: '14px', fontSize: '13px', color: '#dc2626', fontWeight: '500' },
  tabs:             { display: 'flex', gap: '4px', marginBottom: '20px', background: dm ? '#1f2937' : '#f3f4f6', padding: '4px', borderRadius: '10px', width: 'fit-content', flexWrap: 'wrap' },
  tab:              { display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 14px', background: 'none', border: 'none', borderRadius: '7px', fontSize: '13px', fontWeight: '500', color: dm ? '#9ca3af' : '#6b7280', cursor: 'pointer' },
  tabActive:        { background: dm ? '#374151' : '#fff', color: dm ? '#f9fafb' : '#111827', boxShadow: '0 1px 4px rgba(0,0,0,0.1)' },
  tabOverdue:       { color: '#dc2626' },
  tabCount:         { background: dm ? '#374151' : '#e5e7eb', color: dm ? '#9ca3af' : '#6b7280', borderRadius: '10px', padding: '1px 7px', fontSize: '11px', fontWeight: '600' },
  tabCountActive:   { background: dm ? '#312e81' : '#ede9fe', color: '#818cf8' },
  list:             { display: 'flex', flexDirection: 'column', gap: '10px' },
  card:             { background: dm ? '#1f2937' : '#fff', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, borderRadius: '12px', overflow: 'hidden', position: 'relative' },
  cardOverdue:      { border: '1px solid #fca5a5' },
  cardDone:         { opacity: 0.7 },
  priorityStripe:   { position: 'absolute', left: 0, top: 0, bottom: 0, width: '4px' },
  cardBody:         { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px 16px 24px' },
  cardLeft:         { flex: 1, minWidth: 0 },
  cardTitleRow:     { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' },
  cardTitle:        { fontSize: '14px', fontWeight: '600', color: dm ? '#f9fafb' : '#111827' },
  cardTitleDone:    { textDecoration: 'line-through', color: dm ? '#6b7280' : '#9ca3af' },
  badge:            { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: '500', padding: '2px 8px', borderRadius: '20px', flexShrink: 0 },
  dot:              { width: '6px', height: '6px', borderRadius: '50%', flexShrink: 0 },
  cardDesc:         { fontSize: '13px', color: dm ? '#9ca3af' : '#6b7280', margin: '0 0 4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  cardMetaRow:      { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' },
  cardMeta:         { fontSize: '12px', color: dm ? '#6b7280' : '#9ca3af', margin: 0 },
  assigneeBadge:    { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: '500', color: '#818cf8', background: dm ? '#312e81' : '#ede9fe', padding: '2px 8px', borderRadius: '20px' },
  dueBadge:         { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: dm ? '#9ca3af' : '#6b7280', background: dm ? '#374151' : '#f3f4f6', padding: '2px 8px', borderRadius: '20px' },
  dueBadgeOverdue:  { color: '#ef4444', background: dm ? '#2d0a0a' : '#fef2f2' },
  cardActions:      { display: 'flex', alignItems: 'center', gap: '6px', marginLeft: '16px' },
  markDoneBtn:      { display: 'flex', alignItems: 'center', gap: '5px', padding: '6px 12px', background: dm ? '#052e16' : '#d1fae5', color: '#34d399', border: '1px solid #34d399', borderRadius: '6px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' },
  restoreBtn:       { display: 'flex', alignItems: 'center', gap: '5px', padding: '6px 12px', background: dm ? '#1e1b4b' : '#ede9fe', color: '#818cf8', border: '1px solid #818cf8', borderRadius: '6px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' },
  iconBtn:          { background: dm ? '#374151' : '#f9fafb', border: `1px solid ${dm ? '#4b5563' : '#e5e7eb'}`, borderRadius: '6px', padding: '6px', cursor: 'pointer', display: 'flex' },
  iconBtnRed:       { background: dm ? '#2d0a0a' : '#fef2f2', borderColor: '#fca5a5' },
  expandBtn:        { background: 'none', border: 'none', cursor: 'pointer', display: 'flex', padding: '4px' },
  btnDisabled:      { opacity: 0.5, cursor: 'not-allowed' },
  // Empty states
  emptyState:       { display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '60px 20px', background: dm ? '#1f2937' : '#fff', borderRadius: '12px', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, gap: '8px' },
  emptyIcon:        { fontSize: '40px', marginBottom: '8px' },
  emptyTitle:       { fontSize: '16px', fontWeight: '600', color: dm ? '#f9fafb' : '#111827', margin: 0 },
  emptySubtitle:    { fontSize: '14px', color: dm ? '#6b7280' : '#9ca3af', margin: '0 0 16px', textAlign: 'center' },
  // Pagination
  pagination:       { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '16px', marginTop: '24px', padding: '16px' },
  pageBtn:          { padding: '8px 16px', background: dm ? '#1f2937' : '#fff', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, borderRadius: '8px', fontSize: '13px', fontWeight: '500', color: dm ? '#d1d5db' : '#374151', cursor: 'pointer' },
  pageBtnDisabled:  { opacity: 0.4, cursor: 'not-allowed' },
  pageInfo:         { fontSize: '13px', color: dm ? '#9ca3af' : '#6b7280' },
  // Expanded panel
  expandPanel:      { borderTop: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, padding: '16px 20px 16px 24px' },
  panelTabs:        { display: 'flex', gap: '4px', marginBottom: '16px' },
  panelTab:         { display: 'flex', alignItems: 'center', gap: '6px', padding: '5px 12px', background: 'none', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, borderRadius: '6px', fontSize: '12px', fontWeight: '500', color: dm ? '#9ca3af' : '#6b7280', cursor: 'pointer' },
  panelTabActive:   { background: '#6366f1', color: '#fff', borderColor: '#6366f1' },
  commentsSection:  { display: 'flex', flexDirection: 'column', gap: '12px' },
  commentList:      { display: 'flex', flexDirection: 'column', gap: '10px' },
  comment:          { display: 'flex', gap: '10px' },
  commentAvatar:    { width: '28px', height: '28px', borderRadius: '50%', background: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '700', color: '#fff', flexShrink: 0 },
  commentBody:      { flex: 1, background: dm ? '#374151' : '#f9fafb', borderRadius: '8px', padding: '8px 12px' },
  commentHeader:    { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' },
  commentAuthor:    { fontSize: '12px', fontWeight: '600', color: dm ? '#f9fafb' : '#111827' },
  commentTime:      { fontSize: '11px', color: dm ? '#6b7280' : '#9ca3af', flex: 1 },
  deleteCommentBtn: { background: 'none', border: 'none', cursor: 'pointer', color: dm ? '#6b7280' : '#9ca3af', display: 'flex', padding: '1px' },
  commentText:      { fontSize: '13px', color: dm ? '#d1d5db' : '#374151', margin: 0 },
  commentInputRow:  { display: 'flex', alignItems: 'center', gap: '8px' },
  commentInput:     { flex: 1, padding: '8px 12px', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, borderRadius: '8px', fontSize: '13px', background: dm ? '#374151' : '#fff', color: dm ? '#f9fafb' : '#111827', outline: 'none' },
  sendBtn:          { padding: '8px 12px', background: '#6366f1', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center' },
  emptyPanel:       { fontSize: '13px', color: dm ? '#6b7280' : '#9ca3af', textAlign: 'center', padding: '16px 0' },
  timeline:         { display: 'flex', flexDirection: 'column', gap: '0' },
  timelineItem:     { display: 'flex', gap: '12px' },
  timelineLine:     { display: 'flex', flexDirection: 'column', alignItems: 'center', width: '20px', flexShrink: 0 },
  timelineDot:      { width: '10px', height: '10px', borderRadius: '50%', flexShrink: 0, marginTop: '3px' },
  timelineConnector:{ width: '2px', flex: 1, background: dm ? '#374151' : '#e5e7eb', margin: '4px 0' },
  timelineContent:  { flex: 1, paddingBottom: '14px' },
  timelineDetail:   { fontSize: '13px', color: dm ? '#d1d5db' : '#374151', margin: '0 0 2px', fontWeight: '500' },
  timelineMeta:     { fontSize: '11px', color: dm ? '#6b7280' : '#9ca3af', margin: 0 },
  // Modal
  overlay:          { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200 },
  modal:            { background: dm ? '#1f2937' : '#fff', borderRadius: '14px', padding: '28px', width: '100%', maxWidth: '480px', boxShadow: '0 20px 60px rgba(0,0,0,0.2)', maxHeight: '90vh', overflowY: 'auto' },
  modalHeader:      { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' },
  modalTitle:       { fontSize: '18px', fontWeight: '700', color: dm ? '#f9fafb' : '#111827', margin: 0 },
  closeBtn:         { background: 'none', border: 'none', cursor: 'pointer', padding: '4px', display: 'flex', color: dm ? '#9ca3af' : '#6b7280' },
  errorBox:         { background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '10px 14px', borderRadius: '8px', fontSize: '13px', marginBottom: '16px' },
  row:              { display: 'flex', gap: '12px' },
  field:            { marginBottom: '16px' },
  label:            { display: 'block', fontSize: '13px', fontWeight: '500', color: dm ? '#d1d5db' : '#374151', marginBottom: '6px' },
  input:            { width: '100%', padding: '10px 12px', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, borderRadius: '8px', fontSize: '14px', color: dm ? '#f9fafb' : '#111827', background: dm ? '#374151' : '#fff', outline: 'none', boxSizing: 'border-box' },
  textarea:         { minHeight: '80px', resize: 'vertical' },
  modalFooter:      { display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' },
  cancelBtn:        { padding: '9px 18px', background: dm ? '#374151' : '#f3f4f6', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '500', color: dm ? '#d1d5db' : '#374151', cursor: 'pointer' },
  saveBtn:          { display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 18px', background: '#6366f1', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' },
  spinner:          { width: '14px', height: '14px', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.6s linear infinite', display: 'inline-block' },
})
