import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { DEMO_ADMINS } from '../config/demoAccounts'

const KEY = 'yonetici-oturum'

/** DEMO yönetici oturumu (tarayıcıda). Backend'de sunucu oturumu/JWT ile değiştirilecek. */
export function useAdminSession() {
  const [user, setUser] = useState<string | null>(() => localStorage.getItem(KEY))
  return {
    user,
    login: (u: string) => {
      localStorage.setItem(KEY, u)
      setUser(u)
    },
    logout: () => {
      localStorage.removeItem(KEY)
      setUser(null)
    },
  }
}

export default function AdminLogin({ onLogin }: { onLogin: (username: string) => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const u = DEMO_ADMINS.find((a) => a.username === username.trim().toLocaleLowerCase('tr') && a.password === password)
    if (!u) return setError('Kullanıcı adı veya şifre hatalı.')
    onLogin(u.username)
  }

  return (
    <div className="rs-login">
      <div className="rs-login-card">
        <Link to="/" className="rs-login-brand">
          <span className="lp-logo">Y</span> YönetPro
        </Link>
        <h1>Yönetici Girişi</h1>
        <p className="muted">Yönetim firması ve bina yöneticileri için panel.</p>
        <form onSubmit={submit} className="rs-form">
          <label>
            Kullanıcı adı
            <input autoComplete="username" autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value)} required />
          </label>
          <label>
            Şifre
            <div className="pw">
              <input type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              <button type="button" className="link-btn" onClick={() => setShow(!show)}>{show ? 'Gizle' : 'Göster'}</button>
            </div>
          </label>
          {error && <div className="alert bad">{error}</div>}
          <button className="btn primary rs-btn-lg">Giriş Yap</button>
        </form>
        <p className="muted small rs-note">
          Daire sakini misiniz? <Link to="/sakin">Sakin girişi</Link>
        </p>
      </div>
    </div>
  )
}
