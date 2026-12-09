import { useState } from 'react'
import { Delete, LockKeyhole } from 'lucide-react'
import { verifyPin } from '../security/pin'

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState(false)
  const [checking, setChecking] = useState(false)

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
      <p className="mt-1 text-[13px] text-muted">Ingresá tu PIN de 4 dígitos</p>

      <div className={`mt-8 flex gap-3 ${error ? 'animate-shake' : ''}`}>
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            className={`h-3.5 w-3.5 rounded-full border transition ${
              pin.length > index
                ? error
                  ? 'border-danger bg-danger'
                  : 'border-mint bg-mint'
                : 'border-line bg-transparent'
            }`}
          />
        ))}
      </div>

      <div className="mt-10 grid w-full max-w-[280px] grid-cols-3 gap-3">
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
    </div>
  )
}
