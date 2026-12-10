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

export const CACHE_KEY = 'uala.cache.v1'
export const OUTBOX_KEY = 'uala.outbox.v1'
export const PIN_KEY = 'uala.pin.v1'
export const ACCESS_KEY = 'uala.access.v1'
export const BIOMETRIC_KEY = 'uala.biometric.v1'
