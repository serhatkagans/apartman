import { Fragment, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useStore } from '../store/Store'
import { balanceOf } from '../lib/finance'
import { useFeedback } from '../components/feedback'
import { CHARGE_TYPES, PAYMENT_METHODS, fmtDate, periodLabel, reminderLink, tl, unitLabel, whatsappLink } from '../lib/format'
import { Badge, Empty, FundTag, Modal, PageHead, Stat } from '../components/ui'
import { PaymentModal, SingleChargeModal, UnitModal } from '../components/forms'
import { FUNDS, FUND_LIST, chargeFund, paymentFund, responsibleFor } from '../lib/funds'
import type { Fund, Person } from '../types'

/** Sakine verilecek 6 haneli başlangıç şifresi */
const newPassword = () => String(Math.floor(100000 + Math.random() * 900000))

export default function UnitDetail() {
  const { id } = useParams()
  const { state, remove, update } = useStore()
  const { del, ask } = useFeedback()
  const [modal, setModal] = useState<null | 'pay' | 'edit' | 'charge'>(null)
  const [issued, setIssued] = useState<{ person: Person; password: string; role: string } | null>(null)
  const u = state.units.find((x) => x.id === id)
  const b = u && state.buildings.find((x) => x.id === u.buildingId)
  if (!u || !b) return <Empty>Daire bulunamadı. <Link to="/panel/binalar">Geri dön</Link></Empty>

  const bal = balanceOf(state, b, u.id)
  const payments = state.payments.filter((p) => p.unitId === u.id)

  // Ekstre: borç (tahakkuk) ve alacak (tahsilat) hareketleri tarih sırasıyla
  type Row = { date: string; text: string; debit: number; credit: number; kind: 'c' | 'p'; id: string; fund: Fund }
  const rows: Row[] = [
    ...bal.items.map((i) => ({
      date: i.charge.dueDate,
      text: `${periodLabel(i.charge.period)} ${CHARGE_TYPES[i.charge.type]} — ${i.charge.description}`,
      debit: i.charge.amount,
      credit: 0,
      kind: 'c' as const,
      id: i.charge.id,
      fund: chargeFund(i.charge),
    })),
    ...payments.map((p) => ({
      date: p.date,
      text: `Tahsilat (${PAYMENT_METHODS[p.method]})${p.note ? ' — ' + p.note : ''}`,
      debit: 0,
      credit: p.amount,
      kind: 'p' as const,
      id: p.id,
      fund: paymentFund(p),
    })),
  ].sort((x, y) => x.date.localeCompare(y.date) || (x.kind === 'c' ? -1 : 1))
  const ledger: (Row & { bal: number })[] = []
  for (const r of rows) ledger.push({ ...r, bal: (ledger.at(-1)?.bal ?? 0) + r.debit - r.credit })
  const open = bal.items.filter((i) => i.remaining > 0)
  // Her hesabın borcu kendi sorumlusuna hatırlatılır: işletme → aidatı ödeyen, demirbaş → kat maliki
  const reminders = FUND_LIST.filter((f) => bal.funds[f].total > 0)
    .map((f) => ({ f, to: responsibleFor(u, f), amount: bal.funds[f].total }))
    .filter((r) => r.to.phone)

  const issue = async (role: 'owner' | 'tenant') => {
    const person = role === 'owner' ? u.owner : u.tenant
    if (!person) return
    if (person.password && !(await ask(`${person.name || 'Kişi'} için yeni şifre oluşturulsun mu? Eski şifre geçersiz olur.`, { confirmLabel: 'Yeni şifre oluştur' }))) return
    const password = newPassword()
    update('units', u.id, role === 'owner' ? { owner: { ...u.owner, password } } : { tenant: { ...person, password } })
    setIssued({ person, password, role: role === 'owner' ? 'Kat maliki' : 'Kiracı' })
  }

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
            {reminders.map(({ f, to, amount }) => (
              <a
                key={f}
                className="btn"
                href={reminderLink(b.name, unitLabel(u), to, amount, f === 'demirbas' ? b.demirbasIban || b.iban : b.iban, f === 'demirbas' ? 'demirbaş' : 'aidat')}
                target="_blank"
                rel="noreferrer"
              >
                WhatsApp hatırlatma{reminders.length > 1 ? ` (${FUNDS[f]})` : ''}
              </a>
            ))}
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
        {FUND_LIST.map((f) => {
          const x = bal.funds[f]
          return (
            <Stat
              key={f}
              label={`${FUNDS[f]} hesabı`}
              value={x.total >= 0 ? tl(x.total) : `Avans ${tl(-x.total)}`}
              tone={x.total > 0 ? 'bad' : undefined}
              hint={`Sorumlu: ${responsibleFor(u, f).name || '—'} (${f === 'demirbas' || u.payer === 'malik' || !u.tenant ? 'kat maliki' : 'kiracı'})`}
            />
          )
        })}
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h2>Kişiler</h2></div>
          <div className="kv">
            <span>Kat maliki</span>
            <b>{u.owner.name || '—'} <span className="muted">{u.owner.phone}</span></b>
            <span>Kiracı</span>
            <b>{u.tenant ? <>{u.tenant.name} <span className="muted">{u.tenant.phone}</span></> : '—'}</b>
            <span>İşletme (aidat) öder</span>
            <b>{u.payer === 'kiraci' && u.tenant ? 'Kiracı' : 'Kat maliki'}</b>
            <span>Demirbaş öder</span>
            <b>Kat maliki</b>
          </div>
          <div className="form-section">Sakin ekranı girişi (telefon + şifre)</div>
          <div className="kv">
            {([['owner', u.owner, 'Kat maliki'], ...(u.tenant ? [['tenant', u.tenant, 'Kiracı'] as const] : [])] as const).map(([key, p, label]) => (
              <Fragment key={key}>
                <span>{label}</span>
                <b>
                  {!p.phone ? (
                    <span className="muted">Telefon yok</span>
                  ) : (
                    <>
                      {p.password ? <Badge tone="good">Şifre tanımlı</Badge> : <Badge tone="warn">Şifre yok</Badge>}{' '}
                      <button className="btn small ghost" onClick={() => issue(key)}>{p.password ? 'Şifreyi yenile' : 'Şifre oluştur'}</button>
                    </>
                  )}
                </b>
              </Fragment>
            ))}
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
                    <td>{periodLabel(i.charge.period)} <span className="muted small">{CHARGE_TYPES[i.charge.type]}</span> <FundTag fund={chargeFund(i.charge)} /></td>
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
            <tr><th>Tarih</th><th>Açıklama</th><th className="hide-m">Hesap</th><th className="num">Borç</th><th className="num">Alacak</th><th className="num">Bakiye</th><th></th></tr>
          </thead>
          <tbody>
            {ledger.map((r) => (
              <tr key={r.id}>
                <td>{fmtDate(r.date)}</td>
                <td>{r.text}</td>
                <td className="hide-m"><FundTag fund={r.fund} /></td>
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
      {issued && (
        <Modal title="Sakin giriş şifresi" onClose={() => setIssued(null)}>
          <p>
            {issued.role} <b>{issued.person.name}</b> sakin ekranına <b>{issued.person.phone}</b> numarası ve aşağıdaki şifreyle girer.
            Şifre bir daha gösterilmez; kişiye şimdi iletin.
          </p>
          <div className="pw-box">{issued.password}</div>
          <div className="form-actions">
            <a
              className="btn primary"
              target="_blank"
              rel="noreferrer"
              href={whatsappLink(
                issued.person.phone,
                `Sayın ${issued.person.name}, ${b.name} ${unitLabel(u)} sakin ekranı giriş bilgileriniz:\nAdres: ${location.origin}${location.pathname}#/sakin\nTelefon: ${issued.person.phone}\nŞifre: ${issued.password}\nGiriş yaptıktan sonra Hesabım sayfasından şifrenizi değiştirebilirsiniz.`,
              )}
            >
              WhatsApp ile gönder
            </a>
            <button className="btn" onClick={() => setIssued(null)}>Kapat</button>
          </div>
        </Modal>
      )}
      {modal === 'edit' && <UnitModal building={b} unit={u} onClose={() => setModal(null)} />}
    </>
  )
}
