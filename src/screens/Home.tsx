import { useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Cloud,
  CloudOff,
  CreditCard,
  Loader2,
  PencilLine,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import type { AppView, Movement } from '../domain/types'
import { formatCents } from '../domain/money'
import { useApp } from '../data/store'
import { MovementRow } from '../components/MovementRow'
import { Empty } from '../components/ui'
import { cn } from '../lib/cn'

export function Home({
  view,
  onNew,
  onAdjust,
  onSeeAll,
  onOpenMovement,
}: {
  view: AppView
  onNew: (kind: 'in' | 'out' | 'card') => void
  onAdjust: () => void
  onSeeAll: () => void
  onOpenMovement: (movement: Movement) => void
}) {
  const { snapshot, status, syncing } = useApp()
  const [selected, setSelected] = useState<string | null>(null)

  const activeAccounts = snapshot.accounts.filter((account) => !account.archived)
  const accountView = selected ? view.accounts.find((item) => item.account.id === selected) : null

  const balance = accountView ? accountView.balance : view.totalBalance
  const todayInterest = accountView ? accountView.todayInterest : view.todayInterest
  const monthInterest = accountView
    ? (view.currentMonth?.days.reduce((total, day) => total + day.interest, 0) ?? 0)
    : view.monthInterest

  const movements = snapshot.movements
    .filter((movement) => !movement.deleted)
    .filter((movement) => !selected || movement.accountId === selected)
    .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)))
    .slice(0, 5)

  const accountName = (id: string) => snapshot.accounts.find((account) => account.id === id)?.name ?? ''

  const progress = view.cardProgress
  const goal = snapshot.settings.cardGoalCents

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3 pt-1">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-muted">Mi plata</p>
          <h1 className="text-xl font-semibold tracking-tight">Resumen</h1>
        </div>
        <div
          className={cn(
            'chip',
            status === 'offline' ? 'border-danger/30 text-danger' : 'text-muted',
          )}
          title={status === 'offline' ? 'Sin conexión: los cambios se guardan en el teléfono' : 'Sincronizado'}
        >
          {status === 'offline' ? (
            <CloudOff size={13} />
          ) : syncing ? (
            <Loader2 size={13} className="animate-spin" />
          ) : (
            <Cloud size={13} />
          )}
          {status === 'offline' ? 'Sin conexión' : syncing ? 'Guardando' : 'En línea'}
        </div>
      </header>

      {activeAccounts.length > 1 ? (
        <div className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5">
          <button
            onClick={() => setSelected(null)}
            className={cn(
              'shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition',
              !selected ? 'border-mint/40 bg-mint/15 text-mint' : 'border-line bg-surface-2/60 text-muted',
            )}
          >
            Todo
          </button>
          {activeAccounts.map((account) => (
            <button
              key={account.id}
              onClick={() => setSelected(account.id)}
              className={cn(
                'shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition',
                selected === account.id
                  ? 'border-mint/40 bg-mint/15 text-mint'
                  : 'border-line bg-surface-2/60 text-muted',
              )}
            >
              {account.name}
            </button>
          ))}
        </div>
      ) : null}

      <section className="relative overflow-hidden rounded-3xl border border-mint/20 bg-gradient-to-br from-surface-2/90 via-surface to-ink p-5 shadow-xl shadow-black/20">
        <div className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-mint/10 blur-3xl" />
        <div className="relative">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
            {accountView ? accountView.account.name : 'Saldo total'}
          </p>
          <p className="num mt-1 text-[34px] font-semibold leading-none tracking-tight text-text">
            {formatCents(balance)}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-muted">
            <span className="inline-flex items-center gap-1">
              Hoy
              <b className="num font-semibold text-mint">+{formatCents(todayInterest)}</b>
            </span>
            <span className="inline-flex items-center gap-1">
              Este mes
              <b className="num font-semibold text-mint">+{formatCents(monthInterest)}</b>
            </span>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <span className="chip border-mint/25 bg-mint/10 text-mint">
              <TrendingUp size={12} />
              {snapshot.settings.baseRateEA}% E.A.
              {view.cardQualified ? ` · ${snapshot.settings.bonusRateEA}% con bonus` : ''}
            </span>
            <button
              onClick={onAdjust}
              className="inline-flex items-center gap-1 text-[11.5px] font-medium text-muted underline-offset-2 hover:text-text hover:underline"
            >
              <PencilLine size={12} />
              Ajustar saldo
            </button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-3 gap-2">
        <button
          onClick={() => onNew('in')}
          className="flex flex-col items-center gap-1.5 rounded-2xl border border-mint/25 bg-mint/10 py-3 text-mint transition active:scale-[0.98]"
        >
          <ArrowDownLeft size={20} />
          <span className="text-[12px] font-semibold">Ingresar</span>
        </button>
        <button
          onClick={() => onNew('out')}
          className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface-2/70 py-3 text-text transition active:scale-[0.98]"
        >
          <ArrowUpRight size={20} />
          <span className="text-[12px] font-semibold">Retirar</span>
        </button>
        <button
          onClick={() => onNew('card')}
          className="flex flex-col items-center gap-1.5 rounded-2xl border border-cyan/25 bg-cyan/10 py-3 text-cyan transition active:scale-[0.98]"
        >
          <CreditCard size={20} />
          <span className="text-[12px] font-semibold">Tarjeta</span>
        </button>
      </section>

      <section className="rounded-2xl border border-line bg-gradient-to-br from-surface-2/80 to-surface/40 p-4">
        <div className="flex items-start gap-3">
          <span
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
              view.cardQualified ? 'bg-mint/15 text-mint' : 'bg-amber/10 text-amber',
            )}
          >
            <Sparkles size={17} />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-[13.5px] font-semibold">
                {view.cardQualified ? 'Bonus activo' : 'Bonus con tarjeta'}
              </p>
              <span
                className={cn(
                  'num rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold',
                  view.cardQualified ? 'bg-mint/15 text-mint' : 'bg-white/[0.06] text-muted',
                )}
              >
                {Math.round(progress * 100)}%
              </span>
            </div>
            <p className="mt-0.5 text-[11.5px] leading-snug text-muted">
              {view.cardQualified
                ? `Tasa ${snapshot.settings.bonusRateEA}% E.A. este mes`
                : `Te faltan ${formatCents(view.cardRemaining)} para el ${snapshot.settings.bonusRateEA}%`}
            </p>
          </div>
        </div>

        <div className="mt-3 h-2 overflow-hidden rounded-full bg-line/60">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-500',
              view.cardQualified ? 'bg-mint' : 'bg-gradient-to-r from-cyan to-mint',
            )}
            style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
          />
        </div>

        <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
          <span>
            Gastado
            <b className="num ml-1 font-semibold text-text">{formatCents(view.monthCardSpend)}</b>
          </span>
          <span>
            Meta
            <b className="num ml-1 font-semibold text-text">{formatCents(goal)}</b>
          </span>
        </div>

        {view.monthBonus > 0 ? (
          <p className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-mint/10 px-2.5 py-1.5 text-[11.5px] font-medium text-mint">
            <Sparkles size={12} />
            +{formatCents(view.monthBonus)} de bonus este mes
          </p>
        ) : null}
      </section>

      <section className="grid grid-cols-3 gap-2">
        <div className="card-soft p-3">
          <p className="text-[10.5px] uppercase tracking-wide text-muted">Intereses</p>
          <p className="num mt-1 text-[14px] font-semibold text-mint">+{formatCents(view.monthInterest)}</p>
        </div>
        <div className="card-soft p-3">
          <p className="text-[10.5px] uppercase tracking-wide text-muted">Ingresos</p>
          <p className="num mt-1 text-[14px] font-semibold">{formatCents(view.monthIncome)}</p>
        </div>
        <div className="card-soft p-3">
          <p className="text-[10.5px] uppercase tracking-wide text-muted">Gastos</p>
          <p className="num mt-1 text-[14px] font-semibold">{formatCents(view.monthExpense)}</p>
        </div>
      </section>

      <section className="space-y-1">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[13px] font-semibold text-muted">Últimos movimientos</h2>
          <button
            onClick={onSeeAll}
            className="inline-flex items-center gap-0.5 text-[12px] font-semibold text-mint"
          >
            Ver todos
            <ChevronRight size={14} />
          </button>
        </div>

        {movements.length ? (
          <div className="divide-y divide-line/40">
            {movements.map((movement) => (
              <MovementRow
                key={movement.id}
                movement={movement}
                onClick={() => onOpenMovement(movement)}
                showAccount={!selected && activeAccounts.length > 1}
                accountName={accountName(movement.accountId)}
              />
            ))}
          </div>
        ) : (
          <Empty
            title="Todavía no hay movimientos"
            description="Registrá tu primer ingreso o gasto con los botones de arriba."
          />
        )}
      </section>
    </div>
  )
}
