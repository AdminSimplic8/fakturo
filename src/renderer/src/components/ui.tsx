import { forwardRef, useEffect, useState, type ComponentProps, type ReactNode } from 'react'
import { motion, type HTMLMotionProps } from 'motion/react'
import { Search, type LucideIcon } from 'lucide-react'
import { formatDecimal, parseDecimal } from '@shared/calc'

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ')
}

// ---------- Button ----------

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft'

const variants: Record<Variant, string> = {
  primary:
    'text-white bg-gradient-to-b from-brand-500 to-brand-600 shadow-[0_1px_2px_rgb(79_70_229/0.3),0_6px_16px_-6px_rgb(79_70_229/0.6),inset_0_1px_0_rgb(255_255_255/0.18)] hover:from-brand-500 hover:to-brand-700',
  secondary: 'text-slate-700 bg-white border border-slate-200 shadow-[0_1px_2px_rgb(15_23_42/0.05)] hover:bg-slate-50 hover:border-slate-300',
  soft: 'text-brand-700 bg-brand-50 hover:bg-brand-100',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-ink',
  danger: 'text-white bg-gradient-to-b from-rose-500 to-rose-600 shadow-[0_6px_16px_-6px_rgb(225_29_72/0.6)] hover:to-rose-700'
}

interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant
  size?: 'sm' | 'md'
  icon?: LucideIcon
  children?: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon: Icon, className, children, ...rest },
  ref
) {
  return (
    <motion.button
      ref={ref}
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 600, damping: 30 }}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium whitespace-nowrap transition-colors duration-150 select-none disabled:opacity-50',
        size === 'md' ? 'h-10 px-4 text-[14px]' : 'h-8 px-3 text-[13px]',
        variants[variant],
        className
      )}
      {...rest}
    >
      {Icon && <Icon size={size === 'md' ? 17 : 15} strokeWidth={2.1} />}
      {children}
    </motion.button>
  )
})

export function IconButton({
  icon: Icon,
  label,
  className,
  tone = 'default',
  ...rest
}: { icon: LucideIcon; label: string; tone?: 'default' | 'danger' } & ComponentProps<'button'>) {
  return (
    <button
      title={label}
      aria-label={label}
      className={cn(
        'grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100',
        tone === 'danger' ? 'hover:text-rose-600 hover:bg-rose-50' : 'hover:text-ink',
        className
      )}
      {...rest}
    >
      <Icon size={16} strokeWidth={2} />
    </button>
  )
}

// ---------- Formulare ----------

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-slate-400">{hint}</span>}
    </label>
  )
}

export const Input = forwardRef<HTMLInputElement, ComponentProps<'input'>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cn('input', className)} {...rest} />
})

export const Textarea = forwardRef<HTMLTextAreaElement, ComponentProps<'textarea'>>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cn('input resize-none leading-relaxed', className)} {...rest} />
})

export function Select({ className, children, ...rest }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'input appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20fill%3D%22none%22%20stroke%3D%22%2394a3b8%22%20stroke-width%3D%222%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E")] bg-[length:16px] bg-[right_10px_center] bg-no-repeat pr-9',
        className
      )}
      {...rest}
    >
      {children}
    </select>
  )
}

/** Betragsfeld mit deutscher Schreibweise (Komma). */
export function MoneyInput({
  value,
  onChange,
  className,
  suffix = '€',
  ...rest
}: { value: number; onChange: (v: number) => void; suffix?: string } & Omit<ComponentProps<'input'>, 'value' | 'onChange'>) {
  const [text, setText] = useState(formatDecimal(value))
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (!focused) setText(formatDecimal(value))
  }, [value, focused])
  return (
    <div className="relative">
      <input
        inputMode="decimal"
        className={cn('input pr-8 text-right tabular-nums', className)}
        value={text}
        onFocus={(e) => {
          setFocused(true)
          e.currentTarget.select()
        }}
        onChange={(e) => {
          setText(e.target.value)
          onChange(parseDecimal(e.target.value))
        }}
        onBlur={() => {
          setFocused(false)
          setText(formatDecimal(value))
        }}
        {...rest}
      />
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[13px] text-slate-400">{suffix}</span>
    </div>
  )
}

/** Zahlenfeld (z. B. Menge) mit Komma-Unterstützung. */
export function NumberInput({
  value,
  onChange,
  className,
  ...rest
}: { value: number; onChange: (v: number) => void } & Omit<ComponentProps<'input'>, 'value' | 'onChange'>) {
  const fmt = (n: number) => String(n).replace('.', ',')
  const [text, setText] = useState(fmt(value))
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (!focused) setText(fmt(value))
  }, [value, focused])
  return (
    <input
      inputMode="decimal"
      className={cn('input text-right tabular-nums', className)}
      value={text}
      onFocus={(e) => {
        setFocused(true)
        e.currentTarget.select()
      }}
      onChange={(e) => {
        setText(e.target.value)
        onChange(parseDecimal(e.target.value))
      }}
      onBlur={() => setFocused(false)}
      {...rest}
    />
  )
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex w-full items-start gap-3 text-left">
      <span
        className={cn(
          'relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200',
          checked ? 'bg-brand-600' : 'bg-slate-200'
        )}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 700, damping: 35 }}
          className={cn('size-5 rounded-full bg-white shadow', checked ? 'ml-auto' : '')}
        />
      </span>
      <span>
        <span className="block text-[14px] font-medium text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-[13px] text-slate-500">{description}</span>}
      </span>
    </button>
  )
}

export function SearchInput({ value, onChange, placeholder = 'Suchen …' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative w-72">
      <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400" />
      <input className="input pl-10" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  )
}

// ---------- Anzeige ----------

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-7 flex items-end justify-between gap-6">
      <div>
        <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-ink">{title}</h1>
        {subtitle && <p className="mt-1 text-[14.5px] text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2.5">{actions}</div>}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action?: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="card flex flex-col items-center px-8 py-16 text-center"
    >
      <div className="relative mb-5">
        <div className="absolute inset-0 animate-pulse rounded-3xl bg-brand-200 blur-xl" />
        <div className="relative grid size-16 place-items-center rounded-3xl bg-gradient-to-br from-brand-500 to-violet-500 text-white shadow-lift">
          <Icon size={28} strokeWidth={1.8} />
        </div>
      </div>
      <h3 className="text-[17px] font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-sm text-[14px] text-slate-500">{text}</p>
      {action && <div className="mt-6">{action}</div>}
    </motion.div>
  )
}

const AVATAR_COLORS = [
  'from-indigo-500 to-violet-500',
  'from-sky-500 to-indigo-500',
  'from-emerald-500 to-teal-500',
  'from-amber-500 to-orange-500',
  'from-rose-500 to-pink-500',
  'from-fuchsia-500 to-purple-500'
]

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || '?'
  const hash = [...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7)
  return (
    <div
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      className={cn('grid shrink-0 place-items-center rounded-xl bg-gradient-to-br font-semibold text-white', AVATAR_COLORS[hash % AVATAR_COLORS.length])}
    >
      {initials}
    </div>
  )
}

export function Badge({ tone, children }: { tone: 'green' | 'amber' | 'red' | 'slate' | 'brand'; children: ReactNode }) {
  const tones = {
    green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
    amber: 'bg-amber-50 text-amber-700 ring-amber-600/15',
    red: 'bg-rose-50 text-rose-700 ring-rose-600/15',
    slate: 'bg-slate-100 text-slate-600 ring-slate-500/10',
    brand: 'bg-brand-50 text-brand-700 ring-brand-600/15'
  }
  const dots = { green: 'bg-emerald-500', amber: 'bg-amber-500', red: 'bg-rose-500', slate: 'bg-slate-400', brand: 'bg-brand-500' }
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium ring-1 ring-inset', tones[tone])}>
      <span className={cn('size-1.5 rounded-full', dots[tone])} />
      {children}
    </span>
  )
}

/** Sanftes Einblenden für Listen (gestaffelt). */
export const listItem = {
  hidden: { opacity: 0, y: 6 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: Math.min(i, 12) * 0.025, duration: 0.25, ease: [0.22, 1, 0.36, 1] as const } })
}
