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
| Yönetici paneli | `http://localhost:5173/#/panel` | Kullanıcı adı + şifre |
| Sakin ekranı | `http://localhost:5173/#/sakin` | Yönetimde kayıtlı telefon numarası |

Demo giriş bilgileri `src/config/demoAccounts.ts` dosyasındadır:
- **Yönetici:** `DEMO_ADMINS` listesindeki kullanıcı adı ve şifre.
- **Sakin:** `DEMO_RESIDENT.phone` numarası (Güneş Apartmanı, Daire 1). Diğer dairelerde, yönetici panelinde o dairenin kat maliki veya kiracısı için kayıtlı telefon numarası kullanılır. Numara birden fazla daireye kayıtlıysa giriş sırasında daire seçilir.

> Bu girişler yalnızca demo içindir ve tarayıcıda çalışır, gerçek bir güvenlik sağlamaz.
> Canlıya çıkmadan önce yönetici girişi sunucuya (şifrelenmiş parola ve oturum), sakin girişi ise SMS doğrulama koduna taşınmalıdır.

İlk açılışta 3 binalık demo verisi yüklenir. Paneldeki **Ayarlar** sayfasından "Demo verisini yükle" ve "Tüm verileri temizle" ile veriyi sıfırlayabilirsiniz.
Veriler şimdilik tarayıcıda (localStorage) tutuluyor. Backend Faz 2'de eklenecek.

## Hesaplama kuralları
- **Aidat yöntemi bina bazındadır:** her daireye sabit tutar ya da toplamın arsa payına göre dağıtımı. Dağıtımda kuruş kaybı olmaz; dairelerin toplamı her zaman dağıtılan tutara eşittir.
- **Ek ödeme:** çatı onarımı gibi kalemler tüm binaya (sabit, eşit ya da arsa payına göre) veya tek bir daireye borç olarak işlenir.
- **Ödemeler** vadesi en eski ana borçtan başlayarak kapatılır (FIFO); artan kısım işlemiş gecikme tazminatına, o da bittiyse avansa sayılır.
- **Gecikme tazminatı** (KMK md. 20, varsayılan aylık %5) vade gününden ödeme gününe kadar işler ve ödenene kadar borç olarak kalır. Yöntem bina ayarından seçilir: *gün esası* (varsayılan, aylık oran / 30 × gün) ya da *yalnızca tamamlanan aylar*.
- **Tahsilat oranı** yalnızca vadesi gelmiş tahakkuklar üzerinden hesaplanır.

## Klasör yapısı
- `src/types.ts`: veri modeli (Bina, Daire, Tahakkuk, Tahsilat, Gider, Duyuru, Talep)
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
Yönetici: `yonetici` / `Yonet2026!`

Sakin girişi: aşağıdaki telefon numarası. Demo verisi sabit bir başlangıç değeriyle üretildiği için bu numaralar her tarayıcıda aynıdır. "Tüm verileri temizle" kullanılırsa geçersiz olurlar; "Demo verisini yükle" ile geri gelirler.

| Bina | Daire | Giriş telefonu | Kim | Durum |
|---|---|---|---|---|
| Güneş Apartmanı | Daire 1 | 05550000001 | Kat maliki | Borcu yok |
| Güneş Apartmanı | Daire 4 | 05305372887 | Kiracı | Borçlu |
| Güneş Apartmanı | Daire 4 | 05338293947 | Kat maliki | Borçlu |
| Yeşilvadi Sitesi | A Blok - 4 | 05353913252 | Kat maliki | Borcu yok |
| Yeşilvadi Sitesi | A Blok - 1 | 05307631541 | Kiracı | Borcu yok |
| Yeşilvadi Sitesi | A Blok - 2 | 05375440360 | Kat maliki | Borçlu |
| Deniz Residence | Daire 3 | 05338976662 | Kat maliki | Borcu yok |
| Deniz Residence | Daire 1 | 05407209893 | Kiracı | Borcu yok |
| Deniz Residence | Daire 2 | 05306877879 | Kat maliki | Borçlu |
