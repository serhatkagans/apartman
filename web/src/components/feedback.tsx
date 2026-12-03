import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from './Icon'

interface AskOptions {
  confirmLabel?: string
  danger?: boolean
}

interface Feedback {
  /** Kısa onay mesajı (ekranın altında birkaç saniye görünür) */
  toast: (message: string) => void
  /** Uygulama içi onay penceresi; tarayıcının confirm() kutusunun yerine */
  ask: (message: string, options?: AskOptions) => Promise<boolean>
  /** Onay ister, işlemi yapar ve "Silindi" mesajı gösterir */
  del: (message: string, action: () => void) => void
}

const Ctx = createContext<Feedback | null>(null)

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; message: string }[]>([])
  const [dialog, setDialog] = useState<{ message: string; options: AskOptions; resolve: (ok: boolean) => void } | null>(null)
  const nextId = useRef(1)

  const toast = useCallback((message: string) => {
    const id = nextId.current++
    setToasts((t) => [...t.slice(-2), { id, message }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

  const ask = useCallback(
    (message: string, options: AskOptions = {}) => new Promise<boolean>((resolve) => setDialog({ message, options, resolve })),
    [],
  )

  const del = useCallback(
    (message: string, action: () => void) => {
      void ask(message, { danger: true, confirmLabel: 'Sil' }).then((ok) => {
        if (!ok) return
        action()
        toast('Silindi')
      })
    },
    [ask, toast],
  )

  const close = (ok: boolean) => {
    dialog?.resolve(ok)
    setDialog(null)
  }

  useEffect(() => {
    if (!dialog) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dialog.resolve(false)
        setDialog(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dialog])

  return (
    <Ctx.Provider value={{ toast, ask, del }}>
      {children}
      {dialog && (
        <div className="modal-backdrop confirm-backdrop">
          <div className="confirm" role="alertdialog" aria-label="Onay">
            <p>{dialog.message}</p>
            <div className="confirm-actions">
              <button className="btn" onClick={() => close(false)}>Vazgeç</button>
              <button className={`btn ${dialog.options.danger ? 'danger-solid' : 'primary'}`} autoFocus onClick={() => close(true)}>
                {dialog.options.confirmLabel ?? 'Onayla'}
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            <Icon name="check" size={16} /> {t.message}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFeedback() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useFeedback FeedbackProvider içinde kullanılmalı')
  return ctx
}
