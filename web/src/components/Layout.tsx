import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useStore } from '../store/Store'
import AdminLogin, { useAdminSession } from './AdminLogin'
import { Icon, type IconName } from './Icon'
import '../resident/resident.css'

const NAV: { to: string; label: string; icon: IconName }[] = [
  { to: '/panel', label: 'Genel Bakış', icon: 'dashboard' },
  { to: '/panel/binalar', label: 'Binalar & Siteler', icon: 'building' },
  { to: '/panel/borclular', label: 'Borçlu Listesi', icon: 'alert' },
  { to: '/panel/tahsilatlar', label: 'Tahsilatlar', icon: 'income' },
  { to: '/panel/giderler', label: 'Giderler', icon: 'expense' },
  { to: '/panel/duyurular', label: 'Duyurular', icon: 'megaphone' },
  { to: '/panel/talepler', label: 'Arıza & Talepler', icon: 'wrench' },
  { to: '/panel/ayarlar', label: 'Ayarlar', icon: 'settings' },
]

export default function Layout() {
  const { state } = useStore()
  const { user, login, logout } = useAdminSession()
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  const nav = useNavigate()
  const openReq = state.requests.filter((r) => r.status !== 'kapali').length
  const current = NAV.slice().reverse().find((n) => loc.pathname.startsWith(n.to))
  // Detay sayfaları (bina, daire, makbuz): mobilde menü yerine geri butonu
  const isDetail = /^\/panel\/(binalar\/|daire\/|makbuz\/)/.test(loc.pathname)
  const title = loc.pathname.startsWith('/panel/daire/') ? 'Daire' : loc.pathname.startsWith('/panel/makbuz/') ? 'Makbuz' : current?.label ?? 'YönetPro'
  if (!user) return <AdminLogin onLogin={login} />

  return (
    <div className="shell">
      <header className="mobile-bar">
        {isDetail ? (
          <button className="burger back" onClick={() => nav(-1)} aria-label="Geri">
            <Icon name="back" size={24} />
          </button>
        ) : (
          <button className="burger" onClick={() => setOpen(true)} aria-label="Menüyü aç">
            <span /><span /><span />
          </button>
        )}
        <strong>{title}</strong>
        {openReq > 0 && (
          <Link to="/panel/talepler" className="pill" aria-label={`${openReq} açık talep`}>{openReq}</Link>
        )}
      </header>
      {open && <div className="drawer-overlay" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <Link to="/" className="brand" title="Ana sayfaya dön">
          <span className="logo">Y</span>
          <div>
            <strong>YönetPro</strong>
            <small>Site & Apartman Yönetimi</small>
          </div>
        </Link>
        <nav>
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/panel'}
              className={({ isActive }) => (isActive ? 'active' : '')}
              onClick={() => setOpen(false)}
            >
              <Icon name={n.icon} size={18} />
              {n.label}
              {n.to === '/panel/talepler' && openReq > 0 && <span className="pill">{openReq}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <a className="link" href="#/sakin" target="_blank" rel="noreferrer">
            <Icon name="external" size={14} /> Sakin ekranını aç
          </a>
          <div className="sidebar-user">
            <span><Icon name="user" size={16} /> {user}</span>
            <button className="link" onClick={logout}>Çıkış yap</button>
          </div>
        </div>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  )
}
