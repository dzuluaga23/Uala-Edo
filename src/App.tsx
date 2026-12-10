import { useEffect, useMemo, useRef, useState } from 'react'
import { Home as HomeIcon, ListOrdered, Loader2, Settings2 } from 'lucide-react'
import { AppProvider, useApp } from './data/store'
import { runEngine } from './domain/engine'
import { formatCents } from './domain/money'
import type { Movement, MovementKind } from './domain/types'
import { Home } from './screens/Home'
import { Movements } from './screens/Movements'
import { SettingsScreen } from './screens/Settings'
import { MovementSheet } from './components/MovementSheet'
import { LockScreen } from './components/LockScreen'
import { AccessGate } from './components/AccessGate'
import { Button, MoneyField, Sheet } from './components/ui'
import { hasPin } from './security/pin'
import { hasBiometric } from './security/webauthn'
import { cn } from './lib/cn'

type Tab = 'home' | 'movements' | 'settings'

function Shell() {
  const {
    snapshot,
    status,
    refresh,
    addAccount,
    addMovement,
    editMovement,
    removeMovement,
    adjustBalance,
  } = useApp()

  const [tab, setTab] = useState<Tab>('home')
  const [sheet, setSheet] = useState<{ open: boolean; movement: Movement | null; kind: MovementKind }>(
    { open: false, movement: null, kind: 'in' },
  )
  const [adjust, setAdjust] = useState(false)
  const [adjustAccount, setAdjustAccount] = useState<string | null>(null)
  const [adjustValue, setAdjustValue] = useState(0)

  const view = useMemo(
    () => runEngine(snapshot.accounts, snapshot.movements, snapshot.settings),
    [snapshot],
  )

  const activeAccounts = snapshot.accounts
    .filter((account) => !account.archived)
    .sort((a, b) => a.position - b.position)
  const defaultAccount = activeAccounts[0]?.id ?? ''

  const openNew = (kind: MovementKind) =>
    setSheet({ open: true, movement: null, kind })

  useEffect(() => {
    if (!adjust) return
    const accountId = adjustAccount ?? defaultAccount
    const accountView = view.accounts.find((item) => item.account.id === accountId)
    setAdjustAccount(accountId)
    setAdjustValue(Math.round(accountView?.balance ?? 0))
  }, [adjust, adjustAccount, defaultAccount, view])

  if (status === 'loading' && !snapshot.accounts.length) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-muted">
        <Loader2 className="animate-spin" />
      </div>
    )
  }

  if (!snapshot.accounts.filter((account) => !account.archived).length) {
    return <StartScreen onStart={addAccount} offline={status === 'offline'} onRetry={refresh} />
  }

  const currentAccountView = view.accounts.find((item) => item.account.id === (adjustAccount ?? defaultAccount))

  return (
    <div className="safe-top mx-auto min-h-dvh w-full max-w-md px-4 pb-28">
      <div className="animate-fade-up">
        {tab === 'home' ? (
          <Home
            view={view}
            onNew={openNew}
            onAdjust={() => setAdjust(true)}
            onSeeAll={() => setTab('movements')}
            onOpenMovement={(movement) => setSheet({ open: true, movement, kind: movement.kind })}
          />
        ) : tab === 'movements' ? (
          <Movements
            view={view}
            onNew={() => openNew('in')}
            onOpenMovement={(movement) => setSheet({ open: true, movement, kind: movement.kind })}
          />
        ) : (
          <SettingsScreen onClose={() => setTab('home')} />
        )}
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-ink/90 backdrop-blur-xl sm:inset-x-auto sm:bottom-5 sm:left-1/2 sm:w-[26rem] sm:-translate-x-1/2 sm:rounded-2xl sm:border sm:border-line sm:shadow-2xl">
        <div className="safe-bottom mx-auto flex max-w-md items-stretch justify-around px-2">
          {[
            { id: 'home' as Tab, label: 'Inicio', icon: HomeIcon },
            { id: 'movements' as Tab, label: 'Movimientos', icon: ListOrdered },
            { id: 'settings' as Tab, label: 'Ajustes', icon: Settings2 },
          ].map((item) => {
            const Icon = item.icon
            const active = tab === item.id
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={cn(
                  'flex flex-1 flex-col items-center gap-1 py-2.5 text-[10.5px] font-semibold transition',
                  active ? 'text-mint' : 'text-muted hover:text-text',
                )}
              >
                <Icon size={20} strokeWidth={active ? 2.4 : 2} />
                {item.label}
              </button>
            )
          })}
        </div>
      </nav>

      <MovementSheet
        open={sheet.open}
        movement={sheet.movement}
        accounts={activeAccounts}
        defaultAccountId={sheet.movement?.accountId ?? defaultAccount}
        onClose={() => setSheet({ open: false, movement: null, kind: 'in' })}
        onSave={async (input) => {
          if (input.id) {
            await editMovement(input.id, {
              accountId: input.accountId,
              kind: input.kind,
              amountCents: input.amountCents,
              date: input.date,
              note: input.note,
            })
            return
          }
          await addMovement({
            accountId: input.accountId,
            kind: input.kind,
            amountCents: input.amountCents,
            date: input.date,
            note: input.note,
          })
        }}
        onDelete={removeMovement}
      />

      <Sheet
        open={adjust}
        onClose={() => setAdjust(false)}
        title="Ajustar saldo"
        subtitle="Poné el saldo real que muestra hoy tu cuenta"
      >
        <div className="space-y-4">
          {activeAccounts.length > 1 ? (
            <label className="block">
              <span className="label mb-1.5 block">Cuenta</span>
              <select
                value={adjustAccount ?? defaultAccount}
                onChange={(event) => {
                  setAdjustAccount(event.target.value)
                  const next = view.accounts.find((item) => item.account.id === event.target.value)
                  setAdjustValue(Math.round(next?.balance ?? 0))
                }}
                className="field"
              >
                {activeAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <div className="rounded-xl bg-surface-2/60 px-3 py-2.5 text-[12px] text-muted">
            La app calcula hoy{' '}
            <b className="num text-text">{formatCents(currentAccountView?.balance ?? 0)}</b>. Se
            guardará la diferencia como un movimiento de ajuste.
          </div>

          <MoneyField label="Saldo real de hoy" value={adjustValue} onChange={setAdjustValue} autoFocus />

          <Button
            variant="primary"
            className="w-full"
            onClick={async () => {
              if (!currentAccountView) return
              await adjustBalance(
                currentAccountView.account.id,
                adjustValue,
                currentAccountView.balance,
              )
              setAdjust(false)
            }}
          >
            Guardar saldo
          </Button>
        </div>
      </Sheet>
    </div>
  )
}

function StartScreen({
  onStart,
  offline,
  onRetry,
}: {
  onStart: (name: string, openingCents: number) => Promise<void>
  offline: boolean
  onRetry: () => Promise<void>
}) {
  const [name, setName] = useState('Mi dinero')
  const [amount, setAmount] = useState(0)

  return (
    <div className="safe-top mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint">Ualá · Mi plata</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">
        {offline ? 'Sin conexión' : 'Empecemos'}
      </h1>
      <p className="mt-1 text-[13px] leading-relaxed text-muted">
        {offline
          ? 'No pudimos cargar tus datos. Revisá tu internet e intentá de nuevo.'
          : 'Cargá el saldo real que tenés hoy y listo. Después vas sumando ingresos, retiros y gastos.'}
      </p>

      {offline ? (
        <Button variant="primary" className="mt-6" onClick={() => void onRetry()}>
          Reintentar
        </Button>
      ) : (
        <div className="mt-6 space-y-3">
          <label className="block">
            <span className="label mb-1.5 block">Nombre</span>
            <input value={name} onChange={(event) => setName(event.target.value)} className="field" />
          </label>
          <MoneyField label="Saldo de hoy" value={amount} onChange={setAmount} />
          <Button
            variant="primary"
            className="w-full"
            disabled={!name.trim()}
            onClick={() => void onStart(name, amount)}
          >
            Empezar
          </Button>
        </div>
      )}
    </div>
  )
}

function Vault() {
  const [unlocked, setUnlocked] = useState(() => !hasPin() && !hasBiometric())
  const hiddenAt = useRef<number | null>(null)

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt.current = Date.now()
        return
      }
      const protectedDevice = hasPin() || hasBiometric()
      if (hiddenAt.current && Date.now() - hiddenAt.current > 5 * 60_000 && protectedDevice) {
        setUnlocked(false)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  if (!unlocked) return <LockScreen onUnlock={() => setUnlocked(true)} />

  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  )
}

export default function App() {
  return (
    <AccessGate>
      <Vault />
    </AccessGate>
  )
}
