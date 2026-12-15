import { useCallback } from 'react'
import type { ExportResult, Invoice } from '@shared/types'
import { emptyInvoice, uid, nowIso, today, addDays } from '@shared/defaults'
import { useFeedback } from '../components/feedback'
import { useStore } from './store'

/** Gemeinsame Aktionen für Rechnungen (Export, E-Mail, Duplizieren, Löschen, Status). */
export function useInvoiceActions() {
  const { toast, confirm } = useFeedback()
  const { data, saveInvoice, deleteInvoice, navigate } = useStore()

  const handle = useCallback(
    (res: ExportResult, success: string) => {
      if (res.ok) {
        toast({
          tone: 'success',
          title: success,
          text: res.path.split(/[\\/]/).pop(),
          action: { label: 'Datei öffnen', onClick: () => window.api.openPath(res.path) }
        })
      } else if (!res.canceled) {
        toast({ tone: 'error', title: 'Das hat nicht geklappt', text: res.error })
      }
    },
    [toast]
  )

  const exportPdf = useCallback(
    async (id: string) => handle(await window.api.exportPdf(id), 'PDF gespeichert'),
    [handle]
  )

  const exportDocx = useCallback(
    async (id: string) => handle(await window.api.exportDocx(id), 'Word-Datei gespeichert'),
    [handle]
  )

  const sendEmail = useCallback(
    async (invoice: Invoice) => {
      const res = await window.api.sendEmail(invoice.id)
      if (res.ok) {
        toast({
          tone: 'info',
          title: 'E-Mail vorbereitet',
          text: invoice.customer?.email
            ? 'Dein E-Mail-Programm wurde geöffnet. Die PDF liegt im geöffneten Ordner – einfach in die E-Mail ziehen.'
            : 'Beim Kunden ist keine E-Mail-Adresse hinterlegt. Die PDF liegt im geöffneten Ordner.'
        })
      } else {
        toast({ tone: 'error', title: 'E-Mail konnte nicht geöffnet werden', text: res.error })
      }
    },
    [toast]
  )

  const duplicate = useCallback(
    (invoice: Invoice) => {
      const base = emptyInvoice(data.settings)
      const date = today()
      const copy: Invoice = {
        ...invoice,
        id: uid(),
        number: '',
        status: 'open',
        date,
        dueDate: addDays(date, data.settings.invoice.paymentTermDays),
        serviceDate: '',
        paidAt: null,
        items: invoice.items.map((i) => ({ ...i, id: uid() })),
        createdAt: nowIso(),
        updatedAt: nowIso(),
        introText: invoice.introText ?? base.introText,
        closingText: invoice.closingText ?? base.closingText
      }
      navigate({ name: 'invoice', invoice: copy, isNew: true })
      toast({ tone: 'info', title: 'Kopie erstellt', text: 'Die neue Rechnung bekommt beim Speichern eine eigene Nummer.' })
    },
    [data.settings, navigate, toast]
  )

  const remove = useCallback(
    async (invoice: Invoice) => {
      const ok = await confirm({
        title: 'Rechnung löschen?',
        text: `Die Rechnung ${invoice.number} wird endgültig gelöscht. Das kann nicht rückgängig gemacht werden.`,
        confirmLabel: 'Löschen',
        danger: true
      })
      if (!ok) return false
      await deleteInvoice(invoice.id)
      toast({ tone: 'success', title: 'Rechnung gelöscht' })
      return true
    },
    [confirm, deleteInvoice, toast]
  )

  const togglePaid = useCallback(
    async (invoice: Invoice) => {
      const paid = invoice.status !== 'paid'
      await saveInvoice({ ...invoice, status: paid ? 'paid' : 'open', paidAt: paid ? today() : null })
      toast({ tone: 'success', title: paid ? 'Als bezahlt markiert' : 'Wieder auf offen gesetzt', text: invoice.number })
    },
    [saveInvoice, toast]
  )

  return { exportPdf, exportDocx, sendEmail, duplicate, remove, togglePaid }
}
