import type { Building, Charge, Expense, Payment, ServiceRequest, State, Unit } from '../types'
import { addMonths, currentPeriod, dueDateFor, todayISO, uid } from '../lib/format'
import { distribute } from '../lib/finance'
import { DEMO_RESIDENT } from '../config/demoAccounts'

export const emptyState = (): State => ({
  buildings: [],
  units: [],
  charges: [],
  payments: [],
  expenses: [],
  announcements: [],
  requests: [],
  reads: [],
})

// Deterministik sahte rastgele üretici (demo verisi her seferinde aynı olsun)
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

const FIRST = ['Ahmet', 'Mehmet', 'Ayşe', 'Fatma', 'Mustafa', 'Zeynep', 'Emre', 'Elif', 'Can', 'Selin', 'Burak', 'Merve', 'Hakan', 'Esra', 'Oğuz', 'Deniz', 'Kerem', 'Gamze', 'Murat', 'Hülya']
const LAST = ['Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Yıldız', 'Aydın', 'Öztürk', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Koç', 'Kurt', 'Özdemir']

export function createSeed(): State {
  const r = rng(42)
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  const phone = () => `05${Math.floor(30 + r() * 20)}${String(Math.floor(r() * 1e7)).padStart(7, '0')}`
  const person = () => ({ name: `${pick(FIRST)} ${pick(LAST)}`, phone: phone() })
  const now = todayISO()

  const defs: Array<Omit<Building, 'id' | 'createdAt'> & { perBlock: number }> = [
    { name: 'Güneş Apartmanı', address: 'Bağdat Cad. No:112 Kadıköy/İstanbul', kind: 'apartman', blocks: [''], perBlock: 12, aidatMethod: 'esit', defaultAidat: 1500, lateFeeRate: 5, dueDay: 10, iban: 'TR00 0001 0000 0000 0000 0000 01', managerName: 'Ahmet Yılmaz', managerPhone: '05321112233' },
    { name: 'Yeşilvadi Sitesi', address: 'Çamlık Mah. 1204. Sk. Çankaya/Ankara', kind: 'site', blocks: ['A', 'B'], perBlock: 16, aidatMethod: 'arsaPayi', defaultAidat: 2500, lateFeeRate: 5, dueDay: 15, iban: 'TR00 0006 2000 0000 0000 0000 02', managerName: 'Zeynep Kaya', managerPhone: '05334445566' },
    { name: 'Deniz Residence', address: 'Kordon Boyu No:8 Karşıyaka/İzmir', kind: 'rezidans', blocks: [''], perBlock: 20, aidatMethod: 'esit', defaultAidat: 3000, lateFeeRate: 5, dueDay: 5, iban: 'TR00 0004 6000 0000 0000 0000 03', managerName: 'Emre Demir', managerPhone: '05427778899' },
  ]

  const state: State = { buildings: [], units: [], charges: [], payments: [], expenses: [], announcements: [], requests: [], reads: [] }
  const cur = currentPeriod()

  for (const d of defs) {
    const { perBlock, ...rest } = d
    const b: Building = { ...rest, id: uid(), createdAt: now }
    state.buildings.push(b)

    const units: Unit[] = []
    for (const block of b.blocks) {
      for (let i = 1; i <= perBlock; i++) {
        const m2 = pick([85, 100, 120, 140, 165])
        const hasTenant = r() < 0.35
        units.push({
          id: uid(),
          buildingId: b.id,
          block,
          no: String(i),
          floor: Math.ceil(i / 4),
          m2,
          arsaPayi: Math.round(m2 / 5),
          owner: person(),
          tenant: hasTenant ? person() : undefined,
          payer: hasTenant ? 'kiraci' : 'malik',
        })
      }
    }
    if (b.name === DEMO_RESIDENT.buildingName) {
      const demo = units.find((u) => u.no === DEMO_RESIDENT.unitNo)
      if (demo) Object.assign(demo, { owner: { name: DEMO_RESIDENT.name, phone: DEMO_RESIDENT.phone }, tenant: undefined, payer: 'malik' })
    }
    state.units.push(...units)

    // Her dairenin ödeme alışkanlığı: 0 = düzenli, 1 = bazen gecikir, 2 = borçlu
    const habit = new Map(units.map((u) => [u.id, r() < 0.75 ? 0 : r() < 0.6 ? 1 : 2]))

    for (let k = 6; k >= 0; k--) {
      const period = addMonths(cur, -k)
      const due = dueDateFor(period, b.dueDay)
      const total = b.aidatMethod === 'arsaPayi' ? b.defaultAidat * units.length : b.defaultAidat
      const amounts = distribute(units, total, b.aidatMethod === 'arsaPayi' ? 'arsaPayi' : 'sabit')
      for (const u of units) {
        const c: Charge = { id: uid(), buildingId: b.id, unitId: u.id, period, type: 'aidat', description: 'Aylık aidat', amount: amounts.get(u.id)!, dueDate: due }
        state.charges.push(c)
        const h = habit.get(u.id)!
        const isCurrent = k === 0
        const pays = h === 0 ? !isCurrent || r() < 0.5 : h === 1 ? r() < (isCurrent ? 0.2 : 0.8) : r() < 0.3
        if (pays) {
          const day = isCurrent
            ? 1 + Math.floor(r() * Number(now.slice(8, 10)))
            : Math.max(1, Math.min(28, b.dueDay + Math.floor((r() - 0.6) * 10) + (h === 1 ? 12 : 0)))
          // Düzenli ödeyenler vadeyi geçirmez; gecikme tazminatı yalnızca geç ödeyenlerde oluşur
          const payDay = h === 0 ? Math.min(day, b.dueDay) : day
          const date = `${period}-${String(payDay).padStart(2, '0')}`
          if (date <= now) {
            const p: Payment = { id: uid(), buildingId: b.id, unitId: u.id, date, amount: c.amount, method: pick(['havale', 'havale', 'nakit', 'kart']), note: '' }
            state.payments.push(p)
          }
        }
      }

      // Giderler
      const scale = units.length / 12
      const exp: Array<[string, string, number]> = [
        ['Elektrik', 'Ortak alan elektrik', 2500 * scale],
        ['Su', 'Ortak alan su', 900 * scale],
        ['Temizlik', 'Merdiven temizliği', 4000 * scale],
        ['Asansör Bakım', 'Aylık asansör bakımı', 1800 * b.blocks.length],
        ['Yönetim Ücreti', 'Profesyonel yönetim hizmet bedeli', 1500 * scale],
      ]
      if (units.length > 15) exp.push(['Personel Maaşı', 'Kapıcı/görevli maaşı', 15000])
      if (b.kind === 'site') exp.push(['Güvenlik', 'Güvenlik hizmeti', 12000])
      for (const [category, description, amount] of exp) {
        const date = `${period}-${String(Math.min(28, 3 + Math.floor(r() * 20))).padStart(2, '0')}`
        if (date > now) continue
        const e: Expense = { id: uid(), buildingId: b.id, date, category, description, supplier: '', amount: Math.round(amount * (0.85 + r() * 0.3)) }
        state.expenses.push(e)
      }
    }

    const REQS: Array<Array<[string, string, ServiceRequest['priority'], ServiceRequest['status']]>> = [
      [
        ['Asansör arızası', 'Asansör 3. katta takılı kalıyor', 'acil', 'islemde'],
        ['Merdiven lambası yanmıyor', '2. kat merdiven lambası yanmıyor', 'normal', 'acik'],
        ['Kapı otomatiği', 'Dış kapı otomatiği bazen açmıyor', 'normal', 'kapali'],
      ],
      [
        ['Otopark bariyeri', 'B blok otopark bariyeri kumandaya yanıt vermiyor', 'normal', 'islemde'],
        ['Çocuk parkı salıncağı', 'Salıncak zinciri kopmak üzere', 'acil', 'acik'],
        ['Peyzaj sulama', 'A blok önündeki sulama sistemi su kaçırıyor', 'dusuk', 'kapali'],
      ],
      [
        ['Jeneratör bakımı', 'Jeneratör devreye girerken uyarı veriyor', 'normal', 'acik'],
        ['Lobi kliması', 'Lobi kliması soğutmuyor', 'normal', 'islemde'],
        ['Spor salonu kartı', 'Giriş kartı okuyucusu çalışmıyor', 'dusuk', 'kapali'],
      ],
    ]
    const reqs = REQS[(state.buildings.length - 1) % REQS.length]
    for (const [title, description, priority, status] of reqs) {
      state.requests.push({ id: uid(), buildingId: b.id, unitId: pick(units).id, title, description, category: 'Arıza', priority, status, createdAt: now })
    }
  }

  state.announcements.push(
    { id: uid(), buildingId: null, title: 'Aidat ödemelerinde açıklama', body: 'Havale/EFT ile yaptığınız ödemelerde açıklamaya blok ve daire numaranızı yazmayı unutmayınız.', date: now },
    { id: uid(), buildingId: state.buildings[1].id, title: 'Olağan Kat Malikleri Kurulu', body: 'Yıllık olağan genel kurul toplantımız ayın son cumartesi saat 14:00’te sosyal tesiste yapılacaktır.', date: now, important: true },
  )

  return state
}
