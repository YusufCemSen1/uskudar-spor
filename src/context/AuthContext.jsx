import React, { createContext, useContext, useState } from 'react'

const AuthContext = createContext(null)

const ADMIN_USER = {
  id: 0,
  name: 'Kulüp Yöneticisi',
  email: 'yonetici@uskudaranadolu.com',
  password: 'uskudar2026',
  role: 'admin',
  avatar: 'KY',
}

// Üye girişi yenileniyor: üye hesapları tarayıcıya indirilmez, eski kopyalar temizlenir
try { localStorage.removeItem('usk_users'); localStorage.removeItem('usk_members') } catch {}

function savedAdmin() {
  try {
    const u = JSON.parse(sessionStorage.getItem('usk_user') || 'null')
    return u?.role === 'admin' ? u : null
  } catch { return null }
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(savedAdmin)

  const login = (email, password) => {
    if (email.trim() !== ADMIN_USER.email || password !== ADMIN_USER.password) return { success: false, message: 'E-posta veya şifre hatalı.' }
    const { password: _, ...u } = ADMIN_USER
    sessionStorage.setItem('usk_user', JSON.stringify(u))
    setCurrentUser(u)
    return { success: true, user: u }
  }

  const logout = () => {
    sessionStorage.removeItem('usk_user')
    setCurrentUser(null)
  }

  const isAdmin  = currentUser?.role === 'admin'
  const isKongre = currentUser?.role === 'kongre'

  return (
    <AuthContext.Provider value={{ currentUser, login, logout, isAdmin, isKongre }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
