# Site / Apartman Yönetim Sistemi — Pazar Analizi ve Yol Haritası

## 1. İncelenen ürünler

| Ürün | Öne çıkanlar |
|---|---|
| **Biyos** | Ücretsiz başlangıç paketi. Aidatı arsa payına, eşit ya da sayaca göre dağıtıyor. Otomatik gecikme tazminatı, işletme projesi, sayaç okuma ve paylaştırma, bordro/SGK, banka entegrasyonu, taksitli kartla ödeme, anket, arıza/talep akışı. |
| **Yönetimcell** | 600+ yönetim firması kullanıyor (firma ölçeği). Ayrı uygulamaları var: yönetici, sakin, iş takip (personel), **denetçi girişi**, **güvenlik/ziyaretçi kaydı**. Tüm bankalarla entegre, 12 taksit. |
| **Blok Görevlisi** | Mobil öncelikli. 13 banka ile havaleleri daireyle eşleştiriyor. **Ev sahibi ve kiracı borcunu ayrı tutuyor.** Daire ekstresi, WhatsApp duyurusu, demirbaş, misafir kaydı, ortak alan rezervasyonu. |
| **Yönetişim** | Çok rollü giriş: yönetici, **kurul üyesi**, personel, malik/sakin. Profesyonel yönetim firmalarına **portföy raporları**, onay akışları, veri taşıma desteği. |
| **Şeffaf Yönetim** | Sanal POS (ertesi iş günü ödeme), bankadan toplu hareket aktarma, siteye özel web sayfası, düşük fiyat. |
| **Kozmos (blog)** | Bu sayfa somut bir karşılaştırma değil, genel kriter listesi: genel kurul, oylama, belge arşivi, dijital imza, Excel/PDF rapor. |
| Apsiyon, Bulut Yönetim | Sayfaları okunamadı (403 / JavaScript ile yükleniyor). |

> Not: Bu bilgiler firmaların kendi tanıtım sayfalarından alındı, doğrulanmadı.

## 2. Özellik matrisi

**Herkeste olan (olmazsa olmaz):**
- Aidat tahakkuku ve borç takibi, gecikme tazminatı (KMK md. 20: aylık %5)
- Tahsilat (nakit, havale, kart) ve daire ekstresi
- Gelir-gider, kasa ve banka raporları
- Duyuru (SMS, e-posta, uygulama bildirimi, WhatsApp)
- Sakin girişi ya da mobil uygulama
- Online ödeme ve banka entegrasyonu (havale eşleştirme)

**Fark yaratanlar:**
- Çok binalı **firma portföy paneli** (Yönetişim, Yönetimcell)
- Malik ve kiracı borcunu ayırma (Blok Görevlisi)
- Sayaç okuma ve paylaştırma, bordro/SGK (Biyos)
- Personel iş takibi, denetçi rolü, güvenlik/ziyaretçi kaydı (Yönetimcell)
- Demirbaş, ortak alan rezervasyonu (Blok Görevlisi)
- Anket ve oylama, genel kurul, karar defteri, belge arşivi

**Hiçbirinde net görünmeyen fırsatlar:** icra/hukuki takip süreci, işletme projesi ve bütçe-gerçekleşen karşılaştırması, karar defteri.

## 3. Bizim hedefimiz: çok binalı yönetim firması

Bizim kullanıcımız bir **yönetim firması**. Bu firma çok sayıda bina ve siteyi tek panelden yönetir.

**Veri modeli:** Firma → Bina/Site → Blok → Daire → (Malik, Kiracı)
Bunlara bağlı kayıtlar: Tahakkuk, Tahsilat, Gider, Duyuru, Talep

## 4. Yol haritası

### Faz 1 — MVP (bu depoda başlatıldı)
- [x] Firma paneli: binaların toplam borcu, tahsilat oranı, bu ayın tahakkuku ve tahsilatı
- [x] Bina ve site yönetimi (blok, daire, arsa payı, malik ve kiracı)
- [x] Toplu aidat tahakkuku: daire başı sabit tutar, toplamı eşit bölme ya da arsa payına göre dağıtma
- [x] Tahsilat girişi; ödemeler en eski borçtan başlayarak kapatılır (FIFO)
- [x] Gecikme tazminatı hesabı (oran bina bazında ayarlanır)
- [x] Daire ekstresi (yürüyen bakiye)
- [x] Borçlu listesi ve WhatsApp ile hatırlatma linki
- [x] Gider girişi, bina kasa özeti (aylık gelir-gider)
- [x] Duyurular, arıza/talep takibi
- [ ] Excel/PDF dışa aktarma

### Faz 2 — Backend ve çok kullanıcı
- Backend: Node (NestJS/Express) + PostgreSQL. Her firmanın verisi ayrı tutulur (multi-tenant).
- Kimlik doğrulama ve roller: firma yöneticisi, bina yöneticisi, denetçi, personel, malik, kiracı
- Sakin portalı: kendi ekstresini görür, online öder, talep açar
- SMS ve e-posta entegrasyonu (Netgsm/İleti Merkezi vb.)

### Faz 3 — Ödeme ve banka
- Sanal POS ile online aidat ödeme (iyzico/PayTR)
- Banka hesap hareketlerini çekme ve açıklamadan daireyle otomatik eşleştirme
- Banka ekstresi (Excel/MT940) içe aktarma

### Faz 4 — Fark yaratanlar
- İşletme projesi, bütçe ve gerçekleşen karşılaştırması
- Sayaç okuma ve paylaştırma (sıcak su, ısınma)
- Personel ve görev takibi, demirbaş, rezervasyon
- Genel kurul, oylama, karar defteri, belge arşivi
- İcra ve hukuki takip süreci
- Mobil uygulama (React Native)
