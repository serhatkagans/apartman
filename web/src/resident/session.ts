import { useState } from 'react'

/**
 * DEMO oturum: sakin girişi tarayıcıda tutulur; telefon numarası + şifre ile yapılır.
 * Gerçek sistemde şifre sunucuda hash'lenerek doğrulanmalı ve oturum sunucuda tutulmalı.
 * (SMS ile doğrulama kodu ücretli olduğu için şimdilik yok; ileride eklenebilir.)
 */
const KEY = 'sakin-oturum'

export interface ResidentSession {
  unitId: string
  role: 'malik' | 'kiraci'
}

function read(): ResidentSession | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as ResidentSession) : null
  } catch {
    return null
  }
}

export function useResidentSession() {
  const [session, setSession] = useState<ResidentSession | null>(read)
  const login = (s: ResidentSession) => {
    localStorage.setItem(KEY, JSON.stringify(s))
    setSession(s)
  }
  const logout = () => {
    localStorage.removeItem(KEY)
    setSession(null)
  }
  return { session, login, logout }
}

export { normalizePhone } from '../auth/auth'
