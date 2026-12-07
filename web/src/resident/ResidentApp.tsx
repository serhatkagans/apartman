import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useStore } from '../store/Store'
import { balanceOf, buildingBalances, buildingSummary, pickFunds } from '../lib/finance'
import { FUNDS, chargeFund, fundsForRole, paymentFund } from '../lib/funds'
import { expenseByCategory, monthlyCash, trimLeading } from '../lib/report'
import { CHARGE_TYPES, PAYMENT_METHODS, addMonths, currentPeriod, fmtDate, fmtDateTime, nowISO, periodLabel, tl, todayISO, uid, unitLabel } from '../lib/format'
import { BalanceChart, CategoryBars, CategoryTable, ChartCard, IncomeExpenseChart, IncomeExpenseTable, Legend } from '../components/charts'
import type { Announcement, Building, Fund, ServiceRequest } from '../types'
import ResidentLogin from './ResidentLogin'
import { normalizePhone, useResidentSession } from './session'
import './resident.css'

type Tab = 'ozet' | 'finans' | 'duyurular' | 'talepler' | 'hesap'

/* --- ikonlar --- */
const P: Record<string, ReactNode> = {
  home: <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V10Z" />,
  chart: <path d="M3 3v18h18M7 15l4-4 3 3 5-6" />,
  bell: <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9Zm4.3 13a2 2 0 0 0 3.4 0" />,
  wrench: <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4 2.6-2.6Z" />,
  user: <path d="M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z" />,
  copy: <path d="M9 9h11v11H9zM5 15H4V4h11v1" />,
  out: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4m7 14 5-5-5-5m5 5H9" />,
  phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" />,
  x: <path d="M18 6 6 18M6 6l12 12" />,
}
const Ico = ({ n, s = 22 }: { n: keyof typeof P; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {P[n]}
  </svg>
)

const TABS: [Tab, string, keyof typeof P][] = [
  ['ozet', 'Özet', 'home'],
  ['finans', 'Bina Finansı', 'chart'],
  ['duyurular', 'Duyurular', 'bell'],
  ['talepler', 'Talepler', 'wrench'],
  ['hesap', 'Hesabım', 'user'],
]

export default function ResidentApp() {
  const { session, login, logout } = useResidentSession()
  const { state } = useStore()
  const unit = session && state.units.find((u) => u.id === session.unitId)
  const building = unit && state.buildings.find((b) => b.id === unit.buildingId)
  if (!session || !unit || !building) return <ResidentLogin onLogin={login} />
  return <Portal key={unit.id} unitId={unit.id} role={session.role} onLogout={logout} />
}

function Portal({ unitId, role, onLogout }: { unitId: string; role: 'malik' | 'kiraci'; onLogout: () => void }) {
  const { state, add } = useStore()
  const unit = state.units.find((u) => u.id === unitId)!
  const b = state.buildings.find((x) => x.id === unit.buildingId)!
  const person = role === 'kiraci' && unit.tenant ? unit.tenant : unit.owner
  const [tab, setTab] = useState<Tab>('ozet')
  const [bellOpen, setBellOpen] = useState(false)
  const [toast, setToast] = useState<Announcement | null>(null)
  const [popupDismissed, setPopupDismissed] = useState(false)

  const announcements = useMemo(
    () =>
      state.announcements
        .filter((a) => a.buildingId === b.id || (a.buildingId === null && (!a.firmId || a.firmId === b.firmId)))
        .sort((x, y) => y.date.localeCompare(x.date)),
    [state.announcements, b.id, b.firmId],
  )
  const readSet = useMemo(() => new Set(state.reads.filter((r) => r.unitId === unit.id).map((r) => r.announcementId)), [state.reads, unit.id])
  const unread = announcements.filter((a) => !readSet.has(a.id))
  const importantUnread = unread.filter((a) => a.important)

  const markRead = (...ids: string[]) => {
    const fresh = ids.filter((id) => !readSet.has(id))
    if (fresh.length) add('reads', ...fresh.map((announcementId) => ({ id: uid(), announcementId, unitId: unit.id, date: nowISO() })))
  }

  // Yeni duyuru geldiğinde (ör. yönetici başka sekmede yayınladığında) bildirim göster
  const seen = useRef(new Set(announcements.map((a) => a.id)))
  useEffect(() => {
    const fresh = announcements.filter((a) => !seen.current.has(a.id))
    fresh.forEach((a) => seen.current.add(a.id))
    if (!fresh.length) return
    const a = fresh[0]
    // Önemli duyuru açılır pencereyle gösterilir; diğerleri alt bildirimle
    if (fresh.some((x) => x.important)) setPopupDismissed(false)
    else setToast(a)
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(`${b.name} · Yeni duyuru`, { body: a.title, tag: a.id })
      } catch {
        /* bazı mobil tarayıcılar yalnızca service worker üzerinden izin verir */
      }
    }
    const t = setTimeout(() => setToast(null), 8000)
    return () => clearTimeout(t)
  }, [announcements, b.name])

  const go = (t: Tab) => {
    setTab(t)
    setBellOpen(false)
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="rs">
      <header className="rs-top">
        <div className="rs-top-in">
          <div className="rs-id">
            <strong>{b.name}</strong>
            <span>{unitLabel(unit)} · {person.name || (role === 'kiraci' ? 'Kiracı' : 'Kat maliki')}</span>
          </div>
          <nav className="rs-tabs-desktop">
            {TABS.map(([k, label]) => (
              <button key={k} className={tab === k ? 'on' : ''} onClick={() => go(k)}>
                {label}
                {k === 'duyurular' && unread.length > 0 && <span className="rs-dot">{unread.length}</span>}
              </button>
            ))}
          </nav>
          <div className="rs-top-actions">
            <button className="rs-icon-btn" onClick={() => setBellOpen(!bellOpen)} aria-label="Bildirimler">
              <Ico n="bell" />
              {unread.length > 0 && <span className="rs-badge">{unread.length}</span>}
            </button>
            <button className="rs-icon-btn" onClick={onLogout} aria-label="Çıkış yap" title="Çıkış yap">
              <Ico n="out" />
            </button>
          </div>
        </div>
        {bellOpen && (
          <>
            <div className="rs-overlay" onClick={() => setBellOpen(false)} />
            <div className="rs-bell">
              <div className="rs-bell-head">
                <strong>Bildirimler</strong>
                {unread.length > 0 && (
                  <button className="link-btn" onClick={() => markRead(...unread.map((a) => a.id))}>Tümünü okundu yap</button>
                )}
              </div>
              {announcements.length === 0 && <div className="empty">Bildirim yok.</div>}
              {announcements.slice(0, 6).map((a) => (
                <button
                  key={a.id}
                  className={`rs-bell-item ${readSet.has(a.id) ? '' : 'unread'}`}
                  onClick={() => {
                    markRead(a.id)
                    go('duyurular')
                  }}
                >
                  <span className="rs-bell-title">{a.important && <em>Önemli</em>}{a.title}</span>
                  <span className="rs-bell-date">{fmtDateTime(a.date)}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </header>

      <main className="rs-main">
        {tab === 'ozet' && <Overview unitId={unit.id} role={role} unread={unread} onGo={go} />}
        {tab === 'finans' && <Finance buildingId={b.id} />}
        {tab === 'duyurular' && <Announcements list={announcements} readSet={readSet} markRead={markRead} />}
        {tab === 'talepler' && <Requests unitId={unit.id} />}
        {tab === 'hesap' && <Account unitId={unit.id} role={role} onLogout={onLogout} />}
      </main>

      <nav className="rs-bottom">
        {TABS.map(([k, label, icon]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => go(k)}>
            <span className="rs-bottom-icon">
              <Ico n={icon} />
              {k === 'duyurular' && unread.length > 0 && <span className="rs-badge">{unread.length}</span>}
            </span>
            {label}
          </button>
        ))}
      </nav>

      {toast && (
        <div className="rs-toast" role="status">
          <Ico n="bell" s={20} />
          <div>
            <strong>Yeni duyuru</strong>
            <span>{toast.title}</span>
          </div>
          <button
            className="btn small primary"
            onClick={() => {
              markRead(toast.id)
              setToast(null)
              go('duyurular')
            }}
          >
            Gör
          </button>
          <button className="rs-icon-btn" onClick={() => setToast(null)} aria-label="Kapat"><Ico n="x" s={18} /></button>
        </div>
      )}

      {!popupDismissed && importantUnread.length > 0 && (
        <div className="modal-backdrop">
          <div className="modal rs-popup" role="dialog" aria-label="Önemli duyuru">
            <div className="modal-head">
              <h3>Önemli duyuru</h3>
              <button className="icon-btn" onClick={() => setPopupDismissed(true)} aria-label="Kapat">×</button>
            </div>
            <div className="modal-body">
              {importantUnread.slice(0, 3).map((a) => (
                <article key={a.id} className="rs-popup-item">
                  <h4>{a.title}</h4>
                  <small className="muted">{fmtDateTime(a.date)}</small>
                  <p className="pre">{a.body}</p>
                </article>
              ))}
              <button
                className="btn primary rs-btn-lg"
                onClick={() => {
                  markRead(...importantUnread.map((a) => a.id))
                  setPopupDismissed(true)
                }}
              >
                Okudum
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------------- Özet ---------------- */

function Overview({ unitId, role, unread, onGo }: { unitId: string; role: 'malik' | 'kiraci'; unread: Announcement[]; onGo: (t: Tab) => void }) {
  const { state } = useStore()
  const unit = state.units.find((u) => u.id === unitId)!
  const b = state.buildings.find((x) => x.id === unit.buildingId)!
  const full = balanceOf(state, b, unit.id)
  // Kiracı yalnızca işletme borcunu, aidatı kiracısı ödeyen malik yalnızca demirbaş borcunu görür
  const funds = fundsForRole(unit, role)
  const bal = pickFunds(full, funds)
  const tenantIsletme = role === 'malik' && !funds.includes('isletme') ? full.funds.isletme : null
  const rows = useMemo(() => trimLeading(monthlyCash(state, b, 6)), [state, b])
  const cur = rows[rows.length - 1]
  const nextDue = bal.items.find((i) => i.remaining > 0 && i.overdueDays === 0 && i.charge.dueDate >= todayISO())

  return (
    <>
      <section className={`rs-hero ${bal.total > 0 ? 'due' : 'ok'}`}>
        <span>Bugün ödenmesi gereken</span>
        <strong>{bal.total > 0 ? tl(bal.total) : tl(0)}</strong>
        {bal.total > 0 ? (
          <small>
            {bal.debt > 0 ? <>Vadesi geçmiş {tl(bal.debt)} + gecikme tazminatı {tl(bal.lateFee)}</> : <>Geç ödemelerden kalan gecikme tazminatı</>}
            {bal.oldestDue && <> · en eski vade {fmtDate(bal.oldestDue)}</>}
          </small>
        ) : (
          <small>{bal.credit > 0 ? `Avans bakiyeniz: ${tl(bal.credit)}` : 'Gecikmiş borcunuz bulunmuyor. Teşekkürler!'}</small>
        )}
        {funds.length > 1 && bal.total > 0 && (
          <div className="rs-next">
            {funds.filter((f) => full.funds[f].total > 0).map((f) => `${FUNDS[f]}: ${tl(full.funds[f].total)}`).join(' · ')}
          </div>
        )}
        {nextDue && (
          <div className="rs-next">
            Sıradaki: {periodLabel(nextDue.charge.period)} {CHARGE_TYPES[nextDue.charge.type].toLocaleLowerCase('tr')} ·{' '}
            <b>{tl(nextDue.remaining)}</b> · son gün {fmtDate(nextDue.charge.dueDate)}
          </div>
        )}
      </section>

      {tenantIsletme && (
        <section className="rs-card">
          <h2>Kiracınızın aidat durumu</h2>
          <p className="muted small">
            İşletme giderlerini (aidat) kiracınız ödüyor. Kanunen bu borçtan siz de sorumlusunuz (KMK md. 22).
          </p>
          <div className="rs-kpis">
            <Kpi label="Gecikmiş aidat" value={tl(Math.max(0, tenantIsletme.total))} strong={tenantIsletme.total > 0} />
          </div>
        </section>
      )}

      <PayInfos b={b} funds={funds} desc={`${b.name} ${unitLabel(unit)}`} />

      {unread.length > 0 && (
        <button className="rs-card rs-unread" onClick={() => onGo('duyurular')}>
          <Ico n="bell" />
          <div>
            <strong>{unread.length} okunmamış duyuru</strong>
            <span>{unread[0].title}</span>
          </div>
          <span className="rs-chev">›</span>
        </button>
      )}

      <section className="rs-card">
        <div className="rs-card-head">
          <h2>Bina kasası</h2>
          <button className="link-btn" onClick={() => onGo('finans')}>Detaylı rapor ›</button>
        </div>
        <div className="rs-kpis">
          <Kpi label="Güncel kasa bakiyesi" value={tl(cur?.balance ?? 0)} strong />
          <Kpi label={`${periodLabel(currentPeriod())} gelir`} value={tl(cur?.income ?? 0)} />
          <Kpi label={`${periodLabel(currentPeriod())} gider`} value={tl(cur?.expense ?? 0)} />
        </div>
        <BalanceChart rows={rows} height={170} />
      </section>
    </>
  )
}

function Kpi({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <div className={`rs-kpi ${strong ? 'strong' : ''}`}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  )
}

/** Demirbaş için ayrı hesap tanımlıysa her hesabın ödeme bilgisi ayrı gösterilir */
function PayInfos({ b, funds, desc }: { b: Building; funds: Fund[]; desc: string }) {
  if (b.demirbasIban && funds.includes('demirbas')) {
    return (
      <>
        {funds.includes('isletme') && <PayInfo title="Aidat (işletme) ödemesi" iban={b.iban} desc={`${desc} aidat`} />}
        <PayInfo title="Demirbaş ödemesi" iban={b.demirbasIban} desc={`${desc} demirbaş`} />
      </>
    )
  }
  const what = funds.length === 1 && funds[0] === 'demirbas' ? 'demirbaş' : 'aidat'
  return <PayInfo iban={b.iban} desc={`${desc} ${what}`} />
}

function PayInfo({ iban, desc, title = 'Ödeme bilgileri' }: { iban: string; desc: string; title?: string }) {
  const [copied, setCopied] = useState('')
  if (!iban) return null
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
      setTimeout(() => setCopied(''), 1800)
    } catch {
      /* pano izni yok */
    }
  }
  return (
    <section className="rs-card rs-pay">
      <h2>{title}</h2>
      <div className="rs-pay-row">
        <div>
          <span>IBAN</span>
          <b className="mono">{iban}</b>
        </div>
        <button className="btn small" onClick={() => copy(iban.replace(/\s/g, ''), 'iban')}>
          <Ico n="copy" s={14} /> {copied === 'iban' ? 'Kopyalandı' : 'Kopyala'}
        </button>
      </div>
      <div className="rs-pay-row">
        <div>
          <span>Açıklama</span>
          <b>{desc}</b>
        </div>
        <button className="btn small" onClick={() => copy(desc, 'desc')}>
          <Ico n="copy" s={14} /> {copied === 'desc' ? 'Kopyalandı' : 'Kopyala'}
        </button>
      </div>
      <p className="muted small">Havale/EFT açıklamasına daire bilginizi yazmayı unutmayın. Online kartla ödeme yakında.</p>
    </section>
  )
}

/* ---------------- Bina finansı ---------------- */

function Finance({ buildingId }: { buildingId: string }) {
  const { state } = useStore()
  const b = state.buildings.find((x) => x.id === buildingId)!
  const [range, setRange] = useState<1 | 3 | 12>(12)
  const all = useMemo(() => monthlyCash(state, b, 12), [state, b])
  const rows = useMemo(() => trimLeading(all), [all])
  const view = rows.slice(-Math.max(range, 3))
  const from = addMonths(currentPeriod(), -(range - 1))
  const cats = useMemo(() => expenseByCategory(state, b, from), [state, b, from])
  const inRange = all.filter((r) => r.period >= from)
  const income = inRange.reduce((s, r) => s + r.income, 0)
  const expense = inRange.reduce((s, r) => s + r.expense, 0)
  const cur = rows[rows.length - 1]
  const balances = buildingBalances(state, b)
  let debt = 0
  let debtors = 0
  for (const x of balances.values()) {
    debt += x.debt
    if (x.debt > 0) debtors++
  }
  const charged = inRange.reduce((s, r) => s + r.chargedDue, 0)
  const summary = buildingSummary(state, b, currentPeriod())
  const recent = state.expenses
    .filter((e) => e.buildingId === b.id)
    .sort((x, y) => y.date.localeCompare(x.date))
    .slice(0, 10)
  const rangeLabel = range === 1 ? 'Bu ay' : `Son ${range} ay`

  return (
    <>
      <div className="rs-page-head">
        <h1>Bina Finansı</h1>
        <div className="rs-seg" role="group" aria-label="Dönem">
          {([1, 3, 12] as const).map((r) => (
            <button key={r} className={range === r ? 'on' : ''} onClick={() => setRange(r)}>
              {r === 1 ? 'Bu ay' : `${r} ay`}
            </button>
          ))}
        </div>
      </div>
      <p className="muted small rs-sub">Tüm veriler yönetim kayıtlarından anlık olarak gösterilir. Son güncelleme: {fmtDate(todayISO())}</p>

      <div className="rs-kpis grid">
        <Kpi label="Güncel kasa bakiyesi" value={tl(cur?.balance ?? 0)} strong />
        <Kpi label={`${rangeLabel} gelir`} value={tl(income)} />
        <Kpi label={`${rangeLabel} gider`} value={tl(expense)} />
        <Kpi label={`${rangeLabel} net`} value={tl(income - expense)} />
        <Kpi label="Tahsilat oranı" value={charged ? `%${Math.min(100, Math.round((income / charged) * 100))}` : '—'} />
        <Kpi label="Binanın toplam gecikmiş alacağı" value={`${tl(debt)} · ${debtors} daire`} />
        <Kpi label="İşletme kasası" value={tl(summary.cashByFund.isletme)} />
        <Kpi label="Demirbaş kasası" value={tl(summary.cashByFund.demirbas)} />
      </div>

      <ChartCard
        title="Aylık gelir ve gider"
        sub={`${periodLabel(view[0].period)} – ${periodLabel(view[view.length - 1].period)}`}
        legend={<Legend items={[['Gelir (aidat tahsilatı)', 'var(--series-1)'], ['Gider', 'var(--series-2)']]} />}
        table={<IncomeExpenseTable rows={view} />}
      >
        <IncomeExpenseChart rows={view} height={240} />
      </ChartCard>

      <ChartCard title="Kasa bakiyesi" sub="Ay sonu bakiyeleri" table={<IncomeExpenseTable rows={rows} />}>
        <BalanceChart rows={rows} height={200} />
      </ChartCard>

      <ChartCard title="Giderler nereye harcandı?" sub={`${rangeLabel} · toplam ${tl(expense)}`} table={<CategoryTable items={cats} />}>
        <CategoryBars items={cats} />
      </ChartCard>

      <section className="card">
        <div className="card-head"><h2>Son giderler</h2></div>
        <ul className="rs-list">
          {recent.map((e) => (
            <li key={e.id}>
              <div>
                <b>{e.category}</b>
                <span>{e.description || '—'} · {fmtDate(e.date)}</span>
              </div>
              <strong>{tl(e.amount)}</strong>
            </li>
          ))}
          {recent.length === 0 && <li className="empty">Gider kaydı yok.</li>}
        </ul>
      </section>
    </>
  )
}

/* ---------------- Duyurular ---------------- */

function Announcements({ list, readSet, markRead }: { list: Announcement[]; readSet: Set<string>; markRead: (...ids: string[]) => void }) {
  const { state } = useStore()
  const [perm, setPerm] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported')
  // Sayfaya girildiğinde, ekranda görülen duyurular okundu sayılır
  useEffect(() => {
    const ids = list.filter((a) => !readSet.has(a.id)).map((a) => a.id)
    if (ids.length) {
      const t = setTimeout(() => markRead(...ids), 1500)
      return () => clearTimeout(t)
    }
  }, [list, readSet, markRead])

  return (
    <>
      <div className="rs-page-head">
        <h1>Duyurular</h1>
      </div>
      {perm === 'default' && (
        <div className="rs-card rs-perm">
          <Ico n="bell" />
          <span>Yeni duyurularda tarayıcı bildirimi almak ister misiniz?</span>
          <button className="btn small primary" onClick={() => Notification.requestPermission().then(setPerm)}>Bildirimleri aç</button>
        </div>
      )}
      {list.length === 0 && <div className="empty">Henüz duyuru yok.</div>}
      <div className="rs-ann-list">
        {list.map((a) => (
          <article key={a.id} className={`rs-card rs-ann ${readSet.has(a.id) ? '' : 'unread'} ${a.important ? 'important' : ''}`}>
            <div className="rs-ann-head">
              <div>
                {!readSet.has(a.id) && <span className="rs-new">Yeni</span>}
                {a.important && <span className="rs-imp">Önemli</span>}
                <h3>{a.title}</h3>
              </div>
              <small>{fmtDateTime(a.date)}</small>
            </div>
            <p className="pre">{a.body}</p>
            <small className="muted">{a.buildingId ? state.buildings.find((x) => x.id === a.buildingId)?.name : 'Tüm binalar'} · Yönetim</small>
          </article>
        ))}
      </div>
    </>
  )
}

/* ---------------- Talepler ---------------- */

const REQ_STATUS: Record<string, [string, string]> = { acik: ['Alındı', 'warn'], islemde: ['İşlemde', 'info'], kapali: ['Çözüldü', 'good'] }

function Requests({ unitId }: { unitId: string }) {
  const { state, add } = useStore()
  const unit = state.units.find((u) => u.id === unitId)!
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ title: '', description: '', category: 'Arıza', priority: 'normal' as ServiceRequest['priority'], common: false })
  const mine = state.requests.filter((r) => r.unitId === unit.id || (r.source === 'sakin' && r.unitId === null && r.buildingId === unit.buildingId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    add('requests', {
      id: uid(),
      buildingId: unit.buildingId,
      unitId: f.common ? null : unit.id,
      title: f.title.trim(),
      description: f.description.trim(),
      category: f.category,
      priority: f.priority,
      status: 'acik',
      createdAt: nowISO(),
      source: 'sakin',
    })
    setF({ ...f, title: '', description: '' })
    setOpen(false)
  }

  return (
    <>
      <div className="rs-page-head">
        <h1>Arıza & Talepler</h1>
        {!open && <button className="btn primary" onClick={() => setOpen(true)}>+ Yeni talep</button>}
      </div>
      {open && (
        <form className="rs-card rs-form" onSubmit={submit}>
          <label>
            Konu
            <input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Örn. Merdiven lambası yanmıyor" />
          </label>
          <label>
            Açıklama
            <textarea rows={4} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </label>
          <div className="rs-form-2">
            <label>
              Kategori
              <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
                {['Arıza', 'Temizlik', 'Şikayet', 'Öneri', 'Güvenlik', 'Diğer'].map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label>
              Öncelik
              <select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as ServiceRequest['priority'] })}>
                <option value="dusuk">Düşük</option>
                <option value="normal">Normal</option>
                <option value="acil">Acil</option>
              </select>
            </label>
          </div>
          <label className="rs-check">
            <input type="checkbox" checked={f.common} onChange={(e) => setF({ ...f, common: e.target.checked })} /> Ortak alanla ilgili
          </label>
          <div className="rs-form-actions">
            <button type="button" className="btn ghost" onClick={() => setOpen(false)}>Vazgeç</button>
            <button className="btn primary">Gönder</button>
          </div>
        </form>
      )}
      {mine.length === 0 && !open && <div className="empty">Henüz talebiniz yok.</div>}
      <div className="rs-ann-list">
        {mine.map((r) => (
          <article key={r.id} className="rs-card rs-req">
            <div className="rs-ann-head">
              <h3>{r.title}</h3>
              <span className={`badge ${REQ_STATUS[r.status][1]}`}>{REQ_STATUS[r.status][0]}</span>
            </div>
            {r.description && <p>{r.description}</p>}
            <small className="muted">
              {r.category} · {fmtDateTime(r.createdAt)} {r.unitId === null && '· Ortak alan'} {r.priority === 'acil' && '· Acil'}
            </small>
          </article>
        ))}
      </div>
    </>
  )
}

/* ---------------- Hesabım ---------------- */

function Account({ unitId, role, onLogout }: { unitId: string; role: 'malik' | 'kiraci'; onLogout: () => void }) {
  const { state } = useStore()
  const unit = state.units.find((u) => u.id === unitId)!
  const b = state.buildings.find((x) => x.id === unit.buildingId)!
  const funds = fundsForRole(unit, role)
  const bal = pickFunds(balanceOf(state, b, unit.id), funds)
  const two = funds.length > 1
  const payments = state.payments.filter((p) => p.unitId === unit.id && funds.includes(paymentFund(p)))
  type Row = { id: string; date: string; text: string; amount: number; kind: 'c' | 'p' }
  const fundSuffix = (f: Fund) => (two ? ` · ${FUNDS[f]}` : '')
  const rows: Row[] = [
    ...bal.items.map((i) => ({ id: i.charge.id, date: i.charge.dueDate, text: `${periodLabel(i.charge.period)} ${CHARGE_TYPES[i.charge.type]}${fundSuffix(chargeFund(i.charge))}`, amount: i.charge.amount, kind: 'c' as const })),
    ...payments.map((p) => ({ id: p.id, date: p.date, text: `Ödeme · ${PAYMENT_METHODS[p.method]}${fundSuffix(paymentFund(p))}`, amount: p.amount, kind: 'p' as const })),
  ].sort((x, y) => y.date.localeCompare(x.date) || (x.kind === 'p' ? -1 : 1))
  const open = bal.items.filter((i) => i.remaining > 0)

  return (
    <>
      <div className="rs-page-head">
        <h1>Hesabım</h1>
      </div>
      <div className="rs-kpis grid">
        <Kpi label="Vadesi geçmiş" value={tl(bal.debt)} />
        <Kpi label="Gecikme tazminatı" value={tl(bal.lateFee)} />
        <Kpi label="Vadesi gelmemiş" value={tl(bal.upcoming)} />
        <Kpi label="Toplam ödenen" value={tl(bal.paid)} />
      </div>

      {open.length > 0 && (
        <section className="rs-card">
          <h2>Ödenmemiş borçlar</h2>
          <ul className="rs-list">
            {open.map((i) => (
              <li key={i.charge.id}>
                <div>
                  <b>{periodLabel(i.charge.period)} {CHARGE_TYPES[i.charge.type]}{fundSuffix(chargeFund(i.charge))}</b>
                  <span>
                    Son gün {fmtDate(i.charge.dueDate)}
                    {i.overdueDays > 0 && <> · <em className="bad">{i.overdueDays} gün gecikme (+{tl(i.lateFee)})</em></>}
                  </span>
                </div>
                <strong>{tl(i.remaining)}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}

      <PayInfos b={b} funds={funds} desc={`${b.name} ${unitLabel(unit)}`} />

      <section className="rs-card">
        <h2>Hesap hareketleri</h2>
        <ul className="rs-list">
          {rows.slice(0, 30).map((r) => (
            <li key={r.id}>
              <div>
                <b>{r.text}</b>
                <span>{fmtDate(r.date)}</span>
              </div>
              <strong className={r.kind === 'p' ? 'good' : ''}>{r.kind === 'p' ? '+' : ''}{tl(r.amount)}</strong>
            </li>
          ))}
          {rows.length === 0 && <li className="empty">Hareket yok.</li>}
        </ul>
      </section>

      <section className="rs-card">
        <h2>Daire bilgileri</h2>
        <div className="kv">
          <span>Daire</span><b>{unitLabel(unit)} · Kat {unit.floor}</b>
          <span>Brüt alan</span><b>{unit.m2} m²</b>
          <span>Arsa payı</span><b>{unit.arsaPayi}</b>
          <span>Giriş yapan</span><b>{role === 'kiraci' ? 'Kiracı' : 'Kat maliki'}</b>
          <span>Sorumlu olduğunuz</span><b>{funds.map((f) => FUNDS[f]).join(' + ')} giderleri</b>
        </div>
      </section>

      <ChangePassword unitId={unit.id} role={role} />

      {(b.managerName || b.managerPhone) && (
        <section className="rs-card">
          <h2>Yönetim iletişim</h2>
          <div className="rs-pay-row">
            <div>
              <span>Bina sorumlusu</span>
              <b>{b.managerName || '—'}</b>
            </div>
            {b.managerPhone && (
              <a className="btn small" href={`tel:${b.managerPhone.replace(/\s/g, '')}`}>
                <Ico n="phone" s={14} /> Ara
              </a>
            )}
          </div>
        </section>
      )}

      <button className="btn rs-btn-lg rs-logout" onClick={onLogout}>
        <Ico n="out" s={18} /> Çıkış yap
      </button>
    </>
  )
}

/* ---------------- Şifre değiştir ---------------- */

function ChangePassword({ unitId, role }: { unitId: string; role: 'malik' | 'kiraci' }) {
  const { state, update } = useStore()
  const unit = state.units.find((u) => u.id === unitId)!
  const person = role === 'kiraci' && unit.tenant ? unit.tenant : unit.owner
  const [f, setF] = useState({ current: '', next: '', again: '' })
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (f.current !== person.password) return setMsg({ ok: false, text: 'Mevcut şifre hatalı.' })
    if (f.next.length < 4) return setMsg({ ok: false, text: 'Yeni şifre en az 4 karakter olmalı.' })
    if (f.next !== f.again) return setMsg({ ok: false, text: 'Yeni şifreler aynı değil.' })
    // Aynı telefon başka dairelerde de kayıtlıysa şifre hepsinde birlikte değişir
    const phone = normalizePhone(person.phone)
    for (const u of state.units) {
      const patch: Partial<typeof u> = {}
      if (normalizePhone(u.owner.phone) === phone) patch.owner = { ...u.owner, password: f.next }
      if (u.tenant && normalizePhone(u.tenant.phone) === phone) patch.tenant = { ...u.tenant, password: f.next }
      if (patch.owner || patch.tenant) update('units', u.id, patch)
    }
    setF({ current: '', next: '', again: '' })
    setMsg({ ok: true, text: 'Şifreniz değiştirildi.' })
  }

  return (
    <form className="rs-card rs-form" onSubmit={submit}>
      <h2>Şifremi değiştir</h2>
      <label>
        Mevcut şifre
        <input type="password" autoComplete="current-password" required value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} />
      </label>
      <div className="rs-form-2">
        <label>
          Yeni şifre
          <input type="password" autoComplete="new-password" required value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} />
        </label>
        <label>
          Yeni şifre (tekrar)
          <input type="password" autoComplete="new-password" required value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} />
        </label>
      </div>
      {msg && <div className={`alert ${msg.ok ? 'good' : 'bad'}`}>{msg.text}</div>}
      <div className="rs-form-actions">
        <button className="btn primary">Şifreyi değiştir</button>
      </div>
    </form>
  )
}
