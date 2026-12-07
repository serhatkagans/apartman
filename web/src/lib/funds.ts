import type { Charge, ChargeType, Expense, Fund, Payment, Person, Unit } from '../types'

/**
 * İşletme ve demirbaş hesaplarının ayrımı (634 sayılı Kat Mülkiyeti Kanunu):
 * - md. 20: Kat malikleri ortak giderlere (işletme + koruma, onarım, iyileştirme) katılmak zorundadır.
 * - md. 22: Kiracı, yönetici, kapıcı, kaloriferci, bekçi, bahçıvan ücretleri ve yakıt gibi
 *   işletme giderlerinden kat maliki ile birlikte sorumludur. Yapıya kalıcı değer katan
 *   harcamalardan (demirbaş, esaslı onarım, iyileştirme) ise sorumlu değildir.
 * Bu yüzden iki hesap ayrı tutulur: işletme borcu oturana, demirbaş borcu kat malikine yazılır.
 */
export const FUNDS: Record<Fund, string> = {
  isletme: 'İşletme',
  demirbas: 'Demirbaş',
}

export const FUND_HINTS: Record<Fund, string> = {
  isletme: 'Temizlik, kapıcı, ortak elektrik/su, asansör bakımı, yakıt. Oturan öder (kiracı varsa kiracı).',
  demirbas: 'Bahçe duvarı, çatı, mantolama, asansör yenileme, demirbaş alımı. Her zaman kat maliki öder.',
}

export const FUND_LIST: Fund[] = ['isletme', 'demirbas']

/** Kalıcı değer katan harcama kategorileri: varsayılan olarak demirbaş hesabından ödenir */
export const DEMIRBAS_CATEGORIES = ['Demirbaş Alımı', 'Yapı Onarım / İyileştirme']

export const defaultFundForCategory = (category: string): Fund => (DEMIRBAS_CATEGORIES.includes(category) ? 'demirbas' : 'isletme')

export const defaultFundForChargeType = (type: ChargeType): Fund => (type === 'demirbas' || type === 'ekstra' ? 'demirbas' : 'isletme')

export const chargeFund = (c: Pick<Charge, 'fund' | 'type'>): Fund => c.fund ?? (c.type === 'demirbas' ? 'demirbas' : 'isletme')

export const paymentFund = (p: Pick<Payment, 'fund'>): Fund => p.fund ?? 'isletme'

export const expenseFund = (e: Pick<Expense, 'fund' | 'category'>): Fund => e.fund ?? defaultFundForCategory(e.category)

/** O hesabın borcundan sorumlu kişi: demirbaşta kat maliki, işletmede aidatı ödeyen */
export function responsibleFor(u: Unit, fund: Fund): Person {
  if (fund === 'demirbas') return u.owner
  return u.payer === 'kiraci' && u.tenant ? u.tenant : u.owner
}

/** Sakinin görmesi/ödemesi gereken hesaplar */
export function fundsForRole(u: Unit, role: 'malik' | 'kiraci'): Fund[] {
  if (role === 'kiraci') return ['isletme']
  // Kiracı aidatı ödüyorsa malik yalnızca demirbaştan sorumlu
  return u.payer === 'kiraci' && u.tenant ? ['demirbas'] : ['isletme', 'demirbas']
}
