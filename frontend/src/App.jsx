import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import Tasks from './pages/Tasks'
import Audit from './pages/Audit'
import Profile from './pages/Profile'          // ✅ add this import
import OAuthCallback from './pages/OAuthCallback'

function AppRoutes() {
  const { darkMode } = useAuth()               // ✅ read darkMode here

  return (
    <div style={{ minHeight: '100vh', background: darkMode ? '#111827' : '#f8fafc' }}>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/oauth-callback" element={<OAuthCallback />} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/tasks" element={<ProtectedRoute><Tasks /></ProtectedRoute>} />
        <Route path="/audit" element={<ProtectedRoute><Audit /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />  {/* ✅ add this */}
      </Routes>
    </div>
  )
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />          {/* ✅ moved inside so useAuth() can access AuthProvider */}
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App