import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import type { AppView, Movement } from '../domain/types'
import { addMonths, dayLabel, monthLabel, monthOf, todayISO } from '../domain/date'
import { formatCents } from '../domain/money'
import { MovementRow } from '../components/MovementRow'
import { Empty } from '../components/ui'
import { useApp } from '../data/store'

export function Movements({
  view,
  onOpenMovement,
  onNew,
}: {
  view: AppView
  onOpenMovement: (movement: Movement) => void
  onNew: () => void
}) {
  const { snapshot } = useApp()
  const current = monthOf(todayISO())
  const [month, setMonth] = useState(current)

  const summary = view.months.find((item) => item.month === month)

  const groups = useMemo(() => {
    const movements = snapshot.movements
      .filter((movement) => !movement.deleted && monthOf(movement.date) === month)
      .sort((a, b) =>
        a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date),
      )
    const map = new Map<string, Movement[]>()
    for (const movement of movements) {
      const list = map.get(movement.date) ?? []
      list.push(movement)
      map.set(movement.date, list)
    }
    return [...map.entries()]
  }, [snapshot.movements, month])

  const accountName = (id: string) => snapshot.accounts.find((account) => account.id === id)?.name ?? ''
  const multipleAccounts = snapshot.accounts.filter((account) => !account.archived).length > 1

  return (
    <div className="space-y-4 pb-4">
      <header className="flex items-center justify-between pt-1">
        <h1 className="text-xl font-semibold tracking-tight">Movimientos</h1>
        <button
          onClick={onNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-mint px-3 py-2 text-[13px] font-semibold text-ink transition active:scale-95"
        >
          <Plus size={16} />
          Nuevo
        </button>
      </header>

      <div className="flex items-center justify-between rounded-2xl border border-line bg-surface/70 px-2 py-1.5">
        <button
          onClick={() => setMonth(addMonths(month, -1))}
          className="rounded-lg p-2 text-muted transition hover:bg-white/5 hover:text-text"
          aria-label="Mes anterior"
        >
          <ChevronLeft size={18} />
        </button>
        <span className="text-[14px] font-semibold capitalize">{monthLabel(month)}</span>
        <button
          onClick={() => setMonth(addMonths(month, 1))}
          disabled={month >= current}
          className="rounded-lg p-2 text-muted transition hover:bg-white/5 hover:text-text disabled:opacity-30"
          aria-label="Mes siguiente"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="card-soft p-3">
          <p className="text-[10.5px] uppercase tracking-wide text-muted">Intereses</p>
          <p className="num mt-1 text-[14px] font-semibold text-mint">
            +{formatCents(summary?.interest ?? 0)}
          </p>
        </div>
        <div className="card-soft p-3">
          <p className="text-[10.5px] uppercase tracking-wide text-muted">Ingresos</p>
          <p className="num mt-1 text-[14px] font-semibold">{formatCents(summary?.income ?? 0)}</p>
        </div>
        <div className="card-soft p-3">
          <p className="text-[10.5px] uppercase tracking-wide text-muted">Gastos</p>
          <p className="num mt-1 text-[14px] font-semibold">{formatCents(summary?.expense ?? 0)}</p>
        </div>
      </div>

      {groups.length ? (
        <div className="space-y-5">
          {groups.map(([date, movements]) => {
            const net = movements.reduce(
              (total, movement) =>
                total + (movement.kind === 'in' ? movement.amountCents : -movement.amountCents),
              0,
            )
            return (
              <div key={date} className="space-y-1">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-[12px] font-semibold text-muted">{dayLabel(date)}</h2>
                  <span className="num text-[11.5px] text-muted">
                    {net >= 0 ? '+' : '−'}
                    {formatCents(Math.abs(net))}
                  </span>
                </div>
                <div className="divide-y divide-line/40">
                  {movements.map((movement) => (
                    <MovementRow
                      key={movement.id}
                      movement={movement}
                      onClick={() => onOpenMovement(movement)}
                      showAccount={multipleAccounts}
                      accountName={accountName(movement.accountId)}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <Empty
          title="Sin movimientos este mes"
          description="Cuando registres ingresos, retiros o gastos con tarjeta aparecerán acá."
        />
      )}
    </div>
  )
}
