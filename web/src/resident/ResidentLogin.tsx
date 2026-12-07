import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/Store'
import { unitLabel } from '../lib/format'
import { normalizePhone, type ResidentSession } from './session'

/**
 * Sakin girişi: yönetimde kayıtlı telefon numarası + yönetimin verdiği şifre (SMS yok).
 * Bina ve daire listesi giriş yapmamış ziyaretçiye gösterilmez.
 * Numara ve şifre birden fazla daireye uyuyorsa seçim istenir.
 */
export default function ResidentLogin({ onLogin }: { onLogin: (s: ResidentSession) => void }) {
  const { state } = useStore()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [matches, setMatches] = useState<(ResidentSession & { label: string })[] | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError('')
    const p = normalizePhone(phone)
    const found: (ResidentSession & { label: string })[] = []
    let phoneKnown = false
    let noPassword = false
    if (p.length >= 10) {
      for (const u of state.units) {
        const b = state.buildings.find((x) => x.id === u.buildingId)
        if (!b) continue
        const label = `${b.name} · ${unitLabel(u)}`
        const people = [
          [u.tenant, 'kiraci', 'kiracı'],
          [u.owner, 'malik', 'kat maliki'],
        ] as const
        for (const [person, role, text] of people) {
          if (!person || normalizePhone(person.phone) !== p) continue
          phoneKnown = true
          if (!person.password) noPassword = true
          else if (person.password === password) found.push({ unitId: u.id, role, label: `${label} (${text})` })
        }
      }
    }
    if (found.length === 0) {
      if (!phoneKnown) return setError('Bu telefon numarası kayıtlı değil. Lütfen yönetiminizle iletişime geçin.')
      if (noPassword) return setError('Giriş şifreniz henüz tanımlanmamış ya da hatalı. Şifrenizi bina yönetiminizden isteyebilirsiniz.')
      return setError('Telefon numarası veya şifre hatalı.')
    }
    if (found.length === 1) return onLogin({ unitId: found[0].unitId, role: found[0].role })
    setMatches(found)
  }

  return (
    <div className="rs-login">
      <div className="rs-login-card">
        <Link to="/" className="rs-login-brand">
          <span className="lp-logo">Y</span> YönetPro
        </Link>
        <h1>Sakin Girişi</h1>
        {matches ? (
          <>
            <p className="muted">Numaranız birden fazla daireye kayıtlı. Hangisine girmek istersiniz?</p>
            <div className="rs-form">
              {matches.map((m) => (
                <button key={m.unitId + m.role} className="btn rs-btn-lg" onClick={() => onLogin({ unitId: m.unitId, role: m.role })}>
                  {m.label}
                </button>
              ))}
              <button className="link-btn" onClick={() => setMatches(null)}>Başka numara dene</button>
            </div>
          </>
        ) : (
          <>
            <p className="muted">Borcunuzu, binanızın gelir-giderini ve duyuruları görüntüleyin.</p>
            <form onSubmit={submit} className="rs-form">
              <label>
                Yönetimde kayıtlı telefon numaranız
                <input type="tel" inputMode="tel" autoComplete="username" placeholder="05xx xxx xx xx" value={phone} onChange={(e) => setPhone(e.target.value)} required />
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
          </>
        )}
        <p className="muted small rs-note">
          Şifrenizi bilmiyorsanız bina yönetiminizden isteyin. Giriş yaptıktan sonra Hesabım sayfasından değiştirebilirsiniz.
        </p>
      </div>
    </div>
  )
}
