import type { Building, Charge, Fund, Payment, State, Unit } from '../types'
import { todayISO } from './format'
import { FUND_LIST, chargeFund, expenseFund, paymentFund } from './funds'

/** gunluk: her gecikme günü için oran/30 · aylik: yalnızca tamamlanan 30 günlük dönemler */
export type LateFeeMode = 'gunluk' | 'aylik'

export interface ChargeStatus {
  charge: Charge
  paid: number
  remaining: number
  /** Kalan borcun bugüne kadarki gecikme günü (ödenmişse 0) */
  overdueDays: number
  /** Bu tahakkuk için işlemiş toplam gecikme tazminatı (geç ödenen kısımlar dahil) */
  lateFee: number
}

export interface UnitBalance {
  unitId: string
  charged: number
  paid: number
  /** Vadesi geçmiş, ödenmemiş ana borç */
  debt: number
  /** Vadesi henüz gelmemiş, ödenmemiş tahakkuk */
  upcoming: number
  /** Bugüne kadar işlemiş toplam gecikme tazminatı */
  lateFeeAccrued: number
  /** İşlemiş tazminatın ödenmiş kısmı */
  lateFeePaid: number
  /** Ödenmemiş gecikme tazminatı */
  lateFee: number
  /** Fazla ödeme (avans) */
  credit: number
  /** Bugün itibarıyla ödenmesi gereken (vadesi geçmiş borç + tazminat − avans) */
  total: number
  oldestDue: string | null
  items: ChargeStatus[]
  /** Hesap bazında (işletme / demirbaş) ayrı bakiyeler. Bir hesabın avansı diğerinin borcunu kapatmaz. */
  funds: Record<Fund, FundBalance>
}

export type FundBalance = Omit<UnitBalance, 'funds'>

/** Kuruşa çevirir; tüm hesap tam sayı kuruş üzerinden yapılır (küsurat hatası olmasın) */
const K = (n: number) => Math.round(n * 100)
/** `+ 0`: eksi sıfırı (-0) sıfıra çevirir */
export const round = (n: number) => Math.round(n * 100) / 100 + 0

const daysBetween = (a: string, b: string) =>
  Math.floor((new Date(b.slice(0, 10)).getTime() - new Date(a.slice(0, 10)).getTime()) / 86_400_000)

function feeK(amountK: number, days: number, rate: number, mode: LateFeeMode) {
  if (days <= 0 || amountK <= 0) return 0
  const months = mode === 'aylik' ? Math.floor(days / 30) : days / 30
  return Math.round((amountK * rate * months) / 100)
}

/**
 * Daire bakiyesi.
 * - Ödemeler tarih sırasıyla, vadesi en eski borçtan başlayarak ana borca işlenir (FIFO).
 * - Vadesinden sonra ödenen her kısım için ödeme gününe kadar, ödenmemiş kısım için
 *   bugüne kadar basit (bileşik olmayan) gecikme tazminatı işler (KMK md. 20).
 * - İşlemiş tazminat, ana borç kapandıktan sonra artan ödemeyle kapanır; ödenene kadar borç olarak kalır.
 */
function fundBalance(
  unitId: string,
  cs: Charge[],
  ps: Payment[],
  lateFeeRate: number,
  today: string,
  mode: LateFeeMode,
): FundBalance {
  cs = [...cs].sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  ps = [...ps].sort((a, b) => a.date.localeCompare(b.date))
  const st = cs.map((c) => ({ c, remK: K(c.amount), feeK: 0 }))

  let i = 0
  let poolK = 0
  for (const p of ps) {
    let k = K(p.amount)
    while (k > 0 && i < st.length) {
      const s = st[i]
      const a = Math.min(k, s.remK)
      s.feeK += feeK(a, daysBetween(s.c.dueDate, p.date), lateFeeRate, mode)
      s.remK -= a
      k -= a
      if (s.remK === 0) i++
    }
    poolK += k
  }

  let debtK = 0
  let upcomingK = 0
  let accruedK = 0
  let oldestDue: string | null = null
  const items: ChargeStatus[] = st.map((s) => {
    const late = s.remK > 0 ? Math.max(0, daysBetween(s.c.dueDate, today)) : 0
    const fee = s.feeK + feeK(s.remK, late, lateFeeRate, mode)
    if (s.remK > 0) {
      if (late > 0) {
        debtK += s.remK
        if (!oldestDue) oldestDue = s.c.dueDate
      } else upcomingK += s.remK
    }
    accruedK += fee
    return { charge: s.c, paid: (K(s.c.amount) - s.remK) / 100, remaining: s.remK / 100, overdueDays: late, lateFee: fee / 100 }
  })

  const feePaidK = Math.min(poolK, accruedK)
  const feeDueK = accruedK - feePaidK
  const creditK = poolK - feePaidK
  return {
    unitId,
    charged: cs.reduce((s, c) => s + K(c.amount), 0) / 100,
    paid: ps.reduce((s, p) => s + K(p.amount), 0) / 100,
    debt: debtK / 100,
    upcoming: upcomingK / 100,
    lateFeeAccrued: accruedK / 100,
    lateFeePaid: feePaidK / 100,
    lateFee: feeDueK / 100,
    credit: creditK / 100,
    total: (debtK + feeDueK - creditK) / 100 + 0,
    oldestDue,
    items,
  }
}

/** Birden çok hesabın bakiyesini birleştirir (ör. malik hem işletme hem demirbaş öder) */
export function mergeFunds(unitId: string, parts: FundBalance[]): FundBalance {
  const sumK = (f: (b: FundBalance) => number) => parts.reduce((s, b) => s + K(f(b)), 0) / 100
  // Avans bir hesapta kalır, diğerinin borcunu kapatmaz: borçlu hesap varsa yalnızca borçlar toplanır
  const owing = parts.filter((b) => b.total > 0)
  const total = owing.length ? owing.reduce((s, b) => s + K(b.total), 0) / 100 : sumK((b) => b.total)
  const dues = parts.map((b) => b.oldestDue).filter((d): d is string => !!d).sort()
  return {
    unitId,
    charged: sumK((b) => b.charged),
    paid: sumK((b) => b.paid),
    debt: sumK((b) => b.debt),
    upcoming: sumK((b) => b.upcoming),
    lateFeeAccrued: sumK((b) => b.lateFeeAccrued),
    lateFeePaid: sumK((b) => b.lateFeePaid),
    lateFee: sumK((b) => b.lateFee),
    credit: sumK((b) => b.credit),
    total: total + 0,
    oldestDue: dues[0] ?? null,
    items: parts.flatMap((b) => b.items).sort((a, b) => a.charge.dueDate.localeCompare(b.charge.dueDate)),
  }
}

/**
 * Daire bakiyesi. İşletme ve demirbaş hesapları ayrı ayrı hesaplanır (her birinde FIFO ve tazminat
 * kendi içinde işler), sonra toplanır. Ayrıntı için `funds` alanına bakın.
 */
export function unitBalance(
  unitId: string,
  charges: Charge[],
  payments: Payment[],
  lateFeeRate: number,
  today = todayISO(),
  mode: LateFeeMode = 'gunluk',
): UnitBalance {
  const cs = charges.filter((c) => c.unitId === unitId)
  const ps = payments.filter((p) => p.unitId === unitId)
  const funds = Object.fromEntries(
    FUND_LIST.map((f) => [f, fundBalance(unitId, cs.filter((c) => chargeFund(c) === f), ps.filter((p) => paymentFund(p) === f), lateFeeRate, today, mode)]),
  ) as Record<Fund, FundBalance>
  return { ...mergeFunds(unitId, FUND_LIST.map((f) => funds[f])), funds }
}

/** Yalnızca verilen hesapların birleşik bakiyesi (ör. kiracı yalnızca işletmeyi görür) */
export const pickFunds = (b: UnitBalance, funds: Fund[]): FundBalance => mergeFunds(b.unitId, funds.map((f) => b.funds[f]))

export const balanceOf = (state: State, building: Building, unitId: string) =>
  unitBalance(unitId, state.charges, state.payments, building.lateFeeRate, undefined, building.lateFeeMode)

export function buildingBalances(state: State, building: Building) {
  const units = state.units.filter((u) => u.buildingId === building.id)
  const charges = state.charges.filter((c) => c.buildingId === building.id)
  const payments = state.payments.filter((p) => p.buildingId === building.id)
  const map = new Map<string, UnitBalance>()
  for (const u of units) map.set(u.id, unitBalance(u.id, charges, payments, building.lateFeeRate, undefined, building.lateFeeMode))
  return map
}

export function buildingSummary(state: State, building: Building, period: string) {
  const balances = buildingBalances(state, building)
  const charges = state.charges.filter((c) => c.buildingId === building.id)
  const payments = state.payments.filter((p) => p.buildingId === building.id)
  const expenses = state.expenses.filter((e) => e.buildingId === building.id)
  const sum = <T,>(arr: T[], f: (x: T) => number) => arr.reduce((s, x) => s + K(f(x)), 0) / 100
  const today = todayISO()
  let debtK = 0
  let feeK_ = 0
  let debtors = 0
  for (const b of balances.values()) {
    debtK += K(b.debt)
    feeK_ += K(b.lateFee)
    if (b.debt > 0) debtors++
  }
  const totalCharged = sum(charges, (c) => c.amount)
  // Tahsilat oranı yalnızca vadesi gelmiş tahakkuklar üzerinden hesaplanır
  const dueCharged = sum(charges.filter((c) => c.dueDate <= today), (c) => c.amount)
  const totalPaid = sum(payments, (p) => p.amount)
  const totalExpense = sum(expenses, (e) => e.amount)
  const cashByFund = Object.fromEntries(
    FUND_LIST.map((f) => [
      f,
      round(sum(payments.filter((p) => paymentFund(p) === f), (p) => p.amount) - sum(expenses.filter((e) => expenseFund(e) === f), (e) => e.amount)),
    ]),
  ) as Record<Fund, number>
  return {
    unitCount: balances.size,
    debt: debtK / 100,
    lateFee: feeK_ / 100,
    debtors,
    periodCharged: sum(charges.filter((c) => c.period === period), (c) => c.amount),
    periodPaid: sum(payments.filter((p) => p.date.startsWith(period)), (p) => p.amount),
    periodExpense: sum(expenses.filter((e) => e.date.startsWith(period)), (e) => e.amount),
    totalCharged,
    totalPaid,
    totalExpense,
    cash: round(totalPaid - totalExpense),
    /** İşletme ve demirbaş kasaları ayrı */
    cashByFund,
    // Vadesi gelmiş tahakkukların ödenen kısmı; vadesi gelmemiş borca yapılan erken ödeme oranı şişirmez
    collectionRate: dueCharged > 0 ? Math.max(0, Math.min(1, (dueCharged - debtK / 100) / dueCharged)) : 1,
  }
}

/**
 * Toplu tahakkuk için daire başı tutarları hesaplar.
 * mode: 'sabit'    => her daireye amount
 *       'esit'     => amount toplamı daire sayısına eşit bölünür
 *       'arsaPayi' => amount toplamı arsa payı oranında dağıtılır
 * Bölüşümde artan kuruşlar, kesri en büyük dairelere birer kuruş eklenerek dağıtılır;
 * böylece dairelerin toplamı her zaman girilen tutara eşittir.
 */
export function distribute(units: Unit[], amount: number, mode: 'sabit' | 'esit' | 'arsaPayi') {
  const res = new Map<string, number>()
  if (units.length === 0) return res
  if (mode === 'sabit') {
    units.forEach((u) => res.set(u.id, round(amount)))
    return res
  }
  let weights = units.map((u) => (mode === 'arsaPayi' ? Math.max(0, u.arsaPayi || 0) : 1))
  let wSum = weights.reduce((s, w) => s + w, 0)
  if (wSum <= 0) {
    weights = units.map(() => 1)
    wSum = units.length
  }
  const totalK = K(amount)
  const raw = weights.map((w) => (totalK * w) / wSum)
  const base = raw.map(Math.floor)
  let rest = totalK - base.reduce((s, x) => s + x, 0)
  const order = raw.map((r, idx) => [r - Math.floor(r), idx] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1])
  for (const [, idx] of order) {
    if (rest <= 0) break
    base[idx]++
    rest--
  }
  units.forEach((u, idx) => res.set(u.id, base[idx] / 100))
  return res
}
