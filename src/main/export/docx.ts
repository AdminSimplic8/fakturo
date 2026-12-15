import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  ImageRun,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  WidthType,
  type IBorderOptions,
  type ParagraphChild
} from 'docx'
import type { Invoice, Settings } from '@shared/types'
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
} from '@shared/calc'
import { PAGE, footerColumns } from '@shared/invoice-template'

// ---------- Hilfen ----------

const FONT = 'Segoe UI'
const DARK = '111827'
const TEXT = '1F2937'
const MUTED = '6B7280'
const LIGHT = '9CA3AF'
const LINE = 'E5E7EB'

const mm = (v: number): number => Math.round(v * 56.6929) // Millimeter -> Twips (DXA)
const pt = (v: number): number => Math.round(v * 2) // Punkt -> Halbpunkte

const PAGE_W = 11906 // A4
const PAGE_H = 16838
const MARGIN_L = mm(PAGE.left)
const MARGIN_R = mm(PAGE.right)
const CONTENT_W = PAGE_W - MARGIN_L - MARGIN_R

const NONE: IBorderOptions = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
const NO_BORDERS = { top: NONE, bottom: NONE, left: NONE, right: NONE }
const TABLE_NO_BORDERS = { ...NO_BORDERS, insideHorizontal: NONE, insideVertical: NONE }

function hex(color: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(color) ? color.slice(1).toUpperCase() : '4F46E5'
}

/** Mischt eine Farbe mit Weiß (für die zarte Hintergrundfarbe der Gesamtsumme). */
function tint(color: string, amount: number): string {
  const h = hex(color)
  const mix = (i: number): string =>
    Math.round(parseInt(h.slice(i, i + 2), 16) * amount + 255 * (1 - amount))
      .toString(16)
      .padStart(2, '0')
  return (mix(0) + mix(2) + mix(4)).toUpperCase()
}

interface TextOpts {
  size?: number
  bold?: boolean
  color?: string
  align?: (typeof AlignmentType)[keyof typeof AlignmentType]
  before?: number
  after?: number
}

function para(text: string | ParagraphChild[], o: TextOpts = {}): Paragraph {
  const children =
    typeof text === 'string'
      ? [new TextRun({ text, font: FONT, size: pt(o.size ?? 9.5), bold: o.bold, color: o.color ?? TEXT })]
      : text
  return new Paragraph({
    children,
    alignment: o.align,
    spacing: { before: o.before ?? 0, after: o.after ?? 0, line: 276 }
  })
}

function run(text: string, o: TextOpts = {}): TextRun {
  return new TextRun({ text, font: FONT, size: pt(o.size ?? 9.5), bold: o.bold, color: o.color ?? TEXT })
}

/** Mehrzeiliger Text -> mehrere Absätze (docx kennt kein "\n"). */
function paragraphs(text: string, o: TextOpts = {}): Paragraph[] {
  return text.split('\n').map((line) => para(line, o))
}

function cell(children: (Paragraph | Table)[], width: number, extra: Partial<ConstructorParameters<typeof TableCell>[0]> = {}): TableCell {
  return new TableCell({
    children,
    width: { size: width, type: WidthType.DXA },
    borders: NO_BORDERS,
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
    ...extra
  })
}

function dataUrlToImage(dataUrl: string): { data: Buffer; type: 'png' | 'jpg' | 'gif' | 'bmp' } | null {
  const m = /^data:image\/(png|jpe?g|gif|bmp);base64,(.+)$/i.exec(dataUrl)
  if (!m) return null
  const t = m[1].toLowerCase()
  return { data: Buffer.from(m[2], 'base64'), type: t === 'jpeg' || t === 'jpg' ? 'jpg' : (t as 'png' | 'gif' | 'bmp') }
}

// ---------- Dokument ----------

export async function renderDocx(invoice: Invoice, settings: Settings): Promise<Buffer> {
  const c = settings.company
  const accent = hex(settings.invoice.accentColor)
  const small = settings.tax.smallBusiness
  const totals = calcTotals(invoice.items, small)
  const number = invoice.number

  // Kopf: Firmenname links, Logo rechts
  const headLeftW = Math.round(CONTENT_W * 0.6)
  const headRightW = CONTENT_W - headLeftW
  const brand: Paragraph[] = [para(c.name || c.owner || '', { size: 15, bold: true, color: DARK })]
  if (c.name && c.owner && c.owner !== c.name) brand.push(para(c.owner, { size: 8.5, color: MUTED, before: 40 }))

  const logoParas: Paragraph[] = []
  const img = c.logo ? dataUrlToImage(c.logo.dataUrl) : null
  if (c.logo && img) {
    const maxW = 62 * 3.7795 // mm -> px
    const maxH = 22 * 3.7795
    const scale = Math.min(maxW / c.logo.width, maxH / c.logo.height, 1)
    logoParas.push(
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        children: [
          new ImageRun({
            type: img.type,
            data: img.data,
            transformation: { width: Math.round(c.logo.width * scale), height: Math.round(c.logo.height * scale) }
          })
        ]
      })
    )
  } else {
    logoParas.push(para(''))
  }

  const head = new Table({
    width: { size: CONTENT_W, type: WidthType.DXA },
    columnWidths: [headLeftW, headRightW],
    layout: TableLayoutType.FIXED,
    borders: TABLE_NO_BORDERS,
    rows: [new TableRow({ children: [cell(brand, headLeftW), cell(logoParas, headRightW)] })]
  })

  // Anschrift + Rechnungsdaten
  const addrW = mm(85)
  const gapW = CONTENT_W - addrW - mm(68)
  const metaW = mm(68)
  const senderLine = [c.name || c.owner, c.street, [c.zip, c.city].filter(Boolean).join(' ')].filter(Boolean).join(' · ')

  const addressParas: Paragraph[] = [
    new Paragraph({
      children: [run(senderLine || ' ', { size: 6.8, color: MUTED })],
      border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB', space: 2 } },
      spacing: { after: 160 }
    }),
    ...addressLines(invoice.customer).map((l) => para(l, { size: 10 }))
  ]

  const meta: [string, string][] = [
    ['Rechnungsnr.', number],
    ['Rechnungsdatum', formatDate(invoice.date)],
    ['Leistungsdatum', invoice.serviceDate.trim() || formatDate(invoice.date)]
  ]
  if (invoice.customer?.number) meta.push(['Kundennr.', invoice.customer.number])
  if (invoice.customer?.vatId) meta.push(['USt-IdNr. Kunde', invoice.customer.vatId])
  if (invoice.dueDate) meta.push(['Zahlbar bis', formatDate(invoice.dueDate)])

  const metaLabelW = mm(30)
  const metaTable = new Table({
    width: { size: metaW, type: WidthType.DXA },
    columnWidths: [metaLabelW, metaW - metaLabelW],
    layout: TableLayoutType.FIXED,
    borders: TABLE_NO_BORDERS,
    rows: meta.map(
      ([k, v]) =>
        new TableRow({
          children: [
            cell([para(k, { size: 8.6, color: MUTED, after: 30 })], metaLabelW),
            cell([para(v, { size: 8.6, color: DARK, align: AlignmentType.RIGHT, after: 30 })], metaW - metaLabelW)
          ]
        })
    )
  })

  const addressRow = new Table({
    width: { size: CONTENT_W, type: WidthType.DXA },
    columnWidths: [addrW, gapW, metaW],
    layout: TableLayoutType.FIXED,
    borders: TABLE_NO_BORDERS,
    rows: [new TableRow({ children: [cell(addressParas, addrW), cell([para('')], gapW), cell([metaTable], metaW)] })]
  })

  // Positionen
  const cols = small
    ? [mm(8), 0, mm(16), mm(15), mm(24), mm(26)]
    : [mm(8), 0, mm(16), mm(15), mm(24), mm(14), mm(26)]
  cols[1] = CONTENT_W - cols.reduce((a, b) => a + b, 0)
  const headers = small
    ? ['Pos.', 'Bezeichnung', 'Menge', 'Einheit', 'Einzelpreis', 'Gesamt']
    : ['Pos.', 'Bezeichnung', 'Menge', 'Einheit', 'Einzelpreis', 'USt', 'Gesamt']
  const rightAligned = (i: number): boolean => i === 2 || i >= 4

  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map((h, i) =>
      cell([para(h.toUpperCase(), { size: 7.2, bold: true, color: MUTED, align: rightAligned(i) ? AlignmentType.RIGHT : AlignmentType.LEFT })], cols[i], {
        borders: { ...NO_BORDERS, bottom: { style: BorderStyle.SINGLE, size: 12, color: accent } },
        margins: { top: 0, bottom: 100, left: i === 0 ? 0 : 80, right: i === headers.length - 1 ? 0 : 80 }
      })
    )
  })

  const itemRows = invoice.items.map((item, idx) => {
    const values: (Paragraph[])[] = [
      [para(String(idx + 1), { color: LIGHT })],
      [
        para(item.name, { color: DARK }),
        ...(item.description ? paragraphs(item.description, { size: 8.4, color: MUTED }) : [])
      ],
      [para(formatNumber(item.quantity), { align: AlignmentType.RIGHT })],
      [para(item.unit)],
      [para(formatMoney(item.price), { align: AlignmentType.RIGHT })],
      ...(small ? [] : [[para(formatRate(item.taxRate), { align: AlignmentType.RIGHT, color: MUTED })]]),
      [para(formatMoney(lineNet(item)), { align: AlignmentType.RIGHT, bold: true, color: DARK })]
    ]
    return new TableRow({
      cantSplit: true,
      children: values.map((children, i) =>
        cell(children, cols[i], {
          borders: { ...NO_BORDERS, bottom: { style: BorderStyle.SINGLE, size: 4, color: LINE } },
          margins: { top: 120, bottom: 120, left: i === 0 ? 0 : 80, right: i === values.length - 1 ? 0 : 80 }
        })
      )
    })
  })

  const itemsTable = new Table({
    width: { size: CONTENT_W, type: WidthType.DXA },
    columnWidths: cols,
    layout: TableLayoutType.FIXED,
    borders: TABLE_NO_BORDERS,
    rows: [headerRow, ...itemRows]
  })

  // Summen
  const totW = mm(78)
  const totLabelW = mm(48)
  const totRows: TableRow[] = []
  const totRow = (label: string, value: string, strong = false): TableRow =>
    new TableRow({
      cantSplit: true,
      children: [
        cell([para(label, { size: strong ? 11.5 : 9.5, bold: strong, color: strong ? accent : '374151' })], totLabelW, {
          shading: strong ? { type: ShadingType.CLEAR, fill: tint(settings.invoice.accentColor, 0.08), color: 'auto' } : undefined,
          margins: strong ? { top: 140, bottom: 140, left: 200, right: 0 } : { top: 50, bottom: 50, left: 0, right: 0 }
        }),
        cell(
          [para(value, { size: strong ? 11.5 : 9.5, bold: strong, color: strong ? accent : '374151', align: AlignmentType.RIGHT })],
          totW - totLabelW,
          {
            shading: strong ? { type: ShadingType.CLEAR, fill: tint(settings.invoice.accentColor, 0.08), color: 'auto' } : undefined,
            margins: strong ? { top: 140, bottom: 140, left: 0, right: 200 } : { top: 50, bottom: 50, left: 0, right: 0 }
          }
        )
      ]
    })
  if (!small) {
    totRows.push(totRow('Zwischensumme netto', formatMoney(totals.net)))
    for (const g of totals.taxGroups) {
      const label = totals.taxGroups.length > 1 ? `zzgl. USt ${formatRate(g.rate)} auf ${formatMoney(g.net)}` : `zzgl. USt ${formatRate(g.rate)}`
      totRows.push(totRow(label, formatMoney(g.tax)))
    }
  }
  totRows.push(totRow('Gesamtbetrag', formatMoney(totals.gross), true))

  const totalsTable = new Table({
    width: { size: totW, type: WidthType.DXA },
    columnWidths: [totLabelW, totW - totLabelW],
    layout: TableLayoutType.FIXED,
    alignment: AlignmentType.RIGHT,
    borders: TABLE_NO_BORDERS,
    rows: totRows
  })

  const intro = fillPlaceholders(invoice.introText, invoice, settings)
  const closing = fillPlaceholders(invoice.closingText, invoice, settings)

  const body: (Paragraph | Table)[] = [
    head,
    para('', { after: mm(8) }),
    addressRow,
    new Paragraph({
      spacing: { before: mm(8), after: 0 },
      children: [
        new TextRun({ text: 'Rechnung', font: FONT, size: pt(19), bold: true, color: accent }),
        new TextRun({ text: `   ${number}`, font: FONT, size: pt(12), color: LIGHT })
      ]
    }),
    para(letterSalutation(invoice.customer), { before: mm(6) }),
    ...(intro.trim() ? intro.split('\n').map((line, i) => para(line, { before: i === 0 ? 100 : 0 })) : []),
    para('', { after: mm(4) }),
    itemsTable,
    para('', { after: mm(3) }),
    totalsTable
  ]

  if (small && settings.tax.smallBusinessNote) {
    body.push(para(settings.tax.smallBusinessNote, { size: 8.6, color: '4B5563', before: mm(5) }))
  }
  if (closing.trim()) {
    body.push(para('', { after: mm(6) }))
    body.push(...paragraphs(closing))
    if (c.owner || c.name) body.push(para(c.owner || c.name, { bold: true, before: 80 }))
  }

  // Fußzeile (auf jeder Seite)
  const fcols = footerColumns(settings)
  // Spaltenbreite nach Textlänge verteilen, damit z. B. die IBAN in eine Zeile passt
  const weights = fcols.map((col) => Math.max(...col.map((l) => l.length), 10))
  const weightSum = weights.reduce((a, b) => a + b, 0)
  const fWidths = weights.map((w) => Math.floor((CONTENT_W * w) / weightSum))
  if (fWidths.length) fWidths[fWidths.length - 1] += CONTENT_W - fWidths.reduce((a, b) => a + b, 0)
  const footerChildren: (Paragraph | Table)[] = []
  if (fcols.length) {
    footerChildren.push(
      new Table({
        width: { size: CONTENT_W, type: WidthType.DXA },
        columnWidths: fWidths,
        layout: TableLayoutType.FIXED,
        borders: TABLE_NO_BORDERS,
        rows: [
          new TableRow({
            children: fcols.map((col, i) =>
              cell(
                col.map((l) => para(l, { size: 6.8, color: MUTED })),
                fWidths[i],
                {
                  borders: { ...NO_BORDERS, top: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' } },
                  margins: { top: 120, bottom: 0, left: 0, right: i === fcols.length - 1 ? 0 : 160 }
                }
              )
            )
          })
        ]
      })
    )
  }
  if (settings.invoice.footerNote.trim()) {
    footerChildren.push(para(settings.invoice.footerNote.trim(), { size: 6.8, color: MUTED, align: AlignmentType.CENTER, before: 60 }))
  }
  footerChildren.push(
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before: 60 },
      children: [
        new TextRun({ font: FONT, size: pt(6.8), color: LIGHT, children: ['Seite ', PageNumber.CURRENT, ' von ', PageNumber.TOTAL_PAGES] })
      ]
    })
  )

  const doc = new Document({
    creator: c.name || 'Fakturo',
    title: `Rechnung ${number}`,
    description: 'Erstellt mit Fakturo',
    styles: { default: { document: { run: { font: FONT, size: pt(9.5), color: TEXT } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: PAGE_W, height: PAGE_H },
            margin: { top: mm(PAGE.top), right: MARGIN_R, bottom: mm(PAGE.bottom - 4), left: MARGIN_L, header: mm(8), footer: mm(8) }
          }
        },
        footers: { default: new Footer({ children: footerChildren }) },
        children: body
      }
    ]
  })

  return Packer.toBuffer(doc)
}
