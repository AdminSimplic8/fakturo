import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Package, Plus, Trash2 } from 'lucide-react'
import type { Product } from '@shared/types'
import { formatMoney, formatRate } from '@shared/calc'
import { UNITS, emptyProduct } from '@shared/defaults'
import { useStore } from '../lib/store'
import { useFeedback } from '../components/feedback'
import { Page } from '../App'
import { Sheet } from '../components/Sheet'
import { Button, EmptyState, Field, IconButton, Input, MoneyInput, PageHeader, SearchInput, Select, Textarea } from '../components/ui'

export function Products() {
  const { data, deleteProduct } = useStore()
  const { toast, confirm } = useFeedback()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Product | null>(null)
  const small = data.settings.tax.smallBusiness

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...data.products]
      .filter((p) => !q || `${p.name} ${p.description}`.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'de'))
  }, [data.products, query])

  const remove = async (p: Product) => {
    const ok = await confirm({
      title: 'Produkt löschen?',
      text: `„${p.name}“ wird gelöscht. Bestehende Rechnungen bleiben unverändert.`,
      confirmLabel: 'Löschen',
      danger: true
    })
    if (!ok) return
    await deleteProduct(p.id)
    toast({ tone: 'success', title: 'Produkt gelöscht' })
  }

  const cols = small ? 'grid-cols-[1fr_120px_140px_90px]' : 'grid-cols-[1fr_120px_100px_140px_90px]'

  return (
    <Page>
      <PageHeader
        title="Produkte"
        subtitle="Häufige Leistungen und Artikel – mit einem Klick in der Rechnung"
        actions={
          <>
            <SearchInput value={query} onChange={setQuery} placeholder="Produkt suchen …" />
            <Button variant="primary" icon={Plus} onClick={() => setEditing(emptyProduct(data.settings))}>
              Neues Produkt
            </Button>
          </>
        }
      />

      {data.products.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Noch keine Produkte"
          text="Hinterlege Leistungen mit Name und Preis, z. B. „Beratung pro Stunde – 90 €“."
          action={
            <Button variant="primary" icon={Plus} onClick={() => setEditing(emptyProduct(data.settings))}>
              Erstes Produkt anlegen
            </Button>
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className={`grid ${cols} gap-4 border-b border-slate-100 px-5 py-3 text-[12px] font-medium tracking-wide text-slate-400 uppercase`}>
            <span>Produkt</span>
            <span>Einheit</span>
            {!small && <span className="text-right">USt</span>}
            <span className="text-right">Preis netto</span>
            <span />
          </div>
          <AnimatePresence initial={false}>
            {list.map((p, i) => (
              <motion.div
                key={p.id}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 12) * 0.02 } }}
                exit={{ opacity: 0, x: -20, transition: { duration: 0.18 } }}
                onClick={() => setEditing(p)}
                className={`group grid ${cols} cursor-pointer items-center gap-4 border-b border-slate-100 px-5 py-3.5 transition last:border-0 hover:bg-brand-50/40`}
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 text-amber-600">
                    <Package size={17} />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-medium text-ink">{p.name}</div>
                    {p.description && <div className="truncate text-[12.5px] text-slate-400">{p.description}</div>}
                  </div>
                </div>
                <span className="text-[13.5px] text-slate-500">{p.unit}</span>
                {!small && <span className="text-right text-[13.5px] text-slate-500">{formatRate(p.taxRate)}</span>}
                <span className="text-right text-[14px] font-semibold text-ink tabular-nums">{formatMoney(p.price)}</span>
                <span className="flex justify-end opacity-0 transition group-hover:opacity-100" onClick={(e) => e.stopPropagation()}>
                  <IconButton icon={Trash2} label="Löschen" tone="danger" onClick={() => remove(p)} />
                </span>
              </motion.div>
            ))}
          </AnimatePresence>
          {list.length === 0 && <div className="px-5 py-12 text-center text-[14px] text-slate-400">Kein Produkt gefunden.</div>}
        </div>
      )}

      <ProductSheet product={editing} onClose={() => setEditing(null)} />
    </Page>
  )
}

function ProductSheet({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const { data, saveProduct } = useStore()
  const { toast } = useFeedback()
  const [form, setForm] = useState<Product | null>(product)
  useEffect(() => setForm(product), [product])

  const isNew = !!product && !data.products.some((p) => p.id === product.id)
  const small = data.settings.tax.smallBusiness
  const set = (patch: Partial<Product>) => setForm((f) => (f ? { ...f, ...patch } : f))
  const rates = form && !data.settings.tax.rates.includes(form.taxRate) ? [...data.settings.tax.rates, form.taxRate] : data.settings.tax.rates

  const save = async () => {
    if (!form) return
    if (!form.name.trim()) {
      toast({ tone: 'error', title: 'Bitte einen Namen angeben' })
      return
    }
    await saveProduct({ ...form, name: form.name.trim() })
    toast({ tone: 'success', title: isNew ? 'Produkt angelegt' : 'Änderungen gespeichert', text: form.name })
    onClose()
  }

  return (
    <Sheet
      open={!!product}
      onClose={onClose}
      title={isNew ? 'Neues Produkt' : form?.name || 'Produkt'}
      subtitle="Name und Preis reichen völlig aus"
      width={480}
      footer={
        <>
          <Button onClick={onClose}>Abbrechen</Button>
          <Button variant="primary" onClick={save}>
            {isNew ? 'Produkt anlegen' : 'Speichern'}
          </Button>
        </>
      }
    >
      {form && (
        <div className="space-y-4" onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT' && save()}>
          <Field label="Name">
            <Input autoFocus value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="z. B. Beratung" />
          </Field>
          <Field label="Preis (netto)">
            <MoneyInput value={form.price} onChange={(v) => set({ price: v })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Einheit">
              <Input list="product-units" value={form.unit} onChange={(e) => set({ unit: e.target.value })} />
              <datalist id="product-units">
                {UNITS.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </Field>
            {!small && (
              <Field label="Umsatzsteuer">
                <Select value={form.taxRate} onChange={(e) => set({ taxRate: Number(e.target.value) })}>
                  {rates.map((r) => (
                    <option key={r} value={r}>
                      {formatRate(r)}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </div>
          <Field label="Beschreibung (optional)">
            <Textarea rows={3} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="Erscheint klein unter dem Namen auf der Rechnung" />
          </Field>
          {!small && form.price > 0 && (
            <div className="rounded-xl bg-slate-50 px-4 py-3 text-[13px] text-slate-500">
              Brutto: <span className="font-semibold text-ink">{formatMoney(form.price * (1 + form.taxRate / 100))}</span>
            </div>
          )}
        </div>
      )}
    </Sheet>
  )
}
