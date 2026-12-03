import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useStore } from '../store/Store'
import { balanceOf } from '../lib/finance'
import { useFeedback } from '../components/feedback'
import { CHARGE_TYPES, PAYMENT_METHODS, fmtDate, payerOf, periodLabel, reminderLink, tl, unitLabel } from '../lib/format'
import { Badge, Empty, PageHead, Stat } from '../components/ui'
import { PaymentModal, SingleChargeModal, UnitModal } from '../components/forms'

export default function UnitDetail() {
  const { id } = useParams()
  const { state, remove } = useStore()
  const { del } = useFeedback()
  const [modal, setModal] = useState<null | 'pay' | 'edit' | 'charge'>(null)
  const u = state.units.find((x) => x.id === id)
  const b = u && state.buildings.find((x) => x.id === u.buildingId)
  if (!u || !b) return <Empty>Daire bulunamadı. <Link to="/panel/binalar">Geri dön</Link></Empty>

  const bal = balanceOf(state, b, u.id)
  const payments = state.payments.filter((p) => p.unitId === u.id)

  // Ekstre: borç (tahakkuk) ve alacak (tahsilat) hareketleri tarih sırasıyla
  type Row = { date: string; text: string; debit: number; credit: number; kind: 'c' | 'p'; id: string }
  const rows: Row[] = [
    ...bal.items.map((i) => ({
      date: i.charge.dueDate,
      text: `${periodLabel(i.charge.period)} ${CHARGE_TYPES[i.charge.type]} — ${i.charge.description}`,
      debit: i.charge.amount,
      credit: 0,
      kind: 'c' as const,
      id: i.charge.id,
    })),
    ...payments.map((p) => ({
      date: p.date,
      text: `Tahsilat (${PAYMENT_METHODS[p.method]})${p.note ? ' — ' + p.note : ''}`,
      debit: 0,
      credit: p.amount,
      kind: 'p' as const,
      id: p.id,
    })),
  ].sort((x, y) => x.date.localeCompare(y.date) || (x.kind === 'c' ? -1 : 1))
  const ledger: (Row & { bal: number })[] = []
  for (const r of rows) ledger.push({ ...r, bal: (ledger.at(-1)?.bal ?? 0) + r.debit - r.credit })
  const open = bal.items.filter((i) => i.remaining > 0)
  const payer = payerOf(u)

  return (
    <>
      <PageHead
        title={`${b.name} · ${unitLabel(u)}`}
        sub={
          <>
            Kat {u.floor} · {u.m2} m² · Arsa payı {u.arsaPayi} · <Link to={`/panel/binalar/${b.id}`}>Binaya dön</Link>
          </>
        }
        actions={
          <>
            {bal.total > 0 && payer.phone && (
              <a className="btn" href={reminderLink(b.name, unitLabel(u), payer, bal.total, b.iban)} target="_blank" rel="noreferrer">
                WhatsApp hatırlatma
              </a>
            )}
            <button className="btn" onClick={() => window.print()}>Yazdır</button>
            <button className="btn" onClick={() => setModal('edit')}>Düzenle</button>
            <button className="btn" onClick={() => setModal('charge')}>+ Ek Ödeme / Borç</button>
            <button className="btn primary" onClick={() => setModal('pay')}>+ Tahsilat</button>
          </>
        }
      />
      <div className="stats">
        <Stat label="Toplam tahakkuk" value={tl(bal.charged)} />
        <Stat label="Toplam ödeme" value={tl(bal.paid)} />
        <Stat label="Vadesi geçmiş borç" value={tl(bal.debt)} tone={bal.debt > 0 ? 'bad' : undefined} hint={bal.oldestDue ? `En eski vade: ${fmtDate(bal.oldestDue)}` : undefined} />
        <Stat label="Vadesi gelmemiş" value={tl(bal.upcoming)} />
        <Stat label="Ödenmemiş tazminat" value={tl(bal.lateFee)} hint={`İşleyen ${tl(bal.lateFeeAccrued)} · ödenen ${tl(bal.lateFeePaid)}`} />
        <Stat label="Bugün ödenmesi gereken" value={bal.total >= 0 ? tl(bal.total) : `Avans ${tl(-bal.total)}`} tone={bal.total > 0 ? 'bad' : undefined} />
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h2>Kişiler</h2></div>
          <div className="kv">
            <span>Kat maliki</span>
            <b>{u.owner.name || '—'} <span className="muted">{u.owner.phone}</span></b>
            <span>Kiracı</span>
            <b>{u.tenant ? <>{u.tenant.name} <span className="muted">{u.tenant.phone}</span></> : '—'}</b>
            <span>Aidatı ödeyen</span>
            <b>{u.payer === 'kiraci' ? 'Kiracı' : 'Kat maliki'}</b>
          </div>
        </section>
        <section className="card">
          <div className="card-head"><h2>Ödenmemiş borçlar</h2></div>
          {open.length === 0 ? (
            <Empty>Ödenmemiş borç yok.</Empty>
          ) : (
            <table>
              <thead>
                <tr><th>Dönem</th><th>Vade</th><th className="num">Kalan</th><th className="num">Tazminat</th></tr>
              </thead>
              <tbody>
                {open.map((i) => (
                  <tr key={i.charge.id}>
                    <td>{periodLabel(i.charge.period)} <span className="muted small">{CHARGE_TYPES[i.charge.type]}</span></td>
                    <td>
                      {fmtDate(i.charge.dueDate)} {i.overdueDays > 0 && <Badge tone="bad">{i.overdueDays} gün</Badge>}
                    </td>
                    <td className="num bad">{tl(i.remaining)}</td>
                    <td className="num">{tl(i.lateFee)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      <section className="card">
        <div className="card-head"><h2>Hesap ekstresi</h2></div>
        <table>
          <thead>
            <tr><th>Tarih</th><th>Açıklama</th><th className="num">Borç</th><th className="num">Alacak</th><th className="num">Bakiye</th><th></th></tr>
          </thead>
          <tbody>
            {ledger.map((r) => (
              <tr key={r.id}>
                <td>{fmtDate(r.date)}</td>
                <td>{r.text}</td>
                <td className="num">{r.debit ? tl(r.debit) : ''}</td>
                <td className="num">{r.credit ? tl(r.credit) : ''}</td>
                <td className={`num ${r.bal > 0 ? 'bad' : ''}`}><b>{tl(r.bal)}</b></td>
                <td className="row-actions">
                  {r.kind === 'p' && <Link className="btn small ghost" to={`/panel/makbuz/${r.id}`}>Makbuz</Link>}
                  <button
                    className="btn small ghost danger"
                    onClick={() => del('Kayıt silinsin mi?', () => remove(r.kind === 'c' ? 'charges' : 'payments', r.id))}
                  >
                    Sil
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {ledger.length === 0 && <Empty>Hareket yok.</Empty>}
      </section>

      {modal === 'pay' && <PaymentModal unitId={u.id} buildingId={b.id} onClose={() => setModal(null)} />}
      {modal === 'charge' && <SingleChargeModal building={b} unit={u} onClose={() => setModal(null)} />}
      {modal === 'edit' && <UnitModal building={b} unit={u} onClose={() => setModal(null)} />}
    </>
  )
}
