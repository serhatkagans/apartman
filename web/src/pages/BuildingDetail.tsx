import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../store/Store'
import { useFeedback } from '../components/feedback'
import { buildingBalances, buildingSummary, round } from '../lib/finance'
import {
  BUILDING_KINDS,
  CHARGE_TYPES,
  PAYMENT_METHODS,
  currentPeriod,
  fmtDate,
  periodLabel,
  tl,
  unitLabel,
} from '../lib/format'
import { Badge, Empty, FundTag, PageHead, Stat } from '../components/ui'
import { useAuth } from '../auth/auth'
import { FUNDS, FUND_LIST, chargeFund, expenseFund, paymentFund, responsibleFor } from '../lib/funds'
import { BuildingModal, BulkUnitModal, ChargeModal, ExpenseModal, PaymentModal, UnitModal } from '../components/forms'
import type { Expense, Fund, Payment, Unit } from '../types'
import { expenseByCategory, monthlyCash, trimLeading } from '../lib/report'
import { BalanceChart, CategoryBars, CategoryTable, ChartCard, IncomeExpenseChart, IncomeExpenseTable, Legend } from '../components/charts'

type Tab = 'daireler' | 'tahakkuk' | 'tahsilat' | 'gider' | 'kasa'

export default function BuildingDetail() {
  const { id } = useParams()
  const { state, remove } = useStore()
  const { ask, del, toast } = useFeedback()
  const nav = useNavigate()
  const b = state.buildings.find((x) => x.id === id)
  const [tab, setTab] = useState<Tab>('daireler')
  const [modal, setModal] = useState<null | 'edit' | 'unit' | 'bulk' | 'charge' | 'extra' | 'payment' | 'expense'>(null)
  const [editPayment, setEditPayment] = useState<Payment | null>(null)
  const [editExpense, setEditExpense] = useState<Expense | null>(null)
  const [editUnit, setEditUnit] = useState<Unit | undefined>()
  const [q, setQ] = useState('')
  const [onlyDebtors, setOnlyDebtors] = useState(false)
  const [kasaFund, setKasaFund] = useState<Fund | ''>('')
  const { can } = useAuth()

  const balances = useMemo(() => (b ? buildingBalances(state, b) : new Map()), [state, b])
  if (!b) return <Empty>Bina bulunamadı. <Link to="/panel/binalar">Geri dön</Link></Empty>

  const s = buildingSummary(state, b, currentPeriod())
  const units = state.units
    .filter((u) => u.buildingId === b.id)
    .sort((x, y) => x.block.localeCompare(y.block) || Number(x.no) - Number(y.no) || x.no.localeCompare(y.no))
  const unitMap = new Map(units.map((u) => [u.id, u]))
  const charges = state.charges.filter((c) => c.buildingId === b.id)
  const payments = state.payments.filter((p) => p.buildingId === b.id).sort((x, y) => y.date.localeCompare(x.date))
  const expenses = state.expenses.filter((e) => e.buildingId === b.id).sort((x, y) => y.date.localeCompare(x.date))

  const deleteBuilding = async () => {
    if (!(await ask(`"${b.name}" ve bağlı tüm daire, tahakkuk, tahsilat ve giderler silinsin mi? Bu işlem geri alınamaz.`, { danger: true, confirmLabel: 'Binayı sil' }))) return
    const unitIds = new Set(units.map((u) => u.id))
    const annIds = new Set(state.announcements.filter((a) => a.buildingId === b.id).map((a) => a.id))
    remove('reads', ...state.reads.filter((r) => unitIds.has(r.unitId) || annIds.has(r.announcementId)).map((r) => r.id))
    remove('units', ...units.map((u) => u.id))
    remove('charges', ...charges.map((c) => c.id))
    remove('payments', ...payments.map((p) => p.id))
    remove('expenses', ...expenses.map((e) => e.id))
    remove('requests', ...state.requests.filter((r) => r.buildingId === b.id).map((r) => r.id))
    remove('announcements', ...state.announcements.filter((a) => a.buildingId === b.id).map((a) => a.id))
    remove('buildings', b.id)
    toast('Bina silindi')
    nav('/panel/binalar')
  }

  const deleteUnit = async (u: Unit) => {
    if (!(await ask(`${unitLabel(u)} ve bu daireye ait tahakkuk/tahsilat kayıtları silinsin mi?`, { danger: true, confirmLabel: 'Daireyi sil' }))) return
    remove('reads', ...state.reads.filter((r) => r.unitId === u.id).map((r) => r.id))
    remove('requests', ...state.requests.filter((r) => r.unitId === u.id).map((r) => r.id))
    remove('charges', ...charges.filter((c) => c.unitId === u.id).map((c) => c.id))
    remove('payments', ...payments.filter((p) => p.unitId === u.id).map((p) => p.id))
    remove('units', u.id)
    toast('Daire silindi')
  }

  // Tahakkuk grupları (dönem + tür + açıklama)
  const groups = new Map<string, { period: string; type: string; fund: Fund; description: string; dueDate: string; ids: string[]; total: number }>()
  for (const c of charges) {
    const fund = chargeFund(c)
    const k = `${c.period}|${c.type}|${fund}|${c.description}`
    const g = groups.get(k) ?? { period: c.period, type: c.type, fund, description: c.description, dueDate: c.dueDate, ids: [], total: 0 }
    g.ids.push(c.id)
    g.total = round(g.total + c.amount)
    groups.set(k, g)
  }
  const chargeGroups = [...groups.values()].sort((x, y) => y.period.localeCompare(x.period))

  // Kasa: son 12 ay
  const kasa = trimLeading(monthlyCash(state, b, 12, kasaFund || undefined))
  const cats = expenseByCategory(state, b, kasa[0].period, kasaFund || undefined)

  const filteredUnits = units.filter((u) => {
    const bal = balances.get(u.id)
    if (onlyDebtors && !(bal && bal.debt > 0)) return false
    const text = `${unitLabel(u)} ${u.owner.name} ${u.tenant?.name ?? ''}`.toLocaleLowerCase('tr')
    return text.includes(q.toLocaleLowerCase('tr'))
  })

  return (
    <>
      <PageHead
        title={b.name}
        sub={
          <>
            {BUILDING_KINDS[b.kind]} · {b.address || 'Adres yok'} · Yönetici: {b.managerName || '-'}
          </>
        }
        actions={
          <>
            <button className="btn" onClick={() => setModal('edit')}>Düzenle</button>
            {can('building.delete') && <button className="btn danger ghost" onClick={deleteBuilding}>Sil</button>}
          </>
        }
      />
      <div className="stats">
        <Stat label="Daire" value={s.unitCount} />
        <Stat label="Vadesi geçmiş borç" value={tl(s.debt)} tone={s.debt > 0 ? 'bad' : undefined} hint={`${s.debtors} borçlu daire`} />
        <Stat label="Ödenmemiş tazminat" value={tl(s.lateFee)} hint={`Aylık %${b.lateFeeRate} · ${b.lateFeeMode === 'aylik' ? 'tam ay' : 'gün esası'}`} />
        <Stat label="Bu ay tahsilat" value={tl(s.periodPaid)} hint={`Tahakkuk: ${tl(s.periodCharged)}`} />
        {FUND_LIST.map((f) => (
          <Stat
            key={f}
            label={`${FUNDS[f]} kasası`}
            value={tl(s.cashByFund[f])}
            tone={s.cashByFund[f] < 0 ? 'bad' : undefined}
            hint={f === 'demirbas' ? 'Kat maliklerinden · yatırım' : 'Oturanlardan · günlük giderler'}
          />
        ))}
      </div>

      <div className="tabs">
        {(
          [
            ['daireler', 'Daireler'],
            ['tahakkuk', 'Tahakkuklar'],
            ['tahsilat', 'Tahsilatlar'],
            ['gider', 'Giderler'],
            ['kasa', 'Kasa Özeti'],
          ] as [Tab, string][]
        ).map(([k, v]) => (
          <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>
            {v}
          </button>
        ))}
      </div>

      {tab === 'daireler' && (
        <section className="card">
          <div className="card-head">
            <div className="row">
              <input className="search" placeholder="Daire veya kişi ara…" value={q} onChange={(e) => setQ(e.target.value)} />
              <label className="check">
                <input type="checkbox" checked={onlyDebtors} onChange={(e) => setOnlyDebtors(e.target.checked)} /> Sadece borçlular
              </label>
            </div>
            <div className="row">
              <button className="btn" onClick={() => setModal('payment')}>Tahsilat Ekle</button>
              <button className="btn" onClick={() => setModal('extra')}>Ek Ödeme Ekle</button>
              <button className="btn" onClick={() => setModal('bulk')}>Toplu Daire Ekle</button>
              <button className="btn primary" onClick={() => { setEditUnit(undefined); setModal('unit') }}>+ Daire</button>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Daire</th>
                <th>Kat maliki</th>
                <th className="hide-m">Kiracı</th>
                <th className="num hide-m">Arsa payı</th>
                <th className="num hide-m">Vadesi geçmiş</th>
                <th className="num hide-m">Tazminat</th>
                <th className="num">Ödenecek</th>
                <th className="num hide-m">Vadesi gelmemiş</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filteredUnits.map((u) => {
                const bal = balances.get(u.id)
                return (
                  <tr key={u.id}>
                    <td><Link to={`/panel/daire/${u.id}`}><strong>{unitLabel(u)}</strong></Link></td>
                    <td>
                      {u.owner.name || <span className="muted">—</span>}
                      {u.payer === 'malik' && u.tenant && <span className="muted small"> (öder)</span>}
                    </td>
                    <td className="hide-m">
                      {u.tenant?.name ?? <span className="muted">—</span>}
                      {u.payer === 'kiraci' && <span className="muted small"> (öder)</span>}
                    </td>
                    <td className="num hide-m">{u.arsaPayi}</td>
                    <td className={`num hide-m ${bal?.debt ? 'bad' : ''}`}>{tl(bal?.debt ?? 0)}</td>
                    <td className="num hide-m">{tl(bal?.lateFee ?? 0)}</td>
                    <td className="num">
                      {bal && bal.credit > 0 && bal.debt === 0 ? <Badge tone="good">Avans {tl(bal.credit)}</Badge> : <b>{tl(bal?.total ?? 0)}</b>}
                    </td>
                    <td className="num muted hide-m">{tl(bal?.upcoming ?? 0)}</td>
                    <td className="row-actions">
                      <Link className="btn small" to={`/panel/daire/${u.id}`}>Ekstre</Link>
                      <button className="btn small ghost hide-m" onClick={() => { setEditUnit(u); setModal('unit') }}>Düzenle</button>
                      <button className="btn small ghost danger hide-m" onClick={() => deleteUnit(u)}>Sil</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {filteredUnits.length === 0 && <Empty>Daire yok.</Empty>}
        </section>
      )}

      {tab === 'tahakkuk' && (
        <section className="card">
          <div className="card-head">
            <h2>Tahakkuklar</h2>
            <div className="row">
              <button className="btn" onClick={() => setModal('extra')}>+ Ek Ödeme</button>
              <button className="btn primary" onClick={() => setModal('charge')}>+ Aidat Tahakkuku</button>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Dönem</th>
                <th>Tür</th>
                <th className="hide-m">Açıklama</th>
                <th className="hide-m">Son ödeme</th>
                <th className="num hide-m">Daire</th>
                <th className="num">Toplam</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {chargeGroups.map((g) => (
                <tr key={`${g.period}${g.type}${g.fund}${g.description}`}>
                  <td>{periodLabel(g.period)}</td>
                  <td><Badge>{CHARGE_TYPES[g.type]}</Badge> <FundTag fund={g.fund} /></td>
                  <td className="hide-m">{g.description}</td>
                  <td className="hide-m">{fmtDate(g.dueDate)}</td>
                  <td className="num hide-m">{g.ids.length}</td>
                  <td className="num">{tl(g.total)}</td>
                  <td className="row-actions">
                    <button
                      className="btn small ghost danger"
                      onClick={() => del(`${periodLabel(g.period)} ${CHARGE_TYPES[g.type]} tahakkuku silinsin mi?`, () => remove('charges', ...g.ids))}
                    >
                      Sil
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {chargeGroups.length === 0 && <Empty>Henüz tahakkuk yok.</Empty>}
        </section>
      )}

      {tab === 'tahsilat' && (
        <section className="card">
          <div className="card-head">
            <h2>Tahsilatlar <span className="muted small">({tl(s.totalPaid)})</span></h2>
            <button className="btn primary" onClick={() => setModal('payment')}>+ Tahsilat</button>
          </div>
          <table>
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Daire</th>
                <th className="hide-m">Ödeyen</th>
                <th className="hide-m">Hesap</th>
                <th className="hide-m">Şekil</th>
                <th className="hide-m">Not</th>
                <th className="num">Tutar</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => {
                const u = unitMap.get(p.unitId)
                return (
                  <tr key={p.id}>
                    <td>{fmtDate(p.date)}</td>
                    <td>{u ? <Link to={`/panel/daire/${u.id}`}>{unitLabel(u)}</Link> : '-'}</td>
                    <td className="hide-m">{u ? responsibleFor(u, paymentFund(p)).name : '-'}</td>
                    <td className="hide-m"><FundTag fund={paymentFund(p)} /></td>
                    <td className="hide-m">{PAYMENT_METHODS[p.method]}</td>
                    <td className="muted hide-m">{p.note}</td>
                    <td className="num">{tl(p.amount)}</td>
                    <td className="row-actions">
                      <Link className="btn small ghost" to={`/panel/makbuz/${p.id}`}>Makbuz</Link>
                      <button className="btn small ghost hide-m" onClick={() => setEditPayment(p)}>Düzenle</button>
                      <button className="btn small ghost danger" onClick={() => del('Tahsilat silinsin mi?', () => remove('payments', p.id))}>Sil</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {payments.length === 0 && <Empty>Henüz tahsilat yok.</Empty>}
        </section>
      )}

      {tab === 'gider' && (
        <section className="card">
          <div className="card-head">
            <h2>Giderler <span className="muted small">({tl(s.totalExpense)})</span></h2>
            <button className="btn primary" onClick={() => setModal('expense')}>+ Gider</button>
          </div>
          <table>
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Kategori</th>
                <th className="hide-m">Açıklama</th>
                <th className="hide-m">Tedarikçi</th>
                <th className="num">Tutar</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((e) => (
                <tr key={e.id}>
                  <td>{fmtDate(e.date)}</td>
                  <td><Badge>{e.category}</Badge> <FundTag fund={expenseFund(e)} /></td>
                  <td className="hide-m">{e.description}</td>
                  <td className="muted hide-m">{e.supplier}</td>
                  <td className="num">{tl(e.amount)}</td>
                  <td className="row-actions">
                    <button className="btn small ghost" onClick={() => setEditExpense(e)}>Düzenle</button>
                    <button className="btn small ghost danger" onClick={() => del('Gider silinsin mi?', () => remove('expenses', e.id))}>Sil</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {expenses.length === 0 && <Empty>Henüz gider yok.</Empty>}
        </section>
      )}

      {tab === 'kasa' && (
        <>
          <div className="row" style={{ marginBottom: 12 }}>
            <div className="seg" role="group" aria-label="Hesap">
              {([['', 'Tüm kasalar'], ['isletme', 'İşletme'], ['demirbas', 'Demirbaş']] as [Fund | '', string][]).map(([k, v]) => (
                <button key={k} className={kasaFund === k ? 'on' : ''} onClick={() => setKasaFund(k)}>{v}</button>
              ))}
            </div>
            <span className="muted small">
              İşletme ve demirbaş kasaları ayrı tutulur: demirbaş tahsilatı yalnızca demirbaş harcamalarında kullanılır (KMK md. 20, 22).
            </span>
          </div>
          <ChartCard
            title="Aylık gelir ve gider"
            sub="Aylık · gelir = tahsilatlar"
            legend={<Legend items={[['Gelir (tahsilat)', 'var(--series-1)'], ['Gider', 'var(--series-2)']]} />}
            table={<IncomeExpenseTable rows={kasa} />}
          >
            <IncomeExpenseChart rows={kasa} />
          </ChartCard>
          <div className="grid-2">
            <ChartCard title="Kasa bakiyesi" sub={`Güncel: ${tl(kasa[kasa.length - 1].balance)}`} table={<IncomeExpenseTable rows={kasa} />}>
              <BalanceChart rows={kasa} />
            </ChartCard>
            <ChartCard title="Gider dağılımı" sub="Aynı dönem" table={<CategoryTable items={cats} />}>
              <CategoryBars items={cats} />
            </ChartCard>
          </div>
          <section className="card">
            <div className="card-head">
              <h2>Kasa özeti</h2>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Dönem</th>
                  <th className="num hide-m">Tahakkuk</th>
                  <th className="num">Tahsilat (gelir)</th>
                  <th className="num">Gider</th>
                  <th className="num">Net</th>
                  <th className="num">Devreden kasa</th>
                </tr>
              </thead>
              <tbody>
                {[...kasa].reverse().map((k) => (
                  <tr key={k.period}>
                    <td>{periodLabel(k.period)}</td>
                    <td className="num hide-m">{tl(k.charged)}</td>
                    <td className="num">{tl(k.income)}</td>
                    <td className="num">{tl(k.expense)}</td>
                    <td className={`num ${k.income - k.expense < 0 ? 'bad' : ''}`}>{tl(k.income - k.expense)}</td>
                    <td className="num"><b>{tl(k.balance)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      {modal === 'edit' && <BuildingModal building={b} onClose={() => setModal(null)} />}
      {modal === 'unit' && <UnitModal building={b} unit={editUnit} onClose={() => setModal(null)} />}
      {modal === 'bulk' && <BulkUnitModal building={b} onClose={() => setModal(null)} />}
      {modal === 'extra' && <ChargeModal building={b} extra onClose={() => setModal(null)} />}
      {editPayment && <PaymentModal payment={editPayment} onClose={() => setEditPayment(null)} />}
      {editExpense && <ExpenseModal expense={editExpense} buildingId={b.id} onClose={() => setEditExpense(null)} />}
      {modal === 'charge' && <ChargeModal building={b} onClose={() => setModal(null)} />}
      {modal === 'payment' && <PaymentModal buildingId={b.id} onClose={() => setModal(null)} />}
      {modal === 'expense' && <ExpenseModal buildingId={b.id} onClose={() => setModal(null)} />}
    </>
  )
}
