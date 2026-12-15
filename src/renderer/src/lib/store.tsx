import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AppData, Customer, Invoice, Product, Settings } from '@shared/types'
import { DEFAULT_SETTINGS } from '@shared/defaults'

export type View =
  | { name: 'dashboard' }
  | { name: 'invoices' }
  | { name: 'invoice'; invoice: Invoice; isNew: boolean }
  | { name: 'customers'; openId?: string }
  | { name: 'products' }
  | { name: 'settings' }

interface StoreValue {
  ready: boolean
  data: AppData
  view: View
  navigate: (view: View) => void
  saveSettings: (s: Settings) => Promise<Settings>
  saveCustomer: (c: Customer) => Promise<Customer>
  deleteCustomer: (id: string) => Promise<void>
  saveProduct: (p: Product) => Promise<Product>
  deleteProduct: (id: string) => Promise<void>
  saveInvoice: (i: Invoice) => Promise<Invoice>
  deleteInvoice: (id: string) => Promise<void>
}

const StoreContext = createContext<StoreValue | null>(null)

const EMPTY: AppData = { settings: DEFAULT_SETTINGS, customers: [], products: [], invoices: [] }

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  const idx = list.findIndex((x) => x.id === item.id)
  if (idx === -1) return [...list, item]
  const copy = [...list]
  copy[idx] = item
  return copy
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(EMPTY)
  const [ready, setReady] = useState(false)
  const [view, setView] = useState<View>({ name: 'dashboard' })

  useEffect(() => {
    window.api.loadAll().then((d) => {
      setData(d)
      setReady(true)
    })
  }, [])

  const navigate = useCallback((v: View) => setView(v), [])

  const saveSettings = useCallback(async (s: Settings) => {
    const saved = await window.api.saveSettings(s)
    setData((d) => ({ ...d, settings: saved }))
    return saved
  }, [])

  const saveCustomer = useCallback(async (c: Customer) => {
    const saved = await window.api.saveCustomer(c)
    setData((d) => ({ ...d, customers: upsert(d.customers, saved) }))
    return saved
  }, [])

  const deleteCustomer = useCallback(async (id: string) => {
    await window.api.deleteCustomer(id)
    setData((d) => ({ ...d, customers: d.customers.filter((c) => c.id !== id) }))
  }, [])

  const saveProduct = useCallback(async (p: Product) => {
    const saved = await window.api.saveProduct(p)
    setData((d) => ({ ...d, products: upsert(d.products, saved) }))
    return saved
  }, [])

  const deleteProduct = useCallback(async (id: string) => {
    await window.api.deleteProduct(id)
    setData((d) => ({ ...d, products: d.products.filter((p) => p.id !== id) }))
  }, [])

  const saveInvoice = useCallback(async (i: Invoice) => {
    const { invoice, settings } = await window.api.saveInvoice(i)
    setData((d) => ({ ...d, settings, invoices: upsert(d.invoices, invoice) }))
    return invoice
  }, [])

  const deleteInvoice = useCallback(async (id: string) => {
    await window.api.deleteInvoice(id)
    setData((d) => ({ ...d, invoices: d.invoices.filter((i) => i.id !== id) }))
  }, [])

  const value = useMemo<StoreValue>(
    () => ({
      ready,
      data,
      view,
      navigate,
      saveSettings,
      saveCustomer,
      deleteCustomer,
      saveProduct,
      deleteProduct,
      saveInvoice,
      deleteInvoice
    }),
    [ready, data, view, navigate, saveSettings, saveCustomer, deleteCustomer, saveProduct, deleteProduct, saveInvoice, deleteInvoice]
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore außerhalb des StoreProvider')
  return ctx
}
