/**
 * DEMO GİRİŞ BİLGİLERİ
 *
 * Bu değerler yalnızca prototip/demo içindir ve tarayıcıya gömülüdür; GERÇEK GÜVENLİK SAĞLAMAZ.
 * Backend eklendiğinde şifreler sunucuda hash'lenerek tutulmalı, oturum sunucuda (JWT/cookie)
 * yönetilmeli ve bu dosya kaldırılmalıdır.
 */
import type { Firm, User } from '../types'

/** Sabit kimlikler: "Demo verisini yükle" sonrasında açık oturum kapanmasın */
export const DEMO_FIRMS: Firm[] = [
  { id: 'firma-demo', name: 'YönetPro Demo Yönetim', phone: '02120000000', createdAt: '2026-01-01' },
  { id: 'firma-ege', name: 'Ege Site Yönetimi', phone: '02320000000', createdAt: '2026-01-01' },
]

/** Bina yöneticisi kullanıcısı bu binaya atanır (seed sırasında kimliği bulunur) */
export const DEMO_BINA_BUILDING = 'Güneş Apartmanı'

export const DEMO_USERS: User[] = [
  { id: 'u-admin', name: 'Platform Yöneticisi', phone: '05000000001', password: 'Admin2026!', role: 'superadmin', firmId: null, buildingIds: [], active: true, createdAt: '2026-01-01' },
  { id: 'u-firma', name: 'Firma Yöneticisi', phone: '05000000002', password: 'Yonet2026!', role: 'firma', firmId: 'firma-demo', buildingIds: [], active: true, createdAt: '2026-01-01' },
  { id: 'u-bina', name: 'Ahmet Yılmaz', phone: '05321112233', password: 'Gunes2026!', role: 'bina', firmId: 'firma-demo', buildingIds: [], active: true, createdAt: '2026-01-01' },
  { id: 'u-ege', name: 'Ege Firma Yöneticisi', phone: '05000000003', password: 'Ege2026!', role: 'firma', firmId: 'firma-ege', buildingIds: [], active: true, createdAt: '2026-01-01' },
]

/** Demo verisindeki tüm sakinlerin (kat maliki ve kiracı) başlangıç şifresi */
export const DEMO_RESIDENT_PASSWORD = '1234'

/** Demo verisinde Güneş Apartmanı, Daire 1'in kat maliki bu numarayla kayıtlıdır */
export const DEMO_RESIDENT = {
  buildingName: 'Güneş Apartmanı',
  unitNo: '1',
  name: 'Demo Sakin',
  phone: '05550000001',
}
