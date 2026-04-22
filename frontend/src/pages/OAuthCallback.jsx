import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckSquare } from 'lucide-react'

const OAuthCallback = () => {
  const navigate = useNavigate()

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const token = params.get('token')
    if (token) {
      localStorage.setItem('token', token)
      window.location.href = '/dashboard'
    } else {
      navigate('/login?error=oauth_failed', { replace: true })
    }
  }, [])

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.icon}><CheckSquare size={24} color="#fff" /></div>
        <p style={styles.text}>Signing you in with Google...</p>
      </div>
    </div>
  )
}

const styles = {
  page: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' },
  card: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', background: '#fff', border: '1px solid #e5e7eb', borderRadius: '16px', padding: '40px', boxShadow: '0 4px 24px rgba(0,0,0,0.06)' },
  icon: { width: '48px', height: '48px', borderRadius: '12px', background: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  text: { color: '#6b7280', fontSize: '15px', margin: 0 },
}

export default OAuthCallback
