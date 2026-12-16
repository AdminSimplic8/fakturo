import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CheckCircle2, Copy, Download, FileText, Plus, RotateCcw, Trash2 } from 'lucide-react'
import type { Invoice } from '@shared/types'
import { customerDisplayName, formatDate, formatMoney, invoiceGross, isOverdue } from '@shared/calc'
import { emptyInvoice, today } from '@shared/defaults'
import { useStore } from '../lib/store'
import { useInvoiceActions } from '../lib/actions'
import { Page } from '../App'
import { Avatar, Badge, Button, EmptyState, IconButton, PageHeader, SearchInput, cn } from '../components/ui'

export function StatusBadge({ invoice }: { invoice: Invoice }) {
  if (invoice.status === 'paid') return <Badge tone="green">Bezahlt</Badge>
  if (isOverdue(invoice, today())) return <Badge tone="red">Überfällig</Badge>
  return <Badge tone="amber">Offen</Badge>
}

type Filter = 'all' | 'open' | 'overdue' | 'paid'

export function Invoices() {
  const { data, navigate } = useStore()
  const actions = useInvoiceActions()
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const t = today()

  const counts = useMemo(
    () => ({
      all: data.invoices.length,
      open: data.invoices.filter((i) => i.status === 'open' && !isOverdue(i, t)).length,
      overdue: data.invoices.filter((i) => isOverdue(i, t)).length,
      paid: data.invoices.filter((i) => i.status === 'paid').length
    }),
    [data.invoices, t]
  )

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...data.invoices]
      .filter((i) => {
        if (filter === 'open') return i.status === 'open' && !isOverdue(i, t)
        if (filter === 'overdue') return isOverdue(i, t)
        if (filter === 'paid') return i.status === 'paid'
        return true
      })
      .filter((i) => !q || `${i.number} ${customerDisplayName(i.customer)} ${i.items.map((x) => x.name).join(' ')}`.toLowerCase().includes(q))
      .sort((a, b) => (b.date + b.number).localeCompare(a.date + a.number, 'de', { numeric: true }))
  }, [data.invoices, filter, query, t])

  const openSum = data.invoices.filter((i) => i.status === 'open').reduce((s, i) => s + invoiceGross(i, data.settings), 0)
  const newInvoice = () => navigate({ name: 'invoice', invoice: emptyInvoice(data.settings), isNew: true })

  const tabs: { id: Filter; label: string }[] = [
    { id: 'all', label: 'Alle' },
    { id: 'open', label: 'Offen' },
    { id: 'overdue', label: 'Überfällig' },
    { id: 'paid', label: 'Bezahlt' }
  ]

  return (
    <Page>
      <PageHeader
        title="Rechnungen"
        subtitle={`${data.invoices.length} Rechnung${data.invoices.length === 1 ? '' : 'en'} · ${formatMoney(openSum)} offen`}
        actions={
          <>
            <SearchInput value={query} onChange={setQuery} placeholder="Nummer, Kunde, Leistung …" />
            <Button variant="primary" icon={Plus} onClick={newInvoice}>
              Neue Rechnung
            </Button>
          </>
        }
      />

      {data.invoices.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Noch keine Rechnungen"
          text="Erstelle deine erste Rechnung – Kunde wählen, Positionen hinzufügen, fertig."
          action={
            <Button variant="primary" icon={Plus} onClick={newInvoice}>
              Erste Rechnung erstellen
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-4 inline-flex gap-1 rounded-2xl bg-slate-200/50 p-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={cn('relative rounded-xl px-4 py-1.5 text-[13.5px] font-medium transition-colors', filter === tab.id ? 'text-ink' : 'text-slate-500 hover:text-ink')}
              >
                {filter === tab.id && (
                  <motion.span layoutId="inv-tab" className="absolute inset-0 rounded-xl bg-white shadow-sm" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />
                )}
                <span className="relative">
                  {tab.label}
                  <span className={cn('ml-1.5 text-[12px] tabular-nums', tab.id === 'overdue' && counts.overdue ? 'text-rose-500' : 'text-slate-400')}>{counts[tab.id]}</span>
                </span>
              </button>
            ))}
          </div>

          <div className="card overflow-hidden">
            <div className="grid grid-cols-[130px_minmax(0,1fr)_96px_96px_120px_112px_136px] gap-4 border-b border-slate-100 px-5 py-3 text-[12px] font-medium tracking-wide text-slate-400 uppercase">
              <span>Nummer</span>
              <span>Kunde</span>
              <span>Datum</span>
              <span>Fällig</span>
              <span className="text-right">Betrag</span>
              <span>Status</span>
              <span />
            </div>
            <AnimatePresence initial={false}>
              {list.map((inv, i) => (
                <motion.div
                  key={inv.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 12) * 0.02 } }}
                  exit={{ opacity: 0, x: -20, transition: { duration: 0.18 } }}
                  onClick={() => navigate({ name: 'invoice', invoice: inv, isNew: false })}
                  className="group grid cursor-pointer grid-cols-[130px_minmax(0,1fr)_96px_96px_120px_112px_136px] items-center gap-4 border-b border-slate-100 px-5 py-3 transition last:border-0 hover:bg-brand-50/40"
                >
                  <span className="text-[14px] font-medium text-ink">{inv.number}</span>
                  <span className="flex min-w-0 items-center gap-3">
                    <Avatar name={customerDisplayName(inv.customer)} size={30} />
                    <span className="truncate text-[14px] text-slate-700">{customerDisplayName(inv.customer) || '—'}</span>
                  </span>
                  <span className="text-[13.5px] text-slate-500 tabular-nums">{formatDate(inv.date)}</span>
                  <span className={cn('text-[13.5px] tabular-nums', isOverdue(inv, t) ? 'font-medium text-rose-600' : 'text-slate-500')}>{formatDate(inv.dueDate)}</span>
                  <span className="text-right text-[14px] font-semibold text-ink tabular-nums">{formatMoney(invoiceGross(inv, data.settings))}</span>
                  <span>
                    <StatusBadge invoice={inv} />
                  </span>
                  <span className="flex justify-end gap-0.5 opacity-0 transition group-hover:opacity-100" onClick={(e) => e.stopPropagation()}>
                    <IconButton
                      icon={inv.status === 'paid' ? RotateCcw : CheckCircle2}
                      label={inv.status === 'paid' ? 'Wieder auf offen setzen' : 'Als bezahlt markieren'}
                      onClick={() => actions.togglePaid(inv)}
                    />
                    <IconButton icon={Download} label="PDF herunterladen" onClick={() => actions.exportPdf(inv.id)} />
                    <IconButton icon={Copy} label="Duplizieren" onClick={() => actions.duplicate(inv)} />
                    <IconButton icon={Trash2} label="Löschen" tone="danger" onClick={() => actions.remove(inv)} />
                  </span>
                </motion.div>
              ))}
            </AnimatePresence>
            {list.length === 0 && <div className="px-5 py-12 text-center text-[14px] text-slate-400">Keine Rechnungen in dieser Ansicht.</div>}
          </div>
        </>
      )}
    </Page>
  )
}
