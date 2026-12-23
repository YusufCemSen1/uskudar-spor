import React, { createContext, useContext, useEffect, useState } from 'react'
import { onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { auth, db } from '../firebase'

const AuthContext = createContext(null)

// Eski giriş sisteminden kalan kopyaları temizle
try { localStorage.removeItem('usk_users'); localStorage.removeItem('usk_members'); sessionStorage.removeItem('usk_user') } catch {}

const initials = (name) => name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toLocaleUpperCase('tr')

// Yönetici yetkisi "yoneticiler/{uid}" belgesinden gelir; asıl kontrolü veritabanı kuralları yapar
async function loadAdmin(user) {
  const s = await getDoc(doc(db, 'yoneticiler', user.uid))
  if (!s.exists()) return null
  const name = s.data().ad || user.email
  return { id: user.uid, email: user.email, name, avatar: initials(name), role: 'admin' }
}

const MESSAGES = {
  'auth/invalid-email': 'Geçerli bir e-posta yazın.',
  'auth/invalid-credential': 'E-posta veya şifre hatalı.',
  'auth/wrong-password': 'E-posta veya şifre hatalı.',
  'auth/user-not-found': 'E-posta veya şifre hatalı.',
  'auth/user-disabled': 'Bu hesap kapatılmış.',
  'auth/too-many-requests': 'Çok fazla deneme yapıldı. Biraz bekleyip tekrar deneyin.',
  'auth/network-request-failed': 'Bağlantı kurulamadı. İnternetinizi kontrol edin.',
}
const messageOf = (err) => MESSAGES[err?.code] || 'Giriş yapılamadı, tekrar deneyin.'

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    let next = null
    if (user) { try { next = await loadAdmin(user) } catch {} }
    setCurrentUser(next)
    setReady(true)
  }), [])

  const login = async (email, password) => {
    try {
      const { user } = await signInWithEmailAndPassword(auth, email.trim(), password)
      const admin = await loadAdmin(user)
      if (!admin) {
        await signOut(auth)
        return { success: false, message: 'Bu hesabın yönetici yetkisi yok.' }
      }
      setCurrentUser(admin)
      return { success: true, user: admin }
    } catch (err) { return { success: false, message: messageOf(err) } }
  }

  // Hesap var mı yok mu belli etmemek için sonuç hep aynı mesajla gösterilir
  const resetPassword = async (email) => {
    try { await sendPasswordResetEmail(auth, email.trim()); return { success: true } }
    catch (err) { return err?.code === 'auth/user-not-found' ? { success: true } : { success: false, message: MESSAGES[err?.code] || 'Gönderilemedi, tekrar deneyin.' } }
  }

  const logout = () => { setCurrentUser(null); return signOut(auth) }

  const isAdmin  = currentUser?.role === 'admin'
  const isKongre = currentUser?.role === 'kongre'

  return (
    <AuthContext.Provider value={{ currentUser, ready, login, logout, resetPassword, isAdmin, isKongre }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
