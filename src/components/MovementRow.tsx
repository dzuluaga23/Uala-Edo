import { ArrowDownLeft, ArrowUpRight, CreditCard } from 'lucide-react'
import type { Movement } from '../domain/types'
import { formatCents } from '../domain/money'
import { shortDate } from '../domain/date'
import { cn } from '../lib/cn'

const ICONS = {
  in: ArrowDownLeft,
  out: ArrowUpRight,
  card: CreditCard,
}

const NAMES = {
  in: 'Ingreso',
  out: 'Retiro',
  card: 'Gasto tarjeta',
}

export function MovementRow({
  movement,
  onClick,
  showAccount,
  accountName,
}: {
  movement: Movement
  onClick?: () => void
  showAccount?: boolean
  accountName?: string
}) {
  const Icon = ICONS[movement.kind]
  const positive = movement.kind === 'in'

  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl px-1 py-2.5 text-left transition hover:bg-white/[0.03] active:scale-[0.995]"
    >
      <span
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
          positive ? 'bg-mint/10 text-mint' : movement.kind === 'card' ? 'bg-cyan/10 text-cyan' : 'bg-white/5 text-muted',
        )}
      >
        <Icon size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium text-text">
          {movement.note?.trim() || NAMES[movement.kind]}
        </span>
        <span className="block text-[11px] text-muted">
          {shortDate(movement.date)}
          {showAccount && accountName ? ` · ${accountName}` : ''}
        </span>
      </span>
      <span className={cn('num text-[14px] font-semibold', positive ? 'text-mint' : 'text-text')}>
        {positive ? '+' : '−'}
        {formatCents(movement.amountCents)}
      </span>
    </button>
  )
}
