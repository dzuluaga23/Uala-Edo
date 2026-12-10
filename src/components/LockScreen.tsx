import { useEffect, useState } from 'react'
import { Delete, Fingerprint, LockKeyhole } from 'lucide-react'
import { hasPin, verifyPin } from '../security/pin'
import { hasBiometric, verifyBiometric } from '../security/webauthn'
import { cn } from '../lib/cn'

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const pinEnabled = hasPin()
  const bioEnabled = hasBiometric()
  const [pin, setPin] = useState('')
  const [error, setError] = useState(false)
  const [checking, setChecking] = useState(false)
  const [bioTried, setBioTried] = useState(false)

  const unlockWithBiometric = async () => {
    if (checking) return
    setChecking(true)
    const ok = await verifyBiometric()
    setChecking(false)
    setBioTried(true)
    if (ok) onUnlock()
  }

  useEffect(() => {
    if (!bioEnabled) return
    void unlockWithBiometric()
    // solo al abrir la pantalla de bloqueo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bioEnabled])

  const submit = async (value: string) => {
    setChecking(true)
    const ok = await verifyPin(value)
    setChecking(false)
    if (ok) {
      onUnlock()
      return
    }
    setError(true)
    setPin('')
    window.setTimeout(() => setError(false), 600)
  }

  const press = (digit: string) => {
    if (checking) return
    const next = `${pin}${digit}`.slice(0, 4)
    setPin(next)
    if (next.length === 4) void submit(next)
  }

  return (
    <div className="safe-top flex min-h-dvh flex-col items-center justify-center px-8">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-mint/15 text-mint">
        <LockKeyhole size={26} />
      </div>
      <h1 className="text-xl font-semibold">Tu cuenta está bloqueada</h1>
      <p className="mt-1 text-[13px] text-muted">
        {pinEnabled ? 'Ingresá tu PIN de 4 dígitos' : 'Desbloqueá para ver tus datos'}
      </p>

      {pinEnabled ? (
        <div className={cn('mt-7 flex gap-3', error && 'animate-shake')}>
          {[0, 1, 2, 3].map((index) => (
            <span
              key={index}
              className={cn(
                'h-3.5 w-3.5 rounded-full border transition',
                pin.length > index
                  ? error
                    ? 'border-danger bg-danger'
                    : 'border-mint bg-mint'
                  : 'border-line bg-transparent',
              )}
            />
          ))}
        </div>
      ) : null}

      {bioEnabled ? (
        <button
          onClick={() => void unlockWithBiometric()}
          className={cn(
            'mt-6 inline-flex items-center gap-2 rounded-2xl border px-5 py-3 text-[14px] font-semibold transition active:scale-[0.98]',
            bioTried
              ? 'border-mint/40 bg-mint/10 text-mint'
              : 'border-line bg-surface/70 text-text',
          )}
        >
          <Fingerprint size={20} />
          {checking ? 'Verificando…' : 'Usar huella o Face ID'}
        </button>
      ) : null}

      {pinEnabled ? (
        <>
          {bioEnabled ? <p className="mt-5 text-[11px] uppercase tracking-wide text-muted">o usá tu PIN</p> : null}
          <div className="mt-5 grid w-full max-w-[280px] grid-cols-3 gap-3">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                onClick={() => press(digit)}
                className="num h-16 rounded-2xl border border-line bg-surface/70 text-2xl font-semibold transition active:scale-95 active:bg-surface-2"
              >
                {digit}
              </button>
            ))}
            <span />
            <button
              onClick={() => press('0')}
              className="num h-16 rounded-2xl border border-line bg-surface/70 text-2xl font-semibold transition active:scale-95 active:bg-surface-2"
            >
              0
            </button>
            <button
              onClick={() => setPin(pin.slice(0, -1))}
              className="flex h-16 items-center justify-center rounded-2xl text-muted transition active:scale-95"
              aria-label="Borrar"
            >
              <Delete size={22} />
            </button>
          </div>
        </>
      ) : null}
    </div>
  )
}
