import type { Customer, Invoice, InvoiceItem, Product, Settings } from './types'

export const DEFAULT_SETTINGS: Settings = {
  company: {
    name: '',
    owner: '',
    street: '',
    zip: '',
    city: '',
    country: 'Deutschland',
    phone: '',
    email: '',
    website: '',
    taxNumber: '',
    vatId: '',
    bankName: '',
    iban: '',
    bic: '',
    logo: null
  },
  invoice: {
    prefix: 'RE',
    includeYear: true,
    nextNumber: 1,
    paymentTermDays: 14,
    accentColor: '#4f46e5',
    introText: 'vielen Dank für Ihren Auftrag. Hiermit stelle ich Ihnen folgende Leistungen in Rechnung:',
    closingText:
      'Bitte überweisen Sie den Rechnungsbetrag bis zum {faellig} unter Angabe der Rechnungsnummer {nummer} auf das unten genannte Konto.\n\nMit freundlichen Grüßen',
    footerNote: '',
    emailSubject: 'Rechnung {nummer}',
    emailBody:
      '{anrede}\n\nanbei erhalten Sie die Rechnung {nummer} über {betrag}.\nBitte begleichen Sie den Betrag bis zum {faellig}.\n\nVielen Dank für die Zusammenarbeit!\n\nMit freundlichen Grüßen\n{firma}'
  },
  tax: {
    rates: [19, 7, 0],
    defaultRate: 19,
    smallBusiness: false,
    smallBusinessNote: 'Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.'
  },
  onboarded: false
}

export const UNITS = ['Stück', 'Std.', 'Tag', 'Pauschal', 'km', 'Monat', 'm²', 'kg']

export const ACCENT_COLORS = ['#4f46e5', '#0ea5e9', '#0d9488', '#16a34a', '#ea580c', '#e11d48', '#9333ea', '#1e293b']

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export function nowIso(): string {
  return new Date().toISOString()
}

/** Heutiges Datum als YYYY-MM-DD in lokaler Zeit. */
export function today(): string {
  return toIsoDate(new Date())
}

export function toIsoDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const date = new Date(y, (m || 1) - 1, d || 1)
  date.setDate(date.getDate() + days)
  return toIsoDate(date)
}

/** Ergänzt fehlende Felder (z. B. nach einem Update der App) mit Standardwerten. */
export function mergeSettings(saved: Partial<Settings> | null | undefined): Settings {
  const s = saved ?? {}
  return {
    company: { ...DEFAULT_SETTINGS.company, ...(s.company ?? {}) },
    invoice: { ...DEFAULT_SETTINGS.invoice, ...(s.invoice ?? {}) },
    tax: { ...DEFAULT_SETTINGS.tax, ...(s.tax ?? {}) },
    onboarded: s.onboarded ?? false
  }
}

export function emptyCustomer(): Customer {
  const t = nowIso()
  return {
    id: uid(),
    number: '',
    company: '',
    salutation: '',
    firstName: '',
    lastName: '',
    street: '',
    zip: '',
    city: '',
    country: 'Deutschland',
    email: '',
    phone: '',
    vatId: '',
    notes: '',
    createdAt: t,
    updatedAt: t
  }
}

export function emptyProduct(settings: Settings): Product {
  const t = nowIso()
  return {
    id: uid(),
    name: '',
    description: '',
    price: 0,
    unit: 'Stück',
    taxRate: settings.tax.defaultRate,
    createdAt: t,
    updatedAt: t
  }
}

export function emptyItem(settings: Settings, product?: Product): InvoiceItem {
  return {
    id: uid(),
    productId: product?.id ?? null,
    name: product?.name ?? '',
    description: product?.description ?? '',
    quantity: 1,
    unit: product?.unit ?? 'Stück',
    price: product?.price ?? 0,
    taxRate: product?.taxRate ?? settings.tax.defaultRate
  }
}

export function emptyInvoice(settings: Settings): Invoice {
  const t = nowIso()
  const date = today()
  return {
    id: uid(),
    number: '',
    status: 'open',
    date,
    serviceDate: '',
    dueDate: addDays(date, settings.invoice.paymentTermDays),
    customerId: null,
    customer: null,
    items: [],
    introText: settings.invoice.introText,
    closingText: settings.invoice.closingText,
    paidAt: null,
    createdAt: t,
    updatedAt: t
  }
}

/** Tage zwischen zwei Daten (YYYY-MM-DD). */
export function diffDays(fromIso: string, toIso: string): number {
  const parse = (s: string) => {
    const [y, m, d] = s.split('-').map(Number)
    return Date.UTC(y, (m || 1) - 1, d || 1)
  }
  if (!fromIso || !toIso) return 0
  return Math.round((parse(toIso) - parse(fromIso)) / 86_400_000)
}
