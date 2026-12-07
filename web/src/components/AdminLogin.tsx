import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/Store'
import { findAdmin } from '../auth/auth'

/** Panel girişi: telefon numarası + şifre (SMS yok) */
export default function AdminLogin({ onLogin }: { onLogin: (userId: string) => void }) {
  const { fullState } = useStore()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const u = findAdmin(fullState.users, identifier, password)
    if (u === 'inactive') return setError('Hesabınız pasif durumda. Firma yöneticinizle iletişime geçin.')
    if (!u) return setError('Telefon numarası veya şifre hatalı.')
    onLogin(u.id)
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
            Telefon numarası
            <input type="tel" inputMode="tel" autoComplete="username" placeholder="05xx xxx xx xx" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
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
