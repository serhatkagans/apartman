import { useMemo, useState, type FormEvent } from 'react'
import { useStore } from '../store/Store'
import type { Building, ChargeType, Expense, Fund, Payment, PaymentMethod, Unit } from '../types'
import { useFeedback } from './feedback'
import { BuildingSelect, Field, FundSelect, Modal } from './ui'
import { useAuth } from '../auth/auth'
import { FUNDS, defaultFundForCategory, defaultFundForChargeType, expenseFund, paymentFund } from '../lib/funds'
import {
  BUILDING_KINDS,
  CHARGE_TYPES,
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  currentPeriod,
  dueDateFor,
  periodLabel,
  tl,
  todayISO,
  uid,
  unitLabel,
} from '../lib/format'
import { buildingBalances, distribute } from '../lib/finance'

const num = (v: string) => Number(v.replace(',', '.')) || 0

/* ---------------- Bina ---------------- */

export function BuildingModal({ building, onClose }: { building?: Building; onClose: () => void }) {
  const { state, add, update } = useStore()
  const { toast } = useFeedback()
  const { user } = useAuth()
  const [error, setError] = useState('')
  const [f, setF] = useState({
    firmId: building?.firmId ?? user.firmId ?? state.firms[0]?.id ?? '',
    demirbasIban: building?.demirbasIban ?? '',
    name: building?.name ?? '',
    address: building?.address ?? '',
    kind: building?.kind ?? 'apartman',
    blocks: building?.blocks.filter(Boolean).join(', ') ?? '',
    perBlock: '10',
    aidatMethod: building?.aidatMethod ?? 'esit',
    defaultAidat: String(building?.defaultAidat ?? 1500),
    lateFeeRate: String(building?.lateFeeRate ?? 5),
    lateFeeMode: building?.lateFeeMode ?? 'gunluk',
    dueDay: String(building?.dueDay ?? 10),
    iban: building?.iban ?? '',
    managerName: building?.managerName ?? '',
    managerPhone: building?.managerPhone ?? '',
  })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const blocks = f.blocks.split(',').map((s) => s.trim()).filter(Boolean)
    const data = {
      name: f.name.trim(),
      address: f.address.trim(),
      kind: f.kind as Building['kind'],
      blocks: blocks.length ? blocks : [''],
      aidatMethod: f.aidatMethod as Building['aidatMethod'],
      defaultAidat: num(f.defaultAidat),
      lateFeeRate: num(f.lateFeeRate),
      lateFeeMode: f.lateFeeMode as NonNullable<Building['lateFeeMode']>,
      dueDay: Math.min(28, Math.max(1, num(f.dueDay))),
      iban: f.iban.trim(),
      demirbasIban: f.demirbasIban.trim() || undefined,
      managerName: f.managerName.trim(),
      managerPhone: f.managerPhone.trim(),
      // Firma yalnızca süper admin tarafından değiştirilebilir
      firmId: user.role === 'superadmin' ? f.firmId : (building?.firmId ?? user.firmId ?? undefined),
    }
    if (!data.firmId) return setError('Bina bir yönetim firmasına bağlı olmalı.')
    if (building) {
      // Blok adları değiştiyse daireleri yeni adlara taşı; dairesi olan blok silinemez
      const units = state.units.filter((u) => u.buildingId === building.id)
      const old = building.blocks
      const renamed = old.length === data.blocks.length
      const orphan = old.filter((o) => !data.blocks.includes(o) && units.some((u) => u.block === o))
      if (orphan.length && !renamed) {
        setError(`"${orphan.map((o) => o || 'Bloksuz').join(', ')}" bloğunda daireler var. Önce bu daireleri silin ya da başka bloğa taşıyın.`)
        return
      }
      if (renamed) {
        for (const u of units) {
          const idx = old.indexOf(u.block)
          if (idx >= 0 && data.blocks[idx] !== u.block) update('units', u.id, { block: data.blocks[idx] })
        }
      }
      update('buildings', building.id, data)
      toast('Bina güncellendi')
    } else {
      const b: Building = { ...data, id: uid(), createdAt: todayISO() }
      add('buildings', b)
      const per = Math.max(0, Math.floor(num(f.perBlock)))
      const units: Unit[] = b.blocks.flatMap((block) =>
        Array.from({ length: per }, (_, i) => ({
          id: uid(),
          buildingId: b.id,
          block,
          no: String(i + 1),
          floor: Math.ceil((i + 1) / 4),
          m2: 100,
          arsaPayi: 20,
          owner: { name: '', phone: '' },
          payer: 'malik' as const,
        })),
      )
      if (units.length) add('units', ...units)
      toast('Bina eklendi')
    }
    onClose()
  }

  return (
    <Modal title={building ? 'Binayı Düzenle' : 'Yeni Bina / Site'} onClose={onClose} wide>
      <form onSubmit={submit} className="form-grid">
        <Field label="Bina / Site adı">
          <input required value={f.name} onChange={set('name')} />
        </Field>
        {user.role === 'superadmin' && (
          <Field label="Yönetim firması">
            <select required value={f.firmId} onChange={set('firmId')}>
              <option value="">Seçiniz…</option>
              {state.firms.map((x) => (
                <option key={x.id} value={x.id}>{x.name}</option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Tür">
          <select value={f.kind} onChange={set('kind')}>
            {Object.entries(BUILDING_KINDS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </Field>
        <Field label="Adres" span>
          <input value={f.address} onChange={set('address')} />
        </Field>
        <Field label="Bloklar (virgülle; tek bloksa boş bırakın)">
          <input placeholder="A, B, C" value={f.blocks} onChange={set('blocks')} />
        </Field>
        {!building && (
          <Field label="Blok başına daire sayısı">
            <input type="number" min={0} value={f.perBlock} onChange={set('perBlock')} />
          </Field>
        )}
        <Field label="Aidat dağıtım yöntemi">
          <select value={f.aidatMethod} onChange={set('aidatMethod')}>
            <option value="esit">Eşit (daire başı sabit)</option>
            <option value="arsaPayi">Arsa payına göre</option>
          </select>
        </Field>
        <Field label="Varsayılan aylık aidat (daire başı, ₺)">
          <input type="number" min={0} step="0.01" value={f.defaultAidat} onChange={set('defaultAidat')} />
        </Field>
        <Field label="Gecikme tazminatı (aylık %)">
          <input type="number" min={0} step="0.1" value={f.lateFeeRate} onChange={set('lateFeeRate')} />
        </Field>
        <Field label="Tazminat hesabı">
          <select value={f.lateFeeMode} onChange={set('lateFeeMode')}>
            <option value="gunluk">Gün esası (her gecikme günü için)</option>
            <option value="aylik">Yalnızca tamamlanan aylar</option>
          </select>
        </Field>
        <Field label="Son ödeme günü (1-28)">
          <input type="number" min={1} max={28} value={f.dueDay} onChange={set('dueDay')} />
        </Field>
        <Field label="Banka IBAN (işletme / aidat)">
          <input value={f.iban} onChange={set('iban')} />
        </Field>
        <Field label="Demirbaş hesabı IBAN (ayrı hesap varsa)">
          <input value={f.demirbasIban} onChange={set('demirbasIban')} placeholder="Boşsa ana IBAN kullanılır" />
        </Field>
        <Field label="Bina sorumlusu / yönetici">
          <input value={f.managerName} onChange={set('managerName')} />
        </Field>
        <Field label="Yönetici telefonu">
          <input value={f.managerPhone} onChange={set('managerPhone')} />
        </Field>
        {error && <div className="alert bad span">{error}</div>}
        <div className="form-actions span">
          <button type="button" className="btn ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn primary">Kaydet</button>
        </div>
      </form>
    </Modal>
  )
}

/* ---------------- Daire ---------------- */

export function UnitModal({ building, unit, onClose }: { building: Building; unit?: Unit; onClose: () => void }) {
  const { add, update } = useStore()
  const { toast } = useFeedback()
  const [f, setF] = useState({
    block: unit?.block ?? building.blocks[0] ?? '',
    no: unit?.no ?? '',
    floor: String(unit?.floor ?? 1),
    m2: String(unit?.m2 ?? 100),
    arsaPayi: String(unit?.arsaPayi ?? 20),
    ownerName: unit?.owner.name ?? '',
    ownerPhone: unit?.owner.phone ?? '',
    ownerPassword: '',
    tenantName: unit?.tenant?.name ?? '',
    tenantPhone: unit?.tenant?.phone ?? '',
    tenantPassword: '',
    payer: unit?.payer ?? 'malik',
  })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    // Şifre alanı boş bırakılırsa mevcut şifre korunur (kiracı değiştiyse eski kiracının şifresi taşınmaz)
    const sameTenant = unit?.tenant && unit.tenant.phone === f.tenantPhone.trim()
    const tenant = f.tenantName.trim()
      ? { name: f.tenantName.trim(), phone: f.tenantPhone.trim(), password: f.tenantPassword || (sameTenant ? unit?.tenant?.password : undefined) }
      : undefined
    const sameOwner = unit && unit.owner.phone === f.ownerPhone.trim()
    const data = {
      block: f.block,
      no: f.no.trim(),
      floor: num(f.floor),
      m2: num(f.m2),
      arsaPayi: num(f.arsaPayi),
      owner: { name: f.ownerName.trim(), phone: f.ownerPhone.trim(), password: f.ownerPassword || (sameOwner ? unit?.owner.password : undefined) },
      tenant,
      payer: (tenant ? f.payer : 'malik') as Unit['payer'],
    }
    if (unit) update('units', unit.id, data)
    else add('units', { ...data, id: uid(), buildingId: building.id })
    toast(unit ? 'Daire güncellendi' : 'Daire eklendi')
    onClose()
  }

  return (
    <Modal title={unit ? `${unitLabel(unit)} düzenle` : 'Yeni Daire'} onClose={onClose} wide>
      <form onSubmit={submit} className="form-grid">
        {building.blocks.some(Boolean) && (
          <Field label="Blok">
            <select value={f.block} onChange={set('block')}>
              {[...new Set([...building.blocks, f.block])].map((b) => (
                <option key={b} value={b}>{b || 'Bloksuz'}</option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Daire no">
          <input required value={f.no} onChange={set('no')} />
        </Field>
        <Field label="Kat">
          <input type="number" value={f.floor} onChange={set('floor')} />
        </Field>
        <Field label="Brüt m²">
          <input type="number" value={f.m2} onChange={set('m2')} />
        </Field>
        <Field label="Arsa payı">
          <input type="number" step="0.01" value={f.arsaPayi} onChange={set('arsaPayi')} />
        </Field>
        <div className="form-section span">Kat maliki</div>
        <Field label="Ad soyad">
          <input value={f.ownerName} onChange={set('ownerName')} />
        </Field>
        <Field label="Telefon (sakin girişi)">
          <input value={f.ownerPhone} onChange={set('ownerPhone')} />
        </Field>
        <Field label={unit?.owner.password ? 'Yeni giriş şifresi (boş = değişmez)' : 'Giriş şifresi'}>
          <input value={f.ownerPassword} onChange={set('ownerPassword')} autoComplete="new-password" minLength={4} />
        </Field>
        <div className="form-section span">Kiracı (varsa)</div>
        <Field label="Ad soyad">
          <input value={f.tenantName} onChange={set('tenantName')} />
        </Field>
        <Field label="Telefon (sakin girişi)">
          <input value={f.tenantPhone} onChange={set('tenantPhone')} />
        </Field>
        {f.tenantName.trim() && (
          <Field label={unit?.tenant?.password ? 'Yeni giriş şifresi (boş = değişmez)' : 'Giriş şifresi'}>
            <input value={f.tenantPassword} onChange={set('tenantPassword')} autoComplete="new-password" minLength={4} />
          </Field>
        )}
        {f.tenantName.trim() && (
          <Field label="İşletme giderlerini (aidatı) ödeyen">
            <select value={f.payer} onChange={set('payer')}>
              <option value="malik">Kat maliki</option>
              <option value="kiraci">Kiracı</option>
            </select>
            <small className="hint">Demirbaş payı her zaman kat malikine yazılır.</small>
          </Field>
        )}
        <div className="form-actions span">
          <button type="button" className="btn ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn primary">Kaydet</button>
        </div>
      </form>
    </Modal>
  )
}

/* ---------------- Toplu daire ekleme ---------------- */

export function BulkUnitModal({ building, onClose }: { building: Building; onClose: () => void }) {
  const { state, add } = useStore()
  const { toast } = useFeedback()
  const [f, setF] = useState({ block: building.blocks[0] ?? '', start: '1', count: '10', perFloor: '4', m2: '100', arsaPayi: '20' })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const existing = new Set(state.units.filter((u) => u.buildingId === building.id && u.block === f.block).map((u) => u.no))
  const start = Math.max(1, Math.floor(num(f.start)))
  const count = Math.max(0, Math.min(500, Math.floor(num(f.count))))
  const nos = Array.from({ length: count }, (_, i) => String(start + i))
  const fresh = nos.filter((n) => !existing.has(n))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const perFloor = Math.max(1, num(f.perFloor))
    add(
      'units',
      ...fresh.map((no) => ({
        id: uid(),
        buildingId: building.id,
        block: f.block,
        no,
        floor: Math.ceil(Number(no) / perFloor),
        m2: num(f.m2),
        arsaPayi: num(f.arsaPayi),
        owner: { name: '', phone: '' },
        payer: 'malik' as const,
      })),
    )
    toast(`${fresh.length} daire eklendi`)
    onClose()
  }

  return (
    <Modal title={`Toplu Daire Ekle — ${building.name}`} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        {building.blocks.some(Boolean) && (
          <Field label="Blok" span>
            <select value={f.block} onChange={set('block')}>
              {building.blocks.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Başlangıç daire no">
          <input type="number" min={1} value={f.start} onChange={set('start')} />
        </Field>
        <Field label="Adet">
          <input type="number" min={1} max={500} value={f.count} onChange={set('count')} />
        </Field>
        <Field label="Kat başına daire">
          <input type="number" min={1} value={f.perFloor} onChange={set('perFloor')} />
        </Field>
        <Field label="Brüt m²">
          <input type="number" value={f.m2} onChange={set('m2')} />
        </Field>
        <Field label="Arsa payı (her daire)">
          <input type="number" step="0.01" value={f.arsaPayi} onChange={set('arsaPayi')} />
        </Field>
        <p className="span muted small">
          {fresh.length} daire eklenecek
          {fresh.length < nos.length && ` (${nos.length - fresh.length} numara zaten var, atlanacak)`}. Kişi bilgilerini sonra
          daire bazında düzenleyebilirsiniz.
        </p>
        <div className="form-actions span">
          <button type="button" className="btn ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn primary" disabled={!fresh.length}>Ekle</button>
        </div>
      </form>
    </Modal>
  )
}

/* ---------------- Toplu tahakkuk ---------------- */

export function ChargeModal({ building, extra, onClose }: { building: Building; extra?: boolean; onClose: () => void }) {
  const { state, add } = useStore()
  const { toast, ask } = useFeedback()
  const units = useMemo(() => state.units.filter((u) => u.buildingId === building.id), [state.units, building.id])
  const [period, setPeriod] = useState(currentPeriod())
  const [type, setType] = useState<ChargeType>(extra ? 'ekstra' : 'aidat')
  const [fund, setFund] = useState<Fund>(extra ? 'demirbas' : 'isletme')
  const [mode, setMode] = useState<'sabit' | 'esit' | 'arsaPayi'>(building.aidatMethod === 'arsaPayi' ? 'arsaPayi' : extra ? 'esit' : 'sabit')
  const [amount, setAmount] = useState(
    extra ? '' : String(building.aidatMethod === 'arsaPayi' ? building.defaultAidat * units.length : building.defaultAidat),
  )
  const [description, setDescription] = useState(extra ? '' : 'Aylık aidat')
  const [dueDate, setDueDate] = useState(dueDateFor(currentPeriod(), building.dueDay))

  const amounts = distribute(units, num(amount), mode)
  const total = Math.round([...amounts.values()].reduce((s, x) => s + x * 100, 0)) / 100
  const exists = type === 'aidat' && state.charges.some((c) => c.buildingId === building.id && c.period === period && c.type === type)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (exists && !(await ask(`${periodLabel(period)} için aidat tahakkuku zaten var. Yine de eklensin mi?`, { confirmLabel: 'Yine de ekle' }))) return
    add(
      'charges',
      ...units.map((u) => ({
        id: uid(),
        buildingId: building.id,
        unitId: u.id,
        period,
        type,
        fund,
        description: description.trim() || CHARGE_TYPES[type],
        amount: amounts.get(u.id) ?? 0,
        dueDate,
      })),
    )
    toast(`${units.length} daireye ${extra ? 'ek ödeme' : 'tahakkuk'} oluşturuldu`)
    onClose()
  }

  return (
    <Modal title={`${extra ? 'Ek Ödeme' : 'Toplu Tahakkuk'} — ${building.name}`} onClose={onClose} wide>
      <form onSubmit={submit} className="form-grid">
        <Field label="Dönem">
          <input
            type="month"
            required
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value)
              setDueDate(dueDateFor(e.target.value, building.dueDay))
            }}
          />
        </Field>
        <Field label="Son ödeme tarihi">
          <input type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </Field>
        <Field label="Tür">
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value as ChargeType)
              setFund(defaultFundForChargeType(e.target.value as ChargeType))
            }}
          >
            {Object.entries(CHARGE_TYPES).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </Field>
        <Field label="Hesap (kimden tahsil edilecek)">
          <FundSelect value={fund} onChange={setFund} />
        </Field>
        <Field label="Açıklama">
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder={extra ? 'Örn. Çatı onarımı, asansör revizyonu' : ''} required={extra} />
        </Field>
        <Field label="Dağıtım">
          <select value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
            <option value="sabit">Her daireye sabit tutar</option>
            <option value="esit">Toplam tutarı eşit böl</option>
            <option value="arsaPayi">Toplam tutarı arsa payına göre dağıt</option>
          </select>
        </Field>
        <Field label={mode === 'sabit' ? 'Daire başı tutar (₺)' : 'Dağıtılacak toplam tutar (₺)'}>
          <input type="number" min={0} step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <div className="span preview">
          <div className="preview-head">
            <strong>Önizleme</strong>
            <span>{units.length} daire · Toplam {tl(total)} · {fund === 'demirbas' ? 'kat maliklerine' : 'oturanlara'} yazılır</span>
          </div>
          {exists && <div className="alert warn">Bu dönem için aidat tahakkuku zaten mevcut.</div>}
          <div className="preview-list">
            {units.slice(0, 60).map((u) => (
              <div key={u.id}>
                <span>{unitLabel(u)}</span>
                <span>{tl(amounts.get(u.id) ?? 0)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="form-actions span">
          <button type="button" className="btn ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn primary" disabled={!units.length}>{extra ? 'Ek Ödeme Oluştur' : 'Tahakkuk Oluştur'}</button>
        </div>
      </form>
    </Modal>
  )
}

/* ---------------- Tek daireye borç / ek ödeme ---------------- */

export function SingleChargeModal({ building, unit, onClose }: { building: Building; unit: Unit; onClose: () => void }) {
  const { add } = useStore()
  const { toast } = useFeedback()
  const [f, setF] = useState({
    type: 'ekstra' as ChargeType,
    fund: 'demirbas' as Fund,
    period: currentPeriod(),
    dueDate: dueDateFor(currentPeriod(), building.dueDay),
    description: '',
    amount: '',
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (num(f.amount) <= 0) return
    add('charges', {
      id: uid(),
      buildingId: building.id,
      unitId: unit.id,
      period: f.period,
      type: f.type,
      fund: f.fund,
      description: f.description.trim() || CHARGE_TYPES[f.type],
      amount: num(f.amount),
      dueDate: f.dueDate,
    })
    toast('Borç eklendi')
    onClose()
  }
  return (
    <Modal title={`Ek Ödeme / Borç Ekle — ${unitLabel(unit)}`} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <Field label="Tür">
          <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as ChargeType, fund: defaultFundForChargeType(e.target.value as ChargeType) })}>
            {Object.entries(CHARGE_TYPES).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </Field>
        <Field label="Tutar (₺)">
          <input type="number" min={0.01} step="0.01" required value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
        </Field>
        <Field label="Hesap" span>
          <FundSelect value={f.fund} onChange={(fund) => setF({ ...f, fund })} />
        </Field>
        <Field label="Dönem">
          <input type="month" required value={f.period} onChange={(e) => setF({ ...f, period: e.target.value, dueDate: dueDateFor(e.target.value, building.dueDay) })} />
        </Field>
        <Field label="Son ödeme tarihi">
          <input type="date" required value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} />
        </Field>
        <Field label="Açıklama" span>
          <input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Örn. Cam tamiri katılım payı" />
        </Field>
        <div className="form-actions span">
          <button type="button" className="btn ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn primary">Kaydet</button>
        </div>
      </form>
    </Modal>
  )
}

/* ---------------- Tahsilat ---------------- */

export function PaymentModal({ buildingId, unitId, payment, onClose }: { buildingId?: string; unitId?: string; payment?: Payment; onClose: () => void }) {
  const { state, add, update } = useStore()
  const { toast } = useFeedback()
  const fixedUnit = payment?.unitId ?? unitId
  const [bId, setBId] = useState(payment?.buildingId ?? buildingId ?? state.units.find((u) => u.id === unitId)?.buildingId ?? state.buildings[0]?.id ?? '')
  const building = state.buildings.find((b) => b.id === bId)
  const units = state.units.filter((u) => u.buildingId === bId)
  const [uId, setUId] = useState(fixedUnit ?? '')
  const balances = useMemo(() => (building ? buildingBalances(state, building) : new Map()), [state, building])
  const bal = balances.get(uId)
  const [amount, setAmount] = useState(payment ? String(payment.amount) : '')
  const [date, setDate] = useState(payment?.date ?? todayISO())
  const [method, setMethod] = useState<PaymentMethod>(payment?.method ?? 'havale')
  const [note, setNote] = useState(payment?.note ?? '')
  const [fundTouched, setFundTouched] = useState(!!payment)
  const [fundState, setFund] = useState<Fund>(payment ? paymentFund(payment) : 'isletme')
  // Kullanıcı seçmediyse, borcu olan hesap varsayılır (önce işletme)
  const fund: Fund = fundTouched || !bal ? fundState : bal.funds.isletme.total > 0 || bal.funds.demirbas.total <= 0 ? 'isletme' : 'demirbas'
  const fb = bal?.funds[fund]
  const fixedUnitObj = fixedUnit ? state.units.find((u) => u.id === fixedUnit) : undefined

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!uId || num(amount) <= 0) return
    if (payment) {
      update('payments', payment.id, { date, amount: num(amount), method, note: note.trim(), fund })
      toast('Tahsilat güncellendi')
    } else {
      add('payments', { id: uid(), buildingId: bId, unitId: uId, date, amount: num(amount), method, note: note.trim(), fund })
      toast('Tahsilat kaydedildi')
    }
    onClose()
  }

  return (
    <Modal title={payment ? 'Tahsilatı Düzenle' : 'Tahsilat Ekle'} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        {fixedUnitObj ? (
          <div className="span info-row">
            <span>{building?.name} · <b>{unitLabel(fixedUnitObj)}</b></span>
          </div>
        ) : (
          <>
            <Field label="Bina" span>
              <BuildingSelect
                value={bId}
                onChange={(v) => {
                  setBId(v)
                  setUId('')
                }}
                buildings={state.buildings}
              />
            </Field>
            <Field label="Daire" span>
              <select required value={uId} onChange={(e) => setUId(e.target.value)}>
                <option value="">Seçiniz…</option>
                {units.map((u) => {
                  const b = balances.get(u.id)
                  return (
                    <option key={u.id} value={u.id}>
                      {unitLabel(u)} — {u.owner.name || 'İsimsiz'} {b && b.total > 0 ? `(borç ${tl(b.total)})` : ''}
                    </option>
                  )
                })}
              </select>
            </Field>
          </>
        )}
        <Field label="Hesap" span>
          <FundSelect
            value={fund}
            onChange={(f) => {
              setFundTouched(true)
              setFund(f)
            }}
          />
        </Field>
        {bal && fb && !payment && (
          <div className="span info-row">
            <span>{FUNDS[fund]} · vadesi geçmiş: <b>{tl(fb.debt)}</b></span>
            <span>Gecikme tazminatı: <b>{tl(fb.lateFee)}</b></span>
            <span>Vadesi gelmemiş: <b>{tl(fb.upcoming)}</b></span>
            {fb.total > 0 && (
              <button type="button" className="btn small" onClick={() => setAmount(String(fb.total))}>
                Bugünkü borcu doldur ({tl(fb.total)})
              </button>
            )}
          </div>
        )}
        <Field label="Tutar (₺)">
          <input type="number" min={0.01} step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Tarih">
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Ödeme şekli">
          <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            {Object.entries(PAYMENT_METHODS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </Field>
        <Field label="Not / dekont no">
          <input value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <p className="span muted small">
          Ödeme seçilen hesapta önce vadesi en eski ana borca, artan kısım işlemiş gecikme tazminatına sayılır. İşletme ve demirbaş hesapları birbirinin borcunu kapatmaz.
        </p>
        <div className="form-actions span">
          <button type="button" className="btn ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn primary">Kaydet</button>
        </div>
      </form>
    </Modal>
  )
}

/* ---------------- Gider ---------------- */

export function ExpenseModal({ buildingId, expense, onClose }: { buildingId?: string; expense?: Expense; onClose: () => void }) {
  const { state, add, update } = useStore()
  const { toast } = useFeedback()
  const [f, setF] = useState({
    buildingId: expense?.buildingId ?? buildingId ?? state.buildings[0]?.id ?? '',
    date: expense?.date ?? todayISO(),
    category: expense?.category ?? EXPENSE_CATEGORIES[0],
    description: expense?.description ?? '',
    supplier: expense?.supplier ?? '',
    amount: expense ? String(expense.amount) : '',
    fund: (expense ? expenseFund(expense) : defaultFundForCategory(EXPENSE_CATEGORIES[0])) as Fund,
  })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!f.buildingId || num(f.amount) <= 0) return
    const data = { ...f, amount: num(f.amount), description: f.description.trim(), supplier: f.supplier.trim() }
    if (expense) {
      update('expenses', expense.id, data)
      toast('Gider güncellendi')
    } else {
      add('expenses', { ...data, id: uid() })
      toast('Gider kaydedildi')
    }
    onClose()
  }
  return (
    <Modal title={expense ? 'Gideri Düzenle' : 'Gider Ekle'} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        {!buildingId && !expense && (
          <Field label="Bina" span>
            <BuildingSelect value={f.buildingId} onChange={(v) => setF({ ...f, buildingId: v })} buildings={state.buildings} />
          </Field>
        )}
        <Field label="Kategori">
          <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value, fund: defaultFundForCategory(e.target.value) })}>
            {[...new Set([...EXPENSE_CATEGORIES, f.category])].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Tarih">
          <input type="date" required value={f.date} onChange={set('date')} />
        </Field>
        <Field label="Açıklama" span>
          <input value={f.description} onChange={set('description')} />
        </Field>
        <Field label="Hangi hesaptan ödendi" span>
          <FundSelect value={f.fund} onChange={(fund) => setF({ ...f, fund })} />
        </Field>
        <Field label="Tedarikçi / firma">
          <input value={f.supplier} onChange={set('supplier')} />
        </Field>
        <Field label="Tutar (₺)">
          <input type="number" min={0.01} step="0.01" required value={f.amount} onChange={set('amount')} />
        </Field>
        <div className="form-actions span">
          <button type="button" className="btn ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn primary">Kaydet</button>
        </div>
      </form>
    </Modal>
  )
}
