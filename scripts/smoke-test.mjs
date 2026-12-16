// End-to-End-Test: startet die gebaute App mit leerem Datenordner, klickt die wichtigsten
// Abläufe durch, exportiert PDF/Word und speichert Screenshots in test-output/.
// Aufruf: npm run build && node scripts/smoke-test.mjs
import { _electron as electron } from 'playwright-core'
import { createRequire } from 'node:module'
import { mkdirSync, rmSync, existsSync, statSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { inflateRawSync } from 'node:zlib'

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
  env: { ...process.env, FAKTURO_HOME: home, FAKTURO_TEST: '1' }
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
const fail = []
const check = (ok, msg) => {
  console.log(ok ? `✓ ${msg}` : `✗ ${msg}`)
  if (!ok) fail.push(msg)
}
const previewText = () => page.frameLocator('iframe[title="Rechnungsvorschau"]').first().locator('body').innerText()

/** Text aus word/document.xml einer .docx-Datei (ZIP) lesen – ohne Zusatzpakete. */
const docxText = (file) => {
  const buf = readFileSync(file)
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  let p = buf.readUInt32LE(eocd + 16)
  for (let n = buf.readUInt16LE(eocd + 10); n > 0; n--) {
    const method = buf.readUInt16LE(p + 10)
    const size = buf.readUInt32LE(p + 20)
    const nameLen = buf.readUInt16LE(p + 28)
    const skip = nameLen + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32)
    const local = buf.readUInt32LE(p + 42)
    if (buf.toString('utf8', p + 46, p + 46 + nameLen) === 'word/document.xml') {
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28)
      const raw = buf.subarray(start, start + size)
      const xml = (method === 8 ? inflateRawSync(raw) : raw).toString('utf8')
      return xml.replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&')
    }
    p += 46 + skip
  }
  return ''
}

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
await page.getByText('Alle Änderungen gespeichert').waitFor({ timeout: 8000 })
await shot('05-rechnung-editor')

// Standard: kein Leistungsdatum, kein „Zahlbar bis“, keine Anrede
step('Standard-Rechnung ohne Leistungsdatum / Zahlbar bis / Anrede')
check((await page.locator('label', { hasText: 'Leistungsdatum' }).count()) === 0, 'Editor: kein Feld „Leistungsdatum“')
check((await page.locator('label', { hasText: 'Zahlbar bis' }).count()) === 0, 'Editor: kein Feld „Zahlbar bis“')
await page.waitForTimeout(400)
let pv = await previewText()
check(!pv.includes('Leistungsdatum'), 'Vorschau: ohne „Leistungsdatum“')
check(!pv.includes('Zahlbar bis'), 'Vorschau: ohne „Zahlbar bis“')
check(!pv.includes('Sehr geehrte'), 'Vorschau: ohne Anrede')
check(pv.includes('Vielen Dank für Ihren Auftrag'), 'Vorschau: Einleitung beginnt groß')
check(!/bis zum \d/.test(pv), 'Vorschau: Schlusstext ohne Fälligkeitsdatum')

step('Export PDF / Word / E-Mail')
await page.getByRole('button', { name: 'PDF', exact: true }).click()
await page.getByText('PDF gespeichert').waitFor({ timeout: 20000 })
await page.getByRole('button', { name: 'Word', exact: true }).click()
await page.getByText('Word-Datei gespeichert').waitFor({ timeout: 20000 })
await page.getByRole('button', { name: 'Per E-Mail senden' }).click()
await page.getByText('E-Mail vorbereitet').waitFor({ timeout: 20000 })
await shot('06-export-toasts')
{
  const t = docxText(join(outDir, 'export-2.docx'))
  check(t.includes('Rechnungsdatum') && !t.includes('Leistungsdatum') && !t.includes('Zahlbar bis'), 'Word: ohne Leistungsdatum / Zahlbar bis')
  check(!t.includes('Sehr geehrte') && t.includes('Vielen Dank für Ihren Auftrag'), 'Word: ohne Anrede, Einleitung groß')
}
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

// Kopieren & Einfügen in Eingabefeldern (Tastatur und Rechtsklick-Menü)
step('Kopieren & Einfügen')
const footerField = page.locator('label', { hasText: 'Zusätzliche Zeile in der Fußzeile' }).locator('input')
const websiteField = page.locator('label', { hasText: 'Website' }).locator('input')
const copyText = 'Kopiertest – Äpfel & Öl 123'
await footerField.fill(copyText)
await footerField.click()
await page.keyboard.press('Control+A')
await page.keyboard.press('Control+C')
await page.waitForTimeout(200)
const clip = await app.evaluate(({ clipboard }) => clipboard.readText())
check(clip === copyText, `Strg+C kopiert in die Zwischenablage (gelesen: "${clip}")`)
await websiteField.click()
await page.keyboard.press('Control+V')
await page.waitForTimeout(200)
check((await websiteField.inputValue()) === copyText, 'Strg+V fügt in ein Eingabefeld ein')
await page.keyboard.press('Control+A')
await page.keyboard.press('Control+X')
await page.waitForTimeout(200)
check((await websiteField.inputValue()) === '', 'Strg+X schneidet aus')

await app.evaluate(({ clipboard }) => clipboard.writeText('Rechtsklick-Einfügen'))
await app.evaluate(() => (globalThis.__fakturoContextMenu = null))
await websiteField.click({ button: 'right' })
await page.waitForTimeout(500)
const menuLabels = await app.evaluate(() => {
  const menu = globalThis.__fakturoContextMenu
  return menu ? menu.items.filter((i) => i.type !== 'separator').map((i) => `${i.label}${i.enabled ? '' : ' (aus)'}`) : null
})
console.log('Rechtsklick-Menü:', menuLabels?.join(' · '))
check(!!menuLabels && ['Ausschneiden', 'Kopieren', 'Einfügen', 'Alles auswählen'].every((l) => menuLabels.some((m) => m.startsWith(l))), 'Rechtsklick öffnet Menü mit Ausschneiden/Kopieren/Einfügen')
await shot('13-rechtsklick-menue')
await app.evaluate(() => {
  const menu = globalThis.__fakturoContextMenu
  menu?.closePopup()
  menu?.getMenuItemById('paste')?.click()
})
await page.waitForTimeout(300)
check((await websiteField.inputValue()) === 'Rechtsklick-Einfügen', 'Rechtsklick → Einfügen fügt ein')
await page.getByRole('button', { name: 'Verwerfen' }).click()
await page.waitForTimeout(400)

// Leistungsdatum, Zahlbar bis und Anrede einschalten
step('Leistungsdatum / Zahlbar bis / Anrede einschalten')
await page.getByText('Leistungsdatum anzeigen').click()
await page.getByText('„Zahlbar bis“ anzeigen').click()
await page.getByText('Anrede über der Tabelle').click()
await page.locator('label', { hasText: 'Text der Anrede' }).locator('input').waitFor()
await shot('14-einstellungen-angaben')
await page.getByRole('button', { name: 'Speichern' }).click()
await page.waitForTimeout(500)
await page.getByRole('button', { name: 'Rechnungen' }).first().click()
await page.getByText(/^RE-0001\/\d{4}$/).first().click()
await page.locator('label', { hasText: 'Leistungsdatum' }).locator('input').fill('01.11.–30.11.2026')
check((await page.locator('label', { hasText: 'Zahlbar bis' }).count()) === 1, 'Editor: Feld „Zahlbar bis“ sichtbar')
await page.getByText('Alle Änderungen gespeichert').waitFor({ timeout: 8000 })
await page.waitForTimeout(400)
pv = await previewText()
check(pv.includes('Leistungsdatum') && pv.includes('01.11.–30.11.2026'), 'Vorschau: Leistungsdatum sichtbar')
check(pv.includes('Zahlbar bis'), 'Vorschau: „Zahlbar bis“ sichtbar')
check(pv.includes('Sehr geehrter Herr Huber,'), 'Vorschau: Anrede „Sehr geehrter Herr Huber,“')
await shot('15-rechnung-mit-angaben')
await page.getByRole('button', { name: 'Word', exact: true }).click()
await page.getByText('Word-Datei gespeichert').last().waitFor({ timeout: 20000 })
await page.waitForTimeout(300)
{
  const t = docxText(join(outDir, 'export-4.docx'))
  check(t.includes('Leistungsdatum') && t.includes('01.11.–30.11.2026') && t.includes('Zahlbar bis'), 'Word: Leistungsdatum und Zahlbar bis sichtbar')
  check(t.includes('Sehr geehrter Herr Huber,'), 'Word: Anrede sichtbar')
}
await page.getByRole('button', { name: 'Einstellungen' }).click()
await page.waitForTimeout(500)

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
for (const [f, magic] of [['export-1.pdf', '%PDF'], ['export-2.docx', 'PK'], ['export-3.pdf', '%PDF'], ['export-4.docx', 'PK'], ['export-5.pdf', '%PDF']]) {
  const p = join(outDir, f)
  if (!existsSync(p)) fail.push(`${f} fehlt`)
  else if (!readFileSync(p).subarray(0, 4).toString('latin1').startsWith(magic)) fail.push(`${f} ist kein gültiges ${magic}`)
  else console.log(`✓ ${f} (${Math.round(statSync(p).size / 1024)} KB)`)
}
if (!mailto[0]?.startsWith('mailto:buchhaltung@alpenblick.example?subject=')) fail.push('mailto-Link falsch')
if (invoicesJson.data.length !== 5) fail.push('Anzahl Rechnungen falsch')

// Rechnungsnummern: Standardformat RE-0001/JJJJ, Jahr = Jahr des Rechnungsdatums, keine doppelten Nummern
step('Rechnungsnummern')
check(
  invoicesJson.data.every((i) => new RegExp(`^RE-\\d{4}/${i.date.slice(0, 4)}$`).test(i.number)),
  `Format RE-0001/JJJJ (${invoicesJson.data.map((i) => i.number).join(', ')})`
)
check(new Set(invoicesJson.data.map((i) => i.number)).size === invoicesJson.data.length, 'Rechnungsnummern eindeutig')
const firstInv = invoicesJson.data.find((i) => i.customer?.company === 'Alpenblick Hotel GmbH' && i.items.length === 3)
check(firstInv?.number === `RE-0001/${firstInv?.date.slice(0, 4)}`, `erste Rechnung ist RE-0001/JJJJ (${firstInv?.number})`)
// E-Mail-Archiv: „/“ aus der Nummer wird im Dateinamen zu „-“
const archived = readdirSync(join(home, 'Rechnungen', firstInv.date.slice(0, 4)))
check(archived.some((f) => f.startsWith(`Rechnung ${firstInv.number.replace('/', '-')} - Alpenblick`)), `Archiv-Dateiname ohne „/“ (${archived[0]})`)

// Eigenes Format: ohne Präfix, Bindestrich, Zähler 254 – in den Einstellungen setzen
const year = new Date().getFullYear()
await page.locator('.scroll-area').first().evaluate((el) => (el.scrollTop = 1500))
await page.locator('label', { hasText: 'Präfix' }).locator('input').fill('')
await page.getByRole('button', { name: 'Bindestrich -' }).click()
const counterField = page.locator('label', { hasText: 'Nächste Nummer' }).locator('input')
await counterField.click()
await page.keyboard.press('Control+A')
await page.keyboard.type('254')
await page.waitForTimeout(300)
check((await page.getByTestId('next-invoice-number').innerText()).trim() === `0254-${year}`, `Einstellungen zeigen nächste Nummer 0254-${year}`)
await shot('16-einstellungen-rechnungsnummer')
await page.getByRole('button', { name: 'Speichern' }).click()
await page.waitForTimeout(500)
const numbers = await page.evaluate(async (year) => {
  const { customers } = await window.api.loadAll()
  const make = async (date) => {
    const { invoice } = await window.api.saveInvoice({
      id: crypto.randomUUID(), number: '', status: 'open', date, serviceDate: '', dueDate: date,
      customerId: customers[0].id, customer: { ...customers[0] },
      items: [{ id: crypto.randomUUID(), productId: null, name: 'Test', description: '', quantity: 1, unit: 'Stück', price: 10, taxRate: 19 }],
      introText: '', closingText: '', paidAt: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    })
    return invoice.number
  }
  return [
    await make(`${year}-03-01`), // 0254 (eigener Startwert)
    await make(`${year}-03-02`), // 0255
    await make(`${year + 1}-01-03`), // neues Jahr → 0001
    await make(`${year + 1}-01-04`), // 0002
    await make(`${year - 1}-12-30`), // rückdatiert ins Vorjahr → erste Nummer dort
    await make(`${year}-12-31`) // nachträglich im laufenden Jahr → 0256
  ]
}, year)
const expected = [`0254-${year}`, `0255-${year}`, `0001-${year + 1}`, `0002-${year + 1}`, `0001-${year - 1}`, `0256-${year}`]
check(JSON.stringify(numbers) === JSON.stringify(expected), `Zähler 254, Jahreswechsel, Rückdatierung: ${numbers.join(', ')}`)

await app.close()
if (fail.length) {
  console.error('❌ Fehler:', fail.join('; '))
  process.exit(1)
}
console.log('✅ Smoke-Test abgeschlossen')
