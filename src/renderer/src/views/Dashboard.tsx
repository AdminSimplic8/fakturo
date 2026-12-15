import { useEffect, useMemo } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { AlertCircle, ArrowRight, CheckCircle2, Clock, FileText, Package, Plus, UserPlus, Users } from 'lucide-react'
import { customerDisplayName, formatDate, formatMoney, invoiceGross, isOverdue } from '@shared/calc'
import { emptyInvoice, today } from '@shared/defaults'
import { useStore } from '../lib/store'
import { Page } from '../App'
import { Avatar, Button, listItem } from '../components/ui'
import { StatusBadge } from './Invoices'

function AnimatedMoney({ value }: { value: number }) {
  const mv = useMotionValue(0)
  const text = useTransform(mv, (v) => formatMoney(v))
  useEffect(() => {
    const controls = animate(mv, value, { duration: 0.9, ease: [0.22, 1, 0.36, 1] })
    return () => controls.stop()
  }, [value, mv])
  return <motion.span>{text}</motion.span>
}

const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']

export function Dashboard() {
  const { data, navigate } = useStore()
  const { invoices, settings, customers, products } = data
  const t = today()
  const year = t.slice(0, 4)

  const stats = useMemo(() => {
    let open = 0
    let openCount = 0
    let overdue = 0
    let overdueCount = 0
    let paidYear = 0
    for (const inv of invoices) {
      const gross = invoiceGross(inv, settings)
      if (isOverdue(inv, t)) {
        overdue += gross
        overdueCount++
      } else if (inv.status === 'open') {
        open += gross
        openCount++
      }
      if (inv.status === 'paid' && inv.date.startsWith(year)) paidYear += gross
    }
    return { open, openCount, overdue, overdueCount, paidYear }
  }, [invoices, settings, t, year])

  const months = useMemo(() => {
    const now = new Date()
    const list = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      return { key, label: MONTHS[d.getMonth()], total: 0 }
    })
    for (const inv of invoices) {
      const m = list.find((x) => inv.date.startsWith(x.key))
      if (m) m.total += invoiceGross(inv, settings)
    }
    return list
  }, [invoices, settings])
  const maxMonth = Math.max(...months.map((m) => m.total), 1)

  const recent = [...invoices].sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt)).slice(0, 6)

  const hour = new Date().getHours()
  const greeting = hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Guten Tag' : 'Guten Abend'
  const who = settings.company.owner?.split(' ')[0] || ''

  const kpis = [
    { label: 'Offen', value: stats.open, sub: `${stats.openCount} Rechnung${stats.openCount === 1 ? '' : 'en'}`, icon: Clock, tint: 'from-brand-500 to-violet-500' },
    { label: 'Überfällig', value: stats.overdue, sub: `${stats.overdueCount} Rechnung${stats.overdueCount === 1 ? '' : 'en'}`, icon: AlertCircle, tint: 'from-rose-500 to-orange-400' },
    { label: `Bezahlt ${year}`, value: stats.paidYear, sub: 'Umsatz brutto', icon: CheckCircle2, tint: 'from-emerald-500 to-teal-400' }
  ]

  const newInvoice = () => navigate({ name: 'invoice', invoice: emptyInvoice(settings), isNew: true })

  return (
    <Page>
      <div className="mb-8 flex items-end justify-between">
        <div>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-[14px] font-medium text-brand-600">
            {new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}
          </motion.p>
          <h1 className="mt-1 text-[30px] font-semibold tracking-[-0.03em] text-ink">
            {greeting}
            {who ? `, ${who}` : ''} 👋
          </h1>
        </div>
        <Button variant="primary" icon={Plus} onClick={newInvoice}>
          Neue Rechnung
        </Button>
      </div>

      {/* Kennzahlen */}
      <div className="grid grid-cols-3 gap-5">
        {kpis.map((k, i) => (
          <motion.div
            key={k.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            whileHover={{ y: -3 }}
            className="card group relative cursor-default overflow-hidden p-5"
          >
            <div className={`absolute -top-10 -right-10 size-32 rounded-full bg-gradient-to-br ${k.tint} opacity-[0.08] transition-opacity duration-300 group-hover:opacity-[0.14]`} />
            <div className="flex items-center gap-2.5">
              <div className={`grid size-9 place-items-center rounded-xl bg-gradient-to-br ${k.tint} text-white shadow-sm`}>
                <k.icon size={18} />
              </div>
              <span className="text-[14px] font-medium text-slate-500">{k.label}</span>
            </div>
            <div className="mt-4 text-[28px] font-semibold tracking-[-0.03em] text-ink tabular-nums">
              <AnimatedMoney value={k.value} />
            </div>
            <div className="mt-0.5 text-[13px] text-slate-400">{k.sub}</div>
          </motion.div>
        ))}
      </div>

      <div className="mt-5 grid grid-cols-[1.35fr_1fr] gap-5">
        {/* Letzte Rechnungen */}
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="card p-2">
          <div className="flex items-center justify-between px-4 pt-3 pb-2">
            <h2 className="text-[15px] font-semibold text-ink">Letzte Rechnungen</h2>
            <button onClick={() => navigate({ name: 'invoices' })} className="flex items-center gap-1 text-[13px] font-medium text-brand-600 hover:text-brand-700">
              Alle anzeigen <ArrowRight size={14} />
            </button>
          </div>
          {recent.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <FileText size={28} className="text-slate-300" />
              <p className="mt-3 text-[14px] text-slate-500">Noch keine Rechnungen – leg gleich die erste an.</p>
              <Button className="mt-4" variant="soft" icon={Plus} onClick={newInvoice}>
                Erste Rechnung erstellen
              </Button>
            </div>
          ) : (
            <ul>
              {recent.map((inv, i) => (
                <motion.li key={inv.id} custom={i} variants={listItem} initial="hidden" animate="show">
                  <button
                    onClick={() => navigate({ name: 'invoice', invoice: inv, isNew: false })}
                    className="flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-left transition hover:bg-slate-50"
                  >
                    <Avatar name={customerDisplayName(inv.customer)} size={34} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[14px] font-medium text-ink">{customerDisplayName(inv.customer) || 'Ohne Kunde'}</div>
                      <div className="text-[12.5px] text-slate-400">
                        {inv.number} · {formatDate(inv.date)}
                      </div>
                    </div>
                    <StatusBadge invoice={inv} />
                    <div className="w-28 text-right text-[14px] font-semibold text-ink tabular-nums">{formatMoney(invoiceGross(inv, settings))}</div>
                  </button>
                </motion.li>
              ))}
            </ul>
          )}
        </motion.section>

        <div className="flex flex-col gap-5">
          {/* Umsatz der letzten Monate */}
          <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="card p-5">
            <h2 className="text-[15px] font-semibold text-ink">Rechnungsvolumen</h2>
            <p className="text-[12.5px] text-slate-400">Letzte 6 Monate, brutto</p>
            <div className="mt-5 flex h-36 items-end gap-3">
              {months.map((m, i) => (
                <div key={m.key} className="group flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <div className="relative flex w-full flex-1 items-end">
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${Math.max((m.total / maxMonth) * 100, m.total ? 6 : 3)}%` }}
                      transition={{ delay: 0.25 + i * 0.05, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                      className={`w-full rounded-lg ${m.total ? 'bg-gradient-to-t from-brand-600 to-violet-400' : 'bg-slate-100'}`}
                    />
                    {m.total > 0 && (
                      <div className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 rounded-md bg-ink px-2 py-1 text-[11px] whitespace-nowrap text-white opacity-0 transition group-hover:opacity-100">
                        {formatMoney(m.total)}
                      </div>
                    )}
                  </div>
                  <span className="text-[12px] text-slate-400">{m.label}</span>
                </div>
              ))}
            </div>
          </motion.section>

          {/* Schnellzugriff */}
          <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="card grid grid-cols-2 gap-2 p-2">
            <button onClick={() => navigate({ name: 'customers', openId: 'new' })} className="flex items-center gap-3 rounded-xl p-3 text-left transition hover:bg-slate-50">
              <div className="grid size-10 place-items-center rounded-xl bg-sky-50 text-sky-600">
                <UserPlus size={19} />
              </div>
              <div>
                <div className="text-[14px] font-medium text-ink">Neuer Kunde</div>
                <div className="text-[12.5px] text-slate-400">
                  <Users size={11} className="mr-1 inline" />
                  {customers.length} gespeichert
                </div>
              </div>
            </button>
            <button onClick={() => navigate({ name: 'products' })} className="flex items-center gap-3 rounded-xl p-3 text-left transition hover:bg-slate-50">
              <div className="grid size-10 place-items-center rounded-xl bg-amber-50 text-amber-600">
                <Package size={19} />
              </div>
              <div>
                <div className="text-[14px] font-medium text-ink">Produkte</div>
                <div className="text-[12.5px] text-slate-400">{products.length} gespeichert</div>
              </div>
            </button>
          </motion.section>
        </div>
      </div>
    </Page>
  )
}
