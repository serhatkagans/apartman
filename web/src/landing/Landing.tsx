import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { IncomeExpenseChart, Legend } from '../components/charts'
import { addMonths, currentPeriod } from '../lib/format'
import type { MonthRow } from '../lib/report'
import './landing.css'

/* ---------- küçük SVG ikon seti ---------- */
const I = {
  building: <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20M8 7h4M8 11h4M8 15h4" />,
  wallet: <path d="M3 7a2 2 0 0 1 2-2h13v4M3 7v10a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2Zm13 7h.01" />,
  layers: <path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5" />,
  alert: <path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />,
  chart: <path d="M3 3v18h18M7 15l4-4 3 3 5-6" />,
  file: <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Zm0 0v6h6M8 13h8M8 17h5" />,
  megaphone: <path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Zm13-3a5 5 0 0 1 0 8m3-11a9 9 0 0 1 0 14" />,
  wrench: <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4 2.6-2.6Z" />,
  check: <path d="M20 6 9 17l-5-5" />,
  phone: <path d="M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm4 16h.01" />,
  card: <path d="M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7Zm0 3h20M6 15h4" />,
  bank: <path d="M3 21h18M5 21V10m4 11V10m6 11V10m4 11V10M2 10l10-6 10 6H2Z" />,
  message: <path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12Z" />,
  users: <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />,
  home: <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V10Z" />,
  briefcase: <path d="M10 6V4a2 2 0 0 1 2-2h0a2 2 0 0 1 2 2v2M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8Zm0 5h18" />,
}

function Icon({ name, size = 22 }: { name: keyof typeof I; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {I[name]}
    </svg>
  )
}

const YEAR = new Date().getFullYear()

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

/* ---------- içerik ---------- */

const BENTO_SMALL: { icon: keyof typeof I; title: string; text: string }[] = [
  { icon: 'layers', title: 'Çoklu bina yönetimi', text: 'Yönettiğiniz tüm apartman, site ve rezidanslar tek hesapta. Her binanın aidatı, kasası ve borçluları ayrı tutulur.' },
  { icon: 'message', title: 'Borçlu takibi ve hatırlatma', text: 'Tüm binalardaki borçlular tek listede. Tek tıkla hazır WhatsApp hatırlatma mesajı.' },
  { icon: 'file', title: 'Ekstre ve makbuz', text: 'Her dairenin borç-alacak hareketleri tek sayfada. Her tahsilat için yazdırılabilir makbuz.' },
  { icon: 'chart', title: 'Gelir-gider ve kasa', text: 'Tahsilat ve giderleri kategorilere göre kaydedin; aylık kasa özeti ve devreden bakiye kendiliğinden çıkar.' },
  { icon: 'wrench', title: 'Arıza ve talep takibi', text: 'Sakin taleplerini kaydedin, önceliklendirin, “açık / işlemde / kapandı” olarak izleyin.' },
]

const STEPS = [
  ['Binanızı ekleyin', 'Bina ya da site bilgilerini, bloklarını ve daire sayısını girin. Daireler otomatik oluşur.'],
  ['Sakinleri tanımlayın', 'Kat maliki ve kiracı bilgilerini, arsa paylarını ve aidatı kimin ödediğini kaydedin.'],
  ['Aidatı tahakkuk edin', 'Ayın aidatını tek tıkla tüm dairelere işleyin. Önizlemede her dairenin tutarını görün.'],
  ['Tahsilatı takip edin', 'Ödemeleri girin; sistem en eski borçtan kapatır, borçluları ve gecikmeyi hesaplar.'],
]

const AUDIENCE: { icon: keyof typeof I; title: string; text: string; items: string[] }[] = [
  {
    icon: 'briefcase',
    title: 'Profesyonel yönetim firmaları',
    text: 'Onlarca binayı tek panelden yönetin.',
    items: ['Portföy genel bakışı', 'Bina bazında tahsilat oranı', 'Tüm binalarda borçlu listesi'],
  },
  {
    icon: 'building',
    title: 'Site yönetimleri',
    text: 'Çok bloklu sitelerde arsa payına göre aidat.',
    items: ['Blok ve daire yapısı', 'Personel ve güvenlik giderleri', 'Genel kurul duyuruları'],
  },
  {
    icon: 'home',
    title: 'Apartman yöneticileri',
    text: 'Defter ve Excel karmaşasına son.',
    items: ['Kolay aidat takibi', 'Şeffaf daire ekstresi', 'Sakinlere anlık duyuru'],
  },
]

const ROADMAP: { icon: keyof typeof I; title: string; text: string }[] = [
  { icon: 'card', title: 'Online aidat ödeme', text: 'Kredi kartıyla ödeme, tahsilat otomatik işlenir.' },
  { icon: 'bank', title: 'Banka entegrasyonu', text: 'Havaleler açıklamadan daireyle eşleştirilir.' },
  { icon: 'message', title: 'WhatsApp ve uygulama bildirimi', text: 'Duyuru ve borç hatırlatmaları sakinin telefonuna gider.' },
  { icon: 'users', title: 'Rol bazlı erişim', text: 'Firma, bina yöneticisi, denetçi için ayrı yetki.' },
]

const PLANS = [
  {
    name: 'Başlangıç',
    price: 'Ücretsiz',
    note: 'Tek apartman için',
    items: ['Tek bina', 'Aidat ve tahsilat takibi', 'Daire ekstresi', 'Borçlu listesi'],
    cta: 'Demo Talep Et',
  },
  {
    name: 'Profesyonel',
    price: 'Teklif alın',
    note: 'Site ve büyük apartmanlar',
    items: ['Sınırsız daire', 'Arsa payına göre dağıtım', 'Gelir-gider ve kasa raporları', 'Excel dışa aktarma', 'Duyuru ve talep yönetimi'],
    cta: 'Teklif İste',
    featured: true,
  },
  {
    name: 'Firma',
    price: 'Teklif alın',
    note: 'Profesyonel yönetim firmaları',
    items: ['Sınırsız bina', 'Portföy genel bakışı', 'Toplu borçlu takibi', 'Öncelikli destek', 'Veri taşıma desteği'],
    cta: 'Teklif İste',
  },
]

const FAQ = [
  ['Gecikme tazminatı nasıl hesaplanıyor?', 'Vadesi geçen aidat için Kat Mülkiyeti Kanunu 20. maddesindeki aylık %5 oranı esas alınır. Varsayılan olarak her gecikme günü için hesaplanır; isterseniz bina ayarından yalnızca tamamlanan aylar üzerinden hesaplatabilir ve oranı değiştirebilirsiniz. Geç ödenen borcun tazminatı ödeme gününe kadar işler ve ödenene kadar borç olarak kalır.'],
  ['Aidatı arsa payına göre dağıtabilir miyim?', 'Evet. Toplu tahakkukta üç yöntem var: her daireye sabit tutar, toplam tutarı eşit bölme veya toplam tutarı arsa payı oranında dağıtma.'],
  ['Kiracı ve ev sahibi ayrı tutulabiliyor mu?', 'Evet. Her dairede kat maliki ve kiracı ayrı kaydedilir, aidatı kimin ödeyeceğini seçersiniz. Hatırlatmalar ödeyen kişiye gider.'],
  ['Kısmi ödeme yapılırsa ne olur?', 'Ödemeler vadesi en eski ana borçtan başlayarak kapatılır, artan kısım işlemiş gecikme tazminatına sayılır. Kalan borç otomatik güncellenir; fazla ödeme avans olarak görünür.'],
  ['Birden fazla binayı aynı hesapta yönetebilir miyim?', 'Evet, sistem yönetim firmaları için tasarlandı. Sınırsız bina ekleyebilir, hepsini tek genel bakış ekranında izleyebilirsiniz.'],
  ['Verilerimi Excel’e aktarabilir miyim?', 'Borçlu listesi, tahsilatlar ve giderler tek tıkla Excel’de açılabilen dosya olarak indirilebilir.'],
]

/* Önizlemedeki örnek veriler: gerçek panel bileşenleriyle çizilir */
const PREVIEW_ROWS: MonthRow[] = (() => {
  const inc = [412, 438, 421, 455, 447, 468, 286]
  const exp = [318, 301, 342, 297, 310, 305, 122]
  const cur = currentPeriod()
  let bal = 640_000
  return inc.map((v, i) => {
    const income = v * 1000
    const expense = exp[i] * 1000
    bal += income - expense
    return { period: addMonths(cur, i - 6), income, expense, charged: income * 1.06, chargedDue: income * 1.06, balance: bal }
  })
})()

const PREVIEW_NAV: [keyof typeof I, string][] = [
  ['chart', 'Genel Bakış'],
  ['building', 'Binalar & Siteler'],
  ['alert', 'Borçlu Listesi'],
  ['wallet', 'Tahsilatlar'],
  ['file', 'Giderler'],
  ['megaphone', 'Duyurular'],
  ['wrench', 'Arıza & Talepler'],
]

/* ---------- parçalar ---------- */

function SectionHead({ eyebrow, title, sub, left }: { eyebrow?: string; title: string; sub?: string; left?: boolean }) {
  return (
    <div className={`lp-head ${left ? 'left' : ''}`}>
      {eyebrow && <span className="lp-eyebrow">{eyebrow}</span>}
      <h2>{title}</h2>
      {sub && <p>{sub}</p>}
    </div>
  )
}

/** Açılıştaki ürün önizlemesi: panelin gerçek stat, grafik ve liste bileşenleri, örnek veriyle. */
function ProductPreview() {
  return (
    <div className="pv">
      <div className="pv-bar" aria-hidden>
        <i /><i /><i />
        <span>yonetpro · Genel Bakış</span>
      </div>
      <div className="pv-body">
        <aside className="pv-side" aria-hidden>
          <div className="pv-brand"><span className="lp-logo">Y</span> YönetPro</div>
          {PREVIEW_NAV.map(([icon, label], i) => (
            <div key={label} className={`pv-nav ${i === 0 ? 'on' : ''}`}>
              <Icon name={icon} size={16} /> {label}
            </div>
          ))}
        </aside>
        <div className="pv-main">
          <div className="pv-stats">
            <div className="stat"><div className="stat-label">Yönetilen bina / daire</div><div className="stat-value">12 / 486</div></div>
            <div className="stat"><div className="stat-label">Bu ay tahsilat</div><div className="stat-value">₺286.000,00</div></div>
            <div className="stat"><div className="stat-label">Vadesi geçmiş alacak</div><div className="stat-value bad">₺96.240,00</div></div>
            <div className="stat"><div className="stat-label">Toplam kasa</div><div className="stat-value">₺1.572.000,00</div></div>
          </div>
          <div className="pv-grid">
            <div className="card">
              <div className="card-head">
                <h2>Portföy gelir ve gider</h2>
                <Legend items={[['Gelir (tahsilat)', 'var(--series-1)'], ['Gider', 'var(--series-2)']]} />
              </div>
              <IncomeExpenseChart rows={PREVIEW_ROWS} height={220} />
            </div>
            <div className="card pv-attn" aria-hidden>
              <div className="card-head"><h2>Dikkat gerektirenler</h2></div>
              <ul className="attn">
                {[
                  ['Deniz Residence · Daire 15', 'en eski vade 05.06', '₺21.140,00'],
                  ['Yeşilvadi Sitesi · B Blok - 4', 'en eski vade 15.07', '₺19.055,53'],
                  ['Güneş Apartmanı · Daire 9', 'en eski vade 10.06', '₺10.495,00'],
                ].map(([n, d, v]) => (
                  <li key={n}>
                    <a>
                      <div><b>{n}</b><span>{d}</span></div>
                      <strong className="bad">{v}</strong>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function PhonePreview() {
  const bars = [58, 72, 64, 80, 76, 90]
  return (
    <div className="ph" aria-hidden>
      <div className="ph-top">
        <div><b>Güneş Apartmanı</b><span>Daire 1 · Kat maliki</span></div>
        <div className="ph-bell"><Icon name="megaphone" size={16} /><i>1</i></div>
      </div>
      <div className="ph-body">
        <div className="ph-debt">
          <span>Güncel borcunuz</span>
          <b>₺1.500,00</b>
          <small>Aralık aidatı · son ödeme 10.12</small>
        </div>
        <div className="ph-card">
          <div className="ph-card-head"><b>Bina kasası</b><span>₺36.887,00</span></div>
          <div className="ph-bars">
            {bars.map((h, i) => (
              <div key={i}><i style={{ height: `${h}%` }} /><i className="o" style={{ height: `${h * 0.62}%` }} /></div>
            ))}
          </div>
        </div>
        <div className="ph-card">
          <div className="ph-note"><em>Önemli</em><b>Olağan Kat Malikleri Kurulu</b></div>
          <p>Toplantımız ayın son cumartesi günü saat 14:00’te yapılacaktır.</p>
        </div>
      </div>
      <div className="ph-tabs"><span className="on">Özet</span><span>Borcum</span><span>Bina</span><span>Duyuru</span></div>
    </div>
  )
}

function PortfolioMockup() {
  const rows = [
    ['Güneş Apartmanı', 'Apartman', 12, '₺15.000', 81],
    ['Yeşilvadi Sitesi', 'Site', 32, '₺22.727', 88],
    ['Deniz Residence', 'Rezidans', 20, '₺45.000', 78],
    ['Çınar Konutları', 'Site', 64, '₺8.400', 96],
  ] as const
  return (
    <div className="pf" aria-hidden>
      <div className="pf-row head"><span>Bina</span><span>Daire</span><span>Vadesi geçmiş</span><span>Tahsilat oranı</span></div>
      {rows.map(([n, k, d, debt, p]) => (
        <div key={n} className="pf-row">
          <span><b>{n}</b><small>{k}</small></span>
          <span>{d}</span>
          <span className="r">{debt}</span>
          <span className="pf-prog"><i><u style={{ width: `${p}%` }} className={p < 80 ? 'w' : ''} /></i><em>%{p}</em></span>
        </div>
      ))}
    </div>
  )
}

function DemoForm() {
  const [sent, setSent] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    // TODO: backend hazır olduğunda form verisini API'ye gönder.
    setSent(true)
  }
  if (sent)
    return (
      <div className="lp-form sent">
        <div className="lp-sent-icon"><Icon name="check" size={28} /></div>
        <h3>Teşekkürler!</h3>
        <p>Demo talebiniz alındı. Ekibimiz en kısa sürede sizinle iletişime geçecek.</p>
        <Link to="/panel" className="lp-btn primary">Bu arada paneli inceleyin</Link>
      </div>
    )
  return (
    <form className="lp-form" onSubmit={submit}>
      <h3>Ücretsiz demo talep edin</h3>
      <div className="lp-form-grid">
        <label>Ad soyad<input required name="name" autoComplete="name" /></label>
        <label>Firma / site adı<input name="company" autoComplete="organization" /></label>
        <label>Telefon<input required name="phone" type="tel" autoComplete="tel" /></label>
        <label>E-posta<input required name="email" type="email" autoComplete="email" /></label>
        <label className="full">
          Yönettiğiniz bina sayısı
          <select name="size" defaultValue="1">
            <option value="1">1 bina</option>
            <option value="2-10">2–10 bina</option>
            <option value="11-50">11–50 bina</option>
            <option value="50+">50+ bina</option>
          </select>
        </label>
      </div>
      <button className="lp-btn primary block lg">Demo Talep Et</button>
      <small className="lp-form-note">Bilgileriniz yalnızca sizinle iletişim kurmak için kullanılır.</small>
    </form>
  )
}

export default function Landing() {
  const [menu, setMenu] = useState(false)
  const go = (id: string) => {
    setMenu(false)
    scrollTo(id)
  }
  const nav: [string, string][] = [
    ['ozellikler', 'Özellikler'],
    ['sakin', 'Sakin Ekranı'],
    ['nasil', 'Nasıl Çalışır'],
    ['fiyat', 'Fiyatlar'],
    ['sss', 'SSS'],
  ]

  return (
    <div className="lp">
      <div className="lp-dark">
        <header className="lp-header">
          <div className="lp-wrap lp-header-in">
            <button className="lp-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
              <span className="lp-logo">Y</span>
              <span>YönetPro</span>
            </button>
            <nav className={`lp-nav ${menu ? 'open' : ''}`}>
              {nav.map(([id, label]) => (
                <button key={id} onClick={() => go(id)}>{label}</button>
              ))}
              <Link to="/sakin" className="mobile-only">Sakin Girişi</Link>
              <Link to="/panel" className="mobile-only">Yönetici Girişi</Link>
            </nav>
            <div className="lp-header-cta">
              <Link to="/sakin" className="lp-btn text">Sakin Girişi</Link>
              <Link to="/panel" className="lp-btn text">Yönetici Girişi</Link>
              <button className="lp-btn primary" onClick={() => go('demo')}>Demo Talep Et</button>
            </div>
            <button className="lp-burger" onClick={() => setMenu(!menu)} aria-label="Menü" aria-expanded={menu}>
              <span /><span /><span />
            </button>
          </div>
        </header>

        {/* HERO */}
        <section className="lp-hero">
          <div className="lp-wrap">
            <span className="lp-pill"><i /> Yönetim firmaları için aidat ve bina takip yazılımı</span>
            <h1>
              Tüm binalarınızın aidatı <span>tek panelde.</span>
            </h1>
            <p className="lp-hero-sub">
              Aidat tahakkuku, tahsilat, borçlu takibi, gecikme tazminatı ve gelir-gider raporları. Her bina kendi kuralıyla, hepsi
              tek ekranda.
            </p>
            <div className="lp-hero-cta">
              <button className="lp-btn primary lg" onClick={() => go('demo')}>Demo Talep Et</button>
              <Link to="/panel" className="lp-btn glass lg">Paneli İnceleyin →</Link>
            </div>
            <ul className="lp-checks">
              <li><Icon name="check" size={16} /> Kurulum gerektirmez</li>
              <li><Icon name="check" size={16} /> KMK md. 20’ye uygun gecikme hesabı</li>
              <li><Icon name="check" size={16} /> Excel’e aktarım</li>
            </ul>
          </div>
        </section>
      </div>

      <div className="lp-wrap lp-pv-wrap">
        <ProductPreview />
        <p className="lp-pv-note">Panelin gerçek bileşenleri, örnek verilerle. Grafiğin üzerine gelerek deneyin.</p>
      </div>

      {/* KISA DEĞERLER */}
      <div className="lp-wrap">
        <div className="lp-strip">
          <div><b>Sınırsız</b><span>bina ve site</span></div>
          <div><b>3 yöntem</b><span>aidat dağıtımı</span></div>
          <div><b>%5 / ay</b><span>otomatik gecikme hesabı</span></div>
          <div><b>Tek tık</b><span>WhatsApp hatırlatma</span></div>
        </div>
      </div>

      {/* ÖZELLİKLER */}
      <section id="ozellikler" className="lp-section">
        <div className="lp-wrap">
          <SectionHead eyebrow="Özellikler" title="Bina yönetiminin ihtiyaç duyduğu her şey" sub="Defter, Excel ve dağınık mesajlar yerine tek, düzenli bir sistem." />
          <div className="lp-bento">
            <article className="lp-tile big">
              <div className="lp-tile-text">
                <div className="lp-ico"><Icon name="wallet" /></div>
                <h3>Aidat ve ek ödeme, binanın kendi kuralıyla</h3>
                <p>Bazı binalar sabit aidat alır, bazıları arsa payını gözetir. Yöntemi bina bazında seçin; aidatı ya da çatı onarımı gibi ek ödemeleri tek tıkla tüm dairelere işleyin.</p>
              </div>
              <div className="lp-demo" aria-hidden>
                <div className="lp-demo-head"><span>Çatı onarımı · arsa payına göre</span><b>₺12.000,00</b></div>
                {[['Daire 1', 20, '₺2.400,00'], ['Daire 2', 17, '₺2.040,00'], ['Daire 3', 24, '₺2.880,00'], ['Daire 4', 17, '₺2.040,00']].map(([d, p, v]) => (
                  <div key={d} className="lp-demo-row">
                    <span>{d}</span>
                    <i><u style={{ width: `${Number(p) * 4}%` }} /></i>
                    <b>{v}</b>
                  </div>
                ))}
                <small>Kuruş kaybı olmaz: dairelerin toplamı her zaman dağıtılan tutara eşittir.</small>
              </div>
            </article>

            <article className="lp-tile big">
              <div className="lp-tile-text">
                <div className="lp-ico"><Icon name="alert" /></div>
                <h3>Gecikme tazminatı kendiliğinden işler</h3>
                <p>Kat Mülkiyeti Kanunu md. 20’deki aylık %5 oranı, vade gününden ödeme gününe kadar hesaplanır. Oranı ve yöntemi her bina için ayrı belirleyin.</p>
              </div>
              <div className="lp-demo" aria-hidden>
                <div className="lp-calc">
                  <div><span>Ana borç</span><b>₺1.000,00</b></div>
                  <div><span>Gecikme</span><b>100 gün</b></div>
                  <div><span>Oran</span><b>%5 / ay</b></div>
                </div>
                <div className="lp-calc-total"><span>Gecikme tazminatı</span><b>₺166,67</b></div>
                <small>Geç ödenen borcun tazminatı silinmez; ödenene kadar borç olarak kalır.</small>
              </div>
            </article>

            {BENTO_SMALL.map((f) => (
              <article key={f.title} className="lp-tile">
                <div className="lp-ico"><Icon name={f.icon} /></div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* PORTFÖY */}
      <section className="lp-section alt">
        <div className="lp-wrap lp-split">
          <div>
            <SectionHead left eyebrow="Yönetim firmaları için" title="Bütün portföyünüz bir bakışta" sub="Hangi binada tahsilat düşük, nerede borç birikiyor, hangi kasa ekside? Tıkladığınız binanın detayına, oradan da dairenin ekstresine saniyeler içinde inersiniz." />
            <ul className="lp-list">
              <li><Icon name="check" size={18} /> Bina bazında tahsilat oranı ve kasa durumu</li>
              <li><Icon name="check" size={18} /> Tüm binalardaki borçlular tek listede</li>
              <li><Icon name="check" size={18} /> Her binaya özel aidat, son ödeme günü ve gecikme oranı</li>
              <li><Icon name="check" size={18} /> Malik ve kiracı ayrımı, ödeyen kişiye hatırlatma</li>
            </ul>
            <Link to="/panel" className="lp-btn primary">Paneli İnceleyin →</Link>
          </div>
          <PortfolioMockup />
        </div>
      </section>

      {/* SAKİN EKRANI */}
      <section id="sakin" className="lp-section">
        <div className="lp-wrap lp-split phone">
          <PhonePreview />
          <div>
            <SectionHead left eyebrow="Sakin ekranı" title="Sakinler de aynı şeffaflığı görür" sub="Her daire sakini telefonundan kendi borcunu, binasının gelir-giderini ve kasa bakiyesini grafiklerle takip eder. “Aidat nereye gidiyor?” sorusu sorulmadan yanıtlanır." />
            <ul className="lp-list">
              <li><Icon name="check" size={18} /> Güncel borç, ödeme geçmişi ve gecikme tazminatı</li>
              <li><Icon name="check" size={18} /> Binanın gelir, gider ve kasa grafikleri</li>
              <li><Icon name="check" size={18} /> Duyurular anında bildirim olarak düşer, kimin okuduğunu görürsünüz</li>
              <li><Icon name="check" size={18} /> Arıza ve talep bildirimi telefondan</li>
            </ul>
            <Link to="/sakin" className="lp-btn outline">Sakin ekranını deneyin →</Link>
          </div>
        </div>
      </section>

      {/* NASIL ÇALIŞIR */}
      <section id="nasil" className="lp-section alt">
        <div className="lp-wrap">
          <SectionHead eyebrow="Nasıl çalışır" title="Dört adımda kullanmaya başlayın" />
          <ol className="lp-steps">
            {STEPS.map(([t, d], i) => (
              <li key={t}>
                <span>{String(i + 1).padStart(2, '0')}</span>
                <h3>{t}</h3>
                <p>{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* KİMLER İÇİN */}
      <section id="kimler" className="lp-section">
        <div className="lp-wrap">
          <SectionHead eyebrow="Kimler için" title="Tek apartmandan yüzlerce binaya" />
          <div className="lp-audience">
            {AUDIENCE.map((a) => (
              <article key={a.title} className="lp-tile">
                <div className="lp-ico"><Icon name={a.icon} /></div>
                <h3>{a.title}</h3>
                <p>{a.text}</p>
                <ul className="lp-list compact">
                  {a.items.map((x) => (
                    <li key={x}><Icon name="check" size={16} /> {x}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          <div className="lp-road">
            <div className="lp-road-head"><span className="lp-soon">Yakında</span><b>Yol haritamızdaki sıradaki modüller</b></div>
            <div className="lp-road-items">
              {ROADMAP.map((f) => (
                <div key={f.title}>
                  <Icon name={f.icon} size={20} />
                  <div><b>{f.title}</b><span>{f.text}</span></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FİYAT */}
      <section id="fiyat" className="lp-section alt">
        <div className="lp-wrap">
          <SectionHead eyebrow="Fiyatlandırma" title="Binanızın büyüklüğüne uygun paket" />
          <div className="lp-plans">
            {PLANS.map((p) => (
              <div key={p.name} className={`lp-plan ${p.featured ? 'featured' : ''}`}>
                {p.featured && <span className="lp-plan-tag">En çok tercih edilen</span>}
                <h3>{p.name}</h3>
                <div className="lp-price">{p.price}</div>
                <small>{p.note}</small>
                <ul className="lp-list compact">
                  {p.items.map((x) => (
                    <li key={x}><Icon name="check" size={16} /> {x}</li>
                  ))}
                </ul>
                <button className={`lp-btn ${p.featured ? 'primary' : 'outline'} block`} onClick={() => go('demo')}>{p.cta}</button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SSS */}
      <section id="sss" className="lp-section">
        <div className="lp-wrap lp-faq-wrap">
          <div>
            <SectionHead left eyebrow="SSS" title="Sık sorulan sorular" sub="Aradığınızı bulamadıysanız demo görüşmesinde birlikte bakalım." />
            <button className="lp-btn outline" onClick={() => go('demo')}>Bize sorun</button>
          </div>
          <div className="lp-faq">
            {FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* DEMO */}
      <section id="demo" className="lp-cta-sec">
        <div className="lp-wrap">
          <div className="lp-cta">
            <div>
              <h2>Binalarınızı bugün dijitale taşıyın</h2>
              <p>Size uygun bir zamanda sistemi birlikte inceleyelim. Mevcut Excel kayıtlarınızı aktarmanıza da yardımcı olalım.</p>
              <ul className="lp-list light">
                <li><Icon name="check" size={18} /> 30 dakikalık canlı tanıtım</li>
                <li><Icon name="check" size={18} /> Veri taşıma desteği</li>
                <li><Icon name="check" size={18} /> Kurulum gerektirmez, tarayıcıdan çalışır</li>
              </ul>
            </div>
            <DemoForm />
          </div>
        </div>
      </section>

      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-in">
          <div>
            <div className="lp-brand static">
              <span className="lp-logo">Y</span>
              <span>YönetPro</span>
            </div>
            <p>Apartman, site ve rezidanslar için aidat ve yönetim yazılımı.</p>
          </div>
          <div>
            <h4>Ürün</h4>
            {nav.slice(0, 4).map(([id, label]) => (
              <button key={id} onClick={() => go(id)}>{label}</button>
            ))}
          </div>
          <div>
            <h4>Hesap</h4>
            <Link to="/panel">Yönetici Girişi</Link>
            <Link to="/sakin">Sakin Girişi</Link>
            <button onClick={() => go('demo')}>Demo Talep Et</button>
            <button onClick={() => go('sss')}>Yardım</button>
          </div>
        </div>
        <div className="lp-wrap lp-copy">© {YEAR} YönetPro. Tüm hakları saklıdır.</div>
      </footer>
    </div>
  )
}
