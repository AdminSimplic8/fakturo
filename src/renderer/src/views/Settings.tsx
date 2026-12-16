import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Building2, FolderOpen, HardDrive, ImagePlus, Landmark, Mail, Palette, Percent, Plus, Save, Undo2, X, type LucideIcon } from 'lucide-react'
import type { AppInfo, Invoice, Logo, Settings } from '@shared/types'
import { formatInvoiceNumber, formatRate, nextInvoiceCounter, parseDecimal } from '@shared/calc'
import { ACCENT_COLORS, addDays, emptyInvoice, today, uid } from '@shared/defaults'
import { useStore } from '../lib/store'
import { useFeedback } from '../components/feedback'
import { Page } from '../App'
import { InvoicePreview } from '../components/InvoicePreview'
import { Button, Field, Input, NumberInput, PageHeader, Select, Textarea, Toggle, cn } from '../components/ui'

function Card({ icon: Icon, title, text, children }: { icon: LucideIcon; title: string; text?: string; children: ReactNode }) {
  return (
    <section className="card p-7">
      <div className="mb-6 flex items-start gap-3.5">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <Icon size={19} />
        </div>
        <div>
          <h2 className="text-[16px] font-semibold text-ink">{title}</h2>
          {text && <p className="mt-0.5 text-[13.5px] text-slate-500">{text}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

/** Bild einlesen und bei Bedarf verkleinern (hält die Datendatei klein). */
async function readLogo(file: File): Promise<Logo> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = reject
    r.readAsDataURL(file)
  })
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image()
    i.onload = () => resolve(i)
    i.onerror = reject
    i.src = dataUrl
  })
  const max = 900
  if (img.width <= max && img.height <= max) return { dataUrl, width: img.width, height: img.height }
  const scale = Math.min(max / img.width, max / img.height)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
  return { dataUrl: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height }
}

const formatIban = (v: string) =>
  v
    .replace(/\s+/g, '')
    .toUpperCase()
    .replace(/(.{4})/g, '$1 ')
    .trim()

export function SettingsView() {
  const { data, saveSettings } = useStore()
  const { toast } = useFeedback()
  const [form, setForm] = useState<Settings>(data.settings)
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [newRate, setNewRate] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    window.api.info().then(setInfo)
  }, [])

  const dirty = JSON.stringify(form) !== JSON.stringify(data.settings)

  const setCompany = (patch: Partial<Settings['company']>) => setForm((f) => ({ ...f, company: { ...f.company, ...patch } }))
  const setInvoice = (patch: Partial<Settings['invoice']>) => setForm((f) => ({ ...f, invoice: { ...f.invoice, ...patch } }))
  const setTax = (patch: Partial<Settings['tax']>) => setForm((f) => ({ ...f, tax: { ...f.tax, ...patch } }))

  const save = async () => {
    await saveSettings(form)
    toast({ tone: 'success', title: 'Einstellungen gespeichert' })
  }

  const addRate = () => {
    const r = parseDecimal(newRate)
    if (!newRate.trim() || r < 0 || r > 100 || form.tax.rates.includes(r)) return
    setTax({ rates: [...form.tax.rates, r].sort((a, b) => b - a) })
    setNewRate('')
  }

  const removeRate = (r: number) => {
    const rates = form.tax.rates.filter((x) => x !== r)
    if (rates.length === 0) return
    setTax({ rates, defaultRate: rates.includes(form.tax.defaultRate) ? form.tax.defaultRate : rates[0] })
  }

  // Beispielrechnung für die Vorlagen-Vorschau
  const sample: Invoice = useMemo(() => {
    const base = emptyInvoice(form)
    return {
      ...base,
      introText: form.invoice.introText,
      closingText: form.invoice.closingText,
      dueDate: addDays(today(), form.invoice.paymentTermDays),
      customer: {
        number: 'K-1001',
        company: 'Muster GmbH',
        salutation: 'Frau',
        firstName: 'Erika',
        lastName: 'Mustermann',
        street: 'Musterstraße 12',
        zip: '10115',
        city: 'Berlin',
        country: 'Deutschland',
        email: '',
        vatId: ''
      },
      items: [
        { id: uid(), productId: null, name: 'Beratung', description: 'Konzept und Abstimmung', quantity: 4, unit: 'Std.', price: 90, taxRate: form.tax.defaultRate },
        { id: uid(), productId: null, name: 'Umsetzung', description: '', quantity: 1, unit: 'Pauschal', price: 650, taxRate: form.tax.defaultRate }
      ]
    }
  }, [form])

  // Rechnungsnummer: Zählerstand fürs laufende Jahr (mit Jahreszahl beginnt er jedes Jahr neu bei 0001)
  const thisYear = new Date().getFullYear()
  const counter = nextInvoiceCounter(form, thisYear, data.invoices)
  const exampleNumber = formatInvoiceNumber(form, counter, thisYear)

  return (
    <Page>
      <PageHeader title="Einstellungen" subtitle="Deine Firmendaten und die Rechnungsvorlage – einmal einrichten, immer gleich." />

      <div className="flex flex-col gap-5">
        <Card icon={Building2} title="Unternehmen" text="Erscheint im Kopf und in der Fußzeile jeder Rechnung.">
          <div className="grid grid-cols-[1fr_auto] gap-8">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Firmenname">
                <Input value={form.company.name} onChange={(e) => setCompany({ name: e.target.value })} placeholder="z. B. Studio Sonnenschein" />
              </Field>
              <Field label="Inhaber / Ihr Name">
                <Input value={form.company.owner} onChange={(e) => setCompany({ owner: e.target.value })} />
              </Field>
              <Field label="Straße und Hausnummer" className="col-span-2">
                <Input value={form.company.street} onChange={(e) => setCompany({ street: e.target.value })} />
              </Field>
              <div className="col-span-2 grid grid-cols-[120px_1fr_1fr] gap-4">
                <Field label="PLZ">
                  <Input value={form.company.zip} onChange={(e) => setCompany({ zip: e.target.value })} />
                </Field>
                <Field label="Ort">
                  <Input value={form.company.city} onChange={(e) => setCompany({ city: e.target.value })} />
                </Field>
                <Field label="Land">
                  <Input value={form.company.country} onChange={(e) => setCompany({ country: e.target.value })} />
                </Field>
              </div>
              <Field label="Telefon">
                <Input value={form.company.phone} onChange={(e) => setCompany({ phone: e.target.value })} />
              </Field>
              <Field label="E-Mail">
                <Input value={form.company.email} onChange={(e) => setCompany({ email: e.target.value })} />
              </Field>
              <Field label="Website" className="col-span-2">
                <Input value={form.company.website} onChange={(e) => setCompany({ website: e.target.value })} placeholder="www.beispiel.de" />
              </Field>
            </div>

            <div className="w-56">
              <span className="label">Logo</span>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (file) setCompany({ logo: await readLogo(file) })
                  e.target.value = ''
                }}
              />
              <button
                onClick={() => fileRef.current?.click()}
                className="group relative grid h-40 w-full place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 transition hover:border-brand-300 hover:bg-brand-50/40"
              >
                {form.company.logo ? (
                  <img src={form.company.logo.dataUrl} alt="Logo" className="max-h-28 max-w-[85%] object-contain" />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-slate-400 group-hover:text-brand-600">
                    <ImagePlus size={26} strokeWidth={1.6} />
                    <span className="text-[13px] font-medium">Logo hochladen</span>
                    <span className="text-[11.5px] text-slate-400">PNG oder JPG</span>
                  </div>
                )}
              </button>
              {form.company.logo && (
                <button onClick={() => setCompany({ logo: null })} className="mt-2 text-[12.5px] font-medium text-slate-400 hover:text-rose-600">
                  Logo entfernen
                </button>
              )}
            </div>
          </div>
        </Card>

        <Card icon={Percent} title="Steuern" text="Steuersätze, die du bei Produkten und Positionen auswählen kannst.">
          <div className="space-y-6">
            <Toggle
              checked={form.tax.smallBusiness}
              onChange={(v) => setTax({ smallBusiness: v })}
              label="Kleinunternehmer (§ 19 UStG)"
              description="Es wird keine Umsatzsteuer ausgewiesen, stattdessen erscheint ein Hinweis auf der Rechnung."
            />
            <AnimatePresence initial={false} mode="wait">
              {form.tax.smallBusiness ? (
                <motion.div key="sb" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                  <Field label="Hinweis auf der Rechnung">
                    <Input value={form.tax.smallBusinessNote} onChange={(e) => setTax({ smallBusinessNote: e.target.value })} />
                  </Field>
                </motion.div>
              ) : (
                <motion.div key="rates" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="grid grid-cols-2 gap-6">
                  <div>
                    <span className="label">Steuersätze</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <AnimatePresence initial={false}>
                        {form.tax.rates.map((r) => (
                          <motion.span
                            key={r}
                            layout
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.8 }}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-100 pr-1.5 pl-3 text-[13.5px] font-medium text-ink"
                          >
                            {formatRate(r)}
                            <button onClick={() => removeRate(r)} className="grid size-6 place-items-center rounded-lg text-slate-400 hover:bg-white hover:text-rose-600" aria-label="Entfernen">
                              <X size={13} />
                            </button>
                          </motion.span>
                        ))}
                      </AnimatePresence>
                      <div className="flex items-center gap-1">
                        <Input
                          className="input-sm h-9 w-20"
                          value={newRate}
                          onChange={(e) => setNewRate(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && addRate()}
                          placeholder="z. B. 10"
                        />
                        <Button size="sm" variant="soft" icon={Plus} onClick={addRate} className="h-9">
                          Hinzufügen
                        </Button>
                      </div>
                    </div>
                  </div>
                  <Field label="Standard-Steuersatz">
                    <Select value={form.tax.defaultRate} onChange={(e) => setTax({ defaultRate: Number(e.target.value) })}>
                      {form.tax.rates.map((r) => (
                        <option key={r} value={r}>
                          {formatRate(r)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </motion.div>
              )}
            </AnimatePresence>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Steuernummer">
                <Input value={form.company.taxNumber} onChange={(e) => setCompany({ taxNumber: e.target.value })} placeholder="z. B. 12/345/67890" />
              </Field>
              <Field label="USt-IdNr. (falls vorhanden)">
                <Input value={form.company.vatId} onChange={(e) => setCompany({ vatId: e.target.value })} placeholder="z. B. DE123456789" />
              </Field>
            </div>
          </div>
        </Card>

        <Card icon={Landmark} title="Bankverbindung" text="Für die Zahlungsinformationen in der Fußzeile.">
          <div className="grid grid-cols-[1fr_1.4fr_1fr] gap-4">
            <Field label="Bank">
              <Input value={form.company.bankName} onChange={(e) => setCompany({ bankName: e.target.value })} />
            </Field>
            <Field label="IBAN">
              <Input
                value={form.company.iban}
                onChange={(e) => setCompany({ iban: e.target.value })}
                onBlur={(e) => setCompany({ iban: formatIban(e.target.value) })}
                placeholder="DE00 0000 0000 0000 0000 00"
              />
            </Field>
            <Field label="BIC">
              <Input value={form.company.bic} onChange={(e) => setCompany({ bic: e.target.value.toUpperCase() })} />
            </Field>
          </div>
        </Card>

        <Card icon={Palette} title="Rechnungsvorlage" text="So sehen alle deine Rechnungen aus. Rechts siehst du direkt das Ergebnis.">
          <div className="grid grid-cols-[1fr_340px] gap-8">
            <div className="space-y-5">
              <div>
                <span className="label">Akzentfarbe</span>
                <div className="flex items-center gap-2.5">
                  {ACCENT_COLORS.map((c) => (
                    <button
                      key={c}
                      onClick={() => setInvoice({ accentColor: c })}
                      style={{ background: c }}
                      className={cn('size-8 rounded-full ring-offset-2 transition hover:scale-110', form.invoice.accentColor === c && 'ring-2 ring-slate-400')}
                      aria-label={c}
                    />
                  ))}
                  <label className="relative grid size-8 cursor-pointer place-items-center overflow-hidden rounded-full border-2 border-dashed border-slate-300 text-slate-400" title="Eigene Farbe">
                    <Plus size={14} />
                    <input type="color" value={form.invoice.accentColor} onChange={(e) => setInvoice({ accentColor: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" />
                  </label>
                </div>
              </div>

              <div>
                <span className="label">Rechnungsnummer</span>
                <div className="space-y-4 rounded-xl bg-slate-50 p-4">
                  <div className="grid grid-cols-2 gap-4">
                    <Field label="Präfix" hint="Leer lassen für Nummern ohne Präfix.">
                      <Input value={form.invoice.prefix} onChange={(e) => setInvoice({ prefix: e.target.value })} placeholder="z. B. RE" />
                    </Field>
                    <Field
                      label={form.invoice.includeYear ? `Nächste Nummer (${thisYear})` : 'Nächste Nummer'}
                      hint="Zum Fortführen einer bestehenden Nummernfolge, z. B. 254."
                    >
                      <NumberInput
                        value={counter}
                        onChange={(v) => setInvoice({ nextNumber: Math.max(1, Math.floor(v)), counterYear: thisYear })}
                      />
                    </Field>
                  </div>
                  <Toggle
                    checked={form.invoice.includeYear}
                    onChange={(v) => setInvoice({ includeYear: v })}
                    label="Jahreszahl anhängen"
                    description="Der Zähler beginnt dann jedes Jahr automatisch neu bei 0001."
                  />
                  <AnimatePresence initial={false}>
                    {form.invoice.includeYear && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                        <div className="flex items-center gap-3 pl-14">
                          <span className="text-[13px] text-slate-500">Zeichen vor dem Jahr:</span>
                          <div className="inline-flex rounded-xl bg-white p-1 ring-1 ring-slate-200">
                            {(
                              [
                                ['/', 'Schrägstrich /'],
                                ['-', 'Bindestrich -']
                              ] as const
                            ).map(([sep, label]) => (
                              <button
                                key={sep}
                                onClick={() => setInvoice({ yearSeparator: sep })}
                                className={cn(
                                  'rounded-lg px-3 py-1.5 text-[13px] font-medium transition',
                                  form.invoice.yearSeparator === sep ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
                                )}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <div className="flex items-center justify-between border-t border-slate-200/70 pt-3 text-[13px] text-slate-500">
                    <span>So sieht die nächste Rechnungsnummer aus:</span>
                    <span className="font-semibold text-ink" data-testid="next-invoice-number">
                      {exampleNumber}
                    </span>
                  </div>
                </div>
              </div>

              <Field label="Zahlungsziel (Tage)" className="max-w-[200px]">
                <Input type="number" min={0} value={form.invoice.paymentTermDays} onChange={(e) => setInvoice({ paymentTermDays: Math.max(0, Number(e.target.value) || 0) })} />
              </Field>

              <div>
                <span className="label">Angaben auf der Rechnung</span>
                <div className="divide-y divide-slate-100 rounded-xl bg-slate-50 px-4">
                  <div className="py-3.5">
                    <Toggle
                      checked={form.invoice.showServiceDate}
                      onChange={(v) => setInvoice({ showServiceDate: v })}
                      label="Leistungsdatum anzeigen"
                      description="Zeile „Leistungsdatum“ im Rechnungskopf (bei leerem Feld = Rechnungsdatum). Hinweis: Nach § 14 UStG muss eine Rechnung den Zeitpunkt der Leistung nennen – ohne diese Zeile z. B. als Satz im Einleitungstext."
                    />
                  </div>
                  <div className="py-3.5">
                    <Toggle
                      checked={form.invoice.showDueDate}
                      onChange={(v) => setInvoice({ showDueDate: v })}
                      label="„Zahlbar bis“ anzeigen"
                      description="Zeile „Zahlbar bis“ im Rechnungskopf (Rechnungsdatum + Zahlungsziel). Für die Markierung „überfällig“ in Fakturo zählt das Zahlungsziel immer."
                    />
                  </div>
                  <div className="py-3.5">
                    <Toggle
                      checked={form.invoice.showSalutation}
                      onChange={(v) => setInvoice({ showSalutation: v })}
                      label="Anrede über der Tabelle"
                      description="Zum Beispiel „Sehr geehrter Herr Müller,“ über dem Einleitungstext."
                    />
                    <AnimatePresence initial={false}>
                      {form.invoice.showSalutation && (
                        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                          <Field
                            label="Text der Anrede"
                            className="pt-3.5 pl-14"
                            hint="{anrede} = automatisch passend zum Kunden („Sehr geehrte Frau …,“ / „Sehr geehrte Damen und Herren,“). Weitere Platzhalter: {vorname} {nachname} {kunde}. Tipp: Nach der Anrede den Einleitungstext klein beginnen („vielen Dank …“)."
                          >
                            <Input value={form.invoice.salutationText} onChange={(e) => setInvoice({ salutationText: e.target.value })} placeholder="{anrede}" />
                          </Field>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              <Field label="Einleitungstext">
                <Textarea rows={2} value={form.invoice.introText} onChange={(e) => setInvoice({ introText: e.target.value })} />
              </Field>
              <Field label="Schlusstext" hint="Platzhalter: {faellig} {nummer} {betrag} {datum} {kunde}">
                <Textarea rows={4} value={form.invoice.closingText} onChange={(e) => setInvoice({ closingText: e.target.value })} />
              </Field>
              <Field label="Zusätzliche Zeile in der Fußzeile (optional)">
                <Input value={form.invoice.footerNote} onChange={(e) => setInvoice({ footerNote: e.target.value })} placeholder="z. B. Geschäftsführer: … · Amtsgericht …" />
              </Field>
            </div>
            <div>
              <span className="label">Vorschau</span>
              <div className="sticky top-4">
                <InvoicePreview invoice={sample} settings={form} numberPlaceholder={exampleNumber} />
              </div>
            </div>
          </div>
        </Card>

        <Card icon={Mail} title="E-Mail-Text" text="Wird beim Versand per E-Mail automatisch in dein E-Mail-Programm übernommen.">
          <div className="space-y-4">
            <Field label="Betreff">
              <Input value={form.invoice.emailSubject} onChange={(e) => setInvoice({ emailSubject: e.target.value })} />
            </Field>
            <Field label="Nachricht" hint="Platzhalter: {anrede} {vorname} {nachname} {nummer} {betrag} {faellig} {kunde} {firma}">
              <Textarea rows={8} value={form.invoice.emailBody} onChange={(e) => setInvoice({ emailBody: e.target.value })} />
            </Field>
          </div>
        </Card>

        <Card icon={HardDrive} title="Daten & Speicherort" text="Alle Daten liegen ausschließlich lokal auf diesem Computer – keine Cloud.">
          <div className="flex items-center gap-4 rounded-2xl bg-slate-50 p-4">
            <div className="min-w-0 flex-1">
              <div className="text-[12.5px] text-slate-400">Speicherort</div>
              <div className="truncate font-mono text-[13px] text-ink" data-selectable>
                {info?.dataDir ?? '…'}
              </div>
            </div>
            <Button icon={FolderOpen} onClick={() => window.api.openDataFolder()}>
              Ordner öffnen
            </Button>
          </div>
          <p className="mt-3 text-[12.5px] text-slate-400">
            Tipp: Für eine Sicherung einfach diesen Ordner kopieren. · Fakturo Version {info?.version}
          </p>
        </Card>
      </div>

      {/* Speichern-Leiste */}
      <AnimatePresence>
        {dirty && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-4 rounded-2xl bg-ink py-2.5 pr-2.5 pl-5 text-white shadow-lift"
            style={{ marginLeft: 124 }}
          >
            <span className="text-[14px]">Ungespeicherte Änderungen</span>
            <Button size="sm" variant="ghost" icon={Undo2} className="text-slate-300 hover:bg-white/10 hover:text-white" onClick={() => setForm(data.settings)}>
              Verwerfen
            </Button>
            <Button size="sm" variant="primary" icon={Save} onClick={save}>
              Speichern
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </Page>
  )
}
