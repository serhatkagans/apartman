import type { Person, Unit } from '../types'

const tlFmt = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 2 })

export const tl = (n: number) => tlFmt.format(Math.round(n * 100) / 100)

export const fmtDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}.${m}.${y}`
}

export const periodLabel = (p: string) => {
  const [y, m] = p.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })
}

const pad = (n: number) => String(n).padStart(2, '0')

export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const todayISO = () => toISO(new Date())

/** Yerel saatle YYYY-MM-DDTHH:mm:ss */
export const nowISO = () => {
  const d = new Date()
  return `${toISO(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export const fmtDateTime = (iso: string) => (iso.length > 10 ? `${fmtDate(iso)} ${iso.slice(11, 16)}` : fmtDate(iso))

export const shortMonth = (p: string) => {
  const [y, m] = p.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('tr-TR', { month: 'short' })
}

/** Grafik ekseni için kısa TL: 12,5 B / 1,2 Mn */
export const tlShort = (n: number) => {
  const a = Math.abs(n)
  const s = n < 0 ? '−' : ''
  if (a >= 1e6) return `${s}₺${(a / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} Mn`
  if (a >= 1e3) return `${s}₺${(a / 1e3).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} B`
  return `${s}₺${Math.round(a)}`
}

export const currentPeriod = () => todayISO().slice(0, 7)

export const addMonths = (period: string, n: number) => {
  const [y, m] = period.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export const dueDateFor = (period: string, dueDay: number) => {
  const [y, m] = period.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  return `${period}-${pad(Math.min(dueDay, last))}`
}

export const unitLabel = (u: Pick<Unit, 'block' | 'no'>) => (u.block ? `${u.block} Blok - ${u.no}` : `Daire ${u.no}`)

export const payerOf = (u: Unit) => (u.payer === 'kiraci' && u.tenant ? u.tenant : u.owner)

export const uid = () => crypto.randomUUID()

/** Borçluya gönderilecek WhatsApp hatırlatma linki */
export function reminderLink(buildingName: string, unit: string, to: Person, amount: number, iban: string, what = 'aidat') {
  const text =
    `Sayın ${to.name}, ${buildingName} ${unit} için ${tl(amount)} tutarında ödenmemiş ${what} borcunuz bulunmaktadır.` +
    (iban ? ` Ödemenizi ${iban} IBAN numarasına, açıklamaya daire bilginizi yazarak yapabilirsiniz.` : '') +
    ' Ödeme yaptıysanız bu mesajı dikkate almayınız. İyi günler dileriz.'
  return whatsappLink(to.phone, text)
}

export const CHARGE_TYPES: Record<string, string> = {
  aidat: 'Aidat',
  yakit: 'Yakıt',
  ekstra: 'Ek Ödeme',
  demirbas: 'Demirbaş',
  diger: 'Diğer',
}

export const PAYMENT_METHODS: Record<string, string> = {
  nakit: 'Nakit',
  havale: 'Havale/EFT',
  kart: 'Kredi Kartı',
}

export const EXPENSE_CATEGORIES = [
  'Elektrik',
  'Su',
  'Doğalgaz',
  'Temizlik',
  'Asansör Bakım',
  'Personel Maaşı',
  'SGK',
  'Bahçe Bakım',
  'Güvenlik',
  'Tamir/Tadilat',
  'Sigorta',
  'Yönetim Ücreti',
  'Demirbaş Alımı',
  'Yapı Onarım / İyileştirme',
  'Diğer',
]

/** WhatsApp ile kişiye mesaj linki (ör. sakine giriş şifresini iletmek için) */
export function whatsappLink(phone: string, text: string) {
  let p = phone.replace(/\D/g, '')
  if (p.startsWith('0')) p = '9' + p
  else if (!p.startsWith('90')) p = '90' + p
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`
}

export const BUILDING_KINDS: Record<string, string> = {
  apartman: 'Apartman',
  site: 'Site',
  rezidans: 'Rezidans',
  isMerkezi: 'İş Merkezi',
}
