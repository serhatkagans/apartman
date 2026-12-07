import { useState, type FormEvent } from 'react'
import { useStore } from '../store/Store'
import { useFeedback } from '../components/feedback'
import { fmtDateTime, nowISO, uid } from '../lib/format'
import { Badge, BuildingSelect, Empty, Field, Modal, PageHead } from '../components/ui'
import { useAuth } from '../auth/auth'

export default function Announcements() {
  const { state, add, remove } = useStore()
  const { del: askDel, toast } = useFeedback()
  const [open, setOpen] = useState(false)
  const { user, firmFilter } = useAuth()
  // Bina yöneticisi yalnızca kendi binalarına duyuru yapar; "tüm binalar" seçeneği firma ve üstü içindir
  const canAll = user.role !== 'bina'
  const [bId, setBId] = useState(canAll ? '' : (state.buildings[0]?.id ?? ''))
  const allLabel = user.role === 'superadmin' && !firmFilter ? 'Tüm binalar (tüm firmalar)' : 'Firmanın tüm binaları'
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [important, setImportant] = useState(false)
  const bMap = new Map(state.buildings.map((b) => [b.id, b]))
  const list = [...state.announcements].sort((a, b) => b.date.localeCompare(a.date))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!bId && !canAll) return
    const firmId = user.role === 'superadmin' ? firmFilter || undefined : (user.firmId ?? undefined)
    add('announcements', { id: uid(), buildingId: bId || null, firmId: bId ? undefined : firmId, title: title.trim(), body: body.trim(), date: nowISO(), important })
    setTitle('')
    setBody('')
    setImportant(false)
    toast('Duyuru yayınlandı')
    setOpen(false)
  }

  const del = (id: string) =>
    askDel('Duyuru silinsin mi?', () => {
      remove('reads', ...state.reads.filter((r) => r.announcementId === id).map((r) => r.id))
      remove('announcements', id)
    })

  return (
    <>
      <PageHead
        title="Duyurular"
        sub="Yayınlanan duyurular sakin ekranında anında bildirim olarak görünür."
        actions={<button className="btn primary" onClick={() => setOpen(true)}>+ Duyuru</button>}
      />
      {list.length === 0 ? (
        <Empty>Henüz duyuru yok.</Empty>
      ) : (
        <div className="stack">
          {list.map((a) => {
            const firmBuildings = new Set(state.buildings.filter((b) => !a.firmId || b.firmId === a.firmId).map((b) => b.id))
            const targetUnits = state.units.filter((u) => (a.buildingId === null ? firmBuildings.has(u.buildingId) : u.buildingId === a.buildingId))
            const targetIds = new Set(targetUnits.map((u) => u.id))
            const readCount = new Set(state.reads.filter((r) => r.announcementId === a.id && targetIds.has(r.unitId)).map((r) => r.unitId)).size
            const pct = targetUnits.length ? readCount / targetUnits.length : 0
            return (
              <article key={a.id} className="card">
                <div className="card-head">
                  <h2>
                    {a.important && <Badge tone="bad">Önemli</Badge>} {a.title}
                  </h2>
                  <div className="row">
                    <Badge tone="info">{a.buildingId ? bMap.get(a.buildingId)?.name ?? 'Silinmiş bina' : a.firmId ? 'Firmanın tüm binaları' : 'Tüm binalar'}</Badge>
                    <span className="muted small">{fmtDateTime(a.date)}</span>
                    {(a.buildingId || canAll) && <button className="btn small ghost danger" onClick={() => del(a.id)}>Sil</button>}
                  </div>
                </div>
                <p className="pre">{a.body}</p>
                <div className="read-stat">
                  <div className="progress">
                    <div className="progress-bar good" style={{ width: `${Math.round(pct * 100)}%` }} />
                    <span>%{Math.round(pct * 100)}</span>
                  </div>
                  <span className="muted small">{readCount} / {targetUnits.length} daire okudu</span>
                </div>
              </article>
            )
          })}
        </div>
      )}
      {open && (
        <Modal title="Yeni Duyuru" onClose={() => setOpen(false)}>
          <form onSubmit={submit} className="form-grid">
            <Field label="Hedef" span>
              <BuildingSelect value={bId} onChange={setBId} buildings={state.buildings} allLabel={canAll ? allLabel : undefined} />
            </Field>
            <Field label="Başlık" span>
              <input required value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <Field label="Metin" span>
              <textarea required rows={6} value={body} onChange={(e) => setBody(e.target.value)} />
            </Field>
            <label className="check span">
              <input type="checkbox" checked={important} onChange={(e) => setImportant(e.target.checked)} />
              Önemli — sakin ekranında açılır pencere olarak gösterilsin
            </label>
            <div className="form-actions span">
              <button type="button" className="btn ghost" onClick={() => setOpen(false)}>Vazgeç</button>
              <button className="btn primary">Yayınla</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
