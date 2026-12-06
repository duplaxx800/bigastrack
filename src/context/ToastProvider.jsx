import { useCallback, useMemo, useState } from 'react'
import { CircleAlert, CircleCheck, Info, X } from '../components/common/icons'
import { ToastContext } from './ToastContext'

const STYLES = {
  success: { box: 'border-brand-200 bg-white', icon: CircleCheck, iconClass: 'text-brand-600' },
  danger: { box: 'border-red-200 bg-white', icon: CircleAlert, iconClass: 'text-red-600' },
  info: { box: 'border-slate-200 bg-white', icon: Info, iconClass: 'text-sky-600' },
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => setToasts((items) => items.filter((t) => t.id !== id)), [])

  const push = useCallback(
    (tone, message) => {
      const id = `${Date.now()}-${Math.random()}`
      setToasts((items) => [...items, { id, tone, message }])
      setTimeout(() => dismiss(id), 5000)
    },
    [dismiss],
  )

  const value = useMemo(
    () => ({
      success: (message) => push('success', message),
      error: (message) => push('danger', message),
      info: (message) => push('info', message),
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0" aria-live="polite">
        {toasts.map((toast) => {
          const { box, icon: Icon, iconClass } = STYLES[toast.tone]
          return (
            <div key={toast.id} className={`pointer-events-auto flex items-start gap-3 rounded-md border px-4 py-3 text-sm text-slate-800 shadow-sm ${box}`}>
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconClass}`} aria-hidden="true" />
              <p className="flex-1">{toast.message}</p>
              <button type="button" onClick={() => dismiss(toast.id)} aria-label="Dismiss" className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
