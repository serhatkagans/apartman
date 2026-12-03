/**
 * DEMO GİRİŞ BİLGİLERİ
 *
 * Bu değerler yalnızca prototip/demo içindir ve tarayıcıya gömülüdür; GERÇEK GÜVENLİK SAĞLAMAZ.
 * Backend eklendiğinde yönetici girişi sunucuda (hash'lenmiş şifre + oturum/JWT),
 * sakin girişi ise SMS doğrulama kodu (OTP) ile yapılmalı ve bu dosya kaldırılmalıdır.
 */

export const DEMO_ADMINS = [{ username: 'yonetici', password: 'Yonet2026!', name: 'Firma Yöneticisi' }]

/** Demo verisinde Güneş Apartmanı, Daire 1'in kat maliki bu numarayla kayıtlıdır */
export const DEMO_RESIDENT = {
  buildingName: 'Güneş Apartmanı',
  unitNo: '1',
  name: 'Demo Sakin',
  phone: '05550000001',
}
