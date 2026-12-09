import { useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '../lib/cn'
import { formatNumber, parseMoneyToCents } from '../domain/money'

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('card p-4', className)}>{children}</div>
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'soft' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
}

export function Button({ variant = 'soft', size = 'md', className, ...props }: ButtonProps) {
  return (
    <button
      {...props}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[0.98] disabled:opacity-50',
        size === 'sm' ? 'px-3 py-2 text-[13px]' : 'px-4 py-3 text-[15px]',
        variant === 'primary' && 'bg-mint text-ink shadow-lg shadow-mint/20 hover:bg-mint-soft',
        variant === 'soft' && 'border border-line bg-surface-2/80 text-text hover:border-white/20',
        variant === 'ghost' && 'text-muted hover:bg-white/5 hover:text-text',
        variant === 'danger' && 'bg-danger/10 text-danger hover:bg-danger/20',
        className,
      )}
    />
  )
}

export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: ReactNode
}) {
  const started = useRef(false)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open, onClose])

  if (!open) return null
  if (!started.current) started.current = true

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button
        aria-label="Cerrar"
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="animate-sheet safe-bottom relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-line bg-surface p-5 shadow-2xl sm:rounded-3xl"
      >        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-text">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p> : null}
          </div>
          <button
            onClick={onClose}
            className="-mr-1 -mt-1 rounded-full border border-line p-1.5 text-muted transition hover:text-text"
            aria-label="Cerrar"
          >
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function Field({
  label,
  hint,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string }) {
  return (
    <label className="block">
      {label ? <span className="label mb-1.5 block">{label}</span> : null}
      <input {...props} className={cn('field', className)} />
      {hint ? <span className="mt-1 block text-[11px] text-muted">{hint}</span> : null}
    </label>
  )
}

export function MoneyField({
  label,
  value,
  onChange,
  autoFocus,
  className,
}: {
  label?: string
  value: number
  onChange: (cents: number) => void
  autoFocus?: boolean
  className?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (autoFocus) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 120)
      return () => window.clearTimeout(timer)
    }
    return undefined
  }, [autoFocus])

  return (
    <label className="block">
      {label ? <span className="label mb-1.5 block">{label}</span> : null}
      <div className="flex items-center gap-2 rounded-xl border border-line bg-ink/60 px-3.5 focus-within:border-mint/60 focus-within:ring-4 focus-within:ring-mint/10">
        <span className="text-lg font-semibold text-muted">$</span>
        <input
          ref={inputRef}
          inputMode="numeric"
          value={value ? formatNumber(value) : ''}
          placeholder="0"
          onChange={(event) => onChange(parseMoneyToCents(event.target.value))}
          className={cn('num w-full bg-transparent py-3 text-xl font-semibold outline-none', className)}
        />
      </div>
    </label>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string; icon?: ReactNode }>
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div className="grid grid-flow-col auto-cols-fr gap-1 rounded-xl border border-line bg-ink/60 p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[13px] font-semibold transition',
            value === option.value
              ? 'bg-surface-2 text-text shadow-sm'
              : 'text-muted hover:text-text',
          )}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function Progress({ value, qualified }: { value: number; qualified?: boolean }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-line/70">
      <div
        className={cn(
          'h-full rounded-full transition-all duration-500',
          qualified ? 'bg-mint' : 'bg-gradient-to-r from-cyan to-mint',
        )}
        style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }}
      />
    </div>
  )
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-6 w-11 rounded-full border transition',
        checked ? 'border-mint/50 bg-mint/30' : 'border-line bg-surface-2',
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 h-5 w-5 rounded-full bg-text transition-all',
          checked ? 'left-[22px] bg-mint' : 'left-0.5 bg-muted',
        )}
      />
    </button>
  )
}

export function Empty({ title, description, icon }: { title: string; description?: string; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line px-6 py-10 text-center">
      {icon ? <div className="mb-1 text-muted">{icon}</div> : null}
      <p className="font-semibold text-text">{title}</p>
      {description ? <p className="max-w-[260px] text-[13px] leading-relaxed text-muted">{description}</p> : null}
    </div>
  )
}
