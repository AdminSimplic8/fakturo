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
    yearSeparator: '/',
    nextNumber: 1,
    counterYear: 0,
    paymentTermDays: 14,
    showServiceDate: false,
    showDueDate: false,
    showSalutation: false,
    salutationText: '{anrede}',
    accentColor: '#4f46e5',
    introText: 'Vielen Dank für Ihren Auftrag. Hiermit stelle ich Ihnen folgende Leistungen in Rechnung:',
    closingText:
      'Bitte überweisen Sie den Rechnungsbetrag unter Angabe der Rechnungsnummer {nummer} auf das unten genannte Konto.\n\nMit freundlichen Grüßen',
    footerNote: '',
    emailSubject: 'Rechnung {nummer}',
    emailBody:
      '{anrede}\n\nanbei erhalten Sie die Rechnung {nummer} über {betrag}.\n\nVielen Dank für die Zusammenarbeit!\n\nMit freundlichen Grüßen\n{firma}'
  },
  tax: {
    rates: [19, 7, 0],
    defaultRate: 19,
    smallBusiness: false,
    smallBusinessNote: 'Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.'
  },
  onboarded: false,
  schemaVersion: 2
}

/**
 * Standardtexte bis Version 1.0.1. Sie nannten das Fälligkeitsdatum bzw. begannen klein (nach der Anrede).
 * Wer sie unverändert übernommen hat, bekommt beim Update die neuen Standardtexte.
 */
const TEXT_MIGRATIONS_V2: Partial<Record<keyof Settings['invoice'], [string, string]>> = {
  introText: [
    'vielen Dank für Ihren Auftrag. Hiermit stelle ich Ihnen folgende Leistungen in Rechnung:',
    DEFAULT_SETTINGS.invoice.introText
  ],
  closingText: [
    'Bitte überweisen Sie den Rechnungsbetrag bis zum {faellig} unter Angabe der Rechnungsnummer {nummer} auf das unten genannte Konto.\n\nMit freundlichen Grüßen',
    DEFAULT_SETTINGS.invoice.closingText
  ],
  emailBody: [
    '{anrede}\n\nanbei erhalten Sie die Rechnung {nummer} über {betrag}.\nBitte begleichen Sie den Betrag bis zum {faellig}.\n\nVielen Dank für die Zusammenarbeit!\n\nMit freundlichen Grüßen\n{firma}',
    DEFAULT_SETTINGS.invoice.emailBody
  ]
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
  const invoice = { ...DEFAULT_SETTINGS.invoice, ...(s.invoice ?? {}) }
  // Einstellungen aus Version 1.0.0/1.0.1 (ohne schemaVersion): unveränderte alte Standardtexte ersetzen
  if ((s.schemaVersion ?? 1) < 2) {
    for (const [key, [oldText, newText]] of Object.entries(TEXT_MIGRATIONS_V2) as [keyof Settings['invoice'], [string, string]][]) {
      if (invoice[key] === oldText) (invoice as Record<string, unknown>)[key] = newText
    }
  }
  return {
    company: { ...DEFAULT_SETTINGS.company, ...(s.company ?? {}) },
    invoice,
    tax: { ...DEFAULT_SETTINGS.tax, ...(s.tax ?? {}) },
    onboarded: s.onboarded ?? false,
    schemaVersion: DEFAULT_SETTINGS.schemaVersion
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
