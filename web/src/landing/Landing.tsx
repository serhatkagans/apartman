import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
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

const FEATURES: { icon: keyof typeof I; title: string; text: string }[] = [
  { icon: 'layers', title: 'Çoklu bina yönetimi', text: 'Yönettiğiniz tüm apartman, site ve rezidansları tek hesaptan izleyin. Her binanın aidatı, kasası ve borçluları ayrı tutulur.' },
  { icon: 'wallet', title: 'Aidat ve ek ödeme', text: 'Aidatı ya da çatı onarımı gibi ek ödemeleri tek tıkla tüm dairelere işleyin. Binaya göre sabit tutar ya da arsa payına göre dağıtım.' },
  { icon: 'alert', title: 'Gecikme tazminatı', text: 'Kat Mülkiyeti Kanunu md. 20’deki aylık %5 oranıyla gecikme tazminatı otomatik işler. Oranı ve yöntemi her bina için ayrı belirleyin.' },
  { icon: 'file', title: 'Ekstre ve makbuz', text: 'Her dairenin borç-alacak hareketleri ve yürüyen bakiyesi tek sayfada. Her tahsilat için yazdırılabilir makbuz.' },
  { icon: 'message', title: 'Borçlu takibi & hatırlatma', text: 'Tüm binalardaki borçluları tek listede görün. Tek tıkla hazır WhatsApp hatırlatma mesajı gönderin.' },
  { icon: 'chart', title: 'Gelir-gider & kasa', text: 'Tahsilat ve giderleri kategorilere göre kaydedin. Aylık kasa özeti ve devreden bakiye otomatik çıkar.' },
  { icon: 'phone', title: 'Sakin ekranı', text: 'Sakinler telefondan borcunu, binanın gelir-gider ve kasa grafiklerini görür, tek binaya ya da tüm portföye yayınladığınız duyuruları anında bildirim olarak alır, talep açar.' },
  { icon: 'wrench', title: 'Arıza & talep takibi', text: 'Sakin taleplerini kaydedin, önceliklendirin ve “açık / işlemde / kapandı” olarak takip edin.' },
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
  { icon: 'card', title: 'Online aidat ödeme', text: 'Kredi kartı ile ödeme; tahsilat otomatik olarak daireye işlenir.' },
  { icon: 'bank', title: 'Banka entegrasyonu', text: 'Hesap hareketleri çekilir, havaleler açıklamadan daireyle eşleştirilir.' },
  { icon: 'message', title: 'SMS & push bildirim', text: 'Duyurular ve borç hatırlatmaları SMS ve telefon bildirimi olarak da gönderilir.' },
  { icon: 'users', title: 'Rol bazlı erişim', text: 'Firma yöneticisi, bina yöneticisi, denetçi ve sakin için ayrı yetkiler.' },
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

/* ---------- bölümler ---------- */

function Section({ id, eyebrow, title, sub, children, alt }: { id?: string; eyebrow?: string; title: string; sub?: string; children: ReactNode; alt?: boolean }) {
  return (
    <section id={id} className={`lp-section ${alt ? 'alt' : ''}`}>
      <div className="lp-wrap">
        <div className="lp-section-head">
          {eyebrow && <span className="lp-eyebrow">{eyebrow}</span>}
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {children}
      </div>
    </section>
  )
}

function HeroMockup() {
  const bars = [62, 74, 58, 81, 69, 88, 92]
  return (
    <div className="mock" aria-hidden>
      <div className="mock-bar">
        <span /><span /><span />
        <div className="mock-url">yonetpro · Genel Bakış</div>
      </div>
      <div className="mock-body">
        <div className="mock-side">
          <div className="mock-logo">Y</div>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className={`mock-nav ${i === 1 ? 'on' : ''}`} />
          ))}
        </div>
        <div className="mock-main">
          <div className="mock-kpis">
            <div><small>Bina / Daire</small><b>12 / 486</b></div>
            <div><small>Bu ay tahsilat</small><b className="g">₺1.284.500</b></div>
            <div><small>Vadesi geçmiş</small><b className="r">₺96.240</b></div>
          </div>
          <div className="mock-chart">
            <small>Aylık tahsilat oranı</small>
            <div className="mock-bars">
              {bars.map((h, i) => (
                <div key={i} style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
          <div className="mock-table">
            {[
              ['Güneş Apartmanı', 94],
              ['Yeşilvadi Sitesi', 88],
              ['Deniz Residence', 79],
            ].map(([n, p]) => (
              <div key={n} className="mock-row">
                <span>{n}</span>
                <div className="mock-prog"><i style={{ width: `${p}%` }} /></div>
                <em>%{p}</em>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mock-float">
        <div className="mock-float-icon"><Icon name="check" size={16} /></div>
        <div>
          <b>Tahsilat alındı</b>
          <small>A Blok · Daire 7 — ₺2.250</small>
        </div>
      </div>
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
    <div className="mock mock-flat" aria-hidden>
      <div className="mock-table big">
        <div className="mock-row head">
          <span>Bina</span><span>Daire</span><span>Borç</span><span>Tahsilat</span>
        </div>
        {rows.map(([n, k, d, debt, p]) => (
          <div key={n} className="mock-row">
            <span><b>{n}</b><small>{k}</small></span>
            <span>{d}</span>
            <span className="r">{debt}</span>
            <span className="mock-prog-wrap">
              <div className="mock-prog"><i style={{ width: `${p}%` }} className={p < 80 ? 'w' : ''} /></div>
              <em>%{p}</em>
            </span>
          </div>
        ))}
      </div>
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
        <label>Ad soyad<input required name="name" /></label>
        <label>Firma / site adı<input name="company" /></label>
        <label>Telefon<input required name="phone" type="tel" /></label>
        <label>E-posta<input required name="email" type="email" /></label>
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
      <button className="lp-btn primary block">Demo Talep Et</button>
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
    ['nasil', 'Nasıl Çalışır'],
    ['kimler', 'Kimler İçin'],
    ['fiyat', 'Fiyatlar'],
    ['sss', 'SSS'],
  ]

  return (
    <div className="lp">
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
            <Link to="/sakin" className="lp-btn ghost mobile-only">Sakin Girişi</Link>
            <Link to="/panel" className="lp-btn ghost mobile-only">Yönetici Girişi</Link>
          </nav>
          <div className="lp-header-cta">
            <Link to="/sakin" className="lp-btn ghost">Sakin Girişi</Link>
            <Link to="/panel" className="lp-btn ghost">Yönetici Girişi</Link>
            <button className="lp-btn primary" onClick={() => go('demo')}>Demo Talep Et</button>
          </div>
          <button className="lp-burger" onClick={() => setMenu(!menu)} aria-label="Menü">
            <span /><span /><span />
          </button>
        </div>
      </header>

      {/* HERO */}
      <section className="lp-hero">
        <div className="lp-wrap lp-hero-in">
          <div className="lp-hero-text">
            <span className="lp-pill">Yönetim firmaları için bulut tabanlı yazılım</span>
            <h1>
              Tüm binalarınızın aidatı <span>tek panelde.</span>
            </h1>
            <p>
              Apartman, site ve rezidans yönetimini kolaylaştırın. Aidat tahakkuku, tahsilat, borçlu takibi, gecikme tazminatı ve
              gelir-gider raporları — hepsi tek ekranda, her bina için ayrı ayrı.
            </p>
            <div className="lp-hero-cta">
              <button className="lp-btn primary lg" onClick={() => go('demo')}>Demo Talep Et</button>
              <Link to="/panel" className="lp-btn outline lg">Yönetici Girişi</Link>
            </div>
            <ul className="lp-checks">
              <li><Icon name="check" size={16} /> Kurulum gerektirmez</li>
              <li><Icon name="check" size={16} /> KMK uyumlu gecikme hesabı</li>
              <li><Icon name="check" size={16} /> Excel’e aktarım</li>
            </ul>
          </div>
          <HeroMockup />
        </div>
      </section>

      {/* KISA DEĞERLER */}
      <div className="lp-strip">
        <div className="lp-wrap lp-strip-in">
          <div><b>Sınırsız</b><span>bina ve site</span></div>
          <div><b>3 yöntem</b><span>aidat dağıtımı</span></div>
          <div><b>%5 / ay</b><span>otomatik gecikme hesabı</span></div>
          <div><b>Tek tık</b><span>WhatsApp hatırlatma</span></div>
        </div>
      </div>

      {/* ÖZELLİKLER */}
      <Section id="ozellikler" eyebrow="Özellikler" title="Bina yönetiminin ihtiyaç duyduğu her şey" sub="Defter, Excel ve dağınık mesajlar yerine tek, düzenli bir sistem.">
        <div className="lp-features">
          {FEATURES.map((f) => (
            <div key={f.title} className="lp-feature">
              <div className="lp-feature-icon"><Icon name={f.icon} /></div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* PORTFÖY */}
      <section className="lp-section alt">
        <div className="lp-wrap lp-split">
          <div>
            <span className="lp-eyebrow">Yönetim firmaları için</span>
            <h2>Bütün portföyünüz bir bakışta</h2>
            <p className="lp-lead">
              Hangi binada tahsilat düşük, nerede borç birikiyor, hangi kasa ekside? Genel bakış ekranı tüm binalarınızı yan yana
              gösterir. Tıkladığınız binanın detayına, oradan da dairenin ekstresine saniyeler içinde inersiniz.
            </p>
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

      {/* NASIL ÇALIŞIR */}
      <Section id="nasil" eyebrow="Nasıl çalışır" title="Dört adımda kullanmaya başlayın">
        <div className="lp-steps">
          {STEPS.map(([t, d], i) => (
            <div key={t} className="lp-step">
              <div className="lp-step-no">{i + 1}</div>
              <h3>{t}</h3>
              <p>{d}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* KİMLER İÇİN */}
      <Section id="kimler" eyebrow="Kimler için" title="Tek apartmandan yüzlerce binaya" alt>
        <div className="lp-audience">
          {AUDIENCE.map((a) => (
            <div key={a.title} className="lp-card">
              <div className="lp-feature-icon"><Icon name={a.icon} /></div>
              <h3>{a.title}</h3>
              <p>{a.text}</p>
              <ul className="lp-list compact">
                {a.items.map((x) => (
                  <li key={x}><Icon name="check" size={16} /> {x}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      {/* YOL HARİTASI */}
      <Section eyebrow="Yakında" title="Geliştirmeye devam ediyoruz" sub="Yol haritamızdaki sıradaki modüller.">
        <div className="lp-features four">
          {ROADMAP.map((f) => (
            <div key={f.title} className="lp-feature soon">
              <div className="lp-feature-icon soft"><Icon name={f.icon} /></div>
              <h3>{f.title} <span className="lp-soon">Yakında</span></h3>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* FİYAT */}
      <Section id="fiyat" eyebrow="Fiyatlandırma" title="Binanızın büyüklüğüne uygun paket" alt>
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
      </Section>

      {/* SSS */}
      <Section id="sss" eyebrow="SSS" title="Sık sorulan sorular">
        <div className="lp-faq">
          {FAQ.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </Section>

      {/* DEMO */}
      <section id="demo" className="lp-cta">
        <div className="lp-wrap lp-cta-in">
          <div>
            <h2>Binalarınızı bugün dijitale taşıyın</h2>
            <p>
              Size uygun bir zamanda sistemi birlikte inceleyelim. Mevcut Excel kayıtlarınızı aktarmanıza da yardımcı olalım.
            </p>
            <ul className="lp-list light">
              <li><Icon name="check" size={18} /> 30 dakikalık canlı tanıtım</li>
              <li><Icon name="check" size={18} /> Veri taşıma desteği</li>
              <li><Icon name="check" size={18} /> Kurulum gerektirmez, tarayıcıdan çalışır</li>
            </ul>
          </div>
          <DemoForm />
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
