import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/Store'
import { useFeedback } from '../components/feedback'
import { fmtDateTime, nowISO, uid, unitLabel } from '../lib/format'
import { Badge, BuildingSelect, Empty, Field, Modal, PageHead } from '../components/ui'
import type { RequestStatus, ServiceRequest } from '../types'

const STATUS: Record<RequestStatus, [string, 'warn' | 'info' | 'good']> = {
  acik: ['Açık', 'warn'],
  islemde: ['İşlemde', 'info'],
  kapali: ['Kapandı', 'good'],
}
const CATS = ['Arıza', 'Temizlik', 'Şikayet', 'Öneri', 'Güvenlik', 'Diğer']

export default function Requests() {
  const { state, add, update, remove } = useStore()
  const { del, toast } = useFeedback()
  const [filter, setFilter] = useState<RequestStatus | ''>('')
  const [bFilter, setBFilter] = useState('')
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ buildingId: state.buildings[0]?.id ?? '', unitId: '', title: '', description: '', category: 'Arıza', priority: 'normal' as ServiceRequest['priority'] })
  const bMap = new Map(state.buildings.map((b) => [b.id, b]))
  const uMap = new Map(state.units.map((u) => [u.id, u]))
  const list = state.requests
    .filter((r) => (!filter || r.status === filter) && (!bFilter || r.buildingId === bFilter))
    .sort((a, b) => (a.status === 'kapali' ? 1 : 0) - (b.status === 'kapali' ? 1 : 0) || b.createdAt.localeCompare(a.createdAt))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    add('requests', { ...f, id: uid(), unitId: f.unitId || null, status: 'acik', createdAt: nowISO(), source: 'yonetim' })
    toast('Talep kaydedildi')
    setOpen(false)
    setF({ ...f, title: '', description: '', unitId: '' })
  }

  return (
    <>
      <PageHead
        title="Arıza & Talepler"
        actions={
          <>
            <BuildingSelect value={bFilter} onChange={setBFilter} buildings={state.buildings} allLabel="Tüm binalar" />
            <select value={filter} onChange={(e) => setFilter(e.target.value as RequestStatus | '')}>
              <option value="">Tüm durumlar</option>
              {Object.entries(STATUS).map(([k, [v]]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <button className="btn primary" onClick={() => setOpen(true)} disabled={!state.buildings.length}>+ Talep</button>
          </>
        }
      />
      <section className="card">
        {list.length === 0 ? (
          <Empty>Talep yok.</Empty>
        ) : (
          <table>
            <thead>
              <tr><th className="hide-m">Tarih</th><th>Bina / Daire</th><th>Talep</th><th className="hide-m">Kategori</th><th className="hide-m">Öncelik</th><th>Durum</th><th></th></tr>
            </thead>
            <tbody>
              {list.map((r) => {
                const u = r.unitId ? uMap.get(r.unitId) : undefined
                return (
                  <tr key={r.id}>
                    <td className="hide-m">{fmtDateTime(r.createdAt)}</td>
                    <td>
                      <Link to={`/panel/binalar/${r.buildingId}`}>{bMap.get(r.buildingId)?.name}</Link>
                      {u && <div className="muted small">{unitLabel(u)}</div>}
                    </td>
                    <td>
                      <strong>{r.title}</strong> {r.source === 'sakin' && <Badge tone="info">Sakin</Badge>}
                      <div className="muted small">{r.description}</div>
                    </td>
                    <td className="hide-m">{r.category}</td>
                    <td className="hide-m">{r.priority === 'acil' ? <Badge tone="bad">Acil</Badge> : r.priority === 'dusuk' ? <Badge>Düşük</Badge> : <Badge>Normal</Badge>}</td>
                    <td>
                      <select className={`status ${STATUS[r.status][1]}`} value={r.status} onChange={(e) => update('requests', r.id, { status: e.target.value as RequestStatus })}>
                        {Object.entries(STATUS).map(([k, [v]]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                    </td>
                    <td className="row-actions">
                      <button className="btn small ghost danger" onClick={() => del('Talep silinsin mi?', () => remove('requests', r.id))}>Sil</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </section>
      {open && (
        <Modal title="Yeni Talep" onClose={() => setOpen(false)}>
          <form onSubmit={submit} className="form-grid">
            <Field label="Bina">
              <BuildingSelect value={f.buildingId} onChange={(v) => setF({ ...f, buildingId: v, unitId: '' })} buildings={state.buildings} />
            </Field>
            <Field label="Daire (opsiyonel)">
              <select value={f.unitId} onChange={(e) => setF({ ...f, unitId: e.target.value })}>
                <option value="">Ortak alan</option>
                {state.units.filter((u) => u.buildingId === f.buildingId).map((u) => (
                  <option key={u.id} value={u.id}>{unitLabel(u)}</option>
                ))}
              </select>
            </Field>
            <Field label="Başlık" span>
              <input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
            </Field>
            <Field label="Açıklama" span>
              <textarea rows={4} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
            </Field>
            <Field label="Kategori">
              <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
                {CATS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Öncelik">
              <select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as ServiceRequest['priority'] })}>
                <option value="dusuk">Düşük</option>
                <option value="normal">Normal</option>
                <option value="acil">Acil</option>
              </select>
            </Field>
            <div className="form-actions span">
              <button type="button" className="btn ghost" onClick={() => setOpen(false)}>Vazgeç</button>
              <button className="btn primary">Kaydet</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
