/**
 * Rechnungsvorlage (HTML/CSS).
 *
 * Wird für die Live-Vorschau in der App UND für den PDF-Export genutzt, damit beides
 * identisch aussieht. Eine eigene Vorlage kann später einfach hier eingebaut werden.
 */
import type { Invoice, Settings } from './types'
import {
  addressLines,
  calcTotals,
  fillPlaceholders,
  formatDate,
  formatMoney,
  formatNumber,
  formatRate,
  letterSalutation,
  lineNet
} from './calc'

export interface TemplateOptions {
  /** preview = Darstellung in der App, print = PDF (Fußzeile kommt dann über footerTemplate). */
  mode: 'preview' | 'print'
  /** URL oder Data-URL der Schrift "Inter". */
  fontSrc?: string
  /** Wird angezeigt, solange die Rechnung noch keine Nummer hat. */
  numberPlaceholder?: string
}

const esc = (s: unknown): string =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const multiline = (s: string): string => esc(s).replace(/\n/g, '<br>')

/** Verhindert, dass z. B. die Rechnungsnummer im Fließtext am Bindestrich umbricht. */
const keepTogether = (html: string, term: string): string =>
  term ? html.split(esc(term)).join(`<span class="nowrap">${esc(term)}</span>`) : html

const safeColor = (c: string): string => (/^#[0-9a-fA-F]{6}$/.test(c) ? c : '#4f46e5')

// Seitenränder in Millimetern (gemeinsam für Vorschau, PDF und Word)
export const PAGE = { top: 16, right: 20, bottom: 34, left: 25 }

export function footerColumns(settings: Settings): string[][] {
  const c = settings.company
  const col1 = [c.name, c.street, [c.zip, c.city].filter(Boolean).join(' ')].filter(Boolean)
  const col2 = [c.phone && `Tel. ${c.phone}`, c.email, c.website].filter(Boolean) as string[]
  const col3 = [c.bankName, c.iban && `IBAN ${c.iban}`, c.bic && `BIC ${c.bic}`].filter(Boolean) as string[]
  const col4 = [
    c.owner && `Inhaber: ${c.owner}`,
    c.taxNumber && `St.-Nr. ${c.taxNumber}`,
    c.vatId && `USt-IdNr. ${c.vatId}`
  ].filter(Boolean) as string[]
  return [col1, col2, col3, col4].filter((col) => col.length > 0)
}

export function footerInnerHtml(settings: Settings): string {
  const cols = footerColumns(settings)
  const note = settings.invoice.footerNote.trim()
  return `
    <div class="f-cols">${cols
      .map((col) => `<div class="f-col">${col.map((l) => `<div>${esc(l)}</div>`).join('')}</div>`)
      .join('')}</div>
    ${note ? `<div class="f-note">${esc(note)}</div>` : ''}`
}

const FOOTER_CSS = `
  .f-cols { display: flex; gap: 5mm; justify-content: space-between; }
  .f-col { flex: 0 1 auto; min-width: 0; }
  .f-col div { overflow-wrap: anywhere; }
  .f-note { margin-top: 1.5mm; text-align: center; }
`

/** Fußzeile für den PDF-Druck (Chromium footerTemplate) – erscheint auf jeder Seite inkl. Seitenzahl. */
export function renderPrintFooter(settings: Settings, fontSrc?: string): string {
  const fontFace = fontSrc
    ? `@font-face { font-family: 'Inter'; src: url('${fontSrc}') format('woff2'); font-weight: 100 900; }`
    : ''
  return `
  <div style="width:100%; padding:0 ${PAGE.right}mm 0 ${PAGE.left}mm; font-family:'Inter','Segoe UI',Arial,sans-serif; font-size:6.8pt; line-height:1.45; color:#6b7280; -webkit-print-color-adjust:exact;">
    <style>${fontFace}${FOOTER_CSS}</style>
    <div style="border-top:0.5pt solid #d1d5db; padding-top:2.5mm;">
      ${footerInnerHtml(settings)}
      <div style="margin-top:1.5mm; text-align:right; color:#9ca3af;">Seite <span class="pageNumber"></span> von <span class="totalPages"></span></div>
    </div>
  </div>`
}

/** Kopfzeile für den PDF-Druck: dezenter Farbbalken oben auf jeder Seite. */
export function renderPrintHeader(settings: Settings): string {
  const accent = safeColor(settings.invoice.accentColor)
  return `<div style="width:100%; margin-top:-1px; -webkit-print-color-adjust:exact;"><div style="height:2.2mm; background:${accent};"></div></div>`
}

export function renderInvoiceHtml(invoice: Invoice, settings: Settings, opts: TemplateOptions): string {
  const accent = safeColor(settings.invoice.accentColor)
  const c = settings.company
  const small = settings.tax.smallBusiness
  const totals = calcTotals(invoice.items, small)
  const number = invoice.number || opts.numberPlaceholder || ''
  const preview = opts.mode === 'preview'

  const senderLine = [c.name || c.owner, c.street, [c.zip, c.city].filter(Boolean).join(' ')].filter(Boolean).join(' · ')

  const recipient = addressLines(invoice.customer)
  const recipientHtml = recipient.length
    ? recipient.map((l) => `<div>${esc(l)}</div>`).join('')
    : `<div class="ph">Kunde auswählen</div><div class="ph">Straße und Hausnummer</div><div class="ph">PLZ Ort</div>`

  const meta: [string, string][] = [
    ['Rechnungsnr.', number],
    ['Rechnungsdatum', formatDate(invoice.date)],
    ['Leistungsdatum', invoice.serviceDate.trim() || formatDate(invoice.date)]
  ]
  if (invoice.customer?.number) meta.push(['Kundennr.', invoice.customer.number])
  if (invoice.customer?.vatId) meta.push(['USt-IdNr. Kunde', invoice.customer.vatId])
  if (invoice.dueDate) meta.push(['Zahlbar bis', formatDate(invoice.dueDate)])

  const rows = invoice.items.length
    ? invoice.items
        .map(
          (item, i) => `
        <tr>
          <td class="c-pos">${i + 1}</td>
          <td class="c-name"><div class="i-name">${esc(item.name) || '<span class="ph">Bezeichnung</span>'}</div>${
            item.description ? `<div class="i-desc">${multiline(item.description)}</div>` : ''
          }</td>
          <td class="c-num">${formatNumber(item.quantity)}</td>
          <td class="c-unit">${esc(item.unit)}</td>
          <td class="c-num">${formatMoney(item.price)}</td>
          ${small ? '' : `<td class="c-num c-tax">${formatRate(item.taxRate)}</td>`}
          <td class="c-num c-sum">${formatMoney(lineNet(item))}</td>
        </tr>`
        )
        .join('')
    : `<tr><td colspan="${small ? 6 : 7}" class="empty">Noch keine Positionen</td></tr>`

  const taxRows = totals.taxGroups
    .map(
      (g) => `<div class="t-row"><span>zzgl. USt ${formatRate(g.rate)}${
        totals.taxGroups.length > 1 ? ` <em>auf ${formatMoney(g.net)}</em>` : ''
      }</span><span>${formatMoney(g.tax)}</span></div>`
    )
    .join('')

  const intro = fillPlaceholders(invoice.introText, invoice, settings, number)
  const closing = fillPlaceholders(invoice.closingText, invoice, settings, number)
  const salutation = esc(letterSalutation(invoice.customer))

  const fontFace = opts.fontSrc
    ? `@font-face { font-family: 'Inter'; src: url('${opts.fontSrc}') format('woff2'); font-weight: 100 900; font-style: normal; }`
    : ''

  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>Rechnung ${esc(number)}</title>
<style>
  ${fontFace}
  @page { size: A4; margin: ${PAGE.top}mm 0 ${PAGE.bottom}mm 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body {
    font-family: 'Inter', 'Segoe UI', Arial, sans-serif;
    font-size: 9.4pt; line-height: 1.5; color: #1f2937;
    font-feature-settings: 'cv11' 1;
    background: #ffffff;
  }
  .page { width: 210mm; padding: 0 ${PAGE.right}mm 0 ${PAGE.left}mm; position: relative; background: #fff; }
  ${
    preview
      ? `.page { min-height: 297mm; padding-top: ${PAGE.top}mm; padding-bottom: ${PAGE.bottom + 6}mm; }
         .page::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 2.2mm; background: ${accent}; }
         .footer { position: absolute; left: ${PAGE.left}mm; right: ${PAGE.right}mm; bottom: 10mm;
                   border-top: 0.5pt solid #d1d5db; padding-top: 2.5mm; font-size: 6.8pt; line-height: 1.45; color: #6b7280; }
         ${FOOTER_CSS}`
      : `.footer { display: none; }`
  }
  .ph { color: #c4c9d4; }
  .nowrap { white-space: nowrap; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; min-height: 24mm; }
  .brand-name { font-size: 15pt; font-weight: 700; letter-spacing: -0.02em; color: #111827; line-height: 1.2; }
  .brand-sub { font-size: 8.4pt; color: #6b7280; margin-top: 1mm; }
  .logo { max-height: 22mm; max-width: 62mm; object-fit: contain; display: block; }
  .address-row { display: flex; justify-content: space-between; align-items: flex-start; margin-top: 10mm; min-height: 42mm; }
  .recipient { width: 85mm; }
  .sender { font-size: 6.8pt; color: #6b7280; padding-bottom: 1mm; margin-bottom: 3mm; border-bottom: 0.5pt solid #d1d5db; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .recipient-lines { font-size: 10pt; line-height: 1.5; }
  .meta { width: 68mm; border-collapse: collapse; font-size: 8.6pt; }
  .meta td { padding: 0.6mm 0; vertical-align: top; }
  .meta td:first-child { color: #6b7280; padding-right: 4mm; white-space: nowrap; }
  .meta td:last-child { text-align: right; font-weight: 500; color: #111827; }
  .title { margin-top: 6mm; font-size: 19pt; font-weight: 700; letter-spacing: -0.025em; color: ${accent}; line-height: 1.2; }
  .title span { color: #9ca3af; font-weight: 500; font-size: 12pt; letter-spacing: 0; margin-left: 2mm; }
  .salutation { margin-top: 6mm; }
  .intro { margin-top: 2mm; white-space: normal; }
  table.items { width: 100%; border-collapse: collapse; margin-top: 6mm; }
  table.items thead th {
    font-size: 7.4pt; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: #6b7280;
    text-align: left; padding: 0 1.6mm 2mm; border-bottom: 1.2pt solid ${accent};
  }
  table.items td { padding: 2.4mm 1.6mm; border-bottom: 0.5pt solid #e5e7eb; vertical-align: top; }
  table.items tr { break-inside: avoid; page-break-inside: avoid; }
  table.items th:first-child, table.items td:first-child { padding-left: 0; }
  table.items th:last-child, table.items td:last-child { padding-right: 0; }
  .c-pos { width: 8mm; color: #9ca3af; }
  .c-num { text-align: right !important; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .c-unit { width: 15mm; white-space: nowrap; }
  .c-tax { color: #6b7280; }
  .c-sum { font-weight: 600; color: #111827; }
  .i-name { font-weight: 500; color: #111827; }
  .i-desc { color: #6b7280; font-size: 8.4pt; margin-top: 0.6mm; }
  td.empty { text-align: center; color: #c4c9d4; padding: 8mm 0; }
  .totals { width: 78mm; margin: 5mm 0 0 auto; break-inside: avoid; page-break-inside: avoid; }
  .t-row { display: flex; justify-content: space-between; padding: 1mm 0; color: #374151; font-variant-numeric: tabular-nums; }
  .t-row em { font-style: normal; color: #9ca3af; font-size: 8pt; }
  .t-total {
    display: flex; justify-content: space-between; align-items: baseline; margin-top: 2mm;
    padding: 3mm 4mm; border-radius: 2.5mm; background: ${accent}12; color: ${accent};
    font-weight: 700; font-size: 11.5pt;
  }
  .small-note { margin-top: 5mm; font-size: 8.6pt; color: #4b5563; }
  .closing { margin-top: 8mm; white-space: pre-line; break-inside: avoid; page-break-inside: avoid; }
  .signature { margin-top: 2mm; font-weight: 600; }
</style>
</head>
<body>
  <div class="page">
    <div class="head">
      <div>
        <div class="brand-name">${esc(c.name || c.owner) || '<span class="ph">Ihre Firma</span>'}</div>
        ${c.name && c.owner && c.owner !== c.name ? `<div class="brand-sub">${esc(c.owner)}</div>` : ''}
      </div>
      ${c.logo ? `<img class="logo" src="${esc(c.logo.dataUrl)}" alt="">` : ''}
    </div>

    <div class="address-row">
      <div class="recipient">
        <div class="sender">${esc(senderLine) || '&nbsp;'}</div>
        <div class="recipient-lines">${recipientHtml}</div>
      </div>
      <table class="meta">${meta.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
    </div>

    <h1 class="title">Rechnung<span>${esc(number)}</span></h1>

    <div class="salutation">${salutation}</div>
    ${intro.trim() ? `<div class="intro">${keepTogether(multiline(intro), number)}</div>` : ''}

    <table class="items">
      <thead>
        <tr>
          <th class="c-pos">Pos.</th>
          <th>Bezeichnung</th>
          <th class="c-num">Menge</th>
          <th class="c-unit">Einheit</th>
          <th class="c-num">Einzelpreis</th>
          ${small ? '' : '<th class="c-num">USt</th>'}
          <th class="c-num">Gesamt</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    <div class="totals">
      ${
        small
          ? ''
          : `<div class="t-row"><span>Zwischensumme netto</span><span>${formatMoney(totals.net)}</span></div>${taxRows}`
      }
      <div class="t-total"><span>Gesamtbetrag</span><span>${formatMoney(totals.gross)}</span></div>
    </div>

    ${small && settings.tax.smallBusinessNote ? `<div class="small-note">${esc(settings.tax.smallBusinessNote)}</div>` : ''}

    ${closing.trim() ? `<div class="closing">${keepTogether(esc(closing), number)}${c.owner || c.name ? `<div class="signature">${esc(c.owner || c.name)}</div>` : ''}</div>` : ''}

    <div class="footer">${footerInnerHtml(settings)}</div>
  </div>
</body>
</html>`
}
