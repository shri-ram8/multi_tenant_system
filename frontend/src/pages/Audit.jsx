import { useState, useEffect } from 'react'
import { ShieldAlert, Plus, RefreshCcw, Trash2 } from 'lucide-react'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/AuthContext'
import api from '../api/axios'

const actionConfig = {
  CREATE: { label: 'Create', bg: '#d1fae5', color: '#065f46', darkBg: '#064e3b', darkColor: '#6ee7b7', icon: Plus },
  UPDATE: { label: 'Update', bg: '#fef3c7', color: '#92400e', darkBg: '#451a03', darkColor: '#fcd34d', icon: RefreshCcw },
  DELETE: { label: 'Delete', bg: '#fee2e2', color: '#991b1b', darkBg: '#450a0a', darkColor: '#fca5a5', icon: Trash2 },
}

export default function Audit() {
  const { user, darkMode: dm } = useAuth()
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [accessDenied, setAccessDenied] = useState(false)
  const s = getStyles(dm)

  useEffect(() => {
    if (!user) return
    if (user.role !== 'admin') {
      setAccessDenied(true)
      setLoading(false)
      return
    }
    api.get('/audit')
      .then(res => setLogs(res.data.logs || res.data || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [user?.role])

  const stats = {
    total: logs.length,
    creates: logs.filter(l => l.action === 'CREATE').length,
    updates: logs.filter(l => l.action === 'UPDATE').length,
    deletes: logs.filter(l => l.action === 'DELETE').length,
  }

  if (accessDenied) {
    return (
      <div style={s.page}>
        <Navbar />
        <main style={s.main}>
          <div style={s.denied}>
            <ShieldAlert size={40} color="#dc2626" />
            <h2 style={{ color: dm ? '#f9fafb' : '#111827', margin: '12px 0 4px' }}>Access Denied</h2>
            <p style={{ color: dm ? '#9ca3af' : '#6b7280', fontSize: '14px' }}>Only admins can view audit logs.</p>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div style={s.page}>
      <Navbar />
      <main style={s.main}>
        <div style={s.header}>
          <div style={s.headerIcon}><ShieldAlert size={20} color="#6366f1" /></div>
          <div>
            <h1 style={s.heading}>Audit Logs</h1>
            <p style={s.subheading}>Track all task changes across your organization</p>
          </div>
        </div>

        <div style={s.statsGrid}>
          {[
            { title: 'Total Actions', value: stats.total },
            { title: 'Creates',       value: stats.creates, borderColor: '#10b981' },
            { title: 'Updates',       value: stats.updates, borderColor: '#f59e0b' },
            { title: 'Deletes',       value: stats.deletes, borderColor: '#ef4444' },
          ].map(({ title, value, borderColor }) => (
            <div key={title} style={{ ...s.statCard, ...(borderColor ? { borderLeft: `4px solid ${borderColor}` } : {}) }}>
              <p style={s.statLabel}>{title}</p>
              <p style={s.statValue}>{value}</p>
            </div>
          ))}
        </div>

        {loading ? (
          <div style={s.loadingText}>Loading audit logs...</div>
        ) : (
          <div style={s.tableWrap}>
            <table style={s.table}>
              <thead>
                <tr style={s.thead}>
                  <th style={s.th}>Action</th>
                  <th style={s.th}>User</th>
                  <th style={s.th}>Details</th>
                  <th style={s.th}>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr><td colSpan={4} style={s.emptyCell}>No audit logs yet</td></tr>
                ) : logs.map(log => {
                  const a = actionConfig[log.action] || actionConfig.CREATE
                  const Icon = a.icon
                  const badgeStyle = {
                    ...s.actionBadge,
                    background: dm ? a.darkBg : a.bg,
                    color: dm ? a.darkColor : a.color,
                  }
                  return (
                    <tr key={log.id} style={s.tr}>
                      <td style={s.td}>
                        <span style={badgeStyle}>
                          <Icon size={11} />{a.label}
                        </span>
                      </td>
                      <td style={s.td}>
                        <div style={s.userCell}>
                          <div style={s.userAvatar}>{(log.user_name || 'U').charAt(0)}</div>
                          <span style={s.userName}>{log.user_name || 'Unknown'}</span>
                        </div>
                      </td>
                      <td style={s.td}><span style={s.detailText}>{log.details || '—'}</span></td>
                      <td style={s.td}><span style={s.timestamp}>{new Date(log.created_at).toLocaleString()}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  )
}

const getStyles = (dm) => ({
  page:        { minHeight: '100vh', background: dm ? '#111827' : '#f8fafc' },
  main:        { maxWidth: '1280px', margin: '0 auto', padding: '32px 24px' },
  header:      { display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '28px' },
  headerIcon:  { background: dm ? '#312e81' : '#ede9fe', borderRadius: '10px', padding: '10px', display: 'flex' },
  heading:     { fontSize: '24px', fontWeight: '700', color: dm ? '#f9fafb' : '#111827', margin: '0 0 4px' },
  subheading:  { fontSize: '14px', color: dm ? '#9ca3af' : '#6b7280', margin: 0 },
  statsGrid:   { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '28px' },
  statCard:    { background: dm ? '#1f2937' : '#fff', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, borderRadius: '12px', padding: '20px 24px' },
  statLabel:   { fontSize: '13px', color: dm ? '#9ca3af' : '#6b7280', margin: '0 0 8px', fontWeight: '500' },
  statValue:   { fontSize: '26px', fontWeight: '700', color: dm ? '#f9fafb' : '#111827', margin: 0 },
  tableWrap:   { background: dm ? '#1f2937' : '#fff', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, borderRadius: '12px', overflow: 'hidden' },
  table:       { width: '100%', borderCollapse: 'collapse' },
  thead:       { background: dm ? '#111827' : '#f9fafb', borderBottom: `1px solid ${dm ? '#374151' : '#e5e7eb'}` },
  th:          { padding: '12px 20px', textAlign: 'left', fontSize: '11px', fontWeight: '600', color: dm ? '#9ca3af' : '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' },
  tr:          { borderBottom: `1px solid ${dm ? '#374151' : '#f3f4f6'}` },
  td:          { padding: '14px 20px', verticalAlign: 'middle' },
  actionBadge: { display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '3px 10px', borderRadius: '20px', fontSize: '12px', fontWeight: '600' },
  userCell:    { display: 'flex', alignItems: 'center', gap: '8px' },
  userAvatar:  { width: '28px', height: '28px', borderRadius: '50%', background: dm ? '#312e81' : '#e0e7ff', color: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '600' },
  userName:    { fontSize: '13px', fontWeight: '500', color: dm ? '#f9fafb' : '#111827' },
  detailText:  { fontSize: '13px', color: dm ? '#d1d5db' : '#374151' },
  timestamp:   { fontSize: '12px', color: dm ? '#9ca3af' : '#6b7280' },
  loadingText: { textAlign: 'center', padding: '40px', color: dm ? '#9ca3af' : '#6b7280', fontSize: '14px' },
  emptyCell:   { padding: '40px', textAlign: 'center', color: dm ? '#9ca3af' : '#6b7280', fontSize: '14px' },
  denied:      { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '300px' },
})
