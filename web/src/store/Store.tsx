import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react'
import type { Collection, State } from '../types'
import { createSeed, emptyState, ensureAccounts } from './seed'


/**
 * Şimdilik veriler tarayıcıda (localStorage) tutuluyor.
 * Backend eklendiğinde bu dosya API çağrılarına dönüştürülecek;
 * sayfalar yalnızca useStore() üzerinden konuştuğu için değişmeleri gerekmeyecek.
 */
const KEY = 'apartman-yonetim-v3'

type Item<C extends Collection> = State[C][number]

type Action =
  | { type: 'add'; collection: Collection; items: { id: string }[] }
  | { type: 'update'; collection: Collection; id: string; patch: object }
  | { type: 'remove'; collection: Collection; ids: string[] }
  | { type: 'replace'; state: State }

function reducer(state: State, a: Action): State {
  switch (a.type) {
    case 'add':
      return { ...state, [a.collection]: [...state[a.collection], ...a.items] }
    case 'update':
      return {
        ...state,
        [a.collection]: (state[a.collection] as { id: string }[]).map((x) => (x.id === a.id ? { ...x, ...a.patch } : x)),
      }
    case 'remove': {
      const ids = new Set(a.ids)
      return { ...state, [a.collection]: (state[a.collection] as { id: string }[]).filter((x) => !ids.has(x.id)) }
    }
    case 'replace':
      return a.state
  }
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return ensureAccounts({ ...emptyState(), ...(JSON.parse(raw) as Partial<State>) })
  } catch {
    /* bozuk veri: demo verisiyle başla */
  }
  return createSeed()
}

interface Ctx {
  state: State
  /** Kapsam filtresi uygulanmamış tüm veri (giriş kontrolü gibi işler için). Panel sayfaları `state` kullanmalı. */
  fullState: State
  add: <C extends Collection>(collection: C, ...items: Item<C>[]) => void
  update: <C extends Collection>(collection: C, id: string, patch: Partial<Item<C>>) => void
  remove: (collection: Collection, ...ids: string[]) => void
  resetDemo: () => void
  clearAll: () => void
}

const StoreContext = createContext<Ctx | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, load)

  useEffect(() => {
    const json = JSON.stringify(state)
    if (localStorage.getItem(KEY) !== json) localStorage.setItem(KEY, json)
  }, [state])

  // Başka sekmede (ör. yönetici panelinde) yapılan değişiklikleri anında al.
  // Backend gelince bunun yerini WebSocket / push bildirim alacak.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== KEY || !e.newValue) return
      try {
        dispatch({ type: 'replace', state: { ...emptyState(), ...(JSON.parse(e.newValue) as Partial<State>) } })
      } catch {
        /* yoksay */
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const ctx: Ctx = {
    state,
    fullState: state,
    add: (collection, ...items) => dispatch({ type: 'add', collection, items }),
    update: (collection, id, patch) => dispatch({ type: 'update', collection, id, patch }),
    remove: (collection, ...ids) => dispatch({ type: 'remove', collection, ids }),
    resetDemo: () => dispatch({ type: 'replace', state: createSeed() }),
    // Kullanıcı ve firma kayıtları korunur; aksi halde kimse panele giremez
    clearAll: () => dispatch({ type: 'replace', state: { ...emptyState(), firms: state.firms, users: state.users } }),
  }

  return <StoreContext.Provider value={ctx}>{children}</StoreContext.Provider>
}

/**
 * Alt ağaçtaki sayfalara yalnızca `scope` fonksiyonunun bıraktığı veriyi gösterir
 * (ör. bina yöneticisi yalnızca kendi binasını görür). Yazma işlemleri asıl depoya gider.
 */
export function ScopedStore({ scope, children }: { scope: (s: State) => State; children: ReactNode }) {
  const parent = useStore()
  const scoped = useMemo(() => scope(parent.state), [scope, parent.state])
  return <StoreContext.Provider value={{ ...parent, state: scoped }}>{children}</StoreContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore StoreProvider içinde kullanılmalı')
  return ctx
}
