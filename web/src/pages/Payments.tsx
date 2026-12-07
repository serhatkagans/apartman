import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/Store'
import { useFeedback } from '../components/feedback'
import { PAYMENT_METHODS, currentPeriod, fmtDate, tl, todayISO, unitLabel } from '../lib/format'
import { FUNDS, FUND_LIST, paymentFund, responsibleFor } from '../lib/funds'
import { downloadCsv } from '../lib/csv'
import { BuildingSelect, Empty, FundFilter, FundTag, PageHead, Stat } from '../components/ui'
import { PaymentModal } from '../components/forms'
import type { Fund, Payment } from '../types'

export default function Payments() {
  const { state, remove } = useStore()
  const { del } = useFeedback()
  const [bId, setBId] = useState('')
  const [month, setMonth] = useState(currentPeriod())
  const [fund, setFund] = useState<Fund | ''>('')
  const [open, setOpen] = useState(false)
  const [edit, setEdit] = useState<Payment | null>(null)
  const unitMap = new Map(state.units.map((u) => [u.id, u]))
  const bMap = new Map(state.buildings.map((b) => [b.id, b]))
  const list = state.payments
    .filter((p) => (!bId || p.buildingId === bId) && (!month || p.date.startsWith(month)) && (!fund || paymentFund(p) === fund))
    .sort((a, b) => b.date.localeCompare(a.date))
  const total = list.reduce((s, p) => s + p.amount, 0)
  const byMethod = Object.keys(PAYMENT_METHODS).map((m) => [m, list.filter((p) => p.method === m).reduce((s, p) => s + p.amount, 0)] as const)

  return (
    <>
      <PageHead
        title="Tahsilatlar"
        actions={
          <>
            <BuildingSelect value={bId} onChange={setBId} buildings={state.buildings} allLabel="Tüm binalar" />
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Dönem" />
            <FundFilter value={fund} onChange={setFund} />
            <button
              className="btn"
              disabled={!list.length}
              onClick={() =>
                downloadCsv(
                  `tahsilatlar-${todayISO()}.csv`,
                  ['Tarih', 'Bina', 'Daire', 'Ödeyen', 'Hesap', 'Şekil', 'Not', 'Tutar'],
                  list.map((p) => {
                    const u = unitMap.get(p.unitId)
                    return [fmtDate(p.date), bMap.get(p.buildingId)?.name ?? '', u ? unitLabel(u) : '', u ? responsibleFor(u, paymentFund(p)).name : '', FUNDS[paymentFund(p)], PAYMENT_METHODS[p.method], p.note, p.amount]
                  }),
                )
              }
            >
              Excel'e aktar
            </button>
            <button className="btn primary" onClick={() => setOpen(true)} disabled={!state.buildings.length}>+ Tahsilat</button>
          </>
        }
      />
      <div className="stats">
        <Stat label="Toplam" value={tl(total)} hint={`${list.length} işlem`} />
        {FUND_LIST.map((f) => (
          <Stat key={f} label={`${FUNDS[f]} hesabına`} value={tl(list.filter((p) => paymentFund(p) === f).reduce((s, p) => s + p.amount, 0))} />
        ))}
        {byMethod.map(([m, v]) => (
          <Stat key={m} label={PAYMENT_METHODS[m]} value={tl(v)} />
        ))}
      </div>
      <section className="card">
        {list.length === 0 ? (
          <Empty>Bu filtrede tahsilat yok.</Empty>
        ) : (
          <table>
            <thead>
              <tr><th>Tarih</th><th className="hide-m">Bina</th><th>Daire</th><th className="hide-m">Ödeyen</th><th className="hide-m">Hesap</th><th className="hide-m">Şekil</th><th className="hide-m">Not</th><th className="num">Tutar</th><th></th></tr>
            </thead>
            <tbody>
              {list.map((p) => {
                const u = unitMap.get(p.unitId)
                return (
                  <tr key={p.id}>
                    <td>{fmtDate(p.date)}</td>
                    <td className="hide-m">{bMap.get(p.buildingId)?.name}</td>
                    <td>
                      {u ? <Link to={`/panel/daire/${u.id}`}>{unitLabel(u)}</Link> : '-'}
                      <div className="muted small show-m">{bMap.get(p.buildingId)?.name}</div>
                    </td>
                    <td className="hide-m">{u ? responsibleFor(u, paymentFund(p)).name : '-'}</td>
                    <td className="hide-m"><FundTag fund={paymentFund(p)} /></td>
                    <td className="hide-m">{PAYMENT_METHODS[p.method]}</td>
                    <td className="muted hide-m">{p.note}</td>
                    <td className="num">{tl(p.amount)}</td>
                    <td className="row-actions">
                      <Link className="btn small ghost" to={`/panel/makbuz/${p.id}`}>Makbuz</Link>
                      <button className="btn small ghost" onClick={() => setEdit(p)}>Düzenle</button>
                      <button className="btn small ghost danger" onClick={() => del('Tahsilat silinsin mi?', () => remove('payments', p.id))}>Sil</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </section>
      {open && <PaymentModal buildingId={bId || undefined} onClose={() => setOpen(false)} />}
      {edit && <PaymentModal payment={edit} onClose={() => setEdit(null)} />}
    </>
  )
}
