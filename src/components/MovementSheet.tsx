import { useEffect, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, CreditCard } from 'lucide-react'
import type { Account, Movement, MovementKind } from '../domain/types'
import { todayISO } from '../domain/date'
import { Button, MoneyField, Segmented, Sheet } from './ui'
import { cn } from '../lib/cn'

const KIND_LABEL: Record<MovementKind, string> = {
  in: 'Ingreso',
  out: 'Retiro',
  card: 'Tarjeta',
}

const KIND_HINT: Record<MovementKind, string> = {
  in: 'Plata que entra a la cuenta',
  out: 'Plata que sale (sin tarjeta)',
  card: 'Gasto con tarjeta: cuenta para el bonus',
}

export function MovementSheet({
  open,
  onClose,
  accounts,
  movement,
  defaultAccountId,
  onSave,
  onDelete,
}: {
  open: boolean
  onClose: () => void
  accounts: Account[]
  movement: Movement | null
  defaultAccountId: string
  onSave: (input: {
    id?: string
    accountId: string
    kind: MovementKind
    amountCents: number
    date: string
    note: string | null
  }) => Promise<void>
  onDelete: (id: string) => Promise<void>
}) {
  const [kind, setKind] = useState<MovementKind>('in')
  const [amount, setAmount] = useState(0)
  const [accountId, setAccountId] = useState(defaultAccountId)
  const [date, setDate] = useState(todayISO())
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!open) return
    setConfirmDelete(false)
    setSaving(false)
    if (movement) {
      setKind(movement.kind)
      setAmount(movement.amountCents)
      setAccountId(movement.accountId)
      setDate(movement.date)
      setNote(movement.note ?? '')
    } else {
      setKind('in')
      setAmount(0)
      setAccountId(defaultAccountId)
      setDate(todayISO())
      setNote('')
    }
  }, [open, movement, defaultAccountId])

  const save = async () => {
    if (amount <= 0 || saving) return
    setSaving(true)
    try {
      await onSave({
        id: movement?.id,
        accountId,
        kind,
        amountCents: amount,
        date,
        note: note.trim() || null,
      })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={movement ? 'Editar movimiento' : 'Nuevo movimiento'}
      subtitle={KIND_HINT[kind]}
    >
      <div className="space-y-4">
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: 'in', label: 'Ingreso', icon: <ArrowDownLeft size={15} /> },
            { value: 'out', label: 'Retiro', icon: <ArrowUpRight size={15} /> },
            { value: 'card', label: 'Tarjeta', icon: <CreditCard size={15} /> },
          ]}
        />

        <MoneyField label="Monto" value={amount} onChange={setAmount} autoFocus={!movement} />

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="label mb-1.5 block">Fecha</span>
            <input
              type="date"
              value={date}
              max={todayISO()}
              onChange={(event) => setDate(event.target.value || todayISO())}
              className="field"
            />
          </label>
          <label className="block">
            <span className="label mb-1.5 block">Cuenta</span>
            <select value={accountId} onChange={(event) => setAccountId(event.target.value)} className="field">
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="label mb-1.5 block">Nota (opcional)</span>
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Ej. sueldo, mercado, arriendo…"
            className="field"
            maxLength={90}
          />
        </label>

        <div className="flex gap-2 pt-1">
          {movement ? (
            <Button
              variant={confirmDelete ? 'danger' : 'ghost'}
              onClick={async () => {
                if (!confirmDelete) {
                  setConfirmDelete(true)
                  return
                }
                await onDelete(movement.id)
                onClose()
              }}
              className={cn(confirmDelete && 'flex-1')}
            >
              {confirmDelete ? '¿Eliminar?' : 'Eliminar'}
            </Button>
          ) : null}
          <Button variant="primary" onClick={save} disabled={amount <= 0 || saving} className="flex-1">
            {saving ? 'Guardando…' : 'Guardar'}
          </Button>
        </div>
      </div>
    </Sheet>
  )
}

export { KIND_LABEL }
