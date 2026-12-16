import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, Reorder, motion, useDragControls } from 'motion/react'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  FileDown,
  FileText,
  GripVertical,
  Loader2,
  Mail,
  Maximize2,
  Package,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
  X
} from 'lucide-react'
import type { Customer, Invoice, InvoiceItem, Settings } from '@shared/types'
import {
  calcTotals,
  customerDisplayName,
  formatInvoiceNumber,
  formatMoney,
  nextInvoiceCounter,
  yearOf,
  formatRate,
  lineNet,
  snapshotCustomer
} from '@shared/calc'
import { UNITS, addDays, diffDays, emptyCustomer, emptyItem, today } from '@shared/defaults'
import { useStore } from '../lib/store'
import { useInvoiceActions } from '../lib/actions'
import { useFeedback } from '../components/feedback'
import { Avatar, Button, Field, Input, MoneyInput, NumberInput, Select, Textarea, cn } from '../components/ui'
import { Popover } from '../components/Popover'
import { InvoicePreview } from '../components/InvoicePreview'
import { CustomerSheet } from './Customers'
import { StatusBadge } from './Invoices'

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

/** Vergleichswert ohne Zeitstempel, um unnötiges Speichern zu vermeiden. */
const fingerprint = (i: Invoice) => JSON.stringify({ ...i, updatedAt: '' })

const cleanError = (e: unknown) =>
  String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/, '')

export function InvoiceEditor({ initial, isNew }: { initial: Invoice; isNew: boolean }) {
  const { data, saveInvoice, navigate } = useStore()
  const { settings, customers, products } = data
  const { toast } = useFeedback()
  const actions = useInvoiceActions()

  const [inv, setInv] = useState<Invoice>(initial)
  const [saveState, setSaveState] = useState<SaveState>(isNew ? 'idle' : 'saved')
  const [busy, setBusy] = useState<string | null>(null)
  const [fullPreview, setFullPreview] = useState(false)
  const [customerSheet, setCustomerSheet] = useState<Customer | null>(null)

  // --- Automatisches Speichern (seriell, damit eine neue Rechnung nur EINE Nummer bekommt) ---
  const latest = useRef(inv)
  latest.current = inv
  const assignedNumber = useRef(initial.number)
  const lastSaved = useRef(isNew ? '' : fingerprint(initial))
  const queue = useRef<Promise<boolean>>(Promise.resolve(true))
  const deleted = useRef(false)

  const canSave = (i: Invoice) => i.customer !== null || i.items.length > 0

  const persist = useCallback((): Promise<boolean> => {
    queue.current = queue.current.then(async () => {
      const current = latest.current
      if (deleted.current || !canSave(current)) return false
      const toSave = { ...current, number: current.number || assignedNumber.current }
      if (fingerprint(toSave) === lastSaved.current) return true
      setSaveState('saving')
      try {
        const saved = await saveInvoice(toSave)
        assignedNumber.current = saved.number
        lastSaved.current = fingerprint({ ...toSave, number: saved.number })
        setInv((prev) => (prev.number ? prev : { ...prev, number: saved.number }))
        setSaveState('saved')
        return true
      } catch (e) {
        setSaveState('error')
        toast({ tone: 'error', title: 'Speichern fehlgeschlagen', text: cleanError(e) })
        return false
      }
    })
    return queue.current
  }, [saveInvoice, toast])

  useEffect(() => {
    if (deleted.current || !canSave(inv) || fingerprint({ ...inv, number: inv.number || assignedNumber.current }) === lastSaved.current) return
    setSaveState('saving')
    const timer = setTimeout(() => void persist(), 550)
    return () => clearTimeout(timer)
  }, [inv, persist])

  // Beim Verlassen ausstehende Änderungen sichern
  useEffect(() => () => void persist(), [persist])

  const update = (patch: Partial<Invoice>) => setInv((prev) => ({ ...prev, ...patch }))
  const updateItem = (id: string, patch: Partial<InvoiceItem>) =>
    setInv((prev) => ({ ...prev, items: prev.items.map((it) => (it.id === id ? { ...it, ...patch } : it)) }))
  const removeItem = (id: string) => setInv((prev) => ({ ...prev, items: prev.items.filter((it) => it.id !== id) }))
  const addItem = (item: InvoiceItem) => setInv((prev) => ({ ...prev, items: [...prev.items, item] }))

  const selectCustomer = (c: Customer) => update({ customerId: c.id, customer: snapshotCustomer(c) })

  const totals = useMemo(() => calcTotals(inv.items, settings.tax.smallBusiness), [inv.items, settings.tax.smallBusiness])
  const previewYear = yearOf(inv.date)
  const previewNumber = inv.number || formatInvoiceNumber(settings, nextInvoiceCounter(settings, previewYear, data.invoices), previewYear)
  const term = diffDays(inv.date, inv.dueDate)

  // --- Aktionen ---
  const run = async (key: string, fn: () => Promise<unknown>) => {
    if (!inv.customer) {
      toast({ tone: 'error', title: 'Bitte zuerst einen Kunden auswählen' })
      return
    }
    setBusy(key)
    try {
      if (!(await persist())) return
      await fn()
    } finally {
      setBusy(null)
    }
  }

  const togglePaid = async () => {
    const paid = inv.status !== 'paid'
    update({ status: paid ? 'paid' : 'open', paidAt: paid ? today() : null })
    toast({ tone: 'success', title: paid ? 'Als bezahlt markiert' : 'Wieder auf offen gesetzt' })
  }

  const remove = async () => {
    // Noch nie gespeichert -> einfach verwerfen
    if (lastSaved.current === '' && !inv.number && !assignedNumber.current) {
      deleted.current = true
      navigate({ name: 'invoices' })
      return
    }
    await queue.current
    const ok = await actions.remove({ ...inv, number: inv.number || assignedNumber.current })
    if (ok) {
      deleted.current = true // nichts mehr nachspeichern
      navigate({ name: 'invoices' })
    }
  }

  return (
    <div className="flex h-full flex-col">
      {/* Kopfzeile */}
      <div className="flex items-center gap-4 px-10 pb-5">
        <button
          onClick={() => navigate({ name: 'invoices' })}
          className="grid size-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:text-ink"
          aria-label="Zurück"
        >
          <ArrowLeft size={18} />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="truncate text-[24px] font-semibold tracking-[-0.025em] text-ink">
              {inv.number ? `Rechnung ${inv.number}` : 'Neue Rechnung'}
            </h1>
            {inv.number && <StatusBadge invoice={inv} />}
          </div>
          <SaveIndicator state={saveState} />
        </div>

        <div className="ml-auto flex items-center gap-2">
          {inv.number && (
            <Button variant="ghost" icon={inv.status === 'paid' ? RotateCcw : CheckCircle2} onClick={togglePaid}>
              {inv.status === 'paid' ? 'Auf offen setzen' : 'Als bezahlt markieren'}
            </Button>
          )}
          <Button icon={busy === 'docx' ? Loader2 : FileText} onClick={() => run('docx', () => actions.exportDocx(inv.id))} disabled={!!busy}>
            Word
          </Button>
          <Button icon={busy === 'pdf' ? Loader2 : FileDown} onClick={() => run('pdf', () => actions.exportPdf(inv.id))} disabled={!!busy}>
            PDF
          </Button>
          <Button
            variant="primary"
            icon={busy === 'mail' ? Loader2 : Mail}
            onClick={() => run('mail', () => actions.sendEmail(latest.current))}
            disabled={!!busy}
          >
            Per E-Mail senden
          </Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-6 px-10">
        {/* Formular */}
        <div className="scroll-area -mr-3 min-w-0 flex-1 pr-3 pb-16">
          <div className="flex flex-col gap-5">
            <Section title="Kunde" step={1}>
              <CustomerPicker
                customers={customers}
                selected={inv.customer ? customers.find((c) => c.id === inv.customerId) ?? null : null}
                snapshotName={customerDisplayName(inv.customer)}
                snapshotLines={inv.customer ? [inv.customer.street, [inv.customer.zip, inv.customer.city].filter(Boolean).join(' '), inv.customer.email].filter(Boolean) : []}
                onSelect={selectCustomer}
                onCreate={() => setCustomerSheet(emptyCustomer())}
                onClear={() => update({ customerId: null, customer: null })}
              />
            </Section>

            <Section title="Rechnungsdaten" step={2}>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Rechnungsdatum">
                  <Input
                    type="date"
                    value={inv.date}
                    onChange={(e) => e.target.value && update({ date: e.target.value, dueDate: addDays(e.target.value, Math.max(term, 0)) })}
                  />
                </Field>
                {settings.invoice.showServiceDate && (
                  <Field label="Leistungsdatum / -zeitraum">
                    <Input value={inv.serviceDate} onChange={(e) => update({ serviceDate: e.target.value })} placeholder="wie Rechnungsdatum" />
                  </Field>
                )}
                {settings.invoice.showDueDate && (
                  <Field label="Zahlbar bis">
                    <Input type="date" value={inv.dueDate} onChange={(e) => update({ dueDate: e.target.value })} />
                    <div className="mt-2 flex gap-1.5">
                      {[7, 14, 30].map((d) => (
                        <button
                          key={d}
                          onClick={() => update({ dueDate: addDays(inv.date, d) })}
                          className={cn(
                            'rounded-lg px-2.5 py-1 text-[12px] font-medium transition',
                            term === d ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          )}
                        >
                          {d} Tage
                        </button>
                      ))}
                    </div>
                  </Field>
                )}
                <Field label="Rechnungsnummer" hint={!inv.number ? 'Wird beim Speichern automatisch vergeben.' : undefined}>
                  <Input value={inv.number} onChange={(e) => update({ number: e.target.value })} placeholder={previewNumber} />
                </Field>
              </div>
              {(!settings.invoice.showServiceDate || !settings.invoice.showDueDate) && (
                <p className="mt-3 text-[12.5px] text-slate-400">
                  Leistungsdatum, „Zahlbar bis“ und Anrede kannst du unter{' '}
                  <button onClick={() => navigate({ name: 'settings' })} className="font-medium text-brand-600 hover:underline">
                    Einstellungen → Rechnungsvorlage
                  </button>{' '}
                  ein- oder ausblenden.
                </p>
              )}
            </Section>

            <Section title="Positionen" step={3}>
              <ItemsEditor
                items={inv.items}
                settings={settings}
                onReorder={(items) => update({ items })}
                onChange={updateItem}
                onRemove={removeItem}
              />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <ProductPicker settings={settings} products={products} onPick={(p) => addItem(emptyItem(settings, p))} />
                <Button variant="ghost" icon={Plus} onClick={() => addItem(emptyItem(settings))}>
                  Freie Position
                </Button>
              </div>

              <div className="mt-5 ml-auto w-full max-w-[320px] space-y-1.5 border-t border-slate-100 pt-4 text-[14px]">
                {!settings.tax.smallBusiness && (
                  <>
                    <Row label="Netto" value={formatMoney(totals.net)} />
                    {totals.taxGroups.map((g) => (
                      <Row key={g.rate} label={`USt ${formatRate(g.rate)}`} value={formatMoney(g.tax)} />
                    ))}
                  </>
                )}
                <div className="flex items-baseline justify-between pt-1.5">
                  <span className="font-semibold text-ink">Gesamt</span>
                  <motion.span key={totals.gross} initial={{ scale: 1.08 }} animate={{ scale: 1 }} className="text-[20px] font-semibold tracking-tight text-ink tabular-nums">
                    {formatMoney(totals.gross)}
                  </motion.span>
                </div>
              </div>
            </Section>

            <Section title="Texte" step={4}>
              <div className="space-y-4">
                <Field label="Einleitung">
                  <Textarea rows={2} value={inv.introText} onChange={(e) => update({ introText: e.target.value })} />
                </Field>
                <Field label="Schlusstext" hint="Platzhalter wie {faellig} oder {nummer} werden automatisch ersetzt.">
                  <Textarea rows={4} value={inv.closingText} onChange={(e) => update({ closingText: e.target.value })} />
                </Field>
              </div>
            </Section>

            <button onClick={remove} className="mx-auto flex items-center gap-2 py-2 text-[13px] font-medium text-slate-400 transition hover:text-rose-600">
              <Trash2 size={14} /> Rechnung löschen
            </button>
          </div>
        </div>

        {/* Vorschau */}
        <div className="scroll-area w-[44%] max-w-[620px] min-w-[360px] shrink-0 pb-16">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[13px] font-medium text-slate-500">Live-Vorschau</span>
            <button onClick={() => setFullPreview(true)} className="flex items-center gap-1.5 text-[13px] font-medium text-brand-600 hover:text-brand-700">
              <Maximize2 size={14} /> Vergrößern
            </button>
          </div>
          <button onClick={() => setFullPreview(true)} className="block w-full cursor-zoom-in text-left">
            <InvoicePreview invoice={inv} settings={settings} numberPlaceholder={previewNumber} />
          </button>
        </div>
      </div>

      {/* Große Vorschau */}
      <AnimatePresence>
        {fullPreview && (
          <motion.div
            className="fixed inset-0 z-50 flex justify-center overflow-auto bg-slate-900/40 px-8 py-10 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setFullPreview(false)}
          >
            <button className="win-safe-top fixed top-5 right-6 z-10 grid size-10 place-items-center rounded-full bg-white/90 text-slate-600 shadow-lg" aria-label="Schließen">
              <X size={18} />
            </button>
            <motion.div
              initial={{ y: 30, scale: 0.97 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: 20, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="h-fit w-[794px]"
              onClick={(e) => e.stopPropagation()}
            >
              <InvoicePreview invoice={inv} settings={settings} numberPlaceholder={previewNumber} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <CustomerSheet
        customer={customerSheet}
        onClose={() => setCustomerSheet(null)}
        onSaved={(c) => {
          selectCustomer(c)
          setCustomerSheet(null)
        }}
      />
    </div>
  )
}

// ---------- Teilkomponenten ----------

function Section({ title, step, children }: { title: string; step: number; children: React.ReactNode }) {
  return (
    <section className="card p-6">
      <h2 className="mb-4 flex items-center gap-2.5 text-[15px] font-semibold text-ink">
        <span className="grid size-6 place-items-center rounded-lg bg-brand-50 text-[12px] font-semibold text-brand-600">{step}</span>
        {title}
      </h2>
      {children}
    </section>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-slate-500">
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  )
}

function SaveIndicator({ state }: { state: SaveState }) {
  const content = {
    idle: { icon: null, text: 'Wird automatisch gespeichert, sobald du loslegst', cls: 'text-slate-400' },
    saving: { icon: <Loader2 size={13} className="animate-spin" />, text: 'Speichert …', cls: 'text-slate-400' },
    saved: { icon: <Check size={13} />, text: 'Alle Änderungen gespeichert', cls: 'text-emerald-600' },
    error: { icon: <X size={13} />, text: 'Nicht gespeichert', cls: 'text-rose-600' }
  }[state]
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={state}
        initial={{ opacity: 0, y: 3 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -3 }}
        transition={{ duration: 0.15 }}
        className={cn('mt-0.5 flex items-center gap-1.5 text-[12.5px] font-medium', content.cls)}
      >
        {content.icon}
        {content.text}
      </motion.div>
    </AnimatePresence>
  )
}

function CustomerPicker({
  customers,
  selected,
  snapshotName,
  snapshotLines,
  onSelect,
  onCreate,
  onClear
}: {
  customers: Customer[]
  selected: Customer | null
  snapshotName: string
  snapshotLines: string[]
  onSelect: (c: Customer) => void
  onCreate: () => void
  onClear: () => void
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const filtered = customers
    .filter((c) => `${customerDisplayName(c)} ${c.firstName} ${c.lastName} ${c.city} ${c.number}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => customerDisplayName(a).localeCompare(customerDisplayName(b), 'de'))
  const hasCustomer = !!snapshotName

  return (
    <div className="relative">
      {hasCustomer ? (
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <Avatar name={snapshotName} size={44} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-semibold text-ink">{snapshotName}</div>
            <div className="truncate text-[13px] text-slate-500">{snapshotLines.join(' · ') || 'Keine Adresse hinterlegt'}</div>
          </div>
          <Button size="sm" onClick={() => setOpen(true)}>
            Ändern
          </Button>
          <button onClick={onClear} className="text-slate-300 transition hover:text-slate-500" aria-label="Kunde entfernen">
            <X size={16} />
          </button>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-slate-200 p-4 text-left transition hover:border-brand-300 hover:bg-brand-50/40"
        >
          <div className="grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
            <UserPlus size={20} />
          </div>
          <div className="flex-1">
            <div className="text-[14.5px] font-medium text-ink">Kunde auswählen</div>
            <div className="text-[13px] text-slate-500">Aus deinen {customers.length} Kunden wählen oder neu anlegen</div>
          </div>
          <ChevronDown size={18} className="text-slate-400" />
        </button>
      )}

      <Popover open={open} onClose={() => setOpen(false)} className="w-full">
        <div className="border-b border-slate-100 p-2">
          <div className="relative">
            <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Kunde suchen …" className="input border-0 pl-9 shadow-none focus:ring-0" />
          </div>
        </div>
        <div className="scroll-area max-h-72 p-1.5">
          {filtered.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                onSelect(c)
                setOpen(false)
                setQ('')
              }}
              className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-slate-50', selected?.id === c.id && 'bg-brand-50/60')}
            >
              <Avatar name={customerDisplayName(c)} size={30} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14px] font-medium text-ink">{customerDisplayName(c)}</div>
                <div className="truncate text-[12.5px] text-slate-400">{[c.number, c.city].filter(Boolean).join(' · ')}</div>
              </div>
              {selected?.id === c.id && <Check size={16} className="text-brand-600" />}
            </button>
          ))}
          {filtered.length === 0 && <div className="px-3 py-4 text-center text-[13px] text-slate-400">Kein Kunde gefunden</div>}
        </div>
        <button
          onClick={() => {
            setOpen(false)
            onCreate()
          }}
          className="flex w-full items-center gap-2 border-t border-slate-100 px-4 py-3 text-[14px] font-medium text-brand-600 transition hover:bg-brand-50/50"
        >
          <Plus size={16} /> Neuen Kunden anlegen
        </button>
      </Popover>
    </div>
  )
}

function ProductPicker({ products, settings, onPick }: { products: import('@shared/types').Product[]; settings: Settings; onPick: (p: import('@shared/types').Product) => void }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const filtered = products
    .filter((p) => `${p.name} ${p.description}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'))
  return (
    <div className="relative">
      <Button variant="soft" icon={Package} onClick={() => setOpen(true)}>
        Produkt hinzufügen
      </Button>
      <Popover open={open} onClose={() => setOpen(false)} className="w-[380px]">
        <div className="border-b border-slate-100 p-2">
          <div className="relative">
            <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Produkt suchen …" className="input border-0 pl-9 shadow-none focus:ring-0" />
          </div>
        </div>
        <div className="scroll-area max-h-72 p-1.5">
          {filtered.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                onPick(p)
                setOpen(false)
                setQ('')
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-slate-50"
            >
              <div className="grid size-8 place-items-center rounded-lg bg-amber-50 text-amber-600">
                <Package size={15} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14px] font-medium text-ink">{p.name}</div>
                <div className="text-[12.5px] text-slate-400">
                  pro {p.unit}
                  {!settings.tax.smallBusiness && ` · ${formatRate(p.taxRate)} USt`}
                </div>
              </div>
              <span className="text-[14px] font-semibold text-ink tabular-nums">{formatMoney(p.price)}</span>
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="px-3 py-5 text-center text-[13px] text-slate-400">
              {products.length ? 'Kein Produkt gefunden' : 'Noch keine Produkte angelegt – nutze „Freie Position“ oder lege Produkte im Bereich Produkte an.'}
            </div>
          )}
        </div>
      </Popover>
    </div>
  )
}

function ItemsEditor({
  items,
  settings,
  onReorder,
  onChange,
  onRemove
}: {
  items: InvoiceItem[]
  settings: Settings
  onReorder: (items: InvoiceItem[]) => void
  onChange: (id: string, patch: Partial<InvoiceItem>) => void
  onRemove: (id: string) => void
}) {
  if (items.length === 0) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-slate-200 px-6 py-8 text-center text-[13.5px] text-slate-400">
        Noch keine Positionen. Füge ein Produkt oder eine freie Position hinzu.
      </div>
    )
  }
  return (
    <Reorder.Group axis="y" values={items} onReorder={onReorder} className="flex flex-col gap-2.5">
      <AnimatePresence initial={false}>
        {items.map((item, idx) => (
          <ItemRow key={item.id} item={item} index={idx} settings={settings} onChange={onChange} onRemove={onRemove} />
        ))}
      </AnimatePresence>
    </Reorder.Group>
  )
}

function ItemRow({
  item,
  index,
  settings,
  onChange,
  onRemove
}: {
  item: InvoiceItem
  index: number
  settings: Settings
  onChange: (id: string, patch: Partial<InvoiceItem>) => void
  onRemove: (id: string) => void
}) {
  const controls = useDragControls()
  const [showDesc, setShowDesc] = useState(!!item.description)
  const small = settings.tax.smallBusiness
  const rates = settings.tax.rates.includes(item.taxRate) ? settings.tax.rates : [...settings.tax.rates, item.taxRate]

  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={controls}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, marginTop: -10, transition: { duration: 0.2 } }}
      whileDrag={{ scale: 1.015, boxShadow: '0 18px 40px -12px rgb(15 23 42 / 0.25)' }}
      className="group relative rounded-2xl border border-slate-200 bg-white p-3.5 pl-10"
    >
      <button
        onPointerDown={(e) => controls.start(e)}
        className="absolute top-3.5 left-2.5 flex cursor-grab flex-col items-center gap-0.5 text-slate-300 hover:text-slate-500 active:cursor-grabbing"
        aria-label="Verschieben"
      >
        <span className="text-[11px] font-semibold text-slate-400">{index + 1}</span>
        <GripVertical size={16} />
      </button>

      <div className="flex items-center gap-3">
        <Input
          className="input-sm font-medium"
          value={item.name}
          onChange={(e) => onChange(item.id, { name: e.target.value })}
          placeholder="Bezeichnung, z. B. Webdesign"
          autoFocus={!item.name && !item.productId}
        />
        <span className="w-[104px] shrink-0 text-right text-[14.5px] font-semibold text-ink tabular-nums">{formatMoney(lineNet(item))}</span>
        <button
          onClick={() => onRemove(item.id)}
          className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-300 transition hover:bg-rose-50 hover:text-rose-600"
          aria-label="Position entfernen"
        >
          <Trash2 size={15} />
        </button>
      </div>

      {showDesc ? (
        <Textarea
          className="input-sm mt-2 text-[13px]"
          rows={2}
          value={item.description}
          onChange={(e) => onChange(item.id, { description: e.target.value })}
          placeholder="Beschreibung (optional)"
        />
      ) : (
        <button onClick={() => setShowDesc(true)} className="mt-1.5 text-[12.5px] font-medium text-slate-400 hover:text-brand-600">
          + Beschreibung
        </button>
      )}

      <div className={cn('mt-2.5 grid gap-2 pr-11', small ? 'grid-cols-[76px_104px_minmax(120px,1fr)]' : 'grid-cols-[76px_104px_minmax(120px,1fr)_96px]')}>
        <label>
          <span className="mb-1 block text-[11.5px] text-slate-400">Menge</span>
          <NumberInput className="input-sm" value={item.quantity} onChange={(v) => onChange(item.id, { quantity: v })} />
        </label>
        <label>
          <span className="mb-1 block text-[11.5px] text-slate-400">Einheit</span>
          <Input className="input-sm" list="units" value={item.unit} onChange={(e) => onChange(item.id, { unit: e.target.value })} />
        </label>
        <label>
          <span className="mb-1 block text-[11.5px] text-slate-400">Einzelpreis netto</span>
          <MoneyInput className="input-sm" value={item.price} onChange={(v) => onChange(item.id, { price: v })} />
        </label>
        {!small && (
          <label>
            <span className="mb-1 block text-[11.5px] text-slate-400">USt</span>
            <Select className="input-sm" value={item.taxRate} onChange={(e) => onChange(item.id, { taxRate: Number(e.target.value) })}>
              {rates.map((r) => (
                <option key={r} value={r}>
                  {formatRate(r)}
                </option>
              ))}
            </Select>
          </label>
        )}
      </div>
      <datalist id="units">
        {UNITS.map((u) => (
          <option key={u} value={u} />
        ))}
      </datalist>
    </Reorder.Item>
  )
}
