import { PIN_KEY } from '../data/config'

interface PinRecord {
  salt: string
  hash: string
}

const ITERATIONS = 120_000

const toBase64 = (buffer: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buffer)))

const fromBase64 = (value: string) =>
  Uint8Array.from(atob(value), (char) => char.charCodeAt(0))

async function derive(pin: string, salt: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' } as unknown as Pbkdf2Params,
    key,
    256,
  )
  return toBase64(bits)
}

export function getPinRecord(): PinRecord | null {
  try {
    const raw = localStorage.getItem(PIN_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PinRecord
    return parsed?.salt && parsed?.hash ? parsed : null
  } catch {
    return null
  }
}

export function hasPin(): boolean {
  return Boolean(getPinRecord())
}

export async function setPin(pin: string): Promise<void> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const hash = await derive(pin, salt)
  localStorage.setItem(PIN_KEY, JSON.stringify({ salt: toBase64(salt.buffer), hash }))
}

export async function verifyPin(pin: string): Promise<boolean> {
  const record = getPinRecord()
  if (!record) return true
  const hash = await derive(pin, fromBase64(record.salt))
  return hash === record.hash
}

export function clearPin(): void {
  localStorage.removeItem(PIN_KEY)
}
