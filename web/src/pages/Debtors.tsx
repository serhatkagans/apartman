import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/Store'
import { buildingBalances } from '../lib/finance'
import { fmtDate, payerOf, reminderLink, tl, todayISO, unitLabel } from '../lib/format'
import { downloadCsv } from '../lib/csv'
import { BuildingSelect, Empty, PageHead, Stat } from '../components/ui'

export default function Debtors() {
  const { state } = useStore()
  const [bId, setBId] = useState('')
  const [min, setMin] = useState('0')

  const rows = useMemo(() => {
    const out = []
    for (const b of state.buildings) {
      if (bId && b.id !== bId) continue
      const bal = buildingBalances(state, b)
      for (const u of state.units.filter((x) => x.buildingId === b.id)) {
        const x = bal.get(u.id)
        if (x && (x.debt > 0 || x.lateFee > 0) && x.total > (Number(min) || 0)) out.push({ b, u, x })
      }
    }
    return out.sort((a, z) => z.x.total - a.x.total)
  }, [state, bId, min])

  const totDebt = rows.reduce((s, r) => s + r.x.debt, 0)
  const totFee = rows.reduce((s, r) => s + r.x.lateFee, 0)

  const exportCsv = () =>
    downloadCsv(
      `borclu-listesi-${todayISO()}.csv`,
      ['Bina', 'Daire', 'Ödeyen', 'Telefon', 'En eski vade', 'Ana borç', 'Gecikme', 'Toplam'],
      rows.map(({ b, u, x }) => {
        const p = payerOf(u)
        return [b.name, unitLabel(u), p.name, p.phone, x.oldestDue ? fmtDate(x.oldestDue) : '', x.debt, x.lateFee, x.total]
      }),
    )

  return (
    <>
      <PageHead
        title="Borçlu Listesi"
        sub="Tüm binalardaki vadesi geçmiş borçlar ve ödenmemiş gecikme tazminatları"
        actions={
          <>
            <BuildingSelect value={bId} onChange={setBId} buildings={state.buildings} allLabel="Tüm binalar" />
            <label className="inline">
              Min. borç ₺ <input type="number" className="narrow" value={min} onChange={(e) => setMin(e.target.value)} />
            </label>
            <button className="btn" onClick={exportCsv} disabled={!rows.length}>Excel'e aktar</button>
          </>
        }
      />
      <div className="stats">
        <Stat label="Borçlu daire" value={rows.length} />
        <Stat label="Ana borç" value={tl(totDebt)} />
        <Stat label="Gecikme tazminatı" value={tl(totFee)} />
        <Stat label="Genel toplam" value={tl(totDebt + totFee)} tone="bad" />
      </div>
      <section className="card">
        {rows.length === 0 ? (
          <Empty>Borçlu daire yok.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th className="hide-m">Bina</th>
                <th>Daire</th>
                <th className="hide-m">Ödeyen</th>
                <th className="hide-m">En eski vade</th>
                <th className="num hide-m">Ana borç</th>
                <th className="num hide-m">Tazminat</th>
                <th className="num">Toplam</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ b, u, x }) => {
                const p = payerOf(u)
                return (
                  <tr key={u.id}>
                    <td className="hide-m">{b.name}</td>
                    <td>
                      <Link to={`/panel/daire/${u.id}`}>{unitLabel(u)}</Link>
                      <div className="muted small show-m">{b.name} · {p.name}</div>
                    </td>
                    <td className="hide-m">
                      {p.name || '—'}
                      <div className="muted small">{p.phone}</div>
                    </td>
                    <td className="hide-m">{x.oldestDue ? fmtDate(x.oldestDue) : '-'}</td>
                    <td className="num hide-m">{tl(x.debt)}</td>
                    <td className="num hide-m">{tl(x.lateFee)}</td>
                    <td className="num bad"><b>{tl(x.total)}</b></td>
                    <td className="row-actions">
                      {p.phone && (
                        <a className="btn small" target="_blank" rel="noreferrer" href={reminderLink(b.name, unitLabel(u), p, x.total, b.iban)}>
                          WhatsApp
                        </a>
                      )}
                      <Link className="btn small ghost hide-m" to={`/panel/daire/${u.id}`}>Ekstre</Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </section>
    </>
  )
}
