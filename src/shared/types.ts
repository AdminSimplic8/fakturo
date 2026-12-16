// Zentrale Datentypen – werden von Main-Prozess, Preload und Oberfläche gemeinsam genutzt.

export interface Logo {
  dataUrl: string
  width: number
  height: number
}

export interface CompanySettings {
  name: string
  owner: string
  street: string
  zip: string
  city: string
  country: string
  phone: string
  email: string
  website: string
  taxNumber: string
  vatId: string
  bankName: string
  iban: string
  bic: string
  logo: Logo | null
}

export interface InvoiceSettings {
  /** Präfix der Rechnungsnummer, z. B. "RE". Leer = Nummer beginnt direkt mit dem Zähler. */
  prefix: string
  /** Jahreszahl anhängen, z. B. RE-0001/2026. Der Zähler beginnt dann jedes Jahr neu bei 0001. */
  includeYear: boolean
  /** Zeichen zwischen Zähler und Jahr. */
  yearSeparator: '/' | '-'
  /** Nächster Zählerstand (für das Jahr counterYear). */
  nextNumber: number
  /** Jahr, auf das sich nextNumber bezieht (0 = noch nicht festgelegt). */
  counterYear: number
  paymentTermDays: number
  /** Zeile „Leistungsdatum“ auf der Rechnung anzeigen (Standard: aus). */
  showServiceDate: boolean
  /** Zeile „Zahlbar bis“ auf der Rechnung anzeigen (Standard: aus). */
  showDueDate: boolean
  /** Anrede über der Positionstabelle anzeigen (Standard: aus). */
  showSalutation: boolean
  /** Text der Anrede, z. B. "{anrede}" oder "Hallo {vorname},". */
  salutationText: string
  accentColor: string
  introText: string
  closingText: string
  footerNote: string
  emailSubject: string
  emailBody: string
}

export interface TaxSettings {
  rates: number[]
  defaultRate: number
  smallBusiness: boolean
  smallBusinessNote: string
}

export interface Settings {
  company: CompanySettings
  invoice: InvoiceSettings
  tax: TaxSettings
  onboarded: boolean
  /** Version des Einstellungsformats (für Anpassungen nach Updates). */
  schemaVersion: number
}

export interface Customer {
  id: string
  number: string
  company: string
  salutation: string
  firstName: string
  lastName: string
  street: string
  zip: string
  city: string
  country: string
  email: string
  phone: string
  vatId: string
  notes: string
  createdAt: string
  updatedAt: string
}

export interface Product {
  id: string
  name: string
  description: string
  price: number
  unit: string
  taxRate: number
  createdAt: string
  updatedAt: string
}

export interface InvoiceItem {
  id: string
  productId: string | null
  name: string
  description: string
  quantity: number
  unit: string
  price: number
  taxRate: number
}

/** Adresse des Kunden zum Zeitpunkt der Rechnung (bleibt unverändert, auch wenn der Kunde später bearbeitet wird). */
export interface CustomerSnapshot {
  number: string
  company: string
  salutation: string
  firstName: string
  lastName: string
  street: string
  zip: string
  city: string
  country: string
  email: string
  vatId: string
}

export type InvoiceStatus = 'open' | 'paid'

export interface Invoice {
  id: string
  number: string
  status: InvoiceStatus
  date: string // YYYY-MM-DD
  serviceDate: string // frei, z. B. "01.12.–15.12.2026" oder Datum
  dueDate: string // YYYY-MM-DD
  customerId: string | null
  customer: CustomerSnapshot | null
  items: InvoiceItem[]
  introText: string
  closingText: string
  paidAt: string | null
  createdAt: string
  updatedAt: string
}

export interface AppData {
  settings: Settings
  customers: Customer[]
  products: Product[]
  invoices: Invoice[]
}

export interface AppInfo {
  version: string
  dataDir: string
  archiveDir: string
  platform: string
}

export type ExportResult =
  | { ok: true; path: string }
  | { ok: false; canceled?: boolean; error?: string }

/** API, die der Preload-Skript der Oberfläche unter window.api bereitstellt. */
export interface FakturoApi {
  loadAll(): Promise<AppData>
  saveSettings(settings: Settings): Promise<Settings>
  saveCustomer(customer: Customer): Promise<Customer>
  deleteCustomer(id: string): Promise<void>
  saveProduct(product: Product): Promise<Product>
  deleteProduct(id: string): Promise<void>
  saveInvoice(invoice: Invoice): Promise<{ invoice: Invoice; settings: Settings }>
  deleteInvoice(id: string): Promise<void>
  exportPdf(invoiceId: string): Promise<ExportResult>
  exportDocx(invoiceId: string): Promise<ExportResult>
  sendEmail(invoiceId: string): Promise<ExportResult>
  openDataFolder(): Promise<void>
  openPath(path: string): Promise<void>
  showInFolder(path: string): Promise<void>
  info(): Promise<AppInfo>
  platform: string
}
