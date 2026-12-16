import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { AppData, AppInfo, Customer, ExportResult, Invoice, Product, Settings } from '@shared/types'
import { mergeSettings, nowIso } from '@shared/defaults'
import { customerDisplayName, fillPlaceholders, formatInvoiceNumber, nextCustomerNumber, nextInvoiceCounter, yearOf } from '@shared/calc'
import { Database, upsert } from './store'
import type { AppPaths } from './paths'
import { renderPdf } from './export/pdf'
import { renderDocx } from './export/docx'

/** Dateiname ohne verbotene Zeichen, z. B. "Rechnung RE-0001-2026 - Muster GmbH" (aus „/“ wird „-“) */
function fileBase(invoice: Invoice): string {
  const name = customerDisplayName(invoice.customer)
  return `Rechnung ${invoice.number}${name ? ` - ${name}` : ''}`
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
}

export function registerIpc(db: Database, paths: AppPaths): void {
  let lastExportDir = app.getPath('downloads')
  // Nur Dateien, die Fakturo selbst erzeugt hat, dürfen aus der Oberfläche geöffnet werden
  const exportedFiles = new Set<string>()

  const findInvoice = (id: string): Invoice => {
    const inv = db.invoices.get().find((i) => i.id === id)
    if (!inv) throw new Error('Rechnung nicht gefunden.')
    return inv
  }

  const windowOf = (e: Electron.IpcMainInvokeEvent): BrowserWindow | undefined =>
    BrowserWindow.fromWebContents(e.sender) ?? undefined

  async function saveExport(
    e: Electron.IpcMainInvokeEvent,
    id: string,
    kind: 'pdf' | 'docx'
  ): Promise<ExportResult> {
    const invoice = findInvoice(id)
    const settings = db.getSettings()
    const win = windowOf(e)
    const opts: Electron.SaveDialogOptions = {
      title: kind === 'pdf' ? 'Rechnung als PDF speichern' : 'Rechnung als Word-Datei speichern',
      defaultPath: join(lastExportDir, `${fileBase(invoice)}.${kind}`),
      filters: [kind === 'pdf' ? { name: 'PDF-Dokument', extensions: ['pdf'] } : { name: 'Word-Dokument', extensions: ['docx'] }]
    }
    const result = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts)
    if (result.canceled || !result.filePath) return { ok: false, canceled: true }

    const buffer = kind === 'pdf' ? await renderPdf(invoice, settings) : await renderDocx(invoice, settings)
    writeFileSync(result.filePath, buffer)
    exportedFiles.add(result.filePath)
    lastExportDir = join(result.filePath, '..')
    return { ok: true, path: result.filePath }
  }

  ipcMain.handle('data:load', (): AppData => ({
    settings: db.getSettings(),
    customers: db.customers.get(),
    products: db.products.get(),
    invoices: db.invoices.get()
  }))

  ipcMain.handle('settings:save', (_e, settings: Settings): Settings => {
    const merged = mergeSettings(settings)
    db.settings.set(merged)
    return merged
  })

  // ----- Kunden -----
  ipcMain.handle('customer:save', (_e, customer: Customer): Customer => {
    const list = db.customers.get()
    const saved: Customer = { ...customer, updatedAt: nowIso() }
    if (!saved.number) saved.number = nextCustomerNumber(list)
    db.customers.set(upsert(list, saved))
    return saved
  })
  ipcMain.handle('customer:delete', (_e, id: string) => {
    db.customers.set(db.customers.get().filter((c) => c.id !== id))
  })

  // ----- Produkte -----
  ipcMain.handle('product:save', (_e, product: Product): Product => {
    const saved: Product = { ...product, updatedAt: nowIso() }
    db.products.set(upsert(db.products.get(), saved))
    return saved
  })
  ipcMain.handle('product:delete', (_e, id: string) => {
    db.products.set(db.products.get().filter((p) => p.id !== id))
  })

  // ----- Rechnungen -----
  ipcMain.handle('invoice:save', (_e, invoice: Invoice): { invoice: Invoice; settings: Settings } => {
    const list = db.invoices.get()
    let settings = db.getSettings()
    const saved: Invoice = { ...invoice, number: invoice.number.trim(), updatedAt: nowIso() }
    const taken = (num: string): boolean => list.some((x) => x.id !== saved.id && x.number === num)

    if (!saved.number) {
      // Neue Rechnung: nächste freie Nummer aus dem Nummernkreis vergeben (Jahr = Rechnungsdatum)
      const year = yearOf(saved.date)
      const { includeYear, counterYear } = settings.invoice
      let n = nextInvoiceCounter(settings, year, list)
      while (taken(formatInvoiceNumber(settings, n, year))) n++
      saved.number = formatInvoiceNumber(settings, n, year)
      // Rückdatierte Rechnungen in ein früheres Jahr verändern den Zähler des laufenden Jahres nicht
      if (!includeYear || !counterYear || year >= counterYear) {
        settings = { ...settings, invoice: { ...settings.invoice, nextNumber: n + 1, counterYear: Math.max(year, counterYear) } }
        db.settings.set(settings)
      }
    } else if (taken(saved.number)) {
      throw new Error(`Die Rechnungsnummer ${saved.number} ist bereits vergeben.`)
    }

    db.invoices.set(upsert(list, saved))
    return { invoice: saved, settings }
  })
  ipcMain.handle('invoice:delete', (_e, id: string) => {
    db.invoices.set(db.invoices.get().filter((i) => i.id !== id))
  })

  // ----- Export -----
  ipcMain.handle('export:pdf', (e, id: string) => saveExport(e, id, 'pdf'))
  ipcMain.handle('export:docx', (e, id: string) => saveExport(e, id, 'docx'))

  ipcMain.handle('export:email', async (_e, id: string): Promise<ExportResult> => {
    const invoice = findInvoice(id)
    const settings = db.getSettings()

    // PDF im Archiv ablegen: %APPDATA%\Fakturo\Rechnungen\<Jahr>\...
    const year = (invoice.date || new Date().toISOString()).slice(0, 4)
    const dir = join(paths.archive, year)
    mkdirSync(dir, { recursive: true })
    const file = join(dir, `${fileBase(invoice)}.pdf`)
    writeFileSync(file, await renderPdf(invoice, settings))
    exportedFiles.add(file)

    const to = (invoice.customer?.email ?? '').replace(/[\s?&#<>]/g, '')
    const subject = fillPlaceholders(settings.invoice.emailSubject, invoice, settings)
    const body = fillPlaceholders(settings.invoice.emailBody, invoice, settings).replace(/\r?\n/g, '\r\n')
    const url = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`

    try {
      await shell.openExternal(url)
    } catch {
      shell.showItemInFolder(file)
      return { ok: false, error: 'Es wurde kein E-Mail-Programm gefunden. Die PDF wurde trotzdem gespeichert.' }
    }
    // Ordner mit der markierten PDF öffnen, damit sie per Drag & Drop angehängt werden kann
    shell.showItemInFolder(file)
    return { ok: true, path: file }
  })

  // ----- Sonstiges -----
  ipcMain.handle('app:open-data-folder', async () => {
    await shell.openPath(paths.root)
  })
  ipcMain.handle('app:open-path', async (_e, target: string) => {
    if (exportedFiles.has(target)) await shell.openPath(target)
  })
  ipcMain.handle('app:show-in-folder', (_e, target: string) => {
    if (exportedFiles.has(target)) shell.showItemInFolder(target)
  })
  ipcMain.handle(
    'app:info',
    (): AppInfo => ({ version: app.getVersion(), dataDir: paths.root, archiveDir: paths.archive, platform: process.platform })
  )
}
