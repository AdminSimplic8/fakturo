import { AnimatePresence, motion } from 'motion/react'
import { useStore } from './lib/store'
import { Sidebar, LogoMark } from './components/Sidebar'
import { Dashboard } from './views/Dashboard'
import { Invoices } from './views/Invoices'
import { InvoiceEditor } from './views/InvoiceEditor'
import { Customers } from './views/Customers'
import { Products } from './views/Products'
import { SettingsView } from './views/Settings'
import { Welcome } from './views/Welcome'

export function App() {
  const { ready, view, data } = useStore()

  if (!ready) {
    return (
      <div className="grid h-full place-items-center">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
          <LogoMark size={56} />
        </motion.div>
      </div>
    )
  }

  const key = view.name === 'invoice' ? `invoice-${view.invoice.id}` : view.name

  return (
    <div className="flex h-full">
      <Sidebar />
      <main className="relative flex min-w-0 flex-1 flex-col">
        <div className="aurora" />
        <div className="drag relative h-11 shrink-0" />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={key}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative min-h-0 flex-1"
          >
            {view.name === 'dashboard' && <Dashboard />}
            {view.name === 'invoices' && <Invoices />}
            {view.name === 'invoice' && <InvoiceEditor initial={view.invoice} isNew={view.isNew} />}
            {view.name === 'customers' && <Customers openId={view.openId} />}
            {view.name === 'products' && <Products />}
            {view.name === 'settings' && <SettingsView />}
          </motion.div>
        </AnimatePresence>
      </main>
      <AnimatePresence>{!data.settings.onboarded && <Welcome />}</AnimatePresence>
    </div>
  )
}

/** Standard-Seitencontainer mit Scrollbereich. */
export function Page({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="scroll-area h-full px-10 pt-2 pb-16">
      <div className={wide ? 'mx-auto max-w-[1400px]' : 'mx-auto max-w-[1180px]'}>{children}</div>
    </div>
  )
}
