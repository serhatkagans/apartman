import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/Store'
import { unitLabel } from '../lib/format'
import { normalizePhone, type ResidentSession } from './session'

/**
 * Sakin girişi yalnızca kayıtlı telefon numarasıyla yapılır; bina ve daire listesi
 * giriş yapmamış ziyaretçiye gösterilmez. Numara birden fazla daireye kayıtlıysa seçim istenir.
 */
export default function ResidentLogin({ onLogin }: { onLogin: (s: ResidentSession) => void }) {
  const { state } = useStore()
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const [matches, setMatches] = useState<(ResidentSession & { label: string })[] | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError('')
    const p = normalizePhone(phone)
    const found: (ResidentSession & { label: string })[] = []
    if (p.length >= 10) {
      for (const u of state.units) {
        const b = state.buildings.find((x) => x.id === u.buildingId)
        if (!b) continue
        const label = `${b.name} · ${unitLabel(u)}`
        if (u.tenant && normalizePhone(u.tenant.phone) === p) found.push({ unitId: u.id, role: 'kiraci', label: `${label} (kiracı)` })
        else if (normalizePhone(u.owner.phone) === p) found.push({ unitId: u.id, role: 'malik', label: `${label} (kat maliki)` })
      }
    }
    if (found.length === 0) return setError('Bu telefon numarası kayıtlı değil. Lütfen yönetiminizle iletişime geçin.')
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
                <input type="tel" inputMode="tel" autoComplete="tel" placeholder="05xx xxx xx xx" value={phone} onChange={(e) => setPhone(e.target.value)} required />
              </label>
              {error && <div className="alert bad">{error}</div>}
              <button className="btn primary rs-btn-lg">Giriş Yap</button>
            </form>
          </>
        )}
        <p className="muted small rs-note">
          Bu bir demo girişidir. Canlı sürümde telefonunuza SMS ile doğrulama kodu gönderilecektir.
        </p>
      </div>
    </div>
  )
}
