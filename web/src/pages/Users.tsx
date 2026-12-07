import { useState, type FormEvent } from 'react'
import { useStore } from '../store/Store'
import { useFeedback } from '../components/feedback'
import { Badge, Empty, Field, Modal, PageHead, Stat } from '../components/ui'
import { ROLES, ROLE_HINTS, assignableRoles, normalizePhone, useAuth } from '../auth/auth'
import { todayISO, uid, unitLabel } from '../lib/format'
import { downloadCsv } from '../lib/csv'
import type { Firm, Role, User } from '../types'

const ROLE_TONE: Record<Role, 'bad' | 'info' | 'neutral'> = { superadmin: 'bad', firma: 'info', bina: 'neutral' }

export default function Users() {
  const { state, fullState, update, remove } = useStore()
  const { user: me, can } = useAuth()
  const { del, ask, toast } = useFeedback()
  const [editUser, setEditUser] = useState<User | 'new' | null>(null)
  const [editFirm, setEditFirm] = useState<Firm | 'new' | null>(null)
  if (!can('users.manage')) return <Empty>Bu sayfayı görüntüleme yetkiniz yok.</Empty>
  const firmName = (id: string | null) => (id ? (fullState.firms.find((f) => f.id === id)?.name ?? '—') : 'Platform')
  const bName = (id: string) => fullState.buildings.find((b) => b.id === id)?.name ?? 'Silinmiş bina'
  const users = [...state.users].sort((a, b) => ['superadmin', 'firma', 'bina'].indexOf(a.role) - ['superadmin', 'firma', 'bina'].indexOf(b.role) || a.name.localeCompare(b.name, 'tr'))
  // Kullanıcı yalnızca kendisinden "aşağıdaki" ya da aynı seviyedeki rolleri düzenleyebilir
  const editable = (u: User) => me.role === 'superadmin' || (me.role === 'firma' && u.role !== 'superadmin' && u.firmId === me.firmId)

  // Sakinler (4. kullanıcı tipi): daire kayıtlarındaki kat maliki ve kiracılar
  const residents = state.units.flatMap((u) => [
    { u, key: 'owner' as const, p: u.owner, role: 'Kat maliki' },
    ...(u.tenant ? [{ u, key: 'tenant' as const, p: u.tenant, role: 'Kiracı' }] : []),
  ]).filter((x) => x.p.phone)
  const noPw = residents.filter((x) => !x.p.password)

  const issueAll = async () => {
    if (!(await ask(`Şifresi olmayan ${noPw.length} sakin için 6 haneli şifre oluşturulacak ve liste Excel dosyası olarak indirilecek. Devam edilsin mi?`, { confirmLabel: 'Şifre oluştur' }))) return
    const rows: (string | number)[][] = []
    const byUnit = new Map<string, { owner?: string; tenant?: string }>()
    for (const x of noPw) {
      const pw = String(Math.floor(100000 + Math.random() * 900000))
      byUnit.set(x.u.id, { ...byUnit.get(x.u.id), [x.key]: pw })
      rows.push([bName(x.u.buildingId), unitLabel(x.u), x.role, x.p.name, x.p.phone, pw])
    }
    for (const [unitId, pw] of byUnit) {
      const u = state.units.find((y) => y.id === unitId)!
      update('units', unitId, {
        ...(pw.owner ? { owner: { ...u.owner, password: pw.owner } } : {}),
        ...(pw.tenant && u.tenant ? { tenant: { ...u.tenant, password: pw.tenant } } : {}),
      })
    }
    downloadCsv(`sakin-sifreleri-${todayISO()}.csv`, ['Bina', 'Daire', 'Kim', 'Ad soyad', 'Telefon', 'Şifre'], rows)
    toast(`${rows.length} sakine şifre oluşturuldu`)
  }

  return (
    <>
      <PageHead
        title="Kullanıcılar"
        sub="Panel kullanıcıları telefon numarası ve şifreyle giriş yapar. Sakinler daire kayıtlarındaki telefon ve şifreyle sakin ekranına girer."
        actions={<button className="btn primary" onClick={() => setEditUser('new')}>+ Kullanıcı</button>}
      />

      <div className="stats">
        {(['superadmin', 'firma', 'bina'] as Role[]).filter((r) => me.role === 'superadmin' || r !== 'superadmin').map((r) => (
          <Stat key={r} label={ROLES[r]} value={users.filter((u) => u.role === r).length} hint={ROLE_HINTS[r]} />
        ))}
        <Stat label="Bina üyeleri (sakin)" value={residents.length} hint={`${noPw.length} kişinin şifresi yok`} tone={noPw.length ? 'warn' : undefined} />
      </div>

      {can('firms.manage') && (
        <section className="card">
          <div className="card-head">
            <h2>Yönetim firmaları</h2>
            <button className="btn" onClick={() => setEditFirm('new')}>+ Firma</button>
          </div>
          <table>
            <thead>
              <tr><th>Firma</th><th className="hide-m">Telefon</th><th className="num">Bina</th><th className="num">Kullanıcı</th><th></th></tr>
            </thead>
            <tbody>
              {fullState.firms.map((f) => {
                const bc = fullState.buildings.filter((b) => b.firmId === f.id).length
                const uc = fullState.users.filter((u) => u.firmId === f.id).length
                return (
                  <tr key={f.id}>
                    <td><b>{f.name}</b></td>
                    <td className="hide-m muted">{f.phone}</td>
                    <td className="num">{bc}</td>
                    <td className="num">{uc}</td>
                    <td className="row-actions">
                      <button className="btn small ghost" onClick={() => setEditFirm(f)}>Düzenle</button>
                      <button
                        className="btn small ghost danger"
                        disabled={bc > 0 || uc > 0}
                        title={bc || uc ? 'Önce firmanın binalarını ve kullanıcılarını taşıyın ya da silin' : undefined}
                        onClick={() => del(`"${f.name}" silinsin mi?`, () => remove('firms', f.id))}
                      >
                        Sil
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      )}

      <section className="card">
        <div className="card-head"><h2>Panel kullanıcıları</h2></div>
        {users.length === 0 ? (
          <Empty>Kullanıcı yok.</Empty>
        ) : (
          <table>
            <thead>
              <tr><th>Ad</th><th>Telefon (giriş)</th><th>Rol</th><th className="hide-m">Firma</th><th className="hide-m">Binalar</th><th>Durum</th><th></th></tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><b>{u.name}</b>{u.id === me.id && <span className="muted small"> (siz)</span>}</td>
                  <td>{u.phone}</td>
                  <td><Badge tone={ROLE_TONE[u.role]}>{ROLES[u.role]}</Badge></td>
                  <td className="hide-m">{firmName(u.firmId)}</td>
                  <td className="hide-m small">
                    {u.role === 'bina' ? (u.buildingIds.length ? u.buildingIds.map(bName).join(', ') : <span className="bad">Bina atanmamış</span>) : <span className="muted">{u.role === 'firma' ? 'Firmanın tüm binaları' : 'Tümü'}</span>}
                  </td>
                  <td>{u.active ? <Badge tone="good">Aktif</Badge> : <Badge>Pasif</Badge>}</td>
                  <td className="row-actions">
                    {editable(u) && (
                      <>
                        <button className="btn small ghost" onClick={() => setEditUser(u)}>Düzenle</button>
                        {u.id !== me.id && (
                          <button className="btn small ghost danger" onClick={() => del(`${u.name} silinsin mi?`, () => remove('users', u.id))}>Sil</button>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Bina üyeleri (sakin girişi)</h2>
          <button className="btn" disabled={!noPw.length} onClick={issueAll}>Şifresizlere şifre oluştur ({noPw.length})</button>
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          Kat malikleri ve kiracılar panel kullanıcısı değildir. Daire kaydındaki telefon numarası ve yönetimin verdiği şifreyle
          sakin ekranına girerler; SMS kullanılmaz. Tek bir sakine şifre vermek için daire sayfasındaki <b>Şifre oluştur</b> düğmesini
          kullanın (WhatsApp ile gönderilebilir). Sakin şifresini Hesabım sayfasından değiştirebilir.
        </p>
      </section>

      {editUser && <UserModal user={editUser === 'new' ? undefined : editUser} onClose={() => setEditUser(null)} />}
      {editFirm && <FirmModal firm={editFirm === 'new' ? undefined : editFirm} onClose={() => setEditFirm(null)} />}
    </>
  )
}

function UserModal({ user, onClose }: { user?: User; onClose: () => void }) {
  const { state, fullState, add, update } = useStore()
  const { user: me } = useAuth()
  const { toast } = useFeedback()
  const roles = assignableRoles(me)
  const [error, setError] = useState('')
  const [f, setF] = useState({
    name: user?.name ?? '',
    phone: user?.phone ?? '',
    password: '',
    role: (user?.role ?? roles[roles.length - 1]) as Role,
    firmId: user?.firmId ?? me.firmId ?? state.firms[0]?.id ?? '',
    buildingIds: user?.buildingIds ?? [],
    active: user?.active ?? true,
  })
  const firmBuildings = state.buildings.filter((b) => b.firmId === f.firmId)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const phone = normalizePhone(f.phone)
    if (phone.length < 10) return setError('Geçerli bir telefon numarası girin.')
    if (fullState.users.some((u) => u.id !== user?.id && normalizePhone(u.phone) === phone)) return setError('Bu telefon numarası başka bir kullanıcıya kayıtlı.')
    if (!user && f.password.length < 6) return setError('Şifre en az 6 karakter olmalı.')
    if (f.password && f.password.length < 6) return setError('Şifre en az 6 karakter olmalı.')
    if (f.role !== 'superadmin' && !f.firmId) return setError('Firma seçin.')
    if (f.role === 'bina' && !f.buildingIds.length) return setError('Bina yöneticisine en az bir bina atayın.')
    if (user?.id === me.id && (!f.active || f.role !== me.role)) return setError('Kendi rolünüzü değiştiremez ya da kendinizi pasifleştiremezsiniz.')
    const data = {
      name: f.name.trim(),
      phone: f.phone.trim(),
      role: f.role,
      firmId: f.role === 'superadmin' ? null : me.role === 'superadmin' ? f.firmId : me.firmId,
      buildingIds: f.role === 'bina' ? f.buildingIds.filter((id) => firmBuildings.some((b) => b.id === id)) : [],
      active: f.active,
    }
    if (user) update('users', user.id, f.password ? { ...data, password: f.password } : data)
    else add('users', { ...data, id: uid(), password: f.password, createdAt: todayISO() })
    toast(user ? 'Kullanıcı güncellendi' : 'Kullanıcı eklendi')
    onClose()
  }

  return (
    <Modal title={user ? 'Kullanıcıyı Düzenle' : 'Yeni Kullanıcı'} onClose={onClose} wide>
      <form onSubmit={submit} className="form-grid">
        <Field label="Ad soyad">
          <input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Telefon (giriş için)">
          <input required type="tel" placeholder="05xx xxx xx xx" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        </Field>
        <Field label={user ? 'Yeni şifre (boş = değişmez)' : 'Şifre'}>
          <input autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        </Field>
        <Field label="Rol">
          <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })} disabled={user?.id === me.id}>
            {(roles.includes(f.role) ? roles : [f.role, ...roles]).map((r) => (
              <option key={r} value={r}>{ROLES[r]}</option>
            ))}
          </select>
          <small className="hint">{ROLE_HINTS[f.role]}</small>
        </Field>
        {me.role === 'superadmin' && f.role !== 'superadmin' && (
          <Field label="Firma">
            <select required value={f.firmId} onChange={(e) => setF({ ...f, firmId: e.target.value, buildingIds: [] })}>
              <option value="">Seçiniz…</option>
              {fullState.firms.map((x) => (
                <option key={x.id} value={x.id}>{x.name}</option>
              ))}
            </select>
          </Field>
        )}
        <label className="check">
          <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Aktif (giriş yapabilir)
        </label>
        {f.role === 'bina' && (
          <div className="span">
            <div className="form-section">Yöneteceği binalar</div>
            {firmBuildings.length === 0 ? (
              <p className="muted small">Bu firmada bina yok.</p>
            ) : (
              <div className="check-list">
                {firmBuildings.map((b) => (
                  <label key={b.id} className="check">
                    <input
                      type="checkbox"
                      checked={f.buildingIds.includes(b.id)}
                      onChange={(e) => setF({ ...f, buildingIds: e.target.checked ? [...f.buildingIds, b.id] : f.buildingIds.filter((x) => x !== b.id) })}
                    />
                    {b.name}
                  </label>
                ))}
              </div>
            )}
          </div>
        )}
        {error && <div className="alert bad span">{error}</div>}
        <div className="form-actions span">
          <button type="button" className="btn ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn primary">Kaydet</button>
        </div>
      </form>
    </Modal>
  )
}

function FirmModal({ firm, onClose }: { firm?: Firm; onClose: () => void }) {
  const { add, update } = useStore()
  const { toast } = useFeedback()
  const [name, setName] = useState(firm?.name ?? '')
  const [phone, setPhone] = useState(firm?.phone ?? '')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (firm) update('firms', firm.id, { name: name.trim(), phone: phone.trim() })
    else add('firms', { id: uid(), name: name.trim(), phone: phone.trim(), createdAt: todayISO() })
    toast(firm ? 'Firma güncellendi' : 'Firma eklendi')
    onClose()
  }
  return (
    <Modal title={firm ? 'Firmayı Düzenle' : 'Yeni Yönetim Firması'} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <Field label="Firma adı" span>
          <input required value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Telefon" span>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
        <p className="span muted small">Firmayı ekledikten sonra bir firma yöneticisi kullanıcısı tanımlayın; o kişi firmanın binalarını ekler.</p>
        <div className="form-actions span">
          <button type="button" className="btn ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn primary">Kaydet</button>
        </div>
      </form>
    </Modal>
  )
}
