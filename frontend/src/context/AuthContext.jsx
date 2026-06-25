import { createContext, useContext, useState } from 'react'
import { authAPI } from '../api/services'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user')
    return saved ? JSON.parse(saved) : null
  })
  const [token, setToken] = useState(() => localStorage.getItem('token'))
  const [loading, setLoading] = useState(false)

  const login = async (credentials) => {
    setLoading(true)
    try {
      const res = await authAPI.login(credentials)
      const { access_token, refresh_token, user: userData } = res.data

      // Store both tokens
      localStorage.setItem('token', access_token)
      localStorage.setItem('refreshToken', refresh_token)
      localStorage.setItem('user', JSON.stringify(userData))

      setToken(access_token)
      setUser(userData)
      return { success: true }

    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.detail || 'Login failed'
      }
    } finally {
      setLoading(false)
    }
  }

  const register = async (data) => {
    setLoading(true)
    try {
      const res = await authAPI.register(data)
      return { success: true, message: res.data.message }
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.detail || 'Registration failed'
      }
    } finally {
      setLoading(false)
    }
  }

  const logout = async () => {
    try {
      const refreshToken = localStorage.getItem('refreshToken')
      if (refreshToken) {
        // Invalidate refresh token on server
        await authAPI.logout({ refresh_token: refreshToken })
      }
    } catch (err) {
      // Ignore errors on logout
    } finally {
      localStorage.removeItem('token')
      localStorage.removeItem('refreshToken')
      localStorage.removeItem('user')
      setToken(null)
      setUser(null)
    }
  }

  const isAuthenticated = !!token && !!user

  return (
    <AuthContext.Provider value={{
      user, token, loading,
      login, register, logout,
      isAuthenticated,
      setUser  // expose so profile updates work
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}