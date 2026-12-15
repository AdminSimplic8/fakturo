import { app, BrowserWindow } from 'electron'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Invoice, Settings } from '@shared/types'
import { PAGE, renderInvoiceHtml, renderPrintFooter, renderPrintHeader } from '@shared/invoice-template'
import fontPath from '../../../resources/fonts/Inter.woff2?asset'

let fontDataUrl: string | null = null
function interFont(): string {
  if (!fontDataUrl) fontDataUrl = `data:font/woff2;base64,${readFileSync(fontPath).toString('base64')}`
  return fontDataUrl
}

const mmToInch = (mm: number): number => mm / 25.4

/** Erzeugt das PDF einer Rechnung mit der eingebauten Chromium-Engine. */
export async function renderPdf(invoice: Invoice, settings: Settings): Promise<Buffer> {
  const html = renderInvoiceHtml(invoice, settings, { mode: 'print', fontSrc: interFont() })
  const tmpFile = join(app.getPath('temp'), `fakturo-${process.pid}-${Date.now()}.html`)
  writeFileSync(tmpFile, html, 'utf8')

  const win = new BrowserWindow({
    show: false,
    width: 900,
    height: 1200,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  })
  try {
    await win.loadFile(tmpFile)
    // Warten, bis die Schrift geladen ist, damit das PDF sauber aussieht
    await win.webContents.executeJavaScript('document.fonts.ready.then(() => true)')
    const pdf = await win.webContents.printToPDF({
      pageSize: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: renderPrintHeader(settings),
      footerTemplate: renderPrintFooter(settings, interFont()),
      margins: {
        top: mmToInch(PAGE.top),
        bottom: mmToInch(PAGE.bottom),
        left: 0,
        right: 0
      }
    })
    return pdf
  } finally {
    win.destroy()
    rmSync(tmpFile, { force: true })
  }
}
