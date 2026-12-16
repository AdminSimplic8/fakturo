import type { Customer, CustomerSnapshot, Invoice, InvoiceItem, Settings } from './types'

// ---------- Rechnen ----------

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

export function lineNet(item: Pick<InvoiceItem, 'quantity' | 'price'>): number {
  return round2((Number(item.quantity) || 0) * (Number(item.price) || 0))
}

export interface TaxGroup {
  rate: number
  net: number
  tax: number
}

export interface Totals {
  net: number
  taxGroups: TaxGroup[]
  tax: number
  gross: number
}

/** Summen einer Rechnung. Die Steuer wird je Steuersatz auf die Netto-Summe berechnet. */
export function calcTotals(items: InvoiceItem[], smallBusiness: boolean): Totals {
  const net = round2(items.reduce((s, i) => s + lineNet(i), 0))
  if (smallBusiness) return { net, taxGroups: [], tax: 0, gross: net }

  const byRate = new Map<number, number>()
  for (const item of items) {
    const rate = Number(item.taxRate) || 0
    byRate.set(rate, (byRate.get(rate) ?? 0) + lineNet(item))
  }
  const taxGroups = [...byRate.entries()]
    .map(([rate, groupNet]) => ({ rate, net: round2(groupNet), tax: round2((groupNet * rate) / 100) }))
    .sort((a, b) => b.rate - a.rate)
  const tax = round2(taxGroups.reduce((s, g) => s + g.tax, 0))
  return { net, taxGroups, tax, gross: round2(net + tax) }
}

export function invoiceGross(invoice: Invoice, settings: Settings): number {
  return calcTotals(invoice.items, settings.tax.smallBusiness).gross
}

// ---------- Formatieren ----------

const currencyFmt = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
const numberFmt = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 3 })
const decimalFmt = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const formatMoney = (n: number): string => currencyFmt.format(Number(n) || 0)
export const formatNumber = (n: number): string => numberFmt.format(Number(n) || 0)
export const formatDecimal = (n: number): string => decimalFmt.format(Number(n) || 0)
export const formatRate = (n: number): string => `${numberFmt.format(Number(n) || 0)} %`

/** "2026-12-15" -> "15.12.2026" */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!m) return iso
  return `${m[3]}.${m[2]}.${m[1]}`
}

/** Liest deutsche Zahleneingaben wie "1.234,50" oder "12,5". */
export function parseDecimal(value: string): number {
  const v = String(value).trim().replace(/\s|€/g, '')
  if (!v) return 0
  const normalized = v.includes(',') ? v.replace(/\./g, '').replace(',', '.') : v
  const n = Number(normalized)
  return Number.isFinite(n) ? n : 0
}

// ---------- Kunden ----------

export function customerDisplayName(c: Pick<Customer, 'company' | 'firstName' | 'lastName'> | null | undefined): string {
  if (!c) return ''
  const person = [c.firstName, c.lastName].filter(Boolean).join(' ')
  return c.company || person || 'Unbenannter Kunde'
}

export function customerPerson(c: Pick<Customer, 'salutation' | 'firstName' | 'lastName'>): string {
  return [c.salutation, c.firstName, c.lastName].filter(Boolean).join(' ')
}

export function snapshotCustomer(c: Customer): CustomerSnapshot {
  return {
    number: c.number,
    company: c.company,
    salutation: c.salutation,
    firstName: c.firstName,
    lastName: c.lastName,
    street: c.street,
    zip: c.zip,
    city: c.city,
    country: c.country,
    email: c.email,
    vatId: c.vatId
  }
}

/** Adresszeilen für das Anschriftenfeld. */
export function addressLines(c: CustomerSnapshot | null): string[] {
  if (!c) return []
  const person = customerPerson(c)
  const lines: string[] = []
  if (c.company) lines.push(c.company)
  if (person) lines.push(person)
  if (c.street) lines.push(c.street)
  const cityLine = [c.zip, c.city].filter(Boolean).join(' ')
  if (cityLine) lines.push(cityLine)
  if (c.country && !/^deutschland$/i.test(c.country.trim())) lines.push(c.country)
  return lines
}

export function letterSalutation(c: CustomerSnapshot | null): string {
  if (!c) return 'Sehr geehrte Damen und Herren,'
  if (c.lastName && c.salutation === 'Herr') return `Sehr geehrter Herr ${c.lastName},`
  if (c.lastName && c.salutation === 'Frau') return `Sehr geehrte Frau ${c.lastName},`
  if (c.firstName || c.lastName) return `Guten Tag ${[c.firstName, c.lastName].filter(Boolean).join(' ')},`
  return 'Sehr geehrte Damen und Herren,'
}

// ---------- Nummern ----------

/** Jahr aus einem Datum "YYYY-MM-DD" (ohne Zeitzonen-Verschiebung); ohne Datum das aktuelle Jahr. */
export function yearOf(isoDate?: string | null): number {
  const y = Number(String(isoDate ?? '').slice(0, 4))
  return Number.isInteger(y) && y > 1900 ? y : new Date().getFullYear()
}

/** Präfix ohne Leerzeichen und ohne Bindestrich am Ende ("RE-" → "RE"). */
const cleanPrefix = (prefix: string): string => prefix.trim().replace(/[-\s]+$/, '')

const escapeRegex = (s: string): string => s.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&')

/**
 * Rechnungsnummer aus Zählerstand und Jahr, z. B. "RE-0001/2026", "RE-0001-2026" oder ohne Präfix "0001/2026".
 */
export function formatInvoiceNumber(settings: Settings, n: number, year: number = new Date().getFullYear()): string {
  const { includeYear, yearSeparator } = settings.invoice
  const prefix = cleanPrefix(settings.invoice.prefix)
  const counter = String(Math.max(0, Math.floor(n))).padStart(4, '0')
  return `${prefix ? `${prefix}-` : ''}${counter}${includeYear ? `${yearSeparator === '-' ? '-' : '/'}${year}` : ''}`
}

/** Zählerstand aus einer Rechnungsnummer im aktuellen Format für das angegebene Jahr (sonst null). */
export function counterOf(number: string, settings: Settings, year: number): number | null {
  const { includeYear, yearSeparator } = settings.invoice
  const prefix = cleanPrefix(settings.invoice.prefix)
  const sep = yearSeparator === '-' ? '-' : '/'
  const re = new RegExp(`^${prefix ? `${escapeRegex(prefix)}-` : ''}(\\d+)${includeYear ? `${escapeRegex(sep)}${year}` : ''}$`)
  const m = re.exec(number.trim())
  return m ? Number(m[1]) : null
}

/**
 * Zählerstand für die nächste neue Rechnung mit dem angegebenen Jahr.
 * - Mit Jahreszahl beginnt der Zähler in jedem neuen Jahr bei 1.
 * - Den Stand fürs laufende Jahr legt man in den Einstellungen fest („Nächste Nummer“).
 * - Rückdatierte Rechnungen in ein früheres Jahr bekommen die nächste freie Nummer jenes Jahres.
 */
export function nextInvoiceCounter(settings: Settings, year: number, invoices: Pick<Invoice, 'number'>[]): number {
  const { includeYear, nextNumber, counterYear } = settings.invoice
  if (!includeYear || !counterYear || year === counterYear) return Math.max(1, nextNumber)
  if (year > counterYear) return 1
  const used = invoices.map((i) => counterOf(i.number, settings, year)).filter((n): n is number => n !== null)
  return used.length ? Math.max(...used) + 1 : 1
}

export function nextCustomerNumber(customers: Customer[]): string {
  const max = customers.reduce((m, c) => {
    const n = Number(String(c.number).replace(/\D/g, ''))
    return Number.isFinite(n) && n > m ? n : m
  }, 1000)
  return `K-${max + 1}`
}

// ---------- Platzhalter ----------

export function fillPlaceholders(text: string, invoice: Invoice, settings: Settings, numberOverride?: string): string {
  const gross = invoiceGross(invoice, settings)
  const map: Record<string, string> = {
    nummer: numberOverride ?? invoice.number,
    datum: formatDate(invoice.date),
    faellig: formatDate(invoice.dueDate),
    betrag: formatMoney(gross),
    kunde: customerDisplayName(invoice.customer),
    anrede: letterSalutation(invoice.customer),
    vorname: invoice.customer?.firstName ?? '',
    nachname: invoice.customer?.lastName ?? '',
    firma: settings.company.name || settings.company.owner
  }
  return text.replace(/\{(\w+)\}/g, (all, key: string) => (key in map ? map[key] : all))
}

// ---------- Inhalte der Rechnung (gemeinsam für Vorschau, PDF und Word) ----------

/** Angaben rechts neben der Anschrift. Leistungsdatum und „Zahlbar bis“ nur, wenn in den Einstellungen eingeschaltet. */
export function invoiceMetaRows(invoice: Invoice, settings: Settings, number: string): [string, string][] {
  const opts = settings.invoice
  const rows: [string, string][] = [
    ['Rechnungsnr.', number],
    ['Rechnungsdatum', formatDate(invoice.date)]
  ]
  if (opts.showServiceDate) rows.push(['Leistungsdatum', invoice.serviceDate.trim() || formatDate(invoice.date)])
  if (invoice.customer?.number) rows.push(['Kundennr.', invoice.customer.number])
  if (invoice.customer?.vatId) rows.push(['USt-IdNr. Kunde', invoice.customer.vatId])
  if (opts.showDueDate && invoice.dueDate) rows.push(['Zahlbar bis', formatDate(invoice.dueDate)])
  return rows
}

/** Anrede über der Positionstabelle – leer, wenn sie in den Einstellungen ausgeschaltet ist. */
export function invoiceSalutation(invoice: Invoice, settings: Settings, numberOverride?: string): string {
  if (!settings.invoice.showSalutation) return ''
  return fillPlaceholders(settings.invoice.salutationText, invoice, settings, numberOverride).trim()
}

/** Einleitungstext. Ohne Anrede davor beginnt er immer mit einem Großbuchstaben. */
export function invoiceIntro(invoice: Invoice, settings: Settings, numberOverride?: string): string {
  const text = fillPlaceholders(invoice.introText, invoice, settings, numberOverride)
  if (invoiceSalutation(invoice, settings, numberOverride)) return text
  return text.replace(/^(\s*)(\p{Ll})/u, (_all, space: string, letter: string) => space + letter.toUpperCase())
}

export function isOverdue(invoice: Invoice, todayIso: string): boolean {
  return invoice.status === 'open' && !!invoice.dueDate && invoice.dueDate < todayIso
}
