import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/Store'
import { buildingBalances, buildingSummary } from '../lib/finance'
import { monthlyCash, trimLeading } from '../lib/report'
import { BUILDING_KINDS, currentPeriod, fmtDate, payerOf, periodLabel, tl, unitLabel } from '../lib/format'
import { Badge, Empty, PageHead, Progress, Stat } from '../components/ui'
import { ChartCard, IncomeExpenseChart, IncomeExpenseTable, Legend } from '../components/charts'

export default function Dashboard() {
  const { state } = useStore()
  const period = currentPeriod()
  const rows = useMemo(() => state.buildings.map((b) => ({ b, s: buildingSummary(state, b, period) })), [state, period])
  const cash = useMemo(() => trimLeading(monthlyCash(state, null, 12)), [state])
  const topDebtors = useMemo(() => {
    const out = []
    for (const b of state.buildings) {
      const bal = buildingBalances(state, b)
      for (const u of state.units) {
        const x = bal.get(u.id)
        if (x && x.debt > 0) out.push({ b, u, x })
      }
    }
    return out.sort((a, z) => z.x.total - a.x.total).slice(0, 5)
  }, [state])

  const t = rows.reduce(
    (a, { s }) => ({
      units: a.units + s.unitCount,
      debt: a.debt + s.debt,
      lateFee: a.lateFee + s.lateFee,
      debtors: a.debtors + s.debtors,
      charged: a.charged + s.periodCharged,
      paid: a.paid + s.periodPaid,
      expense: a.expense + s.periodExpense,
      cash: a.cash + s.cash,
    }),
    { units: 0, debt: 0, lateFee: 0, debtors: 0, charged: 0, paid: 0, expense: 0, cash: 0 },
  )
  const bMap = new Map(state.buildings.map((b) => [b.id, b]))
  const openReq = state.requests
    .filter((r) => r.status !== 'kapali')
    .sort((a, b) => (a.priority === 'acil' ? 0 : 1) - (b.priority === 'acil' ? 0 : 1) || b.createdAt.localeCompare(a.createdAt))

  if (state.buildings.length === 0)
    return (
      <>
        <PageHead title="Genel Bakış" />
        <Empty>
          Henüz bina eklenmemiş. <Link to="/panel/binalar">Binalar</Link> sayfasından ilk binanızı ekleyin.
        </Empty>
      </>
    )

  return (
    <>
      <PageHead title="Genel Bakış" sub={`Portföy özeti · ${periodLabel(period)}`} />
      <div className="stats">
        <Stat label="Yönetilen bina / daire" value={`${state.buildings.length} / ${t.units}`} />
        <Stat label="Vadesi geçmiş alacak" value={tl(t.debt)} tone={t.debt > 0 ? 'bad' : undefined} hint={`${t.debtors} borçlu daire`} />
        <Stat label="Ödenmemiş gecikme tazminatı" value={tl(t.lateFee)} />
        <Stat label="Bu ay tahsilat" value={tl(t.paid)} hint={`Tahakkuk: ${tl(t.charged)}`} />
        <Stat label="Bu ay gider" value={tl(t.expense)} />
        <Stat label="Toplam kasa" value={tl(t.cash)} tone={t.cash < 0 ? 'bad' : undefined} hint="Tüm binaların toplamı" />
      </div>

      <div className="grid-main">
        <ChartCard
          title="Portföy gelir ve gider"
          sub="Tüm binalar · aylık"
          legend={<Legend items={[['Gelir (tahsilat)', 'var(--series-1)'], ['Gider', 'var(--series-2)']]} />}
          table={<IncomeExpenseTable rows={cash} />}
        >
          <IncomeExpenseChart rows={cash} height={250} />
        </ChartCard>

        <section className="card">
          <div className="card-head">
            <h2>Dikkat gerektirenler</h2>
            <Link to="/panel/borclular">Borçlu listesi →</Link>
          </div>
          {topDebtors.length === 0 ? (
            <Empty>Vadesi geçmiş borç yok.</Empty>
          ) : (
            <ul className="attn">
              {topDebtors.map(({ b, u, x }) => (
                <li key={u.id}>
                  <Link to={`/panel/daire/${u.id}`}>
                    <div>
                      <b>{b.name} · {unitLabel(u)}</b>
                      <span>{payerOf(u).name || '—'}{x.oldestDue && ` · en eski vade ${fmtDate(x.oldestDue)}`}</span>
                    </div>
                    <strong className="bad">{tl(x.total)}</strong>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Binalar</h2>
          <Link to="/panel/binalar">Tümü →</Link>
        </div>
        <table>
          <thead>
            <tr>
              <th>Bina</th>
              <th className="num hide-m">Daire</th>
              <th className="num hide-m">Bu ay tahakkuk</th>
              <th className="num hide-m">Bu ay tahsilat</th>
              <th className="num">Vadesi geçmiş</th>
              <th className="num hide-m">Borçlu</th>
              <th>Tahsilat oranı</th>
              <th className="num hide-m">Kasa</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ b, s }) => (
              <tr key={b.id}>
                <td>
                  <Link to={`/panel/binalar/${b.id}`}>
                    <strong>{b.name}</strong>
                  </Link>
                  <div className="muted small">{BUILDING_KINDS[b.kind]}</div>
                </td>
                <td className="num hide-m">{s.unitCount}</td>
                <td className="num hide-m">{tl(s.periodCharged)}</td>
                <td className="num hide-m">{tl(s.periodPaid)}</td>
                <td className={`num ${s.debt > 0 ? 'bad' : ''}`}>{tl(s.debt)}</td>
                <td className="num hide-m">{s.debtors}</td>
                <td>
                  <Progress value={s.collectionRate} />
                </td>
                <td className={`num hide-m ${s.cash < 0 ? 'bad' : ''}`}>{tl(s.cash)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Açık talepler</h2>
          <Link to="/panel/talepler">Tümü →</Link>
        </div>
        {openReq.length === 0 ? (
          <Empty>Açık talep yok.</Empty>
        ) : (
          <ul className="attn">
            {openReq.slice(0, 6).map((r) => (
              <li key={r.id}>
                <Link to="/panel/talepler">
                  <div>
                    <b>{r.title}</b>
                    <span>{bMap.get(r.buildingId)?.name}</span>
                  </div>
                  <span className="row">
                    {r.priority === 'acil' && <Badge tone="bad">Acil</Badge>}
                    {r.status === 'islemde' ? <Badge tone="info">İşlemde</Badge> : <Badge tone="warn">Açık</Badge>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
