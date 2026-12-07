import { Link, useParams } from 'react-router-dom'
import { useStore } from '../store/Store'
import { PAYMENT_METHODS, fmtDate, tl, todayISO, unitLabel } from '../lib/format'
import { FUNDS, paymentFund, responsibleFor } from '../lib/funds'
import { Empty, PageHead } from '../components/ui'
import { Icon } from '../components/Icon'

/** Yazdırılabilir tahsilat makbuzu */
export default function Receipt() {
  const { id } = useParams()
  const { state } = useStore()
  const p = state.payments.find((x) => x.id === id)
  const u = p && state.units.find((x) => x.id === p.unitId)
  const b = p && state.buildings.find((x) => x.id === p.buildingId)
  if (!p || !u || !b) return <Empty>Tahsilat bulunamadı. <Link to="/panel/tahsilatlar">Tahsilatlara dön</Link></Empty>
  const fund = paymentFund(p)
  const payer = responsibleFor(u, fund)
  const no = `${p.date.replace(/-/g, '')}-${p.id.slice(0, 6).toUpperCase()}`

  return (
    <>
      <PageHead
        title="Tahsilat Makbuzu"
        actions={
          <button className="btn primary" onClick={() => window.print()}>
            <Icon name="printer" size={16} /> Yazdır / PDF
          </button>
        }
      />
      <article className="receipt">
        <header>
          <div>
            <h2>{b.name}</h2>
            <p>{b.address}</p>
          </div>
          <div className="receipt-no">
            <span>TAHSİLAT MAKBUZU</span>
            <b>No: {no}</b>
          </div>
        </header>
        <dl>
          <dt>Daire</dt><dd>{unitLabel(u)}</dd>
          <dt>Ödeyen</dt><dd>{payer.name || '—'}</dd>
          <dt>Ödeme tarihi</dt><dd>{fmtDate(p.date)}</dd>
          <dt>Hesap</dt><dd>{FUNDS[fund]} hesabı</dd>
          <dt>Ödeme şekli</dt><dd>{PAYMENT_METHODS[p.method]}</dd>
          {p.note && (<><dt>Açıklama</dt><dd>{p.note}</dd></>)}
        </dl>
        <div className="receipt-amount">
          <span>Tahsil edilen tutar</span>
          <strong>{tl(p.amount)}</strong>
        </div>
        <footer>
          <div>
            <span>Düzenleme tarihi</span>
            <b>{fmtDate(todayISO())}</b>
          </div>
          <div className="receipt-sign">
            <span>Yönetim</span>
            <b>{b.managerName || ' '}</b>
          </div>
        </footer>
      </article>
    </>
  )
}
