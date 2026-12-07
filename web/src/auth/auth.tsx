import { createContext, useContext, useState } from 'react'
import type { Role, State, User } from '../types'

/**
 * DEMO yönetici oturumu (tarayıcıda). Backend'de sunucu oturumu/JWT ile değiştirilecek.
 * Yalnızca kullanıcının kimliği saklanır; kullanıcı silinir veya pasifleşirse oturum düşer.
 */
const KEY = 'yonetici-oturum-v2'

export function useAdminSession() {
  const [userId, setUserId] = useState<string | null>(() => localStorage.getItem(KEY))
  return {
    userId,
    login: (id: string) => {
      localStorage.setItem(KEY, id)
      setUserId(id)
    },
    logout: () => {
      localStorage.removeItem(KEY)
      setUserId(null)
    },
  }
}

export const ROLES: Record<Role, string> = {
  superadmin: 'Süper Admin (VIP)',
  firma: 'Firma Yöneticisi',
  bina: 'Bina Yöneticisi',
}

export const ROLE_HINTS: Record<Role, string> = {
  superadmin: 'Tüm firmaları, binaları ve kullanıcıları görür ve yönetir.',
  firma: 'Kendi firmasında bina ekler/siler, bina yöneticisi tanımlar, daire ve sakinleri yönetir.',
  bina: 'Yalnızca atandığı binaları yönetir: daire, sakin, tahakkuk, tahsilat, gider, duyuru.',
}

export type Permission =
  | 'building.create' // bina ekleme
  | 'building.delete'
  | 'users.manage' // panel kullanıcıları
  | 'firms.manage' // firmalar (yalnızca süper admin)
  | 'data.reset' // demo yükle / tümünü sil

const MATRIX: Record<Permission, Role[]> = {
  'building.create': ['superadmin', 'firma'],
  'building.delete': ['superadmin', 'firma'],
  'users.manage': ['superadmin', 'firma'],
  'firms.manage': ['superadmin'],
  'data.reset': ['superadmin'],
}

export const can = (user: User, p: Permission) => MATRIX[p].includes(user.role)

/** Kullanıcının oluşturabileceği roller */
export const assignableRoles = (user: User): Role[] =>
  user.role === 'superadmin' ? ['superadmin', 'firma', 'bina'] : user.role === 'firma' ? ['firma', 'bina'] : []

/** Kullanıcının görebileceği bina kimlikleri. firmFilter: süper adminin seçtiği firma ('' = tümü) */
export function visibleBuildingIds(state: State, user: User, firmFilter = ''): Set<string> {
  return new Set(
    state.buildings
      .filter((b) => {
        if (user.role === 'superadmin') return !firmFilter || b.firmId === firmFilter
        if (user.role === 'firma') return b.firmId === user.firmId
        return user.buildingIds.includes(b.id)
      })
      .map((b) => b.id),
  )
}

/**
 * Kullanıcının yetkisi dışındaki tüm kayıtları ayıklar. Panel sayfaları bu süzülmüş veriyle çalışır;
 * böylece bir sayfada filtre unutulsa bile başka firmanın verisi görünmez.
 */
export function scopeState(state: State, user: User, firmFilter = ''): State {
  const ids = visibleBuildingIds(state, user, firmFilter)
  const inScope = <T extends { buildingId: string }>(arr: T[]) => arr.filter((x) => ids.has(x.buildingId))
  const units = inScope(state.units)
  const unitIds = new Set(units.map((u) => u.id))
  const firmId = user.role === 'superadmin' ? firmFilter : user.firmId
  return {
    ...state,
    buildings: state.buildings.filter((b) => ids.has(b.id)),
    units,
    charges: inScope(state.charges),
    payments: inScope(state.payments),
    expenses: inScope(state.expenses),
    requests: inScope(state.requests),
    announcements: state.announcements.filter((a) =>
      a.buildingId ? ids.has(a.buildingId) : !firmId || !a.firmId || a.firmId === firmId,
    ),
    reads: state.reads.filter((r) => unitIds.has(r.unitId)),
    firms: user.role === 'superadmin' ? state.firms : state.firms.filter((f) => f.id === user.firmId),
    users:
      user.role === 'superadmin'
        ? state.users.filter((u) => !firmFilter || u.firmId === firmFilter || u.role === 'superadmin')
        : user.role === 'firma'
          ? state.users.filter((u) => u.firmId === user.firmId)
          : state.users.filter((u) => u.id === user.id),
  }
}

interface AuthCtx {
  user: User
  logout: () => void
  /** Süper adminin üst menüden seçtiği firma ('' = tümü) */
  firmFilter: string
  setFirmFilter: (id: string) => void
}

export const AuthContext = createContext<AuthCtx | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth AuthContext içinde kullanılmalı')
  return { ...ctx, can: (p: Permission) => can(ctx.user, p) }
}

export const normalizePhone = (p: string) => {
  const d = p.replace(/\D/g, '')
  return d.startsWith('90') ? d.slice(2) : d.startsWith('0') ? d.slice(1) : d
}

/** Telefon numarası + şifre ile panel kullanıcısını bulur (SMS yok) */
export function findAdmin(users: User[], phoneInput: string, password: string): User | 'inactive' | null {
  const phone = normalizePhone(phoneInput)
  if (phone.length < 10) return null
  const u = users.find((x) => normalizePhone(x.phone) === phone)
  if (!u || u.password !== password) return null
  return u.active ? u : 'inactive'
}
