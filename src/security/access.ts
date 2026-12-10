import { ACCESS_ITERATIONS, ACCESS_KEY, ACCESS_SALT } from '../data/config'

const toBase64 = (buffer: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buffer)))

/**
 * Convierte el código de acceso en una clave de 256 bits.
 * Al servidor solo viaja el resultado, nunca el código.
 */
export async function deriveAccessKey(code: string): Promise<string> {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(code.trim().toLowerCase()),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: new TextEncoder().encode(ACCESS_SALT),
      iterations: ACCESS_ITERATIONS,
      hash: 'SHA-256',
    } as unknown as Pbkdf2Params,
    material,
    256,
  )
  return toBase64(bits)
}

export function storedAccessKey(): string | null {
  try {
    return localStorage.getItem(ACCESS_KEY)
  } catch {
    return null
  }
}

export function rememberAccessKey(key: string): void {
  localStorage.setItem(ACCESS_KEY, key)
}

export function forgetAccessKey(): void {
  localStorage.removeItem(ACCESS_KEY)
}

export function accessCodeProblem(code: string, repeat: string): string | null {
  const clean = code.trim()
  if (clean.length < 6) return 'Usá al menos 6 caracteres'
  if (code !== repeat) return 'Los dos códigos no coinciden'
  return null
}
