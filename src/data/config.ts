const env = import.meta.env as Record<string, string | undefined>

export const API_URL =
  env.VITE_API_URL ??
  'https://ep-mute-bar-b6qe1pnn.apirest.c-2.sa-east-1.aws.neon.tech/neondb/rest/v1'

export const AUTH_URL =
  env.VITE_AUTH_URL ??
  'https://ep-mute-bar-b6qe1pnn.neonauth.c-2.sa-east-1.aws.neon.tech/neondb/auth'

/** Sal fija para derivar el código de acceso. Nunca se envía: solo viaja el resultado. */
export const ACCESS_SALT = 'uala.access.v1'
export const ACCESS_ITERATIONS = 200_000

/**
 * Prefijo para separar los datos locales cuando hay más de una instancia publicada
 * en el mismo dominio (el navegador comparte localStorage por dominio, no por ruta).
 */
const prefix = env.VITE_STORE_PREFIX ?? ''

export const CACHE_KEY = `${prefix}uala.cache.v1`
export const OUTBOX_KEY = `${prefix}uala.outbox.v1`
export const PIN_KEY = `${prefix}uala.pin.v1`
export const ACCESS_KEY = `${prefix}uala.access.v1`
export const BIOMETRIC_KEY = `${prefix}uala.biometric.v1`
