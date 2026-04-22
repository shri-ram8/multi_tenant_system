import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ListTodo, Clock, CheckCircle2, Plus, ArrowRight, TrendingUp,
         Key, Copy, Check, AlertCircle, Calendar, Users } from 'lucide-react'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/AuthContext'
import api from '../api/axios'

const statusConfig = {
  todo:        { label: 'Todo',        bg: '#f3f4f6', color: '#374151', dbg: '#1f2937', dc: '#9ca3af' },
  in_progress: { label: 'In Progress', bg: '#fef3c7', color: '#92400e', dbg: '#2d2006', dc: '#fbbf24' },
  done:        { label: 'Done',        bg: '#d1fae5', color: '#065f46', dbg: '#052e16', dc: '#34d399' },
}
const priorityConfig = {
  high:   { label: 'High',   dot: '#dc2626' },
  medium: { label: 'Medium', dot: '#d97706' },
  low:    { label: 'Low',    dot: '#16a34a' },
}

const isOverdue = (t) => t.due_date && t.status !== 'done' && new Date(t.due_date) < new Date(new Date().toDateString())

const weekTrend = (tasks, filterFn = () => true) => {
  const now = new Date()
  const startOfThisWeek = new Date(now)
  startOfThisWeek.setDate(now.getDate() - now.getDay())
  startOfThisWeek.setHours(0, 0, 0, 0)
  const startOfLastWeek = new Date(startOfThisWeek)
  startOfLastWeek.setDate(startOfThisWeek.getDate() - 7)
  const thisWeek = tasks.filter(t => filterFn(t) && new Date(t.created_at) >= startOfThisWeek).length
  const lastWeek = tasks.filter(t => filterFn(t) && new Date(t.created_at) >= startOfLastWeek && new Date(t.created_at) < startOfThisWeek).length
  if (lastWeek === 0) return thisWeek > 0 ? { value: 100, positive: true } : null
  const pct = Math.round(((thisWeek - lastWeek) / lastWeek) * 100)
  return { value: Math.abs(pct), positive: pct >= 0 }
}

// ─── Skeleton Card ────────────────────────────────────────────────────────────
function StatCardSkeleton({ dm }) {
  const shimmer = {
    background: dm
      ? 'linear-gradient(90deg, #374151 25%, #4b5563 50%, #374151 75%)'
      : 'linear-gradient(90deg, #f3f4f6 25%, #e5e7eb 50%, #f3f4f6 75%)',
    backgroundSize: '200% 100%',
    animation: 'shimmer 1.4s infinite',
    borderRadius: '6px',
  }
  return (
    <div style={{
      background: dm ? '#1f2937' : '#fff',
      border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`,
      borderRadius: '12px', padding: '24px',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
          <div style={{ ...shimmer, width: '80px', height: '13px' }} />
          <div style={{ ...shimmer, width: '50px', height: '28px' }} />
          <div style={{ ...shimmer, width: '110px', height: '12px' }} />
        </div>
        <div style={{ ...shimmer, width: '40px', height: '40px', borderRadius: '8px' }} />
      </div>
    </div>
  )
}

function StatCard({ title, value, icon: Icon, trend, accent, loading, dm }) {
  const s = getCardStyles(dm)
  if (loading) return <StatCardSkeleton dm={dm} />
  return (
    <div style={{ ...s.card, ...(accent ? { borderColor: accent + '50' } : {}) }}>
      <div style={s.inner}>
        <div>
          <p style={s.label}>{title}</p>
          <p style={{ ...s.value, ...(accent ? { color: accent } : {}) }}>{value}</p>
          {trend  && <p style={{ ...s.trend, color: trend.positive ? '#10b981' : '#ef4444' }}>{trend.positive ? '↑' : '↓'} {trend.value}% vs last week</p>}
          {!trend && <p style={{ ...s.trend, color: dm ? '#4b5563' : '#9ca3af' }}>No data yet</p>}
        </div>
        {Icon && (
          <div style={{ ...s.iconWrap, background: accent ? accent + '20' : (dm ? '#312e81' : '#ede9fe') }}>
            <Icon size={20} color={accent || '#818cf8'} />
          </div>
        )}
      </div>
    </div>
  )
}

function InviteCodeCard({ user, dm }) {
  const [copied, setCopied] = useState(false)
  const s = getInviteStyles(dm)
  const handleCopy = () => {
    navigator.clipboard.writeText(user.invite_code)
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div style={s.card}>
      <div style={s.left}>
        <div style={s.iconWrap}><Key size={18} color="#818cf8" /></div>
        <div>
          <p style={s.label}>Organization Invite Code</p>
          <p style={s.sub}>Share with members to join <strong>{user.organization_name}</strong></p>
        </div>
      </div>
      <div style={s.right}>
        <span style={s.code}>{user.invite_code}</span>
        <button onClick={handleCopy} style={{ ...s.copyBtn, ...(copied ? s.copySuccess : {}) }}>
          {copied ? <Check size={14} /> : <Copy size={14} />}{copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { user, darkMode: dm } = useAuth()
  const [tasks, setTasks]           = useState([])
  const [memberCount, setMemberCount] = useState(null)
  const [loading, setLoading]       = useState(true)
  const isPrivileged = user?.role === 'admin' || user?.role === 'manager'

  useEffect(() => {
    api.get('/tasks?limit=100')       // fetch up to 100 for dashboard stats
      .then(res => setTasks(res.data.tasks || []))
      .catch(() => {})
      .finally(() => setLoading(false))

    api.get('/tasks/member-count')
      .then(res => setMemberCount(res.data.count))
      .catch(() => {})
  }, [])

  const overdueTasks = tasks.filter(isOverdue)
  const stats = {
    total:      tasks.length,
    inProgress: tasks.filter(t => t.status === 'in_progress').length,
    done:       tasks.filter(t => t.status === 'done').length,
    overdue:    overdueTasks.length,
  }
  const trends = {
    total:      weekTrend(tasks),
    inProgress: weekTrend(tasks, t => t.status === 'in_progress'),
    done:       weekTrend(tasks, t => t.status === 'done'),
  }
  const recentTasks = tasks.slice(0, 4)
  const s = getStyles(dm)

  return (
    <div style={s.page}>
      <style>{`
        @keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
        @keyframes spin     { to { transform: rotate(360deg); } }
      `}</style>
      <Navbar />
      <main style={s.main}>
        <div style={s.welcome}>
          <h1 style={s.heading}>
            Welcome back, {user?.name?.split(' ')[0]} 👋
            {user?.role === 'manager' && <span style={s.roleBadge}>Manager</span>}
          </h1>
          <p style={s.subheading}>Here's what's happening with your tasks today.</p>
        </div>

        {user?.role === 'admin' && user?.invite_code && <InviteCodeCard user={user} dm={dm} />}

        {!loading && stats.overdue > 0 && (
          <div style={s.overdueBanner}>
            <AlertCircle size={15} color="#dc2626" />
            <span><strong>{stats.overdue} task{stats.overdue > 1 ? 's are' : ' is'} overdue.</strong></span>
            <Link to="/tasks" style={s.overdueLink}>View overdue →</Link>
          </div>
        )}

        <div style={s.statsGrid}>
          <StatCard title="Total Tasks"   value={stats.total}      icon={ListTodo}     trend={trends.total}      loading={loading} dm={dm} />
          <StatCard title="In Progress"   value={stats.inProgress} icon={Clock}        trend={trends.inProgress} loading={loading} dm={dm} />
          <StatCard title="Completed"     value={stats.done}       icon={CheckCircle2} trend={trends.done}       loading={loading} dm={dm} />
          <StatCard title="Overdue"       value={stats.overdue}    icon={AlertCircle}  trend={null} accent={stats.overdue > 0 ? '#ef4444' : undefined} loading={loading} dm={dm} />
          {memberCount !== null && (
            <StatCard title="Team Members" value={memberCount}     icon={Users}        trend={null} accent="#06b6d4" loading={false} dm={dm} />
          )}
        </div>

        <div style={s.section}>
          <h2 style={s.sectionTitle}>Quick Actions</h2>
          <div style={s.actions}>
            <Link to="/tasks" style={s.primaryBtn}><Plus size={16} />Create Task</Link>
            <Link to="/tasks" style={s.outlineBtn}><TrendingUp size={16} />View All Tasks</Link>
            {isPrivileged && (
              <Link to="/audit" style={s.outlineBtn}><Clock size={16} />Audit Logs</Link>
            )}
            <Link to="/profile" style={s.outlineBtn}><Users size={16} />My Profile</Link>
          </div>
        </div>

        <div style={s.section}>
          <div style={s.sectionHeader}>
            <h2 style={s.sectionTitle}>Recent Tasks</h2>
            <Link to="/tasks" style={s.viewAll}>View all <ArrowRight size={14} /></Link>
          </div>

          {loading ? (
            // Loading skeleton for recent tasks list
            <div style={s.taskList}>
              {[1, 2, 3].map(i => {
                const shimmer = {
                  background: dm
                    ? 'linear-gradient(90deg, #374151 25%, #4b5563 50%, #374151 75%)'
                    : 'linear-gradient(90deg, #f3f4f6 25%, #e5e7eb 50%, #f3f4f6 75%)',
                  backgroundSize: '200% 100%',
                  animation: 'shimmer 1.4s infinite',
                  borderRadius: '6px',
                }
                return (
                  <div key={i} style={{ ...s.taskRow }}>
                    <div style={{ ...s.priorityStripe, background: dm ? '#374151' : '#e5e7eb' }} />
                    <div style={s.taskLeft}>
                      <div style={{ display: 'flex', gap: '8px', marginBottom: '8px', alignItems: 'center' }}>
                        <div style={{ ...shimmer, width: '45%', height: '14px' }} />
                        <div style={{ ...shimmer, width: '70px', height: '20px', borderRadius: '20px' }} />
                      </div>
                      <div style={{ ...shimmer, width: '30%', height: '12px' }} />
                    </div>
                    <div style={{ ...shimmer, width: '60px', height: '12px' }} />
                  </div>
                )
              })}
            </div>
          ) : recentTasks.length === 0 ? (
            <div style={s.emptyState}>
              <div style={s.emptyIcon}>📋</div>
              <p style={s.emptyTitle}>No tasks yet</p>
              <p style={s.emptySubtitle}>Create your first task to get started</p>
              <Link to="/tasks" style={s.primaryBtn}><Plus size={14} /> Create Task</Link>
            </div>
          ) : (
            <div style={s.taskList}>
              {recentTasks.map(task => {
                const st = statusConfig[task.status] || statusConfig.todo
                const pr = priorityConfig[task.priority] || priorityConfig.medium
                const overdue = isOverdue(task)
                return (
                  <div key={task.id} style={{ ...s.taskRow, ...(overdue ? s.taskRowOverdue : {}) }}>
                    <div style={{ ...s.priorityStripe, background: pr.dot }} />
                    <div style={s.taskLeft}>
                      <div style={s.taskTitleRow}>
                        <span style={s.taskTitle}>{task.title}</span>
                        <span style={{ ...s.badge, background: dm ? st.dbg : st.bg, color: dm ? st.dc : st.color }}>{st.label}</span>
                      </div>
                      <div style={s.taskMetaRow}>
                        <p style={s.taskMeta}>{task.creator_name || 'Unknown'}</p>
                        {task.assignee_name && <p style={{ ...s.taskMeta, color: '#818cf8' }}>→ {task.assignee_name}</p>}
                        {task.due_date && (
                          <span style={{ ...s.dueBadge, ...(overdue ? s.dueBadgeOverdue : {}) }}>
                            <Calendar size={10} />{overdue ? 'Overdue · ' : 'Due · '}{new Date(task.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </span>
                        )}
                      </div>
                    </div>
                    <p style={s.taskDate}>{new Date(task.created_at).toLocaleDateString()}</p>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

const getCardStyles = (dm) => ({
  card:     { background: dm ? '#1f2937' : '#fff', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, borderRadius: '12px', padding: '24px' },
  inner:    { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' },
  label:    { fontSize: '13px', fontWeight: '500', color: dm ? '#9ca3af' : '#6b7280', margin: '0 0 8px' },
  value:    { fontSize: '28px', fontWeight: '700', color: dm ? '#f9fafb' : '#111827', margin: 0 },
  trend:    { fontSize: '12px', fontWeight: '500', margin: '4px 0 0' },
  iconWrap: { borderRadius: '8px', padding: '10px', display: 'flex' },
})
const getInviteStyles = (dm) => ({
  card:        { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px', background: dm ? '#1e1b4b' : 'linear-gradient(135deg, #eef2ff, #faf5ff)', border: `1px solid ${dm ? '#4338ca' : '#c7d2fe'}`, borderRadius: '12px', padding: '20px 24px', marginBottom: '24px' },
  left:        { display: 'flex', alignItems: 'center', gap: '14px' },
  iconWrap:    { background: dm ? '#312e81' : '#e0e7ff', borderRadius: '8px', padding: '10px', display: 'flex', flexShrink: 0 },
  label:       { fontSize: '14px', fontWeight: '600', color: dm ? '#a5b4fc' : '#3730a3', margin: '0 0 2px' },
  sub:         { fontSize: '12px', color: dm ? '#818cf8' : '#6b7280', margin: 0 },
  right:       { display: 'flex', alignItems: 'center', gap: '12px' },
  code:        { fontFamily: 'monospace', fontSize: '18px', fontWeight: '700', letterSpacing: '3px', color: '#818cf8', background: dm ? '#1e1b4b' : '#fff', border: `2px dashed ${dm ? '#4338ca' : '#a5b4fc'}`, borderRadius: '8px', padding: '8px 18px' },
  copyBtn:     { display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', background: '#6366f1', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' },
  copySuccess: { background: '#059669' },
})
const getStyles = (dm) => ({
  page:            { minHeight: '100vh', background: dm ? '#111827' : '#f8fafc' },
  main:            { maxWidth: '1280px', margin: '0 auto', padding: '32px 24px' },
  welcome:         { marginBottom: '24px' },
  heading:         { fontSize: '26px', fontWeight: '700', color: dm ? '#f9fafb' : '#111827', margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: '10px' },
  subheading:      { fontSize: '14px', color: dm ? '#9ca3af' : '#6b7280', margin: 0 },
  roleBadge:       { fontSize: '12px', fontWeight: '600', background: dm ? '#1e3a2f' : '#d1fae5', color: '#10b981', padding: '3px 10px', borderRadius: '20px', verticalAlign: 'middle' },
  overdueBanner:   { display: 'flex', alignItems: 'center', gap: '10px', background: dm ? '#2d0a0a' : '#fef2f2', border: '1px solid #fca5a5', borderRadius: '8px', padding: '12px 16px', marginBottom: '24px', fontSize: '13px', color: '#ef4444' },
  overdueLink:     { marginLeft: 'auto', color: '#ef4444', fontWeight: '600', textDecoration: 'none', fontSize: '13px' },
  statsGrid:       { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '32px' },
  section:         { marginBottom: '32px' },
  sectionHeader:   { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' },
  sectionTitle:    { fontSize: '16px', fontWeight: '600', color: dm ? '#f9fafb' : '#111827', margin: '0 0 16px' },
  actions:         { display: 'flex', flexWrap: 'wrap', gap: '12px' },
  primaryBtn:      { display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 18px', background: '#6366f1', color: '#fff', borderRadius: '8px', textDecoration: 'none', fontSize: '13px', fontWeight: '600' },
  outlineBtn:      { display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 18px', background: dm ? '#1f2937' : '#fff', color: dm ? '#d1d5db' : '#374151', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, borderRadius: '8px', textDecoration: 'none', fontSize: '13px', fontWeight: '500' },
  viewAll:         { display: 'flex', alignItems: 'center', gap: '4px', color: '#818cf8', fontSize: '13px', fontWeight: '500', textDecoration: 'none' },
  // Empty state
  emptyState:      { display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '48px 20px', background: dm ? '#1f2937' : '#fff', borderRadius: '12px', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, gap: '8px' },
  emptyIcon:       { fontSize: '36px', marginBottom: '8px' },
  emptyTitle:      { fontSize: '16px', fontWeight: '600', color: dm ? '#f9fafb' : '#111827', margin: 0 },
  emptySubtitle:   { fontSize: '14px', color: dm ? '#6b7280' : '#9ca3af', margin: '0 0 12px', textAlign: 'center' },
  // Task list
  taskList:        { display: 'flex', flexDirection: 'column', gap: '10px' },
  taskRow:         { display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: dm ? '#1f2937' : '#fff', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, borderRadius: '10px', padding: '14px 20px', position: 'relative', paddingLeft: '24px', overflow: 'hidden' },
  taskRowOverdue:  { border: '1px solid #fca5a5' },
  priorityStripe:  { position: 'absolute', left: 0, top: 0, bottom: 0, width: '4px' },
  taskLeft:        { flex: 1, minWidth: 0 },
  taskTitleRow:    { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' },
  taskTitle:       { fontSize: '14px', fontWeight: '600', color: dm ? '#f9fafb' : '#111827' },
  badge:           { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: '500', padding: '2px 8px', borderRadius: '20px' },
  taskMetaRow:     { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' },
  taskMeta:        { fontSize: '12px', color: dm ? '#6b7280' : '#9ca3af', margin: 0 },
  dueBadge:        { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: dm ? '#9ca3af' : '#6b7280', background: dm ? '#374151' : '#f3f4f6', padding: '2px 7px', borderRadius: '20px' },
  dueBadgeOverdue: { color: '#ef4444', background: dm ? '#2d0a0a' : '#fef2f2' },
  taskDate:        { fontSize: '11px', color: dm ? '#6b7280' : '#9ca3af', marginLeft: '16px', flexShrink: 0 },
})
