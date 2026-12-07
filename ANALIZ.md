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
- Kimlik doğrulama sunucuya taşınır (şifre hash, oturum). Roller demoda hazır: süper admin, firma yöneticisi, bina yöneticisi, sakin. Eklenecek: denetçi (salt okuma), personel.
- Sakin portalı: kendi ekstresini görür, online öder, talep açar
- SMS entegrasyonu **şimdilik yok** (ücretli). Giriş telefon + şifreyle yapılır; SMS ileride yalnızca bildirim için ve isteğe bağlı eklenebilir.

### Faz 3 — Ödeme ve banka
- Sanal POS ile online aidat ödeme (iyzico/PayTR)
- [x] Banka ekstresi (CSV/TXT, Excel'den kopyala-yapıştır) içe aktarma ve açıklamadan daireyle otomatik eşleştirme (demoda)
- Bankaya doğrudan bağlanıp hareketleri otomatik çekme (backend gerekir), MT940 ve .xlsx desteği

### Faz 4 — Fark yaratanlar
- İşletme projesi, bütçe ve gerçekleşen karşılaştırması
- Sayaç okuma ve paylaştırma (sıcak su, ısınma)
- Personel ve görev takibi, demirbaş, rezervasyon
- Genel kurul, oylama, karar defteri, belge arşivi
- İcra ve hukuki takip süreci
- Mobil uygulama (React Native)


## 5. Aralık 2026 güncellemesi: yapılanlar

- **4 kullanıcı tipi:** süper admin (VIP, tüm firmalar), firma yöneticisi (bina ve bina yöneticisi ekler), bina yöneticisi (yalnızca atandığı binalar), bina üyesi (sakin ekranı). Her firma yalnızca kendi verisini görür.
- **Giriş:** panelde ve sakin ekranında telefon numarası + şifre. SMS yok. Sakin şifresi yönetimce verilir (tek tek ya da toplu), sakin kendisi değiştirebilir.
- **Banka hareketleri:** ekstre yüklenir; daire no, kişi adı ve tutar ile eşleştirilir; yönetici onaylar; aynı satır iki kez kaydedilmez.
- **İşletme / demirbaş ayrımı (KMK md. 20, 22):** iki ayrı hesap ve kasa. İşletme borcu oturana (kiracı), demirbaş borcu kat malikine yazılır. Bahçe duvarı gibi harcamalar demirbaş hesabından, temizlik gibi giderler işletme hesabından ödenir. Demirbaş için ayrı IBAN tanımlanabilir.

## 6. Rakip taraması (Aralık 2026, 18 ürün)

Taranan ürünler: Apsiyon, Yönetimcell, Biyos, Kendin Yönet, Konsiyon, Şeffaf Yönetim, Bulut Yönetim, ApartSoft, Odyosi, Net Yönetim, Alomaliye, Blok Görevlisi, APPartman Mobil, VT Site Yönetim, Site Plus Smart, Tamindir'deki "Site ve Apartman Yönetim Programı", Hursoft, Buildium, BuildingLink.

> Bilgiler ürün siteleri ve App Store açıklamalarından alındı, doğrulanmadı. apsiyon.com bot erişimini engelliyor. Yönetişim, ApartmanCepte, Kolay Aidat, Aidatım gibi bazı ürünlerin sayfasına ulaşılamadı.

**Öne çıkan gözlemler:**
- Rakiplerin çoğu giriş yöntemini yazmıyor. Yazanlarda yönetimin verdiği şifre ya da telefonla giriş yaygın (Yönetimcell, Kendin Yönet, Bulut). SMS'siz giriş kararımız piyasayla uyumlu.
- Banka entegrasyonu neredeyse herkeste var. Büyük oyuncular (Biyos, Konsiyon, Kendin Yönet, Apsiyon, Yönetimcell) bankaya doğrudan bağlanıyor. Dosyadan aktarma açıkça yalnızca birkaç üründe geçiyor. Bizim CSV yöntemimiz backend gelene kadar makul bir ara çözüm.
- Malik/kiracı borç ayrımı tam olarak Konsiyon, Biyos ve Tamindir'deki programda var. Diğerlerinde kısmen ya da hiç yok. Bizim KMK'ya dayalı işletme/demirbaş ayrımımız bir fark yaratma fırsatı.

**Bizde olmayanlar (kaç rakipte görüldüğüne göre sıralı):**

| # | Özellik | Yaklaşık rakip | Demoda yapılabilir mi |
|---|---|---|---|
| 1 | Online kartla aidat ödeme (sanal POS, taksit) | 12 | Sahte ödeme ekranıyla evet. Gerçeği için iyzico/PayTR ve backend gerekir |
| 2 | Sayaç okuma, ısınma payı, tüketime göre dağıtım | 7 | Evet: ilk/son endeks, tüketim oranında tahakkuk |
| 3 | Anket ve oylama (arsa payı ağırlıklı) | 7 | Evet |
| 4 | Personel, iş emri, periyodik bakım takvimi | 7 | Evet: talebe personel/termin, bakım hatırlatması |
| 5 | Mesajlaşma, site panosu, ilanlar | 7 | Kısmen: talep altına yazışma |
| 6 | İşletme projesi, bütçe-gerçekleşen, mizan, işletme defteri | 6 | Evet |
| 7 | Toplu SMS/e-posta ve şablonlar | 6 | Kısmen: şablon + mailto. SMS ücretli olduğu için ertelendi |
| 8 | PDF ekstre ve rapor | 5 | Evet: yazdırma CSS'i |
| 9 | Ziyaretçi, kargo, kapı giriş kaydı (güvenlik rolü) | 5 | Evet |
| 10 | Araç/plaka listesi | 5 | Kısmen (plaka tanıma donanım ister) |
| 11 | Binaya açık web sayfası | 5 | Evet |
| 12 | İcra/hukuki takip, ihtarname, "borcu yoktur" yazısı | 4 | Evet |
| 13 | Denetçi, muhasebeci, yönetim kurulu (salt okuma) rolleri | 4 | Evet: rol matrisine eklenir |
| 14 | Doküman arşivi, karar defteri | 4 | Kısmen (localStorage sınırı) |
| 15 | Excel'den daire/sakin/açılış bakiyesi aktarımı | 4 | Evet: banka aktarıcısının altyapısıyla |
| 16 | Sakin değişimi geçmişi, devreden borç | 3 | Evet |
| 17 | Malikin kiracısının ödemelerini ayrıntılı görmesi | 3 | Kısmen yapıldı (borç durumu görünüyor); ayrıntılı sekme eklenebilir |
| 18 | Kasalar arası virman | 3 | Evet: işletme ↔ demirbaş transfer kaydı |
| 19 | Ortak alan rezervasyonu | 3 | Evet |
| 20 | Taksitli borç yapılandırma | 2 | Evet |
| 21 | Yapay zekâ asistanı, fatura okuma | 2 | Hayır (API gerekir) |

**Önerilen sıradaki adımlar:** anket/oylama, bütçe-gerçekleşen, Excel'den daire/sakin aktarımı, denetçi rolü, kasalar arası virman, PDF ekstre. Online ödeme ve banka bağlantısı backend ile birlikte (Faz 2-3).

Kaynaklar: yonetimcell.com, biyos.net, kendinyonet.com, konsiyon.com, seffafyonetim.com, bulutyonetim.com, alomaliye.com, ilgili App Store sayfaları, buildium.com, buildinglink.io. KMK md. 22 yorumu: ayboga.av.tr, kulacoglu.av.tr.
