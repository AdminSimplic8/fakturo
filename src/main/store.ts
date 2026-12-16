import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Customer, Invoice, Product, Settings } from '@shared/types'
import { DEFAULT_SETTINGS, mergeSettings } from '@shared/defaults'
import { yearOf } from '@shared/calc'

interface Envelope<T> {
  app: 'Fakturo'
  schema: number
  savedAt: string
  data: T
}

const SCHEMA = 1

/**
 * Eine JSON-Datei mit sicherem Schreiben:
 *  1. neue Daten in "datei.json.tmp" schreiben
 *  2. bisherigen Stand als "datei.json.bak" sichern
 *  3. tmp-Datei an die richtige Stelle verschieben
 * Ist die Hauptdatei beschädigt, wird automatisch die .bak-Datei gelesen.
 */
export class JsonFile<T> {
  private cache: T | undefined

  constructor(
    readonly file: string,
    private readonly fallback: () => T
  ) {}

  get(): T {
    if (this.cache === undefined) this.cache = this.load()
    return this.cache
  }

  set(data: T): void {
    this.cache = data
    this.persist(data)
  }

  private load(): T {
    for (const candidate of [this.file, `${this.file}.bak`]) {
      if (!existsSync(candidate)) continue
      try {
        const parsed = JSON.parse(readFileSync(candidate, 'utf8')) as Envelope<T> | T
        const data = (parsed as Envelope<T>)?.app === 'Fakturo' ? (parsed as Envelope<T>).data : (parsed as T)
        if (data !== undefined && data !== null) return data
      } catch (err) {
        console.error(`[Fakturo] Konnte ${candidate} nicht lesen:`, err)
        if (candidate === this.file) {
          try {
            copyFileSync(candidate, `${candidate}.defekt-${Date.now()}`)
          } catch {
            /* ignorieren */
          }
        }
      }
    }
    return this.fallback()
  }

  private persist(data: T): void {
    const envelope: Envelope<T> = { app: 'Fakturo', schema: SCHEMA, savedAt: new Date().toISOString(), data }
    const json = JSON.stringify(envelope, null, 2)
    const tmp = `${this.file}.tmp`
    writeFileSync(tmp, json, 'utf8')
    if (existsSync(this.file)) {
      try {
        copyFileSync(this.file, `${this.file}.bak`)
      } catch {
        /* Backup ist optional */
      }
    }
    try {
      renameSync(tmp, this.file)
    } catch {
      // z. B. wenn ein Virenscanner die Datei kurz sperrt – dann direkt schreiben
      writeFileSync(this.file, json, 'utf8')
    }
  }
}

export class Database {
  readonly settings: JsonFile<Settings>
  readonly customers: JsonFile<Customer[]>
  readonly products: JsonFile<Product[]>
  readonly invoices: JsonFile<Invoice[]>

  constructor(dataDir: string) {
    this.settings = new JsonFile(join(dataDir, 'einstellungen.json'), () => structuredClone(DEFAULT_SETTINGS))
    this.customers = new JsonFile(join(dataDir, 'kunden.json'), () => [])
    this.products = new JsonFile(join(dataDir, 'produkte.json'), () => [])
    this.invoices = new JsonFile(join(dataDir, 'rechnungen.json'), () => [])
  }

  getSettings(): Settings {
    const settings = mergeSettings(this.settings.get())
    // Einstellungen bis Version 1.0.3 kennen das Zählerjahr noch nicht: aus den vorhandenen Rechnungen ableiten,
    // damit der Zähler beim nächsten Jahreswechsel wie vorgesehen wieder bei 0001 beginnt.
    if (!settings.invoice.counterYear) {
      const years = this.invoices
        .get()
        .filter((i) => i.number)
        .map((i) => yearOf(i.date))
      if (years.length) settings.invoice = { ...settings.invoice, counterYear: Math.max(...years) }
    }
    return settings
  }
}

/** Fügt ein Element ein oder ersetzt es (anhand der id). */
export function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  const idx = list.findIndex((x) => x.id === item.id)
  if (idx === -1) return [...list, item]
  const copy = [...list]
  copy[idx] = item
  return copy
}
