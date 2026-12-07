export type AidatMethod = 'esit' | 'arsaPayi'

/**
 * Bina hesapları (KMK md. 20 ve 22'ye göre iki ayrı hesap):
 * - isletme: temizlik, kapıcı, ortak elektrik/su, asansör bakımı, yakıt gibi günlük giderler.
 *   Oturan öder (kiracı varsa kiracı; kiracı bu giderlerden kat maliki ile birlikte sorumludur).
 * - demirbas: bahçe duvarı, çatı, mantolama, asansör yenileme gibi yapıya kalıcı değer katan
 *   harcamalar ve demirbaş alımları. Her zaman kat maliki öder; kiracıya yansıtılmaz.
 */
export type Fund = 'isletme' | 'demirbas'

/** Yönetim firması (çok kiracılı yapı: her firma yalnızca kendi binalarını görür) */
export interface Firm {
  id: string
  name: string
  phone?: string
  createdAt: string
}

/**
 * Panel kullanıcı rolleri:
 * - superadmin: platform sahibi (VIP). Tüm firmaları, binaları ve kullanıcıları görür.
 * - firma: yönetim firması yöneticisi (bina yöneticilerinin yöneticisi). Kendi firmasında bina ekler,
 *   bina yöneticisi tanımlar, daire ve sakinleri yönetir.
 * - bina: bina yöneticisi. Yalnızca kendisine atanan binaları yönetir; bina ekleyip silemez.
 * Dördüncü tip olan bina üyeleri (kat maliki / kiracı) panel kullanıcısı değildir; sakin ekranına
 * daire kaydındaki telefon numarası ve şifreyle girer.
 */
export type Role = 'superadmin' | 'firma' | 'bina'

export interface User {
  id: string
  name: string
  /** Giriş kimliği: telefon numarası + şifre (SMS yok). Benzersiz olmalı. */
  phone: string
  /** DEMO: tarayıcıda düz metin. Backend'de hash'lenerek sunucuda tutulmalı. */
  password: string
  role: Role
  /** superadmin için null */
  firmId: string | null
  /** Yalnızca 'bina' rolü için: yönetebileceği binalar */
  buildingIds: string[]
  active: boolean
  createdAt: string
}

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
  /** Demirbaş için ayrı banka hesabı (boşsa demirbaş ödemeleri de ana IBAN'a yapılır) */
  demirbasIban?: string
  /** Binanın bağlı olduğu yönetim firması */
  firmId?: string
  managerName: string
  managerPhone: string
  createdAt: string
}

export interface Person {
  name: string
  phone: string
  /** Sakin ekranı giriş şifresi. DEMO: düz metin; backend'de hash'lenmeli. */
  password?: string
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
  /** İşletme giderlerini (aidatı) kim ödüyor. Demirbaş payını her zaman kat maliki öder. */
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
  /** Hangi hesaba ait; boşsa türünden çıkarılır (bkz. chargeFund) */
  fund?: Fund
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
  /** Hangi hesaba yatırıldı; boşsa işletme */
  fund?: Fund
  /** Banka ekstresinden aktarıldıysa satırın parmak izi (aynı satır iki kez aktarılmasın) */
  bankRef?: string
}

export interface Expense {
  id: string
  buildingId: string
  date: string
  category: string
  description: string
  supplier: string
  amount: number
  /** Hangi hesaptan ödendi; boşsa kategoriden çıkarılır (bkz. expenseFund) */
  fund?: Fund
}

export interface Announcement {
  id: string
  /** null => tüm binalar */
  buildingId: string | null
  /** buildingId null ise: bu firmanın tüm binaları. İkisi de boşsa platformdaki tüm binalar. */
  firmId?: string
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
  firms: Firm[]
  users: User[]
}

export type Collection = keyof State
