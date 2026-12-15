import { motion } from 'motion/react'
import { FileText, LayoutDashboard, Package, Plus, Settings, ShieldCheck, Users, type LucideIcon } from 'lucide-react'
import { emptyInvoice, today } from '@shared/defaults'
import { isOverdue } from '@shared/calc'
import { useStore, type View } from '../lib/store'
import { cn } from './ui'

export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="fk-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="1" stopColor="#a855f7" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="url(#fk-g)" />
      <path
        d="M21 16h22a3 3 0 0 1 3 3v29l-4.5-3-4.5 3-4.5-3-4.5 3-4.5-3-4.5 3V19a3 3 0 0 1 3-3Z"
        fill="#fff"
        opacity="0.96"
      />
      <rect x="25" y="24" width="14" height="3.2" rx="1.6" fill="#6366f1" />
      <rect x="25" y="31" width="9" height="3.2" rx="1.6" fill="#a5b4fc" />
    </svg>
  )
}

const NAV: { view: View['name']; label: string; icon: LucideIcon }[] = [
  { view: 'dashboard', label: 'Übersicht', icon: LayoutDashboard },
  { view: 'invoices', label: 'Rechnungen', icon: FileText },
  { view: 'customers', label: 'Kunden', icon: Users },
  { view: 'products', label: 'Produkte', icon: Package }
]

export function Sidebar() {
  const { view, navigate, data } = useStore()
  const isMac = window.api.platform === 'darwin'
  const active = view.name === 'invoice' ? 'invoices' : view.name
  const t = today()
  const openCount = data.invoices.filter((i) => i.status === 'open').length
  const overdueCount = data.invoices.filter((i) => isOverdue(i, t)).length

  const go = (name: View['name']) => navigate({ name } as View)

  const item = (name: View['name'], label: string, Icon: LucideIcon, badge?: number, badgeTone?: 'red' | 'brand') => {
    const isActive = active === name
    return (
      <button
        key={name}
        onClick={() => go(name)}
        className={cn(
          'relative flex h-10 w-full items-center gap-3 rounded-xl px-3 text-[14px] font-medium transition-colors',
          isActive ? 'text-ink' : 'text-slate-500 hover:bg-white/60 hover:text-ink'
        )}
      >
        {isActive && (
          <motion.span
            layoutId="nav-pill"
            className="absolute inset-0 rounded-xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.06),0_4px_12px_-4px_rgb(15_23_42/0.1)] ring-1 ring-slate-200/70"
            transition={{ type: 'spring', stiffness: 500, damping: 38 }}
          />
        )}
        <Icon size={18} strokeWidth={2} className={cn('relative', isActive && 'text-brand-600')} />
        <span className="relative">{label}</span>
        {!!badge && (
          <span
            className={cn(
              'relative ml-auto rounded-full px-2 py-0.5 text-[11.5px] font-semibold tabular-nums',
              badgeTone === 'red' ? 'bg-rose-100 text-rose-700' : 'bg-brand-100 text-brand-700'
            )}
          >
            {badge}
          </span>
        )}
      </button>
    )
  }

  return (
    <aside className="relative z-10 flex w-[248px] shrink-0 flex-col border-r border-slate-200/70 bg-[#eef0f6]/70 px-3.5 pb-4">
      <div className={cn('drag flex items-center gap-2.5 px-1.5', isMac ? 'h-[92px] items-end pb-5' : 'h-[76px]')}>
        <LogoMark />
        <div>
          <div className="text-[17px] font-bold tracking-[-0.02em] text-ink">Fakturo</div>
          <div className="-mt-0.5 text-[11.5px] text-slate-400">Rechnungen. Einfach.</div>
        </div>
      </div>

      <motion.button
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => navigate({ name: 'invoice', invoice: emptyInvoice(data.settings), isNew: true })}
        className="group mb-5 flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 text-[14px] font-semibold text-white shadow-[0_8px_20px_-8px_rgb(99_102_241/0.8)]"
      >
        <Plus size={18} strokeWidth={2.5} className="transition-transform duration-300 group-hover:rotate-90" />
        Neue Rechnung
      </motion.button>

      <nav className="flex flex-col gap-1">
        {NAV.map((n) =>
          item(
            n.view,
            n.label,
            n.icon,
            n.view === 'invoices' ? overdueCount || openCount : undefined,
            overdueCount ? 'red' : 'brand'
          )
        )}
      </nav>

      <div className="mt-auto flex flex-col gap-1">
        {item('settings', 'Einstellungen', Settings)}
        <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-slate-200/70 bg-white/50 px-3 py-2.5">
          <ShieldCheck size={17} className="shrink-0 text-emerald-500" />
          <div className="min-w-0 text-[12px] leading-tight">
            <div className="font-medium text-slate-600">Lokal gespeichert</div>
            <div className="truncate text-slate-400">{data.settings.company.name || 'Keine Cloud, keine Konten'}</div>
          </div>
        </div>
      </div>
    </aside>
  )
}
