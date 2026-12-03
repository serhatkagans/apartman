export type AidatMethod = 'esit' | 'arsaPayi'

export interface Building {
  id: string
  name: string
  address: string
  kind: 'apartman' | 'site' | 'rezidans' | 'isMerkezi'
  blocks: string[]
  aidatMethod: AidatMethod
  defaultAidat: number
  /** Aylık gecikme tazminatı oranı (%). KMK md.20: %5 */
  lateFeeRate: number
  /** Tazminat yöntemi: gün esası (varsayılan) ya da yalnızca tamamlanan aylar */
  lateFeeMode?: 'gunluk' | 'aylik'
  /** Ayın kaçıncı günü son ödeme */
  dueDay: number
  iban: string
  managerName: string
  managerPhone: string
  createdAt: string
}

export interface Person {
  name: string
  phone: string
}

export interface Unit {
  id: string
  buildingId: string
  block: string
  no: string
  floor: number
  m2: number
  arsaPayi: number
  owner: Person
  tenant?: Person
  /** Aidatı kim ödüyor */
  payer: 'malik' | 'kiraci'
}

export type ChargeType = 'aidat' | 'yakit' | 'ekstra' | 'demirbas' | 'diger'

export interface Charge {
  id: string
  buildingId: string
  unitId: string
  period: string // YYYY-MM
  type: ChargeType
  description: string
  amount: number
  dueDate: string // YYYY-MM-DD
}

export type PaymentMethod = 'nakit' | 'havale' | 'kart'

export interface Payment {
  id: string
  buildingId: string
  unitId: string
  date: string
  amount: number
  method: PaymentMethod
  note: string
}

export interface Expense {
  id: string
  buildingId: string
  date: string
  category: string
  description: string
  supplier: string
  amount: number
}

export interface Announcement {
  id: string
  /** null => tüm binalar */
  buildingId: string | null
  title: string
  body: string
  date: string
  /** Önemli duyurular sakin girişinde açılır pencere olarak gösterilir */
  important?: boolean
}

export interface AnnouncementRead {
  id: string
  announcementId: string
  unitId: string
  date: string
}

export type RequestStatus = 'acik' | 'islemde' | 'kapali'

export interface ServiceRequest {
  id: string
  buildingId: string
  unitId: string | null
  title: string
  description: string
  category: string
  priority: 'dusuk' | 'normal' | 'acil'
  status: RequestStatus
  createdAt: string
  /** Talebi kim açtı */
  source?: 'yonetim' | 'sakin'
}

export interface State {
  buildings: Building[]
  units: Unit[]
  charges: Charge[]
  payments: Payment[]
  expenses: Expense[]
  announcements: Announcement[]
  requests: ServiceRequest[]
  reads: AnnouncementRead[]
}

export type Collection = keyof State
