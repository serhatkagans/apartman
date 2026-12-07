import { useState } from 'react'
import { useStore } from '../store/Store'
import { useFeedback } from '../components/feedback'
import { currentPeriod, fmtDate, tl, todayISO } from '../lib/format'
import { downloadCsv } from '../lib/csv'
import { Badge, BuildingSelect, Empty, FundFilter, FundTag, PageHead, Stat } from '../components/ui'
import { FUNDS, FUND_LIST, expenseFund } from '../lib/funds'
import { ExpenseModal } from '../components/forms'
import type { Expense, Fund } from '../types'

export default function Expenses() {
  const { state, remove } = useStore()
  const { del } = useFeedback()
  const [bId, setBId] = useState('')
  const [month, setMonth] = useState(currentPeriod())
  const [fund, setFund] = useState<Fund | ''>('')
  const [open, setOpen] = useState(false)
  const [edit, setEdit] = useState<Expense | null>(null)
  const bMap = new Map(state.buildings.map((b) => [b.id, b]))
  const list = state.expenses
    .filter((e) => (!bId || e.buildingId === bId) && (!month || e.date.startsWith(month)) && (!fund || expenseFund(e) === fund))
    .sort((a, b) => b.date.localeCompare(a.date))
  const total = list.reduce((s, e) => s + e.amount, 0)
  const byCat = new Map<string, number>()
  list.forEach((e) => byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount))
  const top = [...byCat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)

  return (
    <>
      <PageHead
        title="Giderler"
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
                  `giderler-${todayISO()}.csv`,
                  ['Tarih', 'Bina', 'Hesap', 'Kategori', 'Açıklama', 'Tedarikçi', 'Tutar'],
                  list.map((e) => [fmtDate(e.date), bMap.get(e.buildingId)?.name ?? '', FUNDS[expenseFund(e)], e.category, e.description, e.supplier, e.amount]),
                )
              }
            >
              Excel'e aktar
            </button>
            <button className="btn primary" onClick={() => setOpen(true)} disabled={!state.buildings.length}>+ Gider</button>
          </>
        }
      />
      <div className="stats">
        <Stat label="Toplam gider" value={tl(total)} hint={`${list.length} kayıt`} />
        {FUND_LIST.map((f) => (
          <Stat key={f} label={`${FUNDS[f]} hesabından`} value={tl(list.filter((e) => expenseFund(e) === f).reduce((s, e) => s + e.amount, 0))} />
        ))}
        {top.map(([c, v]) => (
          <Stat key={c} label={c} value={tl(v)} />
        ))}
      </div>
      <section className="card">
        {list.length === 0 ? (
          <Empty>Bu filtrede gider yok.</Empty>
        ) : (
          <table>
            <thead>
              <tr><th>Tarih</th><th className="hide-m">Bina</th><th>Kategori</th><th className="hide-m">Açıklama</th><th className="hide-m">Tedarikçi</th><th className="num">Tutar</th><th></th></tr>
            </thead>
            <tbody>
              {list.map((e) => (
                <tr key={e.id}>
                  <td>{fmtDate(e.date)}</td>
                  <td className="hide-m">{bMap.get(e.buildingId)?.name}</td>
                  <td>
                    <Badge>{e.category}</Badge> <FundTag fund={expenseFund(e)} />
                    <div className="muted small show-m">{bMap.get(e.buildingId)?.name}</div>
                  </td>
                  <td className="hide-m">{e.description}</td>
                  <td className="muted hide-m">{e.supplier}</td>
                  <td className="num">{tl(e.amount)}</td>
                  <td className="row-actions">
                    <button className="btn small ghost" onClick={() => setEdit(e)}>Düzenle</button>
                    <button className="btn small ghost danger" onClick={() => del('Gider silinsin mi?', () => remove('expenses', e.id))}>Sil</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      {open && <ExpenseModal buildingId={bId || undefined} onClose={() => setOpen(false)} />}
      {edit && <ExpenseModal expense={edit} onClose={() => setEdit(null)} />}
    </>
  )
}
