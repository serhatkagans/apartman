import { useCallback, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ScopedStore, useStore } from '../store/Store'
import AdminLogin from './AdminLogin'
import { Icon, type IconName } from './Icon'
import { AuthContext, ROLES, can, scopeState, useAdminSession, type Permission } from '../auth/auth'
import type { State, User } from '../types'
import '../resident/resident.css'

const NAV: { to: string; label: string; icon: IconName; perm?: Permission }[] = [
  { to: '/panel', label: 'Genel Bakış', icon: 'dashboard' },
  { to: '/panel/binalar', label: 'Binalar & Siteler', icon: 'building' },
  { to: '/panel/borclular', label: 'Borçlu Listesi', icon: 'alert' },
  { to: '/panel/tahsilatlar', label: 'Tahsilatlar', icon: 'income' },
  { to: '/panel/banka', label: 'Banka Hareketleri', icon: 'bank' },
  { to: '/panel/giderler', label: 'Giderler', icon: 'expense' },
  { to: '/panel/duyurular', label: 'Duyurular', icon: 'megaphone' },
  { to: '/panel/talepler', label: 'Arıza & Talepler', icon: 'wrench' },
  { to: '/panel/kullanicilar', label: 'Kullanıcılar', icon: 'users', perm: 'users.manage' },
  { to: '/panel/ayarlar', label: 'Ayarlar', icon: 'settings' },
]

export default function Layout() {
  const { fullState } = useStore()
  const { userId, login, logout } = useAdminSession()
  const [firmFilter, setFirmFilter] = useState('')
  const user = fullState.users.find((u) => u.id === userId && u.active)
  const scope = useCallback((s: State) => (user ? scopeState(s, user, firmFilter) : s), [user, firmFilter])
  if (!user) return <AdminLogin onLogin={login} />
  return (
    <AuthContext.Provider value={{ user, logout, firmFilter, setFirmFilter }}>
      <ScopedStore scope={scope}>
        <Shell user={user} logout={logout} firmFilter={firmFilter} setFirmFilter={setFirmFilter} />
      </ScopedStore>
    </AuthContext.Provider>
  )
}

function Shell({ user, logout, firmFilter, setFirmFilter }: { user: User; logout: () => void; firmFilter: string; setFirmFilter: (v: string) => void }) {
  const { state, fullState } = useStore()
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  const nav = useNavigate()
  const openReq = state.requests.filter((r) => r.status !== 'kapali').length
  const current = NAV.slice().reverse().find((n) => loc.pathname.startsWith(n.to))
  // Detay sayfaları (bina, daire, makbuz): mobilde menü yerine geri butonu
  const isDetail = /^\/panel\/(binalar\/|daire\/|makbuz\/)/.test(loc.pathname)
  const title = loc.pathname.startsWith('/panel/daire/') ? 'Daire' : loc.pathname.startsWith('/panel/makbuz/') ? 'Makbuz' : current?.label ?? 'YönetPro'
  const nav_ = NAV.filter((n) => !n.perm || can(user, n.perm))
  const firm = fullState.firms.find((f) => f.id === user.firmId)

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
        {user.role === 'superadmin' && (
          <label className="firm-switch">
            <span>Görüntülenen firma</span>
            <select value={firmFilter} onChange={(e) => setFirmFilter(e.target.value)}>
              <option value="">Tüm firmalar</option>
              {fullState.firms.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </label>
        )}
        <nav>
          {nav_.map((n) => (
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
            <span title={firm?.name}>
              <Icon name="user" size={16} /> {user.name}
              <small className="muted"> · {ROLES[user.role]}</small>
            </span>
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
