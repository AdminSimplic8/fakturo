import { useEffect, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'

/** Seitenpanel, das von rechts hereingleitet (für Formulare). */
export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 520
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  subtitle?: ReactNode
  children: ReactNode
  footer?: ReactNode
  width?: number
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div
            className="absolute inset-0 bg-slate-900/25 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            initial={{ x: '100%', opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.6 }}
            transition={{ type: 'spring', stiffness: 380, damping: 38 }}
            style={{ width }}
            className="win-safe-top absolute top-2 right-2 bottom-2 flex flex-col overflow-hidden rounded-3xl bg-white shadow-[0_24px_80px_-12px_rgb(15_23_42/0.35)]"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-7 pt-6 pb-5">
              <div className="min-w-0">
                <h2 className="truncate text-[20px] font-semibold tracking-[-0.02em] text-ink">{title}</h2>
                {subtitle && <div className="mt-1 text-[13.5px] text-slate-500">{subtitle}</div>}
              </div>
              <button
                onClick={onClose}
                className="grid size-9 shrink-0 place-items-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-ink"
                aria-label="Schließen"
              >
                <X size={18} />
              </button>
            </header>
            <div className="scroll-area flex-1 px-7 py-6">{children}</div>
            {footer && <footer className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/60 px-7 py-4">{footer}</footer>}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}
