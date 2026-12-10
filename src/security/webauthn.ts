import { BIOMETRIC_KEY } from '../data/config'

interface CredentialRecord {
  id: string
}

const toBase64 = (buffer: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buffer)))

const fromBase64 = (value: string) =>
  Uint8Array.from(atob(value), (char) => char.charCodeAt(0))

export function webauthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator.credentials !== 'undefined'
  )
}

export async function platformAuthenticatorAvailable(): Promise<boolean> {
  if (!webauthnSupported()) return false
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
  } catch {
    return false
  }
}

export function biometricRecord(): CredentialRecord | null {
  try {
    const raw = localStorage.getItem(BIOMETRIC_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CredentialRecord
    return parsed?.id ? parsed : null
  } catch {
    return null
  }
}

export function hasBiometric(): boolean {
  return Boolean(biometricRecord())
}

export function clearBiometric(): void {
  localStorage.removeItem(BIOMETRIC_KEY)
}

/** Registra la huella/Face ID de este dispositivo (no se sincroniza). */
export async function enableBiometric(): Promise<void> {
  if (!webauthnSupported()) throw new Error('Este navegador no soporta huella o Face ID')
  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'Ualá · Mi plata', id: location.hostname },
      user: {
        id: crypto.getRandomValues(new Uint8Array(16)),
        name: 'uala',
        displayName: 'Ualá · Mi plata',
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      attestation: 'none',
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null

  if (!credential) throw new Error('No se pudo activar la huella')
  localStorage.setItem(BIOMETRIC_KEY, JSON.stringify({ id: toBase64(credential.rawId) }))
}

/** Pide huella/Face ID y devuelve true si la persona se verificó en el dispositivo. */
export async function verifyBiometric(): Promise<boolean> {
  const record = biometricRecord()
  if (!record) return false
  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rpId: location.hostname,
        allowCredentials: [{ type: 'public-key', id: fromBase64(record.id) }],
        userVerification: 'required',
        timeout: 60_000,
      },
    })
    return Boolean(assertion)
  } catch {
    return false
  }
}
