import type { Building, Fund, Payment, Unit } from '../types'
import type { UnitBalance } from './finance'
import { unitLabel } from './format'

/**
 * Banka hesap hareketi (ekstre) içe aktarma.
 * Bankaların internet şubesinden indirilen CSV/TXT dosyası ya da Excel'den kopyalanan hücreler
 * (sekmeyle ayrılmış) okunur. Gelen her para için açıklamadaki daire no ve isimden daire bulunur.
 */

export interface BankRow {
  /** Dosyadaki satır no (1'den) */
  line: number
  date: string // YYYY-MM-DD
  description: string
  /** Pozitif: hesaba gelen para, negatif: giden */
  amount: number
  /** Aynı satırın iki kez aktarılmasını önleyen parmak izi */
  ref: string
}

export interface ColumnMap {
  date: number
  description: number
  /** Tek tutar sütunu (eksi = giden) */
  amount: number
  /** Ayrı alacak (gelen) / borç (giden) sütunları varsa */
  credit: number
  debit: number
}

export interface ParsedStatement {
  header: string[]
  table: string[][]
  columns: ColumnMap
  rows: BankRow[]
  errors: string[]
}

/* ---------------- Yardımcılar ---------------- */

const TR: Record<string, string> = { ı: 'i', i̇: 'i', ş: 's', ğ: 'g', ü: 'u', ö: 'o', ç: 'c', â: 'a', î: 'i', û: 'u' }

/** Küçük harf, Türkçe karakterleri sadeleştir, harf/rakam dışını boşluk yap */
export const norm = (s: string) =>
  ` ${s
    .toLocaleLowerCase('tr')
    .replace(/[ışğüöçâîû]|i̇/g, (c) => TR[c] ?? c)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `

function detectDelimiter(lines: string[]) {
  const cands = ['\t', ';', ',', '|']
  let best = ';'
  let bestScore = -1
  for (const d of cands) {
    const counts = lines.slice(0, 10).map((l) => splitLine(l, d).length)
    const min = Math.min(...counts)
    // En çok sütun üreten ve satırlar arasında tutarlı olan ayraç
    const score = min > 1 ? min * 10 - (Math.max(...counts) - min) : 0
    if (score > bestScore) {
      bestScore = score
      best = d
    }
  }
  return best
}

function splitLine(line: string, d: string) {
  const out: string[] = []
  let cur = ''
  let q = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (q && line[i + 1] === '"') {
        cur += '"'
        i++
      } else q = !q
    } else if (ch === d && !q) {
      out.push(cur.trim())
      cur = ''
    } else cur += ch
  }
  out.push(cur.trim())
  return out
}

export function parseTable(text: string): string[][] {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim())
  if (!lines.length) return []
  const d = detectDelimiter(lines)
  return lines.map((l) => splitLine(l, d))
}

/** "1.500,00" · "1,500.00" · "-250,5" · "1500 TL" · "₺2.000" */
export function parseAmount(raw: string): number | null {
  let s = raw.replace(/[^\d,.\-+]/g, '')
  if (!s || !/\d/.test(s)) return null
  const neg = s.includes('-')
  s = s.replace(/[-+]/g, '')
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.')
  else if (lastDot > lastComma && lastComma >= 0) s = s.replace(/,/g, '')
  else if (lastDot >= 0 && lastComma < 0 && s.length - lastDot - 1 === 3) {
    // "1.500" → Türkçe binlik ayraç
    s = s.replace(/\./g, '')
  }
  const n = Number(s)
  if (!Number.isFinite(n)) return null
  return Math.round((neg ? -n : n) * 100) / 100
}

/** "05.12.2026" · "05/12/2026 14:22" · "2026-12-05" · "5.12.26" */
export function parseDate(raw: string): string | null {
  const s = raw.trim()
  let m = s.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/)
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
  m = s.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{2,4})/)
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3]
    return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  }
  return null
}

const HEADS = {
  date: ['tarih', 'islem tarihi', 'date', 'valor'],
  description: ['aciklama', 'islem aciklamasi', 'description', 'detay', 'gonderen', 'karsi taraf'],
  amount: ['tutar', 'islem tutari', 'amount', 'miktar'],
  credit: ['alacak', 'gelen', 'yatan'],
  debit: ['borc', 'giden', 'cekilen'],
}

/** Başlık satırından sütunları bulur; başlık yoksa içerikten tahmin eder */
export function detectColumns(table: string[][]): { headerRow: number; columns: ColumnMap } {
  const find = (row: string[], keys: string[]) => row.findIndex((c) => keys.some((k) => norm(c).includes(` ${k} `) || norm(c).trim() === k))
  for (let r = 0; r < Math.min(table.length, 15); r++) {
    const row = table[r]
    const date = find(row, HEADS.date)
    const description = find(row, HEADS.description)
    let amount = find(row, HEADS.amount)
    const credit = find(row, HEADS.credit)
    const debit = find(row, HEADS.debit)
    if (amount === credit || amount === debit) amount = -1
    if (date >= 0 && description >= 0 && (amount >= 0 || credit >= 0)) return { headerRow: r, columns: { date, description, amount, credit, debit } }
  }
  // Başlıksız: tarihe benzeyen, tutara benzeyen ve en uzun metin sütunları
  const sample = table.slice(0, 10)
  const cols = Math.max(0, ...sample.map((r) => r.length))
  const ratio = (f: (s: string) => boolean, c: number) => sample.filter((r) => r[c] && f(r[c])).length / Math.max(1, sample.length)
  let date = -1
  let amount = -1
  let description = -1
  let longest = 0
  for (let c = 0; c < cols; c++) {
    if (date < 0 && ratio((s) => !!parseDate(s), c) > 0.6) date = c
    else if (amount < 0 && ratio((s) => parseAmount(s) !== null && !/[a-z]{3}/i.test(s), c) > 0.6) amount = c
    else {
      const len = sample.reduce((n, r) => n + (r[c]?.length ?? 0), 0)
      if (len > longest) {
        longest = len
        description = c
      }
    }
  }
  return { headerRow: -1, columns: { date, description, amount, credit: -1, debit: -1 } }
}

export function parseStatement(text: string, override?: ColumnMap): ParsedStatement {
  const table = parseTable(text)
  const det = detectColumns(table)
  const columns = override ?? det.columns
  const header = det.headerRow >= 0 ? table[det.headerRow] : (table[0] ?? []).map((_, i) => `Sütun ${i + 1}`)
  const errors: string[] = []
  const rows: BankRow[] = []
  if (columns.date < 0 || columns.description < 0 || (columns.amount < 0 && columns.credit < 0)) {
    errors.push('Tarih, açıklama ve tutar sütunları bulunamadı. Aşağıdan sütunları elle seçin.')
    return { header, table, columns, rows, errors }
  }
  table.forEach((r, i) => {
    if (i <= det.headerRow) return
    const date = parseDate(r[columns.date] ?? '')
    if (!date) return // başlık tekrarları, ara toplamlar, boş satırlar
    let amount: number | null = null
    if (columns.credit >= 0 || columns.debit >= 0) {
      const cr = columns.credit >= 0 ? parseAmount(r[columns.credit] ?? '') : null
      const db = columns.debit >= 0 ? parseAmount(r[columns.debit] ?? '') : null
      if (cr) amount = Math.abs(cr)
      else if (db) amount = -Math.abs(db)
    }
    if (amount === null && columns.amount >= 0) amount = parseAmount(r[columns.amount] ?? '')
    if (amount === null || amount === 0) {
      errors.push(`Satır ${i + 1}: tutar okunamadı`)
      return
    }
    const description = r[columns.description] ?? ''
    rows.push({ line: i + 1, date, description, amount, ref: `${date}|${amount.toFixed(2)}|${norm(description).trim()}` })
  })
  return { header, table, columns, rows, errors }
}

/* ---------------- Eşleştirme ---------------- */

export interface Match {
  unitId: string
  score: number
  confidence: 'high' | 'mid' | 'low'
  reasons: string[]
  fund: Fund
  /** Kalan adaylarla puan farkı küçükse */
  ambiguous: boolean
}

const has = (hay: string, needle: string) => hay.includes(` ${needle} `)

function unitNoScore(d: string, u: Unit, blocks: boolean): [number, string] | null {
  const no = norm(u.no).trim()
  if (!no) return null
  const b = norm(u.block).trim()
  if (blocks && b) {
    // "A Blok 5", "A Blok Daire 5", "A-5", "A5", "Blok A No 5"
    if (has(d, `${b} blok ${no}`) || has(d, `${b} blok daire ${no}`) || has(d, `${b} blok no ${no}`) || has(d, `${b} ${no}`) || has(d, `${b}${no}`) || has(d, `blok ${b} daire ${no}`) || has(d, `blok ${b} no ${no}`))
      return [55, `${unitLabel(u)} yazıyor`]
    if (has(d, `daire ${no}`) || has(d, `d ${no}`) || has(d, `no ${no}`)) return has(d, `${b} blok`) || has(d, `blok ${b}`) ? [55, `${unitLabel(u)} yazıyor`] : [15, `daire ${u.no} yazıyor (blok belirsiz)`]
    return null
  }
  if (has(d, `daire ${no}`) || has(d, `daire no ${no}`) || has(d, `d ${no}`) || has(d, `no ${no}`) || has(d, `${no} nolu`) || has(d, `${no} no lu`) || has(d, `kapi no ${no}`))
    return [45, `daire ${u.no} yazıyor`]
  return null
}

function nameScore(d: string, name: string): number {
  const parts = norm(name).trim().split(' ').filter((p) => p.length >= 2)
  if (!parts.length) return 0
  const hit = parts.filter((p) => has(d, p)).length
  if (hit === parts.length && parts.length >= 2) return 45
  const last = parts[parts.length - 1]
  if (has(d, last) && hit >= 1) return hit > 1 ? 35 : 15
  return 0
}

/**
 * Bir banka satırını binadaki dairelerle eşleştirir.
 * Puan: daire/blok no (en çok 55) + ödeyenin adı soyadı (en çok 45) + tutar borca/aidata eşit (20/10).
 * account: ekstre hangi hesaba ait ('auto' = tek hesap, hesabı satır bazında tahmin et)
 */
export function matchRow(
  row: BankRow,
  building: Building,
  units: Unit[],
  balances: Map<string, UnitBalance>,
  monthly: Map<string, number>,
  account: Fund | 'auto',
): Match | null {
  const d = norm(row.description)
  const blocks = building.blocks.some(Boolean)
  const scored: (Match & { who: 'owner' | 'tenant' | null })[] = []
  for (const u of units) {
    let score = 0
    const reasons: string[] = []
    const ns = unitNoScore(d, u, blocks)
    if (ns) {
      score += ns[0]
      reasons.push(ns[1])
    }
    let who: 'owner' | 'tenant' | null = null
    const os = u.owner.name ? nameScore(d, u.owner.name) : 0
    const ts = u.tenant?.name ? nameScore(d, u.tenant.name) : 0
    if (os || ts) {
      who = ts > os ? 'tenant' : 'owner'
      score += Math.max(os, ts)
      reasons.push(`${who === 'tenant' ? 'kiracı' : 'kat maliki'} adı geçiyor`)
    }
    if (!score) continue
    const bal = balances.get(u.id)
    let amountFund: Fund | null = null
    if (bal) {
      for (const f of ['isletme', 'demirbas'] as Fund[]) {
        if (bal.funds[f].total > 0 && Math.abs(bal.funds[f].total - row.amount) < 0.01) {
          amountFund = f
          score += 20
          reasons.push('tutar güncel borca eşit')
          break
        }
      }
    }
    if (!amountFund && monthly.get(u.id) && Math.abs(monthly.get(u.id)! - row.amount) < 0.01) {
      score += 10
      reasons.push('tutar aylık aidata eşit')
    }
    // Hangi hesaba sayılacak
    let fund: Fund
    if (account !== 'auto') fund = account
    else if (has(d, 'demirbas') || has(d, 'demirbas payi')) fund = 'demirbas'
    else if (amountFund) fund = amountFund
    else if (who === 'tenant') fund = 'isletme'
    else if (who === 'owner' && u.payer === 'kiraci' && u.tenant) fund = 'demirbas'
    else fund = 'isletme'
    scored.push({ unitId: u.id, score, reasons, fund, who, confidence: 'low', ambiguous: false })
  }
  if (!scored.length) return null
  scored.sort((a, b) => b.score - a.score)
  const [best, second] = scored
  const ambiguous = !!second && best.score - second.score < 15
  const confidence = ambiguous ? (best.score >= 70 ? 'mid' : 'low') : best.score >= 70 ? 'high' : best.score >= 40 ? 'mid' : 'low'
  return { unitId: best.unitId, score: best.score, reasons: best.reasons, fund: best.fund, confidence, ambiguous }
}

/** Daha önce aktarılmış (aynı parmak izli) ya da elle girilmiş aynı gün/tutar/daire tahsilatı var mı */
export function isDuplicate(row: BankRow, unitId: string | null, payments: Payment[]) {
  return payments.some((p) => p.bankRef === row.ref || (!!unitId && p.unitId === unitId && p.date === row.date && Math.abs(p.amount - row.amount) < 0.01))
}

/** Demo için: binanın borçlularından gerçekçi bir ekstre üretir (Türk bankası CSV biçimi) */
export function sampleStatement(building: Building, units: Unit[], balances: Map<string, UnitBalance>, today: string): string {
  const fmt = (iso: string) => iso.split('-').reverse().join('.')
  const money = (n: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const day = (n: number) => {
    const d = new Date(today)
    d.setDate(d.getDate() - n)
    return d.toISOString().slice(0, 10)
  }
  const up = (s: string) => s.toLocaleUpperCase('tr')
  // Ödemeler bugüne tarihlenir: tutar bugünkü borç (tazminat dahil) olduğu için geçmiş tarih fazla ödeme yaratırdı
  const lines: string[] = ['Tarih;Açıklama;Tutar;Bakiye']
  let balance = 250000
  const push = (date: string, desc: string, amount: number) => {
    balance += amount
    lines.push(`${fmt(date)};${desc};${money(amount)};${money(balance)}`)
  }
  const debtors = units.filter((u) => (balances.get(u.id)?.total ?? 0) > 0).slice(0, 6)
  debtors.forEach((u, i) => {
    const bal = balances.get(u.id)!
    const isl = bal.funds.isletme.total
    const dem = bal.funds.demirbas.total
    const label = u.block ? `${up(u.block)} BLOK DAIRE ${u.no}` : `DAIRE ${u.no}`
    if (isl > 0) {
      const payer = u.payer === 'kiraci' && u.tenant ? u.tenant : u.owner
      const styles = [
        `FAST GELEN ${up(payer.name)} ${label} AIDAT`,
        `EFT ${up(payer.name)} ${up(building.name)} ${u.block ? `${up(u.block)}-${u.no}` : `NO ${u.no}`}`,
        `HAVALE ${up(payer.name)} AIDAT ODEMESI`,
      ]
      push(day(0), styles[i % styles.length], isl)
    }
    if (dem > 0) push(day(0), `FAST GELEN ${up(u.owner.name)} ${label} DEMIRBAS PAYI`, dem)
  })
  push(day(1), 'FAST GELEN MEHMET OZKAN', 1500)
  push(day(3), 'ELEKTRIK FATURASI ODEME', -4200)
  push(day(2), 'HESAP ISLETIM UCRETI', -35)
  return lines.join('\r\n')
}
