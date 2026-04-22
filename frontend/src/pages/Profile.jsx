import { useAuth } from '../context/AuthContext'
import Navbar from '../components/Navbar'
import { User, Mail, Shield, Building2, Calendar, Key } from 'lucide-react'

export default function Profile() {
  const { user, darkMode: dm, loading } = useAuth()
  const s = getStyles(dm)

  // ✅ Guard: don't render until auth is resolved
  if (loading) {
    return (
      <div style={s.page}>
        <Navbar />
        <main style={s.main}>
          <div style={{ textAlign: 'center', padding: '80px', color: dm ? '#9ca3af' : '#6b7280', fontSize: '14px' }}>
            Loading profile...
          </div>
        </main>
      </div>
    )
  }

  // ✅ Guard: user not found after loading
  if (!user) {
    return (
      <div style={s.page}>
        <Navbar />
        <main style={s.main}>
          <div style={{ textAlign: 'center', padding: '80px', color: dm ? '#9ca3af' : '#6b7280', fontSize: '14px' }}>
            Could not load profile. Please sign in again.
          </div>
        </main>
      </div>
    )
  }

  const fields = [
    { icon: User,      label: 'Full Name',    value: user.name },
    { icon: Mail,      label: 'Email',        value: user.email },
    { icon: Shield,    label: 'Role',         value: user.role === 'admin' ? 'Admin' : user.role === 'manager' ? 'Manager' : 'Member' },
    { icon: Building2, label: 'Organization', value: user.organization_name },
    {
      icon: Calendar,
      label: 'Member Since',
      value: user.created_at
        ? new Date(user.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
        : '—',
    },
    ...(user.role === 'admin' ? [{ icon: Key, label: 'Invite Code', value: user.invite_code, mono: true }] : []),
  ]

  return (
    <div style={s.page}>
      <Navbar />
      <main style={s.main}>
        <div style={s.header}>
          <h1 style={s.heading}>Profile</h1>
          <p style={s.subheading}>Your account details and organization info</p>
        </div>

        <div style={s.card}>
          {/* Avatar section */}
          <div style={s.avatarSection}>
            <div style={s.avatarLarge}>
              {user.name?.charAt(0).toUpperCase() || '?'}
            </div>
            <div>
              <h2 style={s.name}>{user.name}</h2>
              <span style={{
                ...s.rolePill,
                ...(user.role === 'admin' ? s.roleAdmin : user.role === 'manager' ? s.roleManager : s.roleMember)
              }}>
                {user.role === 'admin' ? '⭐ Admin' : user.role === 'manager' ? '🔧 Manager' : '👤 Member'}
              </span>
            </div>
          </div>

          <div style={s.divider} />

          {/* Info fields */}
          <div style={s.fields}>
            {fields.map(({ icon: Icon, label, value, mono }) => (
              <div key={label} style={s.field}>
                <div style={s.fieldIcon}>
                  <Icon size={16} color="#6366f1" />
                </div>
                <div style={s.fieldContent}>
                  <p style={s.fieldLabel}>{label}</p>
                  <p style={{ ...s.fieldValue, ...(mono ? s.fieldMono : {}) }}>{value || '—'}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  )
}

const getStyles = (dm) => ({
  page:         { minHeight: '100vh', background: dm ? '#111827' : '#f8fafc' },
  main:         { maxWidth: '640px', margin: '0 auto', padding: '40px 24px' },
  header:       { marginBottom: '28px' },
  heading:      { fontSize: '24px', fontWeight: '700', color: dm ? '#f9fafb' : '#111827', margin: '0 0 4px' },
  subheading:   { fontSize: '14px', color: dm ? '#9ca3af' : '#6b7280', margin: 0 },
  card:         { background: dm ? '#1f2937' : '#fff', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, borderRadius: '16px', padding: '32px', boxShadow: '0 4px 20px rgba(0,0,0,0.06)' },
  avatarSection:{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '28px' },
  avatarLarge:  { width: '72px', height: '72px', borderRadius: '50%', background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '28px', fontWeight: '700', color: '#fff', flexShrink: 0 },
  name:         { fontSize: '20px', fontWeight: '700', color: dm ? '#f9fafb' : '#111827', margin: '0 0 8px' },
  rolePill:     { display: 'inline-block', fontSize: '12px', fontWeight: '600', padding: '4px 12px', borderRadius: '20px' },
  roleAdmin:    { background: dm ? '#312e81' : '#ede9fe', color: '#818cf8' },
  roleManager:  { background: dm ? '#1c3a5e' : '#dbeafe', color: '#3b82f6' },
  roleMember:   { background: dm ? '#1f2937' : '#f3f4f6', color: dm ? '#9ca3af' : '#6b7280' },
  divider:      { height: '1px', background: dm ? '#374151' : '#e5e7eb', marginBottom: '28px' },
  fields:       { display: 'flex', flexDirection: 'column', gap: '20px' },
  field:        { display: 'flex', alignItems: 'flex-start', gap: '14px' },
  fieldIcon:    { width: '36px', height: '36px', background: dm ? '#312e81' : '#ede9fe', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  fieldContent: { flex: 1 },
  fieldLabel:   { fontSize: '11px', fontWeight: '600', color: dm ? '#6b7280' : '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.5px', margin: '0 0 2px' },
  fieldValue:   { fontSize: '15px', fontWeight: '500', color: dm ? '#f9fafb' : '#111827', margin: 0 },
  fieldMono:    { fontFamily: 'monospace', letterSpacing: '2px', fontSize: '16px', color: '#6366f1' },
})
