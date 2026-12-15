import { useState } from 'react'
import { motion } from 'motion/react'
import { ArrowRight, FileCheck2, ShieldCheck, Sparkles } from 'lucide-react'
import type { Settings } from '@shared/types'
import { useStore } from '../lib/store'
import { LogoMark } from '../components/Sidebar'
import { Button, Field, Input, Toggle } from '../components/ui'

const FEATURES = [
  { icon: FileCheck2, title: 'Rechnungen in Sekunden', text: 'Kunde wählen, Positionen hinzufügen – fertig als PDF oder Word.' },
  { icon: Sparkles, title: 'Immer im gleichen Look', text: 'Eine Vorlage mit deinem Logo, Kopf- und Fußzeile.' },
  { icon: ShieldCheck, title: '100 % lokal', text: 'Deine Daten bleiben auf diesem Computer. Keine Cloud.' }
]

/** Erster Start: Firmendaten in einem Schritt erfassen. */
export function Welcome() {
  const { data, saveSettings } = useStore()
  const [s, setS] = useState<Settings>(data.settings)
  const set = (patch: Partial<Settings['company']>) => setS((prev) => ({ ...prev, company: { ...prev.company, ...patch } }))

  const finish = () => saveSettings({ ...s, onboarded: true })

  return (
    <motion.div
      className="fixed inset-0 z-[80] grid place-items-center bg-slate-900/40 p-8 backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.3 } }}
    >
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 260, damping: 26, delay: 0.1 }}
        className="grid w-full max-w-[980px] grid-cols-[380px_1fr] overflow-hidden rounded-[28px] bg-white shadow-[0_40px_120px_-20px_rgb(15_23_42/0.5)]"
      >
        {/* Linke Seite */}
        <div className="relative overflow-hidden bg-gradient-to-br from-brand-600 via-indigo-600 to-violet-600 p-9 text-white">
          <div className="absolute -top-20 -right-24 size-72 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-24 -left-16 size-72 rounded-full bg-fuchsia-400/20 blur-3xl" />
          <div className="relative">
            <motion.div initial={{ rotate: -20, scale: 0.6 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', delay: 0.3 }}>
              <div className="inline-block rounded-[20px] bg-white/15 p-1.5 backdrop-blur">
                <LogoMark size={52} />
              </div>
            </motion.div>
            <h1 className="mt-7 text-[30px] leading-tight font-semibold tracking-[-0.03em]">Willkommen bei Fakturo</h1>
            <p className="mt-2 text-[15px] text-white/75">Rechnungen und Kunden – einfach, schön und lokal.</p>
            <div className="mt-9 space-y-5">
              {FEATURES.map((f, i) => (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, x: -14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 + i * 0.1 }}
                  className="flex gap-3.5"
                >
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/15">
                    <f.icon size={19} />
                  </div>
                  <div>
                    <div className="text-[14.5px] font-semibold">{f.title}</div>
                    <div className="text-[13px] text-white/70">{f.text}</div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>

        {/* Formular */}
        <div className="p-9">
          <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-ink">Deine Firmendaten</h2>
          <p className="mt-1 text-[14px] text-slate-500">Diese Angaben erscheinen auf jeder Rechnung. Du kannst sie jederzeit in den Einstellungen ändern.</p>

          <div className="mt-6 grid grid-cols-2 gap-4">
            <Field label="Firmenname">
              <Input autoFocus value={s.company.name} onChange={(e) => set({ name: e.target.value })} placeholder="z. B. Studio Sonnenschein" />
            </Field>
            <Field label="Dein Name">
              <Input value={s.company.owner} onChange={(e) => set({ owner: e.target.value })} placeholder="Vor- und Nachname" />
            </Field>
            <Field label="Straße und Hausnummer" className="col-span-2">
              <Input value={s.company.street} onChange={(e) => set({ street: e.target.value })} />
            </Field>
            <div className="col-span-2 grid grid-cols-[120px_1fr] gap-4">
              <Field label="PLZ">
                <Input value={s.company.zip} onChange={(e) => set({ zip: e.target.value })} />
              </Field>
              <Field label="Ort">
                <Input value={s.company.city} onChange={(e) => set({ city: e.target.value })} />
              </Field>
            </div>
            <Field label="E-Mail">
              <Input value={s.company.email} onChange={(e) => set({ email: e.target.value })} />
            </Field>
            <Field label="Steuernummer">
              <Input value={s.company.taxNumber} onChange={(e) => set({ taxNumber: e.target.value })} />
            </Field>
            <Field label="IBAN" className="col-span-2">
              <Input value={s.company.iban} onChange={(e) => set({ iban: e.target.value })} placeholder="DE00 0000 0000 0000 0000 00" />
            </Field>
          </div>

          <div className="mt-5 rounded-2xl bg-slate-50 p-4">
            <Toggle
              checked={s.tax.smallBusiness}
              onChange={(v) => setS((prev) => ({ ...prev, tax: { ...prev.tax, smallBusiness: v } }))}
              label="Ich bin Kleinunternehmer (§ 19 UStG)"
              description="Dann wird keine Umsatzsteuer berechnet."
            />
          </div>

          <div className="mt-7 flex items-center justify-between">
            <button onClick={finish} className="text-[14px] font-medium text-slate-400 transition hover:text-slate-600">
              Später ausfüllen
            </button>
            <Button variant="primary" onClick={finish} className="h-11 px-6">
              Los geht’s <ArrowRight size={17} />
            </Button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}
