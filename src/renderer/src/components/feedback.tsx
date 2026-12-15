import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { Button, cn } from './ui'

// ---------- Toasts ----------

type Tone = 'success' | 'error' | 'info'
interface Toast {
  id: number
  tone: Tone
  title: string
  text?: string
  action?: { label: string; onClick: () => void }
}

interface ConfirmOptions {
  title: string
  text: string
  confirmLabel?: string
  danger?: boolean
}

interface FeedbackValue {
  toast: (t: Omit<Toast, 'id'>) => void
  confirm: (o: ConfirmOptions) => Promise<boolean>
}

const FeedbackContext = createContext<FeedbackValue | null>(null)

const icons = { success: CheckCircle2, error: XCircle, info: Info }
const iconColors = { success: 'text-emerald-500', error: 'text-rose-500', info: 'text-brand-500' }

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const [dialog, setDialog] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<((v: boolean) => void) | null>(null)
  const counter = useRef(0)

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const toast = useCallback(
    (t: Omit<Toast, 'id'>) => {
      const id = ++counter.current
      setToasts((list) => [...list.slice(-3), { ...t, id }])
      setTimeout(() => dismiss(id), t.tone === 'error' ? 7000 : t.action ? 6000 : 3500)
    },
    [dismiss]
  )

  const confirm = useCallback((o: ConfirmOptions) => {
    setDialog(o)
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
    })
  }, [])

  const close = (result: boolean) => {
    resolver.current?.(result)
    resolver.current = null
    setDialog(null)
  }

  return (
    <FeedbackContext.Provider value={{ toast, confirm }}>
      {children}

      {/* Toasts */}
      <div className="pointer-events-none fixed right-6 bottom-6 z-[60] flex w-[380px] flex-col gap-2.5">
        <AnimatePresence initial={false}>
          {toasts.map((t) => {
            const Icon = icons[t.tone]
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 40, transition: { duration: 0.18 } }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-lift backdrop-blur"
              >
                <Icon size={20} className={cn('mt-0.5 shrink-0', iconColors[t.tone])} />
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-semibold text-ink">{t.title}</div>
                  {t.text && <div className="mt-0.5 text-[13px] leading-snug text-slate-500">{t.text}</div>}
                  {t.action && (
                    <button
                      onClick={() => {
                        t.action!.onClick()
                        dismiss(t.id)
                      }}
                      className="mt-2 text-[13px] font-semibold text-brand-600 hover:text-brand-700"
                    >
                      {t.action.label} →
                    </button>
                  )}
                </div>
                <button onClick={() => dismiss(t.id)} className="text-slate-300 transition hover:text-slate-500" aria-label="Schließen">
                  <X size={16} />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>

      {/* Bestätigungsdialog */}
      <AnimatePresence>
        {dialog && (
          <motion.div
            className="fixed inset-0 z-[70] grid place-items-center bg-slate-900/30 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={() => close(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 450, damping: 32 }}
              className="w-[420px] rounded-3xl bg-white p-6 shadow-lift"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div
                className={cn(
                  'mb-4 grid size-11 place-items-center rounded-2xl',
                  dialog.danger ? 'bg-rose-50 text-rose-600' : 'bg-brand-50 text-brand-600'
                )}
              >
                <AlertTriangle size={22} />
              </div>
              <h3 className="text-[17px] font-semibold text-ink">{dialog.title}</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-slate-500">{dialog.text}</p>
              <div className="mt-6 flex justify-end gap-2.5">
                <Button onClick={() => close(false)}>Abbrechen</Button>
                <Button variant={dialog.danger ? 'danger' : 'primary'} onClick={() => close(true)} autoFocus>
                  {dialog.confirmLabel ?? 'Bestätigen'}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </FeedbackContext.Provider>
  )
}

export function useFeedback(): FeedbackValue {
  const ctx = useContext(FeedbackContext)
  if (!ctx) throw new Error('useFeedback außerhalb des FeedbackProvider')
  return ctx
}
