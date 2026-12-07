# YönetPro — Site & Apartman Yönetim Paneli (React)

Çok binalı yönetim firmaları için aidat ve bina takip paneli. Pazar analizi ve yol haritası: `../ANALIZ.md`.

## Çalıştırma
```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # üretim derlemesi (dist/)
```

## Ekranlar ve giriş

| Ekran | Adres | Giriş |
|---|---|---|
| Tanıtım sitesi | `http://localhost:5173/` | Yok |
| Yönetici paneli | `http://localhost:5173/#/panel` | Telefon numarası + şifre |
| Sakin ekranı | `http://localhost:5173/#/sakin` | Yönetimde kayıtlı telefon numarası + şifre |

**Girişte SMS kullanılmaz.** Her iki ekrana da telefon numarası ve şifreyle girilir. Demo giriş bilgileri `src/config/demoAccounts.ts` dosyasındadır.

### Kullanıcı tipleri
| Tip | Nerede | Ne yapar |
|---|---|---|
| Süper Admin (VIP) | Panel | Tüm firmaları, binaları ve kullanıcıları görür. Firma ekler. Menüden firma seçip o firmanın gözüyle bakabilir. |
| Firma Yöneticisi | Panel | Kendi firmasında bina ekler/siler, bina yöneticisi tanımlar, daire ve sakinleri yönetir. Başka firmanın verisini görmez. |
| Bina Yöneticisi | Panel | Yalnızca atandığı binaları yönetir. Bina ekleyemez/silemez, kullanıcı tanımlayamaz. |
| Bina üyesi (kat maliki / kiracı) | Sakin ekranı | Kendi borcunu, bina finansını, duyuruları görür; talep açar; şifresini değiştirir. |

Sakin şifreleri yönetim tarafından verilir: daire sayfasında **Şifre oluştur** (WhatsApp ile gönderilebilir) ya da **Kullanıcılar → Şifresizlere şifre oluştur** (toplu, Excel listesi iner).
Eski sürümden kalan tarayıcı verisinde sakinlerin şifresi yoktur; bu yöntemlerden biriyle şifre verilmeli ya da "Demo verisini yükle" kullanılmalıdır.

> Bu girişler yalnızca demo içindir ve tarayıcıda çalışır, gerçek bir güvenlik sağlamaz.
> Canlıya çıkmadan önce şifreler sunucuda hash'lenerek tutulmalı ve oturum sunucuda yönetilmelidir.

İlk açılışta 3 binalık demo verisi yüklenir. Paneldeki **Ayarlar** sayfasından "Demo verisini yükle" ve "Tüm verileri temizle" ile veriyi sıfırlayabilirsiniz.
Veriler şimdilik tarayıcıda (localStorage) tutuluyor. Backend Faz 2'de eklenecek.

## Hesaplama kuralları
- **Aidat yöntemi bina bazındadır:** her daireye sabit tutar ya da toplamın arsa payına göre dağıtımı. Dağıtımda kuruş kaybı olmaz; dairelerin toplamı her zaman dağıtılan tutara eşittir.
- **Ek ödeme:** çatı onarımı gibi kalemler tüm binaya (sabit, eşit ya da arsa payına göre) veya tek bir daireye borç olarak işlenir.
- **Ödemeler** vadesi en eski ana borçtan başlayarak kapatılır (FIFO); artan kısım işlemiş gecikme tazminatına, o da bittiyse avansa sayılır.
- **Gecikme tazminatı** (KMK md. 20, varsayılan aylık %5) vade gününden ödeme gününe kadar işler ve ödenene kadar borç olarak kalır. Yöntem bina ayarından seçilir: *gün esası* (varsayılan, aylık oran / 30 × gün) ya da *yalnızca tamamlanan aylar*.
- **Tahsilat oranı** yalnızca vadesi gelmiş tahakkuklar üzerinden hesaplanır.
- **İşletme ve demirbaş hesapları ayrıdır** (KMK md. 20, 22):
  - *İşletme:* temizlik, kapıcı, ortak elektrik/su, asansör bakımı, yakıt. Borç oturana yazılır: kiracı varsa ve aidatı o ödüyorsa kiracıya.
  - *Demirbaş:* bahçe duvarı, çatı, mantolama, asansör yenileme, demirbaş alımı. Borç her zaman kat malikine yazılır, kiracıya yansıtılmaz.
  - Her tahakkuk, tahsilat ve gider bir hesaba aittir. FIFO ve gecikme tazminatı her hesapta ayrı işler; bir hesabın avansı diğerinin borcunu kapatmaz. İki hesabın kasası da ayrı raporlanır.
  - Binada demirbaş için ayrı IBAN tanımlanabilir. Kiracı yalnızca işletme borcunu görür. Aidatı kiracısı ödeyen malik demirbaş borcunu görür, kiracının aidat durumunu da bilgi olarak izler.
- **Banka hareketleri:** bina hesabının ekstresi (CSV/TXT ya da Excel'den kopyala-yapıştır) yüklenir. Gelen her ödemede açıklamadaki blok/daire no ve kişi adı aranır; tutar borca eşitse eşleşme güçlenir. Yönetici kontrol edip onaylar. Daha önce aktarılmış satırlar tekrar kaydedilmez.

## Klasör yapısı
- `src/types.ts`: veri modeli (Firma, Kullanıcı, Bina, Daire, Tahakkuk, Tahsilat, Gider, Duyuru, Talep)
- `src/auth/auth.tsx`: roller, yetki matrisi, kullanıcının görebileceği veriyi süzme (`scopeState`)
- `src/lib/funds.ts`: işletme/demirbaş ayrımı · `src/lib/bank.ts`: ekstre okuma ve daire eşleştirme
- `src/lib/finance.ts`: bakiye, ödemelerin en eski borçtan kapatılması (FIFO), gecikme tazminatı, aidat dağıtımı (sabit, eşit, arsa payı)
- `src/store/`: veri katmanı (useStore) ve demo verisi
- `src/components/`: arayüz parçaları ve formlar
- `src/pages/`: Genel Bakış, Binalar, Bina detayı, Daire ekstresi, Borçlular, Tahsilatlar, Giderler, Duyurular, Talepler, Ayarlar, Tahsilat makbuzu
- `src/resident/`: sakin ekranı, `src/landing/`: tanıtım sitesi

## Yayın
Canlı adres: https://aiotechs.cloud/apartman/

```powershell
.\deploy\yayinla.ps1
```
Betik siteyi derler ve `ssh genctek` üzerinden sunucudaki `public_html/apartman` klasörüne kopyalar.
Bir önceki sürüm `public_html/apartman.onceki` klasöründe saklanır. Geri dönmek için bu iki klasörün adlarını sunucuda yer değiştirin.

## Demo hesaplar (canlıda ve yerelde aynı)
| Rol | Telefon | Şifre | Gördüğü |
|---|---|---|---|
| Süper Admin (VIP) | 05000000001 | `Admin2026!` | 2 firma, 4 bina |
| Firma Yöneticisi | 05000000002 | `Yonet2026!` | YönetPro Demo Yönetim: Güneş, Yeşilvadi, Deniz |
| Bina Yöneticisi | 05321112233 | `Gunes2026!` | Yalnızca Güneş Apartmanı |
| Firma Yöneticisi (2. firma) | 05000000003 | `Ege2026!` | Ege Site Yönetimi: Zeytin Apartmanı |

Sakin girişi: aşağıdaki telefon numaraları, demo verisindeki tüm sakinler için şifre `1234`. Demo verisi sabit bir başlangıç değeriyle üretildiği için bu numaralar her tarayıcıda aynıdır. "Tüm verileri temizle" kullanılırsa geçersiz olurlar; "Demo verisini yükle" ile geri gelirler.

| Bina | Daire | Giriş telefonu | Kim | Gördüğü hesap |
|---|---|---|---|---|
| Güneş Apartmanı | Daire 1 | 05550000001 | Kat maliki | İşletme + demirbaş |
| Güneş Apartmanı | Daire 4 | 05305372887 | Kiracı | İşletme (aidat) |
| Güneş Apartmanı | Daire 4 | 05338293947 | Kat maliki | Demirbaş (+ kiracının aidat durumu) |
| Yeşilvadi Sitesi | A Blok - 1 | 05453553315 | Kiracı | İşletme (aidat) |
| Yeşilvadi Sitesi | A Blok - 1 | 05352201053 | Kat maliki | Demirbaş (+ kiracının aidat durumu) |
| Yeşilvadi Sitesi | A Blok - 2 | 05408741304 | Kat maliki | İşletme + demirbaş |
| Yeşilvadi Sitesi | A Blok - 4 | 05495618963 | Kat maliki | İşletme + demirbaş |
| Deniz Residence | Daire 1 | 05407209893 | Kiracı | İşletme (aidat) |
| Deniz Residence | Daire 1 | 05442061535 | Kat maliki | Demirbaş (+ kiracının aidat durumu) |
| Deniz Residence | Daire 2 | 05306877879 | Kat maliki | İşletme + demirbaş |
| Deniz Residence | Daire 3 | 05338976662 | Kat maliki | İşletme + demirbaş |
| Zeytin Apartmanı | Daire 1 | 05428281256 | Kat maliki | İşletme + demirbaş |

Borç durumu bugünün tarihine göre değişir (vade günleri geçtikçe daireler borçlu görünür).