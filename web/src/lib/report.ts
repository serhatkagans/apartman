import type { Building, Fund, State } from '../types'
import { addMonths, currentPeriod, todayISO } from './format'
import { round } from './finance'
import { chargeFund, expenseFund, paymentFund } from './funds'

export interface MonthRow {
  period: string
  income: number
  expense: number
  charged: number
  /** Bu dönemin, vadesi gelmiş tahakkukları */
  chargedDue: number
  /** Ay sonu kasa bakiyesi */
  balance: number
}

/**
 * Son `count` ayın gelir (tahsilat), gider ve ay sonu kasa bakiyesi.
 * building=null => tüm binalar · fund verilirse yalnızca o hesap (işletme / demirbaş)
 */
export function monthlyCash(state: State, building: Building | null, count = 12, fund?: Fund): MonthRow[] {
  const mine = <T extends { buildingId: string }>(arr: T[]) => (building ? arr.filter((x) => x.buildingId === building.id) : arr)
  const payments = mine(state.payments).filter((p) => !fund || paymentFund(p) === fund)
  const expenses = mine(state.expenses).filter((e) => !fund || expenseFund(e) === fund)
  const charges = mine(state.charges).filter((c) => !fund || chargeFund(c) === fund)
  const today = todayISO()
  const months = Array.from({ length: count }, (_, i) => addMonths(currentPeriod(), i - count + 1))
  const first = months[0]
  let balance =
    payments.filter((p) => p.date.slice(0, 7) < first).reduce((s, p) => s + p.amount, 0) -
    expenses.filter((e) => e.date.slice(0, 7) < first).reduce((s, e) => s + e.amount, 0)
  const rows: MonthRow[] = []
  for (const period of months) {
    const income = payments.filter((p) => p.date.startsWith(period)).reduce((s, p) => s + p.amount, 0)
    const expense = expenses.filter((e) => e.date.startsWith(period)).reduce((s, e) => s + e.amount, 0)
    const inPeriod = charges.filter((c) => c.period === period)
    const charged = inPeriod.reduce((s, c) => s + c.amount, 0)
    const chargedDue = inPeriod.filter((c) => c.dueDate <= today).reduce((s, c) => s + c.amount, 0)
    balance += income - expense
    rows.push({ period, income: round(income), expense: round(expense), charged: round(charged), chargedDue: round(chargedDue), balance: round(balance) })
  }
  return rows
}

/** Baştaki, hiç hareketi olmayan ayları atar (grafiğin yarısı boş kalmasın); en az `min` ay bırakır */
export function trimLeading(rows: MonthRow[], min = 3) {
  let start = 0
  while (start < rows.length - min && rows[start].income === 0 && rows[start].expense === 0 && rows[start].charged === 0) start++
  return rows.slice(start)
}

/** Verilen dönemden (dahil) itibaren kategori bazında giderler, büyükten küçüğe */
export function expenseByCategory(state: State, building: Building | null, fromPeriod: string, fund?: Fund) {
  const map = new Map<string, number>()
  for (const e of state.expenses) {
    if ((building && e.buildingId !== building.id) || e.date.slice(0, 7) < fromPeriod) continue
    if (fund && expenseFund(e) !== fund) continue
    map.set(e.category, (map.get(e.category) ?? 0) + e.amount)
  }
  return [...map.entries()].map(([label, value]) => ({ label, value: round(value) })).sort((a, b) => b.value - a.value)
}
