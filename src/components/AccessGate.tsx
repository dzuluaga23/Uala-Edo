import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { CloudOff, KeyRound, Loader2, ShieldCheck } from 'lucide-react'
import { Button, Field } from './ui'
import { changeAccessCode, probeAccess, setAccessKey } from '../data/api'
import {
  accessCodeProblem,
  deriveAccessKey,
  forgetAccessKey,
  rememberAccessKey,
  storedAccessKey,
} from '../security/access'

type Mode = 'checking' | 'enter' | 'create' | 'offline'

export function AccessGate({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>('checking')
  const [ready, setReady] = useState(false)
  const [code, setCode] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const grant = useCallback((key: string) => {
    setAccessKey(key)
    rememberAccessKey(key)
    setCode('')
    setRepeat('')
    setError(null)
    setReady(true)
    setMode('checking')
  }, [])

  const check = useCallback(async () => {
    setError(null)
    const stored = storedAccessKey()
    if (stored) {
      try {
        if (await probeAccess(stored)) {
          grant(stored)
          return
        }
        forgetAccessKey()
        setMode('enter')
        setError('El código guardado ya no sirve. Ingresá el nuevo.')
      } catch {
        // Sin internet: seguimos con la clave y los datos guardados en el dispositivo.
        grant(stored)
      }
      return
    }
    try {
      // Sin código guardado: si la nube está abierta (nadie creó uno), se crea uno nuevo.
      setMode((await probeAccess(null)) ? 'create' : 'enter')
    } catch {
      setMode('offline')
    }
  }, [grant])

  useEffect(() => {
    void check()
  }, [check])

  // Si el código cambia en otro dispositivo, este pide el nuevo al volver a la app.
  useEffect(() => {
    if (!ready) return
    const onVisible = async () => {
      if (document.visibilityState !== 'visible') return
      const key = storedAccessKey()
      if (!key) return
      try {
        if (!(await probeAccess(key))) {
          forgetAccessKey()
          setAccessKey(null)
          setReady(false)
          setMode('enter')
          setError('El código cambió en otro dispositivo. Ingresá el nuevo.')
        }
      } catch {
        /* sin internet: seguimos con los datos guardados */
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [ready])

  const submitEnter = async () => {
    if (busy || code.trim().length < 4) return
    setBusy(true)
    setError(null)
    try {
      const key = await deriveAccessKey(code)
      if (await probeAccess(key)) {
        grant(key)
        return
      }
      setError('Código incorrecto')
      setCode('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo verificar')
    } finally {
      setBusy(false)
    }
  }

  const submitCreate = async () => {
    const problem = accessCodeProblem(code, repeat)
    if (problem) {
      setError(problem)
      return
    }
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const key = await deriveAccessKey(code)
      setAccessKey(null)
      await changeAccessCode(key)
      grant(key)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar')
    } finally {
      setBusy(false)
    }
  }

  if (ready) return <>{children}</>

  return (
    <div className="safe-top mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5">
      {mode === 'checking' ? (
        <div className="flex flex-col items-center gap-3 text-muted">
          <Loader2 className="animate-spin" />
          <p className="text-[13px]">Conectando…</p>
        </div>
      ) : mode === 'offline' ? (
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-danger/10 text-danger">
            <CloudOff size={24} />
          </div>
          <h1 className="text-xl font-semibold">Sin conexión</h1>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">
            Necesitamos internet para verificar tu código de acceso.
          </p>
          <Button variant="primary" className="mt-6 w-full" onClick={() => void check()}>
            Reintentar
          </Button>
        </div>
      ) : (
        <>
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-mint/15 text-mint">
              <KeyRound size={22} />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint">
                Ualá · Mi plata
              </p>
              <h1 className="text-[17px] font-semibold leading-tight">
                {mode === 'create' ? 'Creá tu código de acceso' : 'Ingresá tu código'}
              </h1>
            </div>
          </div>

          <p className="mb-5 text-[13px] leading-relaxed text-muted">
            {mode === 'create'
              ? 'Es la llave de tus datos: sin este código nadie puede ver ni editar nada, aunque tenga el enlace de la app.'
              : 'Tus datos están bajo llave. Escribí el código que creaste en tu otro dispositivo.'}
          </p>

          <div className="space-y-3">
            <Field
              label="Código de acceso"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              placeholder="Mínimo 6 caracteres"
              onKeyDown={(event) => {
                if (event.key === 'Enter') void (mode === 'create' ? submitCreate() : submitEnter())
              }}
            />
            {mode === 'create' ? (
              <Field
                label="Repetí el código"
                value={repeat}
                onChange={(event) => setRepeat(event.target.value)}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Una vez más"
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void submitCreate()
                }}
              />
            ) : null}
          </div>

          {error ? <p className="mt-3 text-[12px] text-danger">{error}</p> : null}

          <Button
            variant="primary"
            className="mt-5 w-full"
            disabled={busy}
            onClick={() => void (mode === 'create' ? submitCreate() : submitEnter())}
          >
            {busy ? <Loader2 size={16} className="animate-spin" /> : null}
            {mode === 'create' ? 'Crear código' : 'Entrar'}
          </Button>

          <p className="mt-4 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
            <ShieldCheck size={13} className="mt-0.5 shrink-0 text-mint/70" />
            {mode === 'create'
              ? 'Guardalo en un lugar seguro. Nadie puede recuperarlo: si lo perdés, se pierde el acceso a los datos.'
              : 'El código queda guardado solo en este dispositivo. En otro equipo tenés que escribirlo de nuevo.'}
          </p>
        </>
      )}
    </div>
  )
}
