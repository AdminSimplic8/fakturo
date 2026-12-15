// End-to-End-Test: startet die gebaute App mit leerem Datenordner, klickt die wichtigsten
// Abläufe durch, exportiert PDF/Word und speichert Screenshots in test-output/.
// Aufruf: npm run build && node scripts/smoke-test.mjs
import { _electron as electron } from 'playwright-core'
import { createRequire } from 'node:module'
import { mkdirSync, rmSync, existsSync, statSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const require = createRequire(import.meta.url)
const root = resolve(import.meta.dirname, '..')
const outDir = join(root, 'test-output')
const home = join(outDir, 'home')
rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })

// FAKTURO_EXE=dist/win-unpacked/Fakturo.exe testet die fertig gepackte App (z. B. in GitHub Actions unter Windows)
const packagedExe = process.env.FAKTURO_EXE ? resolve(root, process.env.FAKTURO_EXE) : null
console.log(packagedExe ? `Teste gepackte App: ${packagedExe}` : 'Teste Entwicklungs-Build (out/)')
const app = await electron.launch({
  executablePath: packagedExe ?? require('electron'),
  args: packagedExe ? [] : [root],
  env: { ...process.env, FAKTURO_HOME: home }
})
const page = await app.firstWindow()
page.on('console', (m) => m.type() === 'error' && console.log('[renderer error]', m.text()))
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
await page.setViewportSize({ width: 1400, height: 900 }).catch(() => {})

const shot = async (name) => {
  await page.waitForTimeout(700)
  await page.screenshot({ path: join(outDir, `${name}.png`) })
  console.log('📸', name)
}
const step = (s) => console.log('→', s)

// Datei-Dialoge und Mail-Programm im Hauptprozess ersetzen
await app.evaluate(({ dialog, shell }, outDir) => {
  let n = 0
  const sep = process.platform === 'win32' ? '\\' : '/'
  dialog.showSaveDialog = async (_w, opts) => {
    const o = opts ?? _w
    const ext = o.filters?.[0]?.extensions?.[0] ?? 'bin'
    return { canceled: false, filePath: `${outDir}${sep}export-${++n}.${ext}` }
  }
  globalThis.__mailto = []
  shell.openExternal = async (url) => {
    globalThis.__mailto.push(url)
  }
  shell.showItemInFolder = () => {}
}, outDir)

// 1) Willkommen
step('Willkommensdialog')
await page.getByText('Willkommen bei Fakturo').waitFor()
await shot('01-willkommen')
const welcome = page.locator('.fixed.inset-0').filter({ hasText: 'Deine Firmendaten' })
const fill = async (scope, label, value) => {
  await scope.locator('label', { hasText: label }).first().locator('input, textarea').first().fill(value)
}
await fill(welcome, 'Firmenname', 'Nordlicht Design')
await fill(welcome, 'Dein Name', 'Lena Berger')
await fill(welcome, 'Straße und Hausnummer', 'Hafenstraße 21')
await fill(welcome, 'PLZ', '20457')
await fill(welcome, 'Ort', 'Hamburg')
await fill(welcome, 'E-Mail', 'hallo@nordlicht-design.de')
await fill(welcome, 'Steuernummer', '22/815/40221')
await fill(welcome, 'IBAN', 'DE89 3704 0044 0532 0130 00')
await page.getByRole('button', { name: /Los geht/ }).click()
await page.getByText('Willkommen bei Fakturo').waitFor({ state: 'detached' })
await shot('02-uebersicht-leer')

// 2) Kunden anlegen
step('Kunden anlegen')
await page.getByRole('button', { name: 'Kunden' }).first().click()
const addCustomer = async (c) => {
  await page.getByRole('button', { name: /Neuer Kunde|Ersten Kunden anlegen/ }).first().click()
  const sheet = page.locator('aside').filter({ hasText: 'Neuer Kunde' })
  await fill(sheet, 'Firma', c.company)
  await sheet.locator('select').first().selectOption(c.salutation)
  await fill(sheet, 'Vorname', c.first)
  await fill(sheet, 'Nachname', c.last)
  await fill(sheet, 'Straße und Hausnummer', c.street)
  await fill(sheet, 'PLZ', c.zip)
  await fill(sheet, 'Ort', c.city)
  await fill(sheet, 'E-Mail', c.email)
  await sheet.getByRole('button', { name: 'Kunde anlegen' }).click()
  await page.waitForTimeout(500)
}
await addCustomer({ company: 'Alpenblick Hotel GmbH', salutation: 'Herr', first: 'Thomas', last: 'Huber', street: 'Seeweg 4', zip: '83471', city: 'Berchtesgaden', email: 'buchhaltung@alpenblick.example' })
await addCustomer({ company: 'Café Morgenrot', salutation: 'Frau', first: 'Sophie', last: 'Krause', street: 'Lindenallee 9', zip: '04109', city: 'Leipzig', email: 'sophie@morgenrot.example' })
await addCustomer({ company: '', salutation: 'Herr', first: 'Jonas', last: 'Weber', street: 'Am Markt 3', zip: '50667', city: 'Köln', email: 'jonas.weber@example.org' })
await shot('03-kunden')

// 3) Produkte anlegen
step('Produkte anlegen')
await page.getByRole('button', { name: 'Produkte' }).first().click()
const addProduct = async (name, price, unit) => {
  await page.getByRole('button', { name: /Neues Produkt|Erstes Produkt anlegen/ }).first().click()
  const sheet = page.locator('aside').filter({ hasText: 'Neues Produkt' })
  await fill(sheet, 'Name', name)
  await fill(sheet, 'Preis (netto)', price)
  await fill(sheet, 'Einheit', unit)
  await sheet.getByRole('button', { name: 'Produkt anlegen' }).click()
  await page.waitForTimeout(450)
}
await addProduct('Webdesign', '95,00', 'Std.')
await addProduct('Logo-Entwicklung', '1.250,00', 'Pauschal')
await addProduct('Hosting & Wartung', '39,90', 'Monat')
await shot('04-produkte')

// 4) Rechnung erstellen
step('Rechnung erstellen')
await page.getByRole('button', { name: 'Neue Rechnung' }).first().click()
await page.getByText('Kunde auswählen').first().click()
await page.getByRole('button', { name: /Alpenblick Hotel GmbH/ }).click()
const addProd = async (name) => {
  await page.getByRole('button', { name: 'Produkt hinzufügen' }).click()
  await page.getByRole('button', { name: new RegExp(name) }).click()
}
await addProd('Logo-Entwicklung')
await addProd('Webdesign')
const qty = page.locator('label', { hasText: 'Menge' }).nth(1).locator('input')
await qty.fill('12')
await addProd('Hosting')
await page.locator('label', { hasText: 'Menge' }).nth(2).locator('input').fill('12')
await page.locator('label', { hasText: 'Leistungsdatum' }).locator('input').fill('01.11.–30.11.2026')
await page.getByText('Alle Änderungen gespeichert').waitFor({ timeout: 8000 })
await shot('05-rechnung-editor')

step('Export PDF / Word / E-Mail')
await page.getByRole('button', { name: 'PDF', exact: true }).click()
await page.getByText('PDF gespeichert').waitFor({ timeout: 20000 })
await page.getByRole('button', { name: 'Word', exact: true }).click()
await page.getByText('Word-Datei gespeichert').waitFor({ timeout: 20000 })
await page.getByRole('button', { name: 'Per E-Mail senden' }).click()
await page.getByText('E-Mail vorbereitet').waitFor({ timeout: 20000 })
await shot('06-export-toasts')
const mailto = await app.evaluate(() => globalThis.__mailto)
console.log('mailto:', decodeURIComponent(mailto[0] ?? '').slice(0, 160).replace(/\r?\n/g, ' ⏎ '))

await page.getByRole('button', { name: 'Vergrößern' }).click()
await shot('07-vorschau-gross')
await page.keyboard.press('Escape')
await page.mouse.click(30, 450)

// 5) Weitere Rechnungen direkt über die API (für Liste, Übersicht und mehrseitiges PDF)
step('Weitere Rechnungen anlegen')
const longId = await page.evaluate(async () => {
  const { customers, products, settings } = await window.api.loadAll()
  const mk = (customer, items, date, due, status = 'open') => ({
    id: crypto.randomUUID(),
    number: '',
    status,
    date,
    serviceDate: '',
    dueDate: due,
    customerId: customer.id,
    customer: { ...customer },
    items,
    introText: settings.invoice.introText,
    closingText: settings.invoice.closingText,
    paidAt: status === 'paid' ? date : null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  })
  const item = (p, q, tax = 19) => ({ id: crypto.randomUUID(), productId: p.id, name: p.name, description: p.description, quantity: q, unit: p.unit, price: p.price, taxRate: tax })
  await window.api.saveInvoice(mk(customers[1], [item(products[0], 8), item(products[2], 3, 7)], '2026-08-14', '2026-08-28', 'paid'))
  await window.api.saveInvoice(mk(customers[2], [item(products[1], 1)], '2026-10-02', '2026-10-16'))
  await window.api.saveInvoice(mk(customers[1], [item(products[0], 20)], '2026-11-20', '2026-12-04', 'paid'))
  const many = Array.from({ length: 26 }, (_, i) => ({
    id: crypto.randomUUID(),
    productId: null,
    name: `Leistungsposition ${i + 1}`,
    description: i % 3 === 0 ? 'Mit einer etwas längeren Beschreibung, die über eine Zeile hinausgeht und zeigt, wie Umbrüche aussehen.' : '',
    quantity: (i % 4) + 1,
    unit: 'Std.',
    price: 45 + i * 5,
    taxRate: i % 5 === 0 ? 7 : 19
  }))
  const { invoice } = await window.api.saveInvoice(mk(customers[0], many, '2026-12-10', '2026-12-24'))
  return invoice.id
})
// Neu laden, damit die Oberfläche die neuen Daten zeigt
await page.reload()
await page.waitForTimeout(800)
await app.evaluate(async ({ BrowserWindow }, id) => {
  // nichts – nur sicherstellen, dass der Hauptprozess lebt
  return BrowserWindow.getAllWindows().length + id.length
}, longId)
const longPdf = await page.evaluate((id) => window.api.exportPdf(id), longId)
console.log('Mehrseitiges PDF:', longPdf)

await shot('08-uebersicht')
await page.getByRole('button', { name: 'Rechnungen' }).first().click()
await shot('09-rechnungen')
await page.getByRole('button', { name: 'Kunden' }).first().click()
await page.getByText('Alpenblick Hotel GmbH').first().click()
await shot('10-kunde-detail')
await page.keyboard.press('Escape')
await page.getByRole('button', { name: 'Einstellungen' }).click()
await shot('11-einstellungen')
await page.locator('.scroll-area').first().evaluate((el) => (el.scrollTop = 1500))
await shot('12-einstellungen-vorlage')

// Kleinunternehmer-Modus kurz prüfen
await page.locator('.scroll-area').first().evaluate((el) => (el.scrollTop = 700))
await page.getByText('Kleinunternehmer (§ 19 UStG)').click()
await page.getByRole('button', { name: 'Speichern' }).click()
await page.waitForTimeout(500)
const smallPdf = await page.evaluate(async () => {
  const { invoices } = await window.api.loadAll()
  const inv = invoices.find((i) => i.items.length === 1)
  return window.api.exportPdf(inv.id)
})
console.log('Kleinunternehmer-PDF:', smallPdf)

// Datenordner prüfen
for (const f of ['einstellungen.json', 'kunden.json', 'produkte.json', 'rechnungen.json']) {
  const p = join(home, 'Daten', f)
  console.log(existsSync(p) ? `✓ ${f} (${statSync(p).size} B)` : `✗ ${f} fehlt`)
}
const invoicesJson = JSON.parse(readFileSync(join(home, 'Daten', 'rechnungen.json'), 'utf8'))
console.log('Rechnungsnummern:', invoicesJson.data.map((i) => i.number).join(', '))

// Exportdateien prüfen
const fail = []
for (const [f, magic] of [['export-1.pdf', '%PDF'], ['export-2.docx', 'PK'], ['export-3.pdf', '%PDF'], ['export-4.pdf', '%PDF']]) {
  const p = join(outDir, f)
  if (!existsSync(p)) fail.push(`${f} fehlt`)
  else if (!readFileSync(p).subarray(0, 4).toString('latin1').startsWith(magic)) fail.push(`${f} ist kein gültiges ${magic}`)
  else console.log(`✓ ${f} (${Math.round(statSync(p).size / 1024)} KB)`)
}
if (!mailto[0]?.startsWith('mailto:buchhaltung@alpenblick.example?subject=')) fail.push('mailto-Link falsch')
if (invoicesJson.data.length !== 5) fail.push('Anzahl Rechnungen falsch')

await app.close()
if (fail.length) {
  console.error('❌ Fehler:', fail.join('; '))
  process.exit(1)
}
console.log('✅ Smoke-Test abgeschlossen')
