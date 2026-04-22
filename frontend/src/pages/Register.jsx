import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CheckSquare, User, Building2, Mail, Lock, Eye, EyeOff, Key, ShieldCheck, Users } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import axios from 'axios'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

export default function Register() {
  const navigate = useNavigate()
  const { register } = useAuth()

  const [role, setRole] = useState('admin') // 'admin' | 'member'
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [inviteOrg, setInviteOrg] = useState(null)   // org name shown after invite code validated
  const [inviteChecking, setInviteChecking] = useState(false)

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    organization_name: '',
    invite_code: '',
  })

  const update = (field) => (e) => {
    setFormData({ ...formData, [field]: e.target.value })
    if (field === 'invite_code') setInviteOrg(null) // reset org preview on change
  }

  // Live-validate invite code when user leaves the field
  const handleInviteBlur = async () => {
    if (!formData.invite_code.trim()) return
    setInviteChecking(true)
    setInviteOrg(null)
    try {
      const res = await axios.get(`${API}/auth/validate-invite/${formData.invite_code.trim()}`)
      setInviteOrg(res.data.organization.name)
      setError('')
    } catch {
      setError('Invalid invite code. Ask your admin for the correct code.')
    } finally {
      setInviteChecking(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    // Member must have a valid invite code
    if (role === 'member' && !inviteOrg) {
      setError('Please enter a valid invite code first.')
      return
    }

    setLoading(true)
    try {
      if (role === 'admin') {
        const res = await axios.post(`${API}/auth/register/admin`, {
          name: formData.name,
          email: formData.email,
          password: formData.password,
          organization_name: formData.organization_name,
        })
        // ✅ Fixed: backend returns accessToken + refreshToken (not token)
        localStorage.setItem('token', res.data.accessToken)
        localStorage.setItem('refreshToken', res.data.refreshToken)
        localStorage.setItem('user', JSON.stringify(res.data.user))
        navigate('/dashboard')
      } else {
        const res = await axios.post(`${API}/auth/register/member`, {
          name: formData.name,
          email: formData.email,
          password: formData.password,
          invite_code: formData.invite_code,
        })
        // ✅ Fixed: backend returns accessToken + refreshToken (not token)
        localStorage.setItem('token', res.data.accessToken)
        localStorage.setItem('refreshToken', res.data.refreshToken)
        localStorage.setItem('user', JSON.stringify(res.data.user))
        navigate('/dashboard')
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogle = () => {
    window.location.href = `${API}/auth/google`
  }

  return (
    <div style={s.page}>
      <div style={s.gridBg} />
      <div style={s.blob1} />
      <div style={s.blob2} />

      <div style={s.card}>
        {/* Header */}
        <div style={s.logoSection}>
          <div style={s.logoIcon}><CheckSquare size={22} color="#fff" /></div>
          <h1 style={s.title}>Create your account</h1>
          <p style={s.subtitle}>Choose how you want to join</p>
        </div>

        {/* Role selector cards */}
        <div style={s.roleRow}>
          <button
            type="button"
            onClick={() => { setRole('admin'); setError('') }}
            style={{ ...s.roleCard, ...(role === 'admin' ? s.roleCardActive : {}) }}
          >
            <div style={{ ...s.roleIcon, ...(role === 'admin' ? s.roleIconActive : {}) }}>
              <ShieldCheck size={20} color={role === 'admin' ? '#fff' : '#6b7280'} />
            </div>
            <div style={s.roleLabel}>Admin</div>
            <div style={s.roleDesc}>Create a new organization</div>
          </button>

          <button
            type="button"
            onClick={() => { setRole('member'); setError('') }}
            style={{ ...s.roleCard, ...(role === 'member' ? s.roleCardActive : {}) }}
          >
            <div style={{ ...s.roleIcon, ...(role === 'member' ? s.roleIconActive : {}) }}>
              <Users size={20} color={role === 'member' ? '#fff' : '#6b7280'} />
            </div>
            <div style={s.roleLabel}>Member</div>
            <div style={s.roleDesc}>Join with an invite code</div>
          </button>
        </div>

        {/* Google button */}
        <button style={s.googleBtn} onClick={handleGoogle} type="button">
          <svg width="16" height="16" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          Continue with Google
        </button>

        <div style={s.divider}>
          <div style={s.dividerLine} />
          <span style={s.dividerText}>or continue with email</span>
          <div style={s.dividerLine} />
        </div>

        {error && <div style={s.errorBox}>{error}</div>}

        <form onSubmit={handleSubmit} style={s.form}>
          {/* Full Name */}
          <div style={s.fieldGroup}>
            <label style={s.label}>Full Name</label>
            <div style={s.inputWrap}>
              <User size={15} color="#9ca3af" style={s.inputIcon} />
              <input type="text" placeholder="John Doe" style={s.input}
                value={formData.name} onChange={update('name')} required />
            </div>
          </div>

          {/* Admin-only: Organization name */}
          {role === 'admin' && (
            <div style={s.fieldGroup}>
              <label style={s.label}>Organization Name</label>
              <div style={s.inputWrap}>
                <Building2 size={15} color="#9ca3af" style={s.inputIcon} />
                <input type="text" placeholder="Acme Corp" style={s.input}
                  value={formData.organization_name} onChange={update('organization_name')} required />
              </div>
              <span style={s.hint}>An invite code will be generated for you after signup</span>
            </div>
          )}

          {/* Member-only: Invite code */}
          {role === 'member' && (
            <div style={s.fieldGroup}>
              <label style={s.label}>Invite Code</label>
              <div style={s.inputWrap}>
                <Key size={15} color="#9ca3af" style={s.inputIcon} />
                <input
                  type="text"
                  placeholder="e.g. ACME-X7K2"
                  style={{ ...s.input, textTransform: 'uppercase', letterSpacing: '0.08em' }}
                  value={formData.invite_code}
                  onChange={update('invite_code')}
                  onBlur={handleInviteBlur}
                  required
                />
              </div>
              {inviteChecking && <span style={s.hint}>Checking code...</span>}
              {inviteOrg && (
                <span style={s.successHint}>✓ You'll join <strong>{inviteOrg}</strong></span>
              )}
            </div>
          )}

          {/* Email */}
          <div style={s.fieldGroup}>
            <label style={s.label}>Email</label>
            <div style={s.inputWrap}>
              <Mail size={15} color="#9ca3af" style={s.inputIcon} />
              <input type="email" placeholder="you@company.com" style={s.input}
                value={formData.email} onChange={update('email')} required />
            </div>
          </div>

          {/* Password */}
          <div style={s.fieldGroup}>
            <label style={s.label}>Password</label>
            <div style={s.inputWrap}>
              <Lock size={15} color="#9ca3af" style={s.inputIcon} />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Min. 8 characters"
                style={{ ...s.input, paddingRight: '40px' }}
                value={formData.password} onChange={update('password')}
                required minLength={8}
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)} style={s.eyeBtn}>
                {showPassword ? <EyeOff size={15} color="#9ca3af" /> : <Eye size={15} color="#9ca3af" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            style={{ ...s.submitBtn, background: role === 'member' ? '#0ea5e9' : '#6366f1', opacity: loading ? 0.7 : 1 }}
            disabled={loading}
          >
            {loading
              ? 'Creating account...'
              : role === 'admin' ? 'Create Organization & Account' : 'Join Organization'}
          </button>
        </form>

        <p style={s.footer}>
          Already have an account?{' '}
          <Link to="/login" style={s.link}>Sign in</Link>
        </p>
      </div>
    </div>
  )
}

const s = {
  page: { position: 'relative', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', padding: '24px', overflow: 'hidden' },
  gridBg: { position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(to right, #8080800a 1px, transparent 1px), linear-gradient(to bottom, #8080800a 1px, transparent 1px)', backgroundSize: '32px 32px', zIndex: 0 },
  blob1: { position: 'absolute', left: '25%', top: '25%', width: '300px', height: '300px', borderRadius: '50%', background: 'rgba(99,102,241,0.06)', filter: 'blur(60px)', zIndex: 0 },
  blob2: { position: 'absolute', right: '25%', bottom: '25%', width: '300px', height: '300px', borderRadius: '50%', background: 'rgba(14,165,233,0.06)', filter: 'blur(60px)', zIndex: 0 },
  card: { position: 'relative', zIndex: 1, background: '#fff', border: '1px solid #e5e7eb', borderRadius: '16px', padding: '36px', width: '100%', maxWidth: '440px', boxShadow: '0 4px 24px rgba(0,0,0,0.06)' },
  logoSection: { display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '24px' },
  logoIcon: { width: '48px', height: '48px', borderRadius: '12px', background: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '16px' },
  title: { fontSize: '22px', fontWeight: '700', color: '#111827', margin: '0 0 6px' },
  subtitle: { fontSize: '14px', color: '#6b7280', margin: 0 },

  // Role cards
  roleRow: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px' },
  roleCard: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', padding: '16px 12px', border: '2px solid #e5e7eb', borderRadius: '12px', background: '#fff', cursor: 'pointer', transition: 'all 0.15s ease' },
  roleCardActive: { borderColor: '#6366f1', background: '#f5f3ff' },
  roleIcon: { width: '40px', height: '40px', borderRadius: '10px', background: '#f3f4f6', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  roleIconActive: { background: '#6366f1' },
  roleLabel: { fontSize: '14px', fontWeight: '600', color: '#111827' },
  roleDesc: { fontSize: '11px', color: '#9ca3af', textAlign: 'center' },

  googleBtn: { width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '10px', border: '1px solid #e5e7eb', borderRadius: '8px', background: '#fff', fontSize: '14px', fontWeight: '500', color: '#374151', cursor: 'pointer', marginBottom: '20px' },
  divider: { display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' },
  dividerLine: { flex: 1, height: '1px', background: '#e5e7eb' },
  dividerText: { fontSize: '11px', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' },
  errorBox: { background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '10px 14px', borderRadius: '8px', fontSize: '13px', marginBottom: '16px' },

  form: { display: 'flex', flexDirection: 'column', gap: '16px' },
  fieldGroup: { display: 'flex', flexDirection: 'column', gap: '6px' },
  label: { fontSize: '13px', fontWeight: '500', color: '#374151' },
  inputWrap: { position: 'relative', display: 'flex', alignItems: 'center' },
  inputIcon: { position: 'absolute', left: '12px', pointerEvents: 'none' },
  input: { width: '100%', padding: '10px 12px 10px 36px', border: '1px solid #e5e7eb', borderRadius: '8px', fontSize: '14px', color: '#111827', background: '#fff', outline: 'none', boxSizing: 'border-box' },
  eyeBtn: { position: 'absolute', right: '12px', background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex' },
  hint: { fontSize: '12px', color: '#9ca3af' },
  successHint: { fontSize: '12px', color: '#16a34a' },

  submitBtn: { width: '100%', padding: '11px', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '14px', fontWeight: '600', cursor: 'pointer', marginTop: '4px', transition: 'opacity 0.15s' },
  footer: { marginTop: '20px', textAlign: 'center', fontSize: '13px', color: '#6b7280' },
  link: { color: '#6366f1', fontWeight: '500', textDecoration: 'none' },
}
