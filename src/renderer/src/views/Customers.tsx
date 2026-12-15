import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { FileText, Mail, MapPin, Phone, Plus, Trash2, Users } from 'lucide-react'
import type { Customer } from '@shared/types'
import { customerDisplayName, customerPerson, formatDate, formatMoney, invoiceGross, snapshotCustomer } from '@shared/calc'
import { emptyCustomer, emptyInvoice } from '@shared/defaults'
import { useStore } from '../lib/store'
import { useFeedback } from '../components/feedback'
import { Page } from '../App'
import { Sheet } from '../components/Sheet'
import { Avatar, Button, EmptyState, Field, Input, PageHeader, SearchInput, Select, Textarea, listItem } from '../components/ui'
import { StatusBadge } from './Invoices'

export function Customers({ openId }: { openId?: string }) {
  const { data, navigate } = useStore()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Customer | null>(null)

  useEffect(() => {
    if (openId === 'new') setEditing(emptyCustomer())
    else if (openId) setEditing(data.customers.find((c) => c.id === openId) ?? null)
    // nur beim Öffnen der Seite
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId])

  const stats = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>()
    for (const inv of data.invoices) {
      if (!inv.customerId) continue
      const s = map.get(inv.customerId) ?? { count: 0, total: 0 }
      s.count++
      s.total += invoiceGross(inv, data.settings)
      map.set(inv.customerId, s)
    }
    return map
  }, [data.invoices, data.settings])

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...data.customers]
      .filter((c) => !q || `${customerDisplayName(c)} ${c.firstName} ${c.lastName} ${c.city} ${c.email} ${c.number}`.toLowerCase().includes(q))
      .sort((a, b) => customerDisplayName(a).localeCompare(customerDisplayName(b), 'de'))
  }, [data.customers, query])

  return (
    <Page>
      <PageHeader
        title="Kunden"
        subtitle={`${data.customers.length} Kunde${data.customers.length === 1 ? '' : 'n'} gespeichert`}
        actions={
          <>
            <SearchInput value={query} onChange={setQuery} placeholder="Name, Ort, E-Mail …" />
            <Button variant="primary" icon={Plus} onClick={() => setEditing(emptyCustomer())}>
              Neuer Kunde
            </Button>
          </>
        }
      />

      {data.customers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Noch keine Kunden"
          text="Lege deine Kunden einmal an – danach sind sie bei jeder Rechnung mit einem Klick ausgewählt."
          action={
            <Button variant="primary" icon={Plus} onClick={() => setEditing(emptyCustomer())}>
              Ersten Kunden anlegen
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-4">
          <AnimatePresence initial={false}>
            {list.map((c, i) => {
              const s = stats.get(c.id)
              const person = customerPerson(c)
              return (
                <motion.button
                  key={c.id}
                  layout
                  custom={i}
                  variants={listItem}
                  initial="hidden"
                  animate="show"
                  exit={{ opacity: 0, scale: 0.96 }}
                  whileHover={{ y: -3 }}
                  onClick={() => setEditing(c)}
                  className="card group flex flex-col p-5 text-left transition-shadow hover:shadow-lift"
                >
                  <div className="flex items-center gap-3.5">
                    <Avatar name={customerDisplayName(c)} size={44} />
                    <div className="min-w-0">
                      <div className="truncate text-[15px] font-semibold text-ink">{customerDisplayName(c)}</div>
                      <div className="truncate text-[13px] text-slate-400">{c.company && person ? person : c.number}</div>
                    </div>
                  </div>
                  <div className="mt-4 space-y-1.5 text-[13px] text-slate-500">
                    {(c.city || c.street) && (
                      <div className="flex items-center gap-2 truncate">
                        <MapPin size={14} className="shrink-0 text-slate-300" />
                        <span className="truncate">{[c.street, [c.zip, c.city].filter(Boolean).join(' ')].filter(Boolean).join(', ')}</span>
                      </div>
                    )}
                    {c.email && (
                      <div className="flex items-center gap-2 truncate">
                        <Mail size={14} className="shrink-0 text-slate-300" />
                        <span className="truncate">{c.email}</span>
                      </div>
                    )}
                    {c.phone && (
                      <div className="flex items-center gap-2 truncate">
                        <Phone size={14} className="shrink-0 text-slate-300" />
                        <span className="truncate">{c.phone}</span>
                      </div>
                    )}
                  </div>
                  <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3.5 text-[12.5px]">
                    <span className="text-slate-400">
                      {s?.count ?? 0} Rechnung{s?.count === 1 ? '' : 'en'}
                    </span>
                    <span className="font-semibold text-ink tabular-nums">{formatMoney(s?.total ?? 0)}</span>
                  </div>
                </motion.button>
              )
            })}
          </AnimatePresence>
        </div>
      )}
      {data.customers.length > 0 && list.length === 0 && <div className="py-12 text-center text-[14px] text-slate-400">Kein Kunde gefunden.</div>}

      <CustomerSheet
        customer={editing}
        onClose={() => setEditing(null)}
        onSaved={() => setEditing(null)}
        onCreateInvoice={(c) => {
          setEditing(null)
          navigate({ name: 'invoice', invoice: { ...emptyInvoice(data.settings), customerId: c.id, customer: snapshotCustomer(c) }, isNew: true })
        }}
      />
    </Page>
  )
}

/** Formular zum Anlegen/Bearbeiten eines Kunden – wird auch im Rechnungs-Editor genutzt. */
export function CustomerSheet({
  customer,
  onClose,
  onSaved,
  onCreateInvoice
}: {
  customer: Customer | null
  onClose: () => void
  onSaved: (c: Customer) => void
  onCreateInvoice?: (c: Customer) => void
}) {
  const { data, saveCustomer, deleteCustomer, navigate } = useStore()
  const { toast, confirm } = useFeedback()
  const [form, setForm] = useState<Customer | null>(customer)

  useEffect(() => setForm(customer), [customer])

  const isNew = !!customer && !data.customers.some((c) => c.id === customer.id)
  const invoices = customer ? data.invoices.filter((i) => i.customerId === customer.id).sort((a, b) => b.date.localeCompare(a.date)) : []
  const set = (patch: Partial<Customer>) => setForm((f) => (f ? { ...f, ...patch } : f))

  const save = async () => {
    if (!form) return
    if (!form.company.trim() && !form.firstName.trim() && !form.lastName.trim()) {
      toast({ tone: 'error', title: 'Bitte Firma oder Namen angeben' })
      return
    }
    const saved = await saveCustomer(form)
    toast({ tone: 'success', title: isNew ? 'Kunde angelegt' : 'Änderungen gespeichert', text: customerDisplayName(saved) })
    onSaved(saved)
  }

  const remove = async () => {
    if (!form) return
    const ok = await confirm({
      title: 'Kunde löschen?',
      text: `${customerDisplayName(form)} wird gelöscht. Bereits erstellte Rechnungen bleiben unverändert erhalten.`,
      confirmLabel: 'Löschen',
      danger: true
    })
    if (!ok) return
    await deleteCustomer(form.id)
    toast({ tone: 'success', title: 'Kunde gelöscht' })
    onClose()
  }

  return (
    <Sheet
      open={!!customer}
      onClose={onClose}
      title={isNew ? 'Neuer Kunde' : customerDisplayName(form) || 'Kunde'}
      subtitle={isNew ? 'Name und Adresse für deine Rechnungen' : form?.number}
      width={560}
      footer={
        <>
          {!isNew && (
            <Button variant="ghost" icon={Trash2} className="mr-auto text-rose-600 hover:bg-rose-50 hover:text-rose-700" onClick={remove}>
              Löschen
            </Button>
          )}
          <Button onClick={onClose}>Abbrechen</Button>
          <Button variant="primary" onClick={save}>
            {isNew ? 'Kunde anlegen' : 'Speichern'}
          </Button>
        </>
      }
    >
      {form && (
        <div className="space-y-6">
          <div className="space-y-4">
            <Field label="Firma">
              <Input autoFocus value={form.company} onChange={(e) => set({ company: e.target.value })} placeholder="z. B. Muster GmbH" />
            </Field>
            <div className="grid grid-cols-[130px_1fr_1fr] gap-3">
              <Field label="Anrede">
                <Select value={form.salutation} onChange={(e) => set({ salutation: e.target.value })}>
                  <option value="">–</option>
                  <option value="Herr">Herr</option>
                  <option value="Frau">Frau</option>
                </Select>
              </Field>
              <Field label="Vorname">
                <Input value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} />
              </Field>
              <Field label="Nachname">
                <Input value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} />
              </Field>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-[13px] font-semibold tracking-wide text-slate-400 uppercase">Adresse</h3>
            <Field label="Straße und Hausnummer">
              <Input value={form.street} onChange={(e) => set({ street: e.target.value })} />
            </Field>
            <div className="grid grid-cols-[120px_1fr] gap-3">
              <Field label="PLZ">
                <Input value={form.zip} onChange={(e) => set({ zip: e.target.value })} />
              </Field>
              <Field label="Ort">
                <Input value={form.city} onChange={(e) => set({ city: e.target.value })} />
              </Field>
            </div>
            <Field label="Land">
              <Input value={form.country} onChange={(e) => set({ country: e.target.value })} />
            </Field>
          </div>

          <div className="space-y-4">
            <h3 className="text-[13px] font-semibold tracking-wide text-slate-400 uppercase">Kontakt</h3>
            <div className="grid grid-cols-2 gap-3">
              <Field label="E-Mail">
                <Input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} placeholder="für den E-Mail-Versand" />
              </Field>
              <Field label="Telefon">
                <Input value={form.phone} onChange={(e) => set({ phone: e.target.value })} />
              </Field>
            </div>
            <Field label="USt-IdNr. (optional)">
              <Input value={form.vatId} onChange={(e) => set({ vatId: e.target.value })} placeholder="z. B. DE123456789" />
            </Field>
            <Field label="Notizen">
              <Textarea rows={3} value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Nur für dich, erscheint nicht auf der Rechnung" />
            </Field>
          </div>

          {!isNew && (
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-[13px] font-semibold tracking-wide text-slate-400 uppercase">Rechnungen</h3>
                {onCreateInvoice && (
                  <Button size="sm" variant="soft" icon={Plus} onClick={() => onCreateInvoice(form)}>
                    Neue Rechnung
                  </Button>
                )}
              </div>
              {invoices.length === 0 ? (
                <div className="rounded-xl bg-slate-50 px-4 py-5 text-center text-[13px] text-slate-400">Noch keine Rechnungen für diesen Kunden.</div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                  {invoices.map((inv) => (
                    <button
                      key={inv.id}
                      onClick={() => {
                        onClose()
                        navigate({ name: 'invoice', invoice: inv, isNew: false })
                      }}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50"
                    >
                      <FileText size={16} className="text-slate-300" />
                      <span className="text-[13.5px] font-medium text-ink">{inv.number}</span>
                      <span className="text-[13px] text-slate-400">{formatDate(inv.date)}</span>
                      <span className="ml-auto">
                        <StatusBadge invoice={inv} />
                      </span>
                      <span className="w-24 text-right text-[13.5px] font-semibold text-ink tabular-nums">{formatMoney(invoiceGross(inv, data.settings))}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Sheet>
  )
}
