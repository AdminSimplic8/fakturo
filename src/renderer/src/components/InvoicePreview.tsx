import { useEffect, useLayoutEffect, useMemo, useRef, useState, useDeferredValue } from 'react'
import type { Invoice, Settings } from '@shared/types'
import { renderInvoiceHtml } from '@shared/invoice-template'
import interFont from '../../../../resources/fonts/Inter.woff2?inline'

const A4_W = 794 // 210 mm bei 96 dpi
const A4_H = 1123 // 297 mm

/** Live-Vorschau der Rechnung (gleiche Vorlage wie beim PDF-Export). */
export function InvoicePreview({ invoice, settings, numberPlaceholder }: { invoice: Invoice; settings: Settings; numberPlaceholder?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [width, setWidth] = useState(500)
  const [docHeight, setDocHeight] = useState(A4_H)

  const html = useMemo(
    () => renderInvoiceHtml(invoice, settings, { mode: 'preview', fontSrc: interFont, numberPlaceholder }),
    [invoice, settings, numberPlaceholder]
  )
  const deferredHtml = useDeferredValue(html)

  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Inhalt ohne Neuladen des iframes austauschen (kein Flackern)
  useEffect(() => {
    const doc = frameRef.current?.contentDocument
    if (!doc) return
    doc.open()
    doc.write(deferredHtml)
    doc.close()
    const measure = () => setDocHeight(Math.max(A4_H, doc.documentElement.scrollHeight))
    measure()
    void doc.fonts?.ready.then(measure)
  }, [deferredHtml])

  const scale = width / A4_W

  return (
    <div ref={wrapRef} className="w-full">
      <div
        className="relative overflow-hidden rounded-[6px] bg-white shadow-[0_1px_2px_rgb(15_23_42/0.06),0_12px_40px_-12px_rgb(15_23_42/0.25)] ring-1 ring-slate-900/5"
        style={{ height: docHeight * scale }}
      >
        <iframe
          ref={frameRef}
          title="Rechnungsvorschau"
          sandbox="allow-same-origin"
          tabIndex={-1}
          className="pointer-events-none absolute top-0 left-0 origin-top-left border-0"
          style={{ width: A4_W, height: docHeight, transform: `scale(${scale})` }}
        />
      </div>
    </div>
  )
}
