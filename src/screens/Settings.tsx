import { useEffect, useRef, useState } from 'react'
import {
  Cloud,
  CloudOff,
  Download,
  Fingerprint,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react'
import type { Account, Movement, Settings as SettingsType } from '../domain/types'
import { DEFAULT_SETTINGS } from '../domain/engine'
import { relativeTime } from '../domain/date'
import { useApp } from '../data/store'
import { changeAccessCode, probeAccess, setAccessKey } from '../data/api'
import { Button, Card, Field, MoneyField, Sheet, Switch } from '../components/ui'
import { clearPin, hasPin, setPin, verifyPin } from '../security/pin'
import { accessCodeProblem, deriveAccessKey, rememberAccessKey } from '../security/access'
import {
  clearBiometric,
  enableBiometric,
  hasBiometric,
  platformAuthenticatorAvailable,
} from '../security/webauthn'

export function SettingsScreen({ onClose }: { onClose: () => void }) {
  const {
    snapshot,
    status,
    syncing,
    lastSyncedAt,
    error,
    refresh,
    saveSettings,
    addAccount,
    renameAccount,
    archiveAccount,
    replaceData,
    resetData,
  } = useApp()

  const [editing, setEditing] = useState<Account | null>(null)
  const [adding, setAdding] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [pinSheet, setPinSheet] = useState<null | 'set' | 'change'>(null)
  const [pinEnabled, setPinEnabled] = useState(() => hasPin())
  const [bioEnabled, setBioEnabled] = useState(() => hasBiometric())
  const [bioAvailable, setBioAvailable] = useState<boolean | null>(null)
  const [codeSheet, setCodeSheet] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    void platformAuthenticatorAvailable().then(setBioAvailable)
  }, [])

  const fileRef = useRef<HTMLInputElement>(null)

  const activeAccounts = snapshot.accounts.filter((account) => !account.archived)

  const notify = (text: string) => {
    setMessage(text)
    window.setTimeout(() => setMessage(null), 2600)
  }

  const exportData = () => {
    const payload = {
      app: 'uala',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: snapshot.settings,
      accounts: snapshot.accounts.filter((account) => !account.archived),
      movements: snapshot.movements.filter((movement) => !movement.deleted),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `uala-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    notify('Copia descargada')
  }

  const importData = async (file: File) => {
    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as {
        settings?: SettingsType
        accounts?: Account[]
        movements?: Movement[]
      }
      if (!Array.isArray(parsed.accounts) || !Array.isArray(parsed.movements)) {
        throw new Error('El archivo no tiene el formato esperado')
      }
      if (!window.confirm(`Se importarán ${parsed.movements.length} movimientos. ¿Continuar?`)) return
      await replaceData({
        settings: parsed.settings ? { ...DEFAULT_SETTINGS, ...parsed.settings } : undefined,
        accounts: parsed.accounts,
        movements: parsed.movements,
      })
      notify('Datos importados')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'No se pudo importar')
    }
  }

  return (
    <div className="space-y-5 pb-6">
      <header className="flex items-center justify-between pt-1">
        <h1 className="text-xl font-semibold tracking-tight">Ajustes</h1>
        <button onClick={onClose} className="chip">
          Listo
        </button>
      </header>

      {message ? (
        <div className="rounded-xl border border-mint/30 bg-mint/10 px-3 py-2 text-[13px] text-mint">
          {message}
        </div>
      ) : null}

      <section className="space-y-2">
        <h2 className="label px-1">Cuentas</h2>
        <Card className="space-y-1">
          {activeAccounts.map((account) => {
            const view = snapshot.accounts.find((row) => row.id === account.id)
            return (
              <div key={account.id} className="flex items-center gap-3 py-1.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-2 text-muted">
                  <UserRound size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium">{account.name}</p>
                  <p className="text-[11.5px] text-muted">Desde {view?.openingDate ?? account.openingDate}</p>
                </div>
                <button
                  onClick={() => setEditing(account)}
                  className="rounded-lg border border-line px-2.5 py-1 text-[12px] text-muted transition hover:text-text"
                >
                  Editar
                </button>
              </div>
            )
          })}

          <button
            onClick={() => setAdding(true)}
            className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line py-2.5 text-[13px] font-semibold text-muted transition hover:border-mint/40 hover:text-mint"
          >
            <Plus size={15} />
            Agregar persona o cuenta
          </button>
        </Card>
      </section>

      <RatesCard settings={snapshot.settings} onSave={saveSettings} />

      <section className="space-y-2">
        <h2 className="label px-1">Seguridad</h2>
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-[14px] font-medium">
                <Lock size={14} className="text-muted" />
                PIN de desbloqueo
              </p>
              <p className="mt-0.5 text-[11.5px] text-muted">Rápido, en este dispositivo</p>
            </div>
            <Switch
              checked={pinEnabled}
              label="PIN"
              onChange={async (checked) => {
                if (checked) {
                  setPinSheet('set')
                  return
                }
                if (!window.confirm('¿Quitar el PIN de este dispositivo?')) return
                clearPin()
                setPinEnabled(false)
                notify('PIN eliminado')
              }}
            />
          </div>

          {pinEnabled ? (
            <button
              onClick={() => setPinSheet('change')}
              className="text-[12.5px] font-semibold text-mint"
            >
              Cambiar PIN
            </button>
          ) : null}

          <div className="flex items-center justify-between gap-3 border-t border-line/60 pt-3">
            <div>
              <p className="flex items-center gap-1.5 text-[14px] font-medium">
                <Fingerprint size={14} className="text-muted" />
                Huella o Face ID
              </p>
              <p className="mt-0.5 text-[11.5px] text-muted">
                {bioAvailable === false
                  ? 'No está disponible en este dispositivo'
                  : 'Desbloquea sin escribir el PIN'}
              </p>
            </div>
            <Switch
              checked={bioEnabled}
              label="Huella o Face ID"
              onChange={async (checked) => {
                if (checked) {
                  try {
                    await enableBiometric()
                    setBioEnabled(true)
                    notify('Huella activada')
                  } catch {
                    notify('No se pudo activar la huella')
                  }
                  return
                }
                clearBiometric()
                setBioEnabled(false)
                notify('Huella eliminada')
              }}
            />
          </div>

          <div className="flex items-start justify-between gap-3 border-t border-line/60 pt-3">
            <div>
              <p className="flex items-center gap-1.5 text-[14px] font-medium">
                <KeyRound size={14} className="text-muted" />
                Código de acceso
              </p>
              <p className="mt-0.5 text-[11.5px] text-muted">
                Es la llave de tus datos en la nube
              </p>
            </div>
            <Button size="sm" variant="soft" onClick={() => setCodeSheet(true)}>
              Cambiar
            </Button>
          </div>

          <p className="flex items-start gap-1.5 border-t border-line/60 pt-2 text-[11px] leading-relaxed text-muted">
            <ShieldCheck size={13} className="mt-0.5 shrink-0 text-mint/70" />
            El código de acceso protege tus datos: sin él nadie puede verlos ni editarlos, ni
            siquiera con el enlace de la app. El PIN y la huella solo desbloquean este teléfono.
          </p>
        </Card>
      </section>

      <section className="space-y-2">
        <h2 className="label px-1">Sincronización</h2>
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span
                className={
                  status === 'offline'
                    ? 'flex h-9 w-9 items-center justify-center rounded-lg bg-danger/10 text-danger'
                    : 'flex h-9 w-9 items-center justify-center rounded-lg bg-mint/10 text-mint'
                }
              >
                {status === 'offline' ? <CloudOff size={16} /> : <Cloud size={16} />}
              </span>
              <div>
                <p className="text-[14px] font-medium">
                  {status === 'offline' ? 'Sin conexión' : syncing ? 'Sincronizando…' : 'Todo al día'}
                </p>
                <p className="text-[11.5px] text-muted">
                  {lastSyncedAt ? `Última vez ${relativeTime(lastSyncedAt)}` : 'Conectando…'}
                </p>
              </div>
            </div>
            <Button size="sm" variant="soft" onClick={() => void refresh()} disabled={syncing}>
              {syncing ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
              Ahora
            </Button>
          </div>

          {error ? (
            <p className="rounded-lg bg-danger/10 px-2.5 py-1.5 text-[11.5px] text-danger">{error}</p>
          ) : (
            <p className="text-[11px] leading-relaxed text-muted">
              Los cambios se guardan al instante y se replican en tus otros dispositivos en segundos.
              Si te quedás sin internet, se guardan y se envían al reconectar.
            </p>
          )}

          <div className="grid grid-cols-2 gap-2 border-t border-line/60 pt-3">
            <Button variant="soft" size="sm" onClick={exportData}>
              <Download size={14} />
              Exportar
            </Button>
            <Button variant="soft" size="sm" onClick={() => fileRef.current?.click()}>
              <Upload size={14} />
              Importar
            </Button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void importData(file)
              event.target.value = ''
            }}
          />
        </Card>
      </section>

      <InstallCard />

      <section className="space-y-2">
        <h2 className="label px-1">Zona de riesgo</h2>
        <Card className="space-y-2">
          <p className="text-[11.5px] leading-relaxed text-muted">
            Empieza de cero: archiva las cuentas actuales y crea una nueva con el saldo real de hoy.
            Los movimientos anteriores dejan de verse.
          </p>
          <Button variant="danger" size="sm" onClick={() => setResetting(true)}>
            <Trash2 size={14} />
            Empezar de cero
          </Button>
        </Card>
      </section>

      <p className="px-1 text-center text-[10.5px] leading-relaxed text-muted/70">
        Hecho para tu cuenta Ualá · Tasas y meta configurables
      </p>

      <AccountSheet
        open={Boolean(editing)}
        account={editing}
        canArchive={activeAccounts.length > 1}
        onClose={() => setEditing(null)}
        onRename={renameAccount}
        onArchive={archiveAccount}
        notify={notify}
      />

      <AddAccountSheet
        open={adding}
        onClose={() => setAdding(false)}
        onAdd={addAccount}
        notify={notify}
      />

      <ResetSheet open={resetting} onClose={() => setResetting(false)} onReset={resetData} notify={notify} />

      <PinSheet
        mode={pinSheet}
        onClose={() => setPinSheet(null)}
        onDone={() => {
          setPinEnabled(hasPin())
          setPinSheet(null)
          notify('PIN actualizado')
        }}
      />

      <AccessCodeSheet
        open={codeSheet}
        onClose={() => setCodeSheet(false)}
        notify={notify}
      />
    </div>
  )
}

function RatesCard({
  settings,
  onSave,
}: {
  settings: SettingsType
  onSave: (patch: Partial<SettingsType>) => Promise<void>
}) {
  const [base, setBase] = useState(String(settings.baseRateEA))
  const [bonus, setBonus] = useState(String(settings.bonusRateEA))
  const [goal, setGoal] = useState(settings.cardGoalCents)

  useEffect(() => {
    setBase(String(settings.baseRateEA))
    setBonus(String(settings.bonusRateEA))
    setGoal(settings.cardGoalCents)
  }, [settings])

  const commit = () => {
    const baseRateEA = Number(base.replace(',', '.'))
    const bonusRateEA = Number(bonus.replace(',', '.'))
    if (!Number.isFinite(baseRateEA) || !Number.isFinite(bonusRateEA)) return
    if (
      baseRateEA !== settings.baseRateEA ||
      bonusRateEA !== settings.bonusRateEA ||
      goal !== settings.cardGoalCents
    ) {
      void onSave({
        baseRateEA: Math.max(0, baseRateEA),
        bonusRateEA: Math.max(0, bonusRateEA),
        cardGoalCents: Math.max(0, goal),
      })
    }
  }

  return (
    <section className="space-y-2">
      <h2 className="label px-1">Tasas y meta</h2>
      <Card className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Tasa base % E.A."
            type="number"
            step="0.1"
            inputMode="decimal"
            value={base}
            onChange={(event) => setBase(event.target.value)}
            onBlur={commit}
          />
          <Field
            label="Tasa con bonus % E.A."
            type="number"
            step="0.1"
            inputMode="decimal"
            value={bonus}
            onChange={(event) => setBonus(event.target.value)}
            onBlur={commit}
          />
        </div>
        <MoneyField label="Meta de gasto con tarjeta" value={goal} onChange={setGoal} />
        <Button variant="primary" size="sm" onClick={commit} className="w-full">
          Guardar tasas
        </Button>
        <p className="text-[11px] leading-relaxed text-muted">
          El interés se calcula todos los días sobre el saldo y se capitaliza. El bonus se suma
          cuando el gasto con tarjeta del mes llega a la meta.
        </p>
      </Card>
    </section>
  )
}

function AccountSheet({
  open,
  account,
  canArchive,
  onClose,
  onRename,
  onArchive,
  notify,
}: {
  open: boolean
  account: Account | null
  canArchive: boolean
  onClose: () => void
  onRename: (id: string, name: string) => Promise<void>
  onArchive: (id: string) => Promise<void>
  notify: (text: string) => void
}) {
  const [name, setName] = useState('')

  useEffect(() => {
    if (open && account) setName(account.name)
  }, [open, account])

  return (
    <Sheet open={open} onClose={onClose} title="Editar cuenta" subtitle="Cambiá el nombre cuando quieras">
      <div className="space-y-4">
        <Field label="Nombre" value={name} onChange={(event) => setName(event.target.value)} maxLength={24} />
        <div className="flex gap-2">
          {canArchive ? (
            <Button
              variant="danger"
              onClick={async () => {
                if (!account) return
                if (!window.confirm(`¿Archivar "${account.name}"? Sus movimientos dejan de verse.`)) return
                await onArchive(account.id)
                notify('Cuenta archivada')
                onClose()
              }}
            >
              Archivar
            </Button>
          ) : null}
          <Button
            variant="primary"
            className="flex-1"
            onClick={async () => {
              if (!account) return
              await onRename(account.id, name)
              onClose()
            }}
          >
            Guardar
          </Button>
        </div>
      </div>
    </Sheet>
  )
}

function AddAccountSheet({
  open,
  onClose,
  onAdd,
  notify,
}: {
  open: boolean
  onClose: () => void
  onAdd: (name: string, openingCents: number) => Promise<void>
  notify: (text: string) => void
}) {
  const [name, setName] = useState('')
  const [amount, setAmount] = useState(0)

  useEffect(() => {
    if (open) {
      setName('')
      setAmount(0)
    }
  }, [open])

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Nueva cuenta"
      subtitle="Ideal para la plata de otra persona"
    >
      <div className="space-y-4">
        <Field
          label="Nombre"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ej. Madrina, Mamá, Ahorro…"
          maxLength={24}
        />
        <MoneyField label="Saldo inicial hoy" value={amount} onChange={setAmount} />
        <Button
          variant="primary"
          className="w-full"
          disabled={!name.trim()}
          onClick={async () => {
            await onAdd(name, amount)
            notify('Cuenta creada')
            onClose()
          }}
        >
          Crear cuenta
        </Button>
      </div>
    </Sheet>
  )
}

function ResetSheet({
  open,
  onClose,
  onReset,
  notify,
}: {
  open: boolean
  onClose: () => void
  onReset: (name: string, openingCents: number) => Promise<void>
  notify: (text: string) => void
}) {
  const [name, setName] = useState('Mi dinero')
  const [amount, setAmount] = useState(0)

  return (
    <Sheet open={open} onClose={onClose} title="Empezar de cero" subtitle="Se archiva todo lo anterior">
      <div className="space-y-4">
        <Field label="Nombre de la cuenta" value={name} onChange={(event) => setName(event.target.value)} />
        <MoneyField label="Saldo real de hoy" value={amount} onChange={setAmount} />
        <Button
          variant="danger"
          className="w-full"
          onClick={async () => {
            await onReset(name, amount)
            notify('Listo, empezamos de cero')
            onClose()
          }}
        >
          Confirmar y empezar
        </Button>
      </div>
    </Sheet>
  )
}

function PinSheet({
  mode,
  onClose,
  onDone,
}: {
  mode: null | 'set' | 'change'
  onClose: () => void
  onDone: () => void
}) {
  const [current, setCurrent] = useState('')
  const [pin, setPinValue] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (mode) {
      setCurrent('')
      setPinValue('')
      setRepeat('')
      setError(null)
    }
  }, [mode])

  const valid = /^\d{4}$/.test(pin) && pin === repeat

  return (
    <Sheet open={Boolean(mode)} onClose={onClose} title={mode === 'change' ? 'Cambiar PIN' : 'Crear PIN'}>
      <div className="space-y-3">
        {mode === 'change' ? (
          <Field
            label="PIN actual"
            inputMode="numeric"
            maxLength={4}
            value={current}
            onChange={(event) => setCurrent(event.target.value.replace(/\D/g, ''))}
          />
        ) : null}
        <Field
          label="Nuevo PIN (4 dígitos)"
          inputMode="numeric"
          maxLength={4}
          value={pin}
          onChange={(event) => setPinValue(event.target.value.replace(/\D/g, ''))}
        />
        <Field
          label="Repetir PIN"
          inputMode="numeric"
          maxLength={4}
          value={repeat}
          onChange={(event) => setRepeat(event.target.value.replace(/\D/g, ''))}
        />
        {error ? <p className="text-[12px] text-danger">{error}</p> : null}
        <Button
          variant="primary"
          className="w-full"
          disabled={!valid}
          onClick={async () => {
            if (mode === 'change' && !(await verifyPin(current))) {
              setError('El PIN actual no es correcto')
              return
            }
            await setPin(pin)
            onDone()
          }}
        >
          Guardar PIN
        </Button>
      </div>
    </Sheet>
  )
}

function AccessCodeSheet({
  open,
  onClose,
  notify,
}: {
  open: boolean
  onClose: () => void
  notify: (text: string) => void
}) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [repeat, setRepeat] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setCurrent('')
      setNext('')
      setRepeat('')
      setBusy(false)
      setError(null)
    }
  }, [open])

  const submit = async () => {
    const problem = accessCodeProblem(next, repeat)
    if (problem) {
      setError(problem)
      return
    }
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const currentKey = await deriveAccessKey(current)
      if (!(await probeAccess(currentKey))) {
        setError('El código actual no es correcto')
        return
      }
      const nextKey = await deriveAccessKey(next)
      await changeAccessCode(nextKey)
      setAccessKey(nextKey)
      rememberAccessKey(nextKey)
      notify('Código de acceso actualizado')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Cambiar código de acceso"
      subtitle="Los otros dispositivos te van a pedir el nuevo"
    >
      <div className="space-y-3">
        <Field
          label="Código actual"
          value={current}
          onChange={(event) => setCurrent(event.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
        <Field
          label="Nuevo código"
          value={next}
          onChange={(event) => setNext(event.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Mínimo 6 caracteres"
        />
        <Field
          label="Repetir el nuevo código"
          value={repeat}
          onChange={(event) => setRepeat(event.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
        {error ? <p className="text-[12px] text-danger">{error}</p> : null}
        <Button variant="primary" className="w-full" disabled={busy} onClick={() => void submit()}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : null}
          Guardar código
        </Button>
        <p className="text-[11px] leading-relaxed text-muted">
          Si olvidás el código no hay forma de recuperar los datos. Anotalo en un lugar seguro.
        </p>
      </div>
    </Sheet>
  )
}

function InstallCard() {
  const [prompt, setPrompt] = useState<{ prompt: () => Promise<void> } | null>(null)

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault()
      setPrompt(event as unknown as { prompt: () => Promise<void> })
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true

  return (
    <section className="space-y-2">
      <h2 className="label px-1">Aplicación</h2>
      <Card className="space-y-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan/10 text-cyan">
            <Smartphone size={18} />
          </span>
          <div>
            <p className="text-[14px] font-medium">Instalala en tu teléfono</p>
            <p className="text-[11.5px] text-muted">Se abre como app y funciona sin internet.</p>
          </div>
        </div>
        {standalone ? (
          <p className="rounded-lg bg-mint/10 px-2.5 py-1.5 text-[11.5px] text-mint">
            Ya está instalada en este dispositivo.
          </p>
        ) : prompt ? (
          <Button
            variant="primary"
            size="sm"
            className="w-full"
            onClick={async () => {
              await prompt.prompt()
              setPrompt(null)
            }}
          >
            Instalar app
          </Button>
        ) : (
          <p className="text-[11.5px] leading-relaxed text-muted">
            En el celular: abrí el menú del navegador y elegí <b>“Agregar a pantalla de inicio”</b>.
          </p>
        )}
      </Card>
    </section>
  )
}
