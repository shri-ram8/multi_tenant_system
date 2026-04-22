import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useState } from 'react'
import { LayoutDashboard, CheckSquare, ScrollText, ChevronDown, LogOut, Building2, Moon, Sun, User } from 'lucide-react'

export default function Navbar() {
  const { user, logout, darkMode, toggleDarkMode } = useAuth()
  const location = useLocation()
  const [dropdownOpen, setDropdownOpen] = useState(false)

  const dm = darkMode

  const handleLogout = () => {
    logout()
    window.location.href = '/login'
  }

  const navLinks = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/tasks',     label: 'Tasks',     icon: CheckSquare },
    ...(user?.role === 'admin' ? [{ href: '/audit', label: 'Audit Logs', icon: ScrollText }] : []),
  ]

  const s = getStyles(dm)

  return (
    <header style={s.header}>
      <div style={s.inner}>
        <div style={s.left}>
          <Link to="/dashboard" style={s.brand}>
            <div style={s.brandIcon}>
              <CheckSquare size={16} color="#fff" />
            </div>
            <span style={s.brandName}>TaskFlow</span>
          </Link>
          <nav style={s.nav}>
            {navLinks.map(({ href, label, icon: Icon }) => {
              const isActive = location.pathname === href
              return (
                <Link key={href} to={href} style={{ ...s.navLink, ...(isActive ? s.navLinkActive : {}) }}>
                  <Icon size={15} />{label}
                </Link>
              )
            })}
          </nav>
        </div>

        <div style={s.right}>
          {user?.organization_name && (
            <div style={s.orgBadge}>
              <Building2 size={13} color={dm ? '#9ca3af' : '#6b7280'} />
              <span style={s.orgName}>{user.organization_name}</span>
            </div>
          )}

          {/* Dark mode toggle */}
          <button style={s.iconBtn} onClick={toggleDarkMode} title={dm ? 'Switch to light mode' : 'Switch to dark mode'}>
            {dm ? <Sun size={16} color="#f59e0b" /> : <Moon size={16} color="#6b7280" />}
          </button>

          <div style={{ position: 'relative' }}>
            <button style={s.userBtn} onClick={() => setDropdownOpen(!dropdownOpen)}>
              <div style={s.avatar}>{user?.name?.charAt(0) || 'U'}</div>
              <span style={s.userName}>{user?.name}</span>
              <span style={{ ...s.roleBadge, ...(user?.role === 'admin' ? s.roleBadgeAdmin : s.roleBadgeMember) }}>
                {user?.role}
              </span>
              <ChevronDown size={14} color={dm ? '#9ca3af' : '#6b7280'} />
            </button>
            {dropdownOpen && (
              <div style={s.dropdown}>
                <div style={s.dropdownHeader}>
                  <p style={s.dropdownName}>{user?.name}</p>
                  <p style={s.dropdownEmail}>{user?.email}</p>
                </div>
                <div style={s.dropdownDivider} />
                <Link to="/profile" style={s.dropdownLink} onClick={() => setDropdownOpen(false)}>
                  <User size={14} color={dm ? '#9ca3af' : '#6b7280'} />
                  <span>Profile</span>
                </Link>
                <div style={s.dropdownDivider} />
                <button onClick={handleLogout} style={s.dropdownItem}>
                  <LogOut size={14} color="#dc2626" />
                  <span style={{ color: '#dc2626' }}>Sign out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

const getStyles = (dm) => ({
  header:         { position: 'sticky', top: 0, zIndex: 50, background: dm ? 'rgba(17,24,39,0.97)' : 'rgba(255,255,255,0.95)', backdropFilter: 'blur(8px)', borderBottom: `1px solid ${dm ? '#374151' : '#e5e7eb'}` },
  inner:          { maxWidth: '1280px', margin: '0 auto', padding: '0 24px', height: '56px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  left:           { display: 'flex', alignItems: 'center', gap: '32px' },
  brand:          { display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none' },
  brandIcon:      { width: '32px', height: '32px', borderRadius: '8px', background: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  brandName:      { fontSize: '16px', fontWeight: '700', color: dm ? '#f9fafb' : '#111827' },
  nav:            { display: 'flex', alignItems: 'center', gap: '2px' },
  navLink:        { display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '6px', fontSize: '13px', fontWeight: '500', color: dm ? '#9ca3af' : '#6b7280', textDecoration: 'none', transition: 'all 0.15s' },
  navLinkActive:  { background: dm ? '#1f2937' : '#f3f4f6', color: dm ? '#f9fafb' : '#111827' },
  right:          { display: 'flex', alignItems: 'center', gap: '10px' },
  orgBadge:       { display: 'flex', alignItems: 'center', gap: '6px', background: dm ? '#1f2937' : '#f9fafb', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, borderRadius: '20px', padding: '4px 12px' },
  orgName:        { fontSize: '13px', fontWeight: '500', color: dm ? '#d1d5db' : '#374151' },
  iconBtn:        { background: dm ? '#1f2937' : '#f9fafb', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, borderRadius: '8px', padding: '6px 8px', cursor: 'pointer', display: 'flex', alignItems: 'center' },
  userBtn:        { display: 'flex', alignItems: 'center', gap: '8px', background: dm ? '#1f2937' : '#f9fafb', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, borderRadius: '20px', padding: '4px 12px', cursor: 'pointer' },
  avatar:         { width: '24px', height: '24px', borderRadius: '50%', background: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '600', color: '#fff' },
  userName:       { fontSize: '13px', fontWeight: '500', color: dm ? '#d1d5db' : '#374151' },
  roleBadge:      { fontSize: '11px', fontWeight: '500', padding: '1px 8px', borderRadius: '10px' },
  roleBadgeAdmin: { background: dm ? '#312e81' : '#ede9fe', color: '#818cf8' },
  roleBadgeMember:{ background: dm ? '#1f2937' : '#f3f4f6', color: dm ? '#9ca3af' : '#6b7280' },
  dropdown:       { position: 'absolute', right: 0, top: 'calc(100% + 8px)', background: dm ? '#1f2937' : '#fff', border: `1px solid ${dm ? '#374151' : '#e5e7eb'}`, borderRadius: '10px', boxShadow: '0 8px 24px rgba(0,0,0,0.15)', minWidth: '200px', zIndex: 100 },
  dropdownHeader: { padding: '12px 14px' },
  dropdownName:   { fontSize: '13px', fontWeight: '600', color: dm ? '#f9fafb' : '#111827', margin: 0 },
  dropdownEmail:  { fontSize: '12px', color: dm ? '#9ca3af' : '#6b7280', margin: '2px 0 0' },
  dropdownDivider:{ height: '1px', background: dm ? '#374151' : '#e5e7eb' },
  dropdownLink:   { display: 'flex', alignItems: 'center', gap: '8px', width: '100%', padding: '10px 14px', background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px', color: dm ? '#d1d5db' : '#374151', textDecoration: 'none' },
  dropdownItem:   { display: 'flex', alignItems: 'center', gap: '8px', width: '100%', padding: '10px 14px', background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px' },
})
