const env = import.meta.env as Record<string, string | undefined>

export const API_URL =
  env.VITE_API_URL ??
  'https://ep-mute-bar-b6qe1pnn.apirest.c-2.sa-east-1.aws.neon.tech/neondb/rest/v1'

export const AUTH_URL =
  env.VITE_AUTH_URL ??
  'https://ep-mute-bar-b6qe1pnn.neonauth.c-2.sa-east-1.aws.neon.tech/neondb/auth'

export const APP_KEY = env.VITE_APP_KEY ?? 'uala-k7m2q9x4r8t1v6b3'

export const CACHE_KEY = 'uala.cache.v1'
export const OUTBOX_KEY = 'uala.outbox.v1'
export const PIN_KEY = 'uala.pin.v1'
