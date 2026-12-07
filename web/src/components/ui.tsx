import { useEffect, type ReactNode } from 'react'
import type { Fund } from '../types'
import { FUNDS, FUND_HINTS, FUND_LIST } from '../lib/funds'

export function FundTag({ fund }: { fund: Fund }) {
  return <span className={`fund-tag ${fund}`} title={FUND_HINTS[fund]}>{FUNDS[fund]}</span>
}

/** İşletme / demirbaş seçimi; altında hangi giderlerin hangi hesaba gittiğini anlatır */
export function FundSelect({ value, onChange }: { value: Fund; onChange: (f: Fund) => void }) {
  return (
    <>
      <select value={value} onChange={(e) => onChange(e.target.value as Fund)}>
        {FUND_LIST.map((f) => (
          <option key={f} value={f}>{FUNDS[f]} hesabı</option>
        ))}
      </select>
      <small className="hint">{FUND_HINTS[value]}</small>
    </>
  )
}

/** Hesap filtresi: Tümü / İşletme / Demirbaş */
export function FundFilter({ value, onChange }: { value: Fund | ''; onChange: (f: Fund | '') => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as Fund | '')} aria-label="Hesap">
      <option value="">Tüm hesaplar</option>
      {FUND_LIST.map((f) => (
        <option key={f} value={f}>{FUNDS[f]}</option>
      ))}
    </select>
  )
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="modal-backdrop">
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Kapat">
            ×
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  )
}

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: 'good' | 'bad' | 'warn' }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className={`stat-value ${tone ?? ''}`}>{value}</div>
      {hint && <div className="stat-hint">{hint}</div>}
    </div>
  )
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'good' | 'bad' | 'warn' | 'info' }) {
  return <span className={`badge ${tone}`}>{children}</span>
}

export function Field({ label, children, span }: { label: string; children: ReactNode; span?: boolean }) {
  return (
    <label className={`field ${span ? 'span' : ''}`}>
      <span>{label}</span>
      {children}
    </label>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}

export function PageHead({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p className="muted">{sub}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </div>
  )
}

export function Progress({ value }: { value: number }) {
  const pct = Math.round(value * 100)
  const tone = pct >= 85 ? 'good' : pct >= 65 ? 'warn' : 'bad'
  return (
    <div className="progress" title={`%${pct}`}>
      <div className={`progress-bar ${tone}`} style={{ width: `${pct}%` }} />
      <span>%{pct}</span>
    </div>
  )
}

export function BuildingSelect({ value, onChange, buildings, allLabel }: { value: string; onChange: (v: string) => void; buildings: { id: string; name: string }[]; allLabel?: string }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {allLabel !== undefined && <option value="">{allLabel}</option>}
      {buildings.map((b) => (
        <option key={b.id} value={b.id}>
          {b.name}
        </option>
      ))}
    </select>
  )
}
