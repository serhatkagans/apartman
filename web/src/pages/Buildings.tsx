import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/Store'
import { buildingSummary } from '../lib/finance'
import { BUILDING_KINDS, currentPeriod, tl } from '../lib/format'
import { Badge, Empty, PageHead, Progress } from '../components/ui'
import { BuildingModal } from '../components/forms'
import { useAuth } from '../auth/auth'

export default function Buildings() {
  const { state } = useStore()
  const [open, setOpen] = useState(false)
  const { can } = useAuth()
  const [q, setQ] = useState('')
  const period = currentPeriod()
  const list = state.buildings.filter((b) => (b.name + b.address).toLocaleLowerCase('tr').includes(q.toLocaleLowerCase('tr')))

  return (
    <>
      <PageHead
        title="Binalar & Siteler"
        sub={`${state.buildings.length} bina yönetiliyor`}
        actions={
          <>
            <input className="search" placeholder="Ara…" value={q} onChange={(e) => setQ(e.target.value)} />
            {can('building.create') && <button className="btn primary" onClick={() => setOpen(true)}>+ Yeni Bina</button>}
          </>
        }
      />
      {list.length === 0 ? (
        <Empty>Bina bulunamadı.</Empty>
      ) : (
        <div className="cards">
          {list.map((b) => {
            const s = buildingSummary(state, b, period)
            return (
              <Link key={b.id} to={`/panel/binalar/${b.id}`} className="card building-card">
                <div className="card-head">
                  <h2>{b.name}</h2>
                  <Badge tone="info">{BUILDING_KINDS[b.kind]}</Badge>
                </div>
                <p className="muted small">{b.address || '—'}</p>
                <div className="kv">
                  <span>Daire</span>
                  <b>{s.unitCount}{b.blocks.some(Boolean) ? ` · ${b.blocks.length} blok` : ''}</b>
                  <span>Aidat</span>
                  <b>{b.aidatMethod === 'arsaPayi' ? 'Arsa payına göre' : `${tl(b.defaultAidat)} / daire`}</b>
                  <span>Toplam borç</span>
                  <b className={s.debt > 0 ? 'bad' : ''}>{tl(s.debt)}</b>
                  <span>İşletme kasası</span>
                  <b>{tl(s.cashByFund.isletme)}</b>
                  <span>Demirbaş kasası</span>
                  <b>{tl(s.cashByFund.demirbas)}</b>
                </div>
                <Progress value={s.collectionRate} />
              </Link>
            )
          })}
        </div>
      )}
      {open && <BuildingModal onClose={() => setOpen(false)} />}
    </>
  )
}
