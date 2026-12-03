import { useState } from 'react'

/**
 * DEMO oturum: sakin girişi tarayıcıda tutulur ve telefon numarası eşleşmesiyle yapılır.
 * Gerçek sistemde SMS doğrulama kodu (OTP) + sunucu tarafı oturum kullanılmalı.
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

export const normalizePhone = (p: string) => {
  const d = p.replace(/\D/g, '')
  return d.startsWith('90') ? d.slice(2) : d.startsWith('0') ? d.slice(1) : d
}
