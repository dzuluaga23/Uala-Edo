import { API_URL, AUTH_URL } from './config'
import type { Account, Movement, Settings } from '../domain/types'

interface RawAccount {
  id: string
  name: string
  position: number
  opening_date: string
  opening_cents: number
  archived: boolean
  rev: number
}

interface RawMovement {
  id: string
  account_id: string
  date: string
  kind: Movement['kind']
  amount_cents: number
  note: string | null
  deleted: boolean
  created_at: string
  rev: number
}

interface RawSettings {
  id: number
  data: Settings
  rev: number
}

export interface Pull {
  settings: Settings | null
  accounts: Account[]
  movements: Movement[]
  lastRev: number
}

let token: { value: string; exp: number } | null = null

function decodeExp(jwt: string): number {
  try {
    const payload = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const json = JSON.parse(atob(payload.padEnd(payload.length + ((4 - (payload.length % 4)) % 4), '=')))
    return typeof json.exp === 'number' ? json.exp : Math.floor(Date.now() / 1000) + 3000
  } catch {
    return Math.floor(Date.now() / 1000) + 3000
  }
}

export async function getToken(force = false): Promise<string> {
  if (!force && token && token.exp > Math.floor(Date.now() / 1000) + 90) return token.value
  const response = await fetch(`${AUTH_URL}/token/anonymous`, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`No se pudo iniciar la sesión (${response.status})`)
  const body = (await response.json()) as { token: string }
  token = { value: body.token, exp: decodeExp(body.token) }
  return token.value
}

const toAccount = (row: RawAccount): Account => ({
  id: row.id,
  name: row.name,
  position: row.position,
  openingDate: row.opening_date,
  openingCents: Number(row.opening_cents),
  archived: row.archived,
  rev: row.rev,
})

const toMovement = (row: RawMovement): Movement => ({
  id: row.id,
  accountId: row.account_id,
  date: row.date,
  kind: row.kind,
  amountCents: Number(row.amount_cents),
  note: row.note,
  deleted: row.deleted,
  createdAt: row.created_at,
  rev: row.rev,
})

const fromAccount = (account: Account) => ({
  id: account.id,
  name: account.name,
  position: account.position,
  opening_date: account.openingDate,
  opening_cents: Math.round(account.openingCents),
  archived: account.archived,
})

const fromMovement = (movement: Movement) => ({
  id: movement.id,
  account_id: movement.accountId,
  date: movement.date,
  kind: movement.kind,
  amount_cents: Math.round(movement.amountCents),
  note: movement.note ?? null,
  deleted: movement.deleted,
})

let accessKey: string | null = null

/** Se define al desbloquear con el código de acceso. */
export function setAccessKey(key: string | null): void {
  accessKey = key
}

async function request(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const current = await getToken()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)
  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${current}`,
        ...(accessKey ? { 'x-uala-code': accessKey } : {}),
        ...(init.headers as Record<string, string> | undefined),
      },
    })
    if (response.status === 401 && retry) {
      await getToken(true)
      return request(path, init, false)
    }
    return response
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Pregunta al servidor si una clave da acceso.
 * Devuelve false cuando el código es incorrecto (el servidor responde vacío, no error).
 */
export async function probeAccess(key: string | null): Promise<boolean> {
  const current = await getToken()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)
  try {
    const response = await fetch(`${API_URL}/settings?select=id`, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${current}`,
        ...(key ? { 'x-uala-code': key } : {}),
      },
    })
    if (!response.ok) throw new Error(`No se pudo verificar el código (${response.status})`)
    const rows = (await response.json()) as unknown
    return Array.isArray(rows) && rows.length > 0
  } finally {
    clearTimeout(timer)
  }
}

/** Cambia el código de acceso en la nube. Requiere haber enviado el código actual. */
export async function changeAccessCode(nextKey: string): Promise<void> {
  const response = await request('/rpc/set_access_code', {
    method: 'POST',
    body: JSON.stringify({ new_key: nextKey }),
  })
  await ensureOk(response)
}

async function ensureOk(response: Response): Promise<unknown> {
  if (response.ok) {
    const text = await response.text()
    return text ? JSON.parse(text) : null
  }
  let detail = `Error ${response.status}`
  try {
    const body = (await response.json()) as { message?: string }
    if (body.message) detail = body.message
  } catch {
    /* ignore */
  }
  throw new Error(detail)
}

export async function fetchAll(): Promise<Pull> {
  const [settingsRes, accountsRes, movementsRes] = await Promise.all([
    request('/settings?select=*'),
    request('/accounts?select=*&order=position.asc'),
    request('/movements?select=*&order=rev.asc'),
  ])
  const settingsRows = (await ensureOk(settingsRes)) as RawSettings[] | null
  const accountRows = (await ensureOk(accountsRes)) as RawAccount[] | null
  const movementRows = (await ensureOk(movementsRes)) as RawMovement[] | null

  if (!settingsRows?.length) {
    throw new Error('Sin acceso: el código de este dispositivo ya no es válido')
  }

  const accounts = (accountRows ?? []).map(toAccount)
  const movements = (movementRows ?? []).map(toMovement)
  const lastRev = Math.max(
    ...(accountRows ?? []).map((row) => row.rev),
    ...(movementRows ?? []).map((row) => row.rev),
    ...(settingsRows ?? []).map((row) => row.rev),
    0,
  )

  return { settings: settingsRows?.[0]?.data ?? null, accounts, movements, lastRev }
}

export async function fetchSince(rev: number): Promise<Pull> {
  const filter = `rev=gt.${rev}`
  const [settingsRes, accountsRes, movementsRes] = await Promise.all([
    request(`/settings?select=*&${filter}`),
    request(`/accounts?select=*&${filter}`),
    request(`/movements?select=*&${filter}`),
  ])
  const settingsRows = (await ensureOk(settingsRes)) as RawSettings[] | null
  const accountRows = (await ensureOk(accountsRes)) as RawAccount[] | null
  const movementRows = (await ensureOk(movementsRes)) as RawMovement[] | null

  const accounts = (accountRows ?? []).map(toAccount)
  const movements = (movementRows ?? []).map(toMovement)
  const lastRev = Math.max(
    ...(accountRows ?? []).map((row) => row.rev),
    ...(movementRows ?? []).map((row) => row.rev),
    ...(settingsRows ?? []).map((row) => row.rev),
    0,
  )

  return {
    settings: settingsRows?.length ? settingsRows[settingsRows.length - 1].data : null,
    accounts,
    movements,
    lastRev,
  }
}

const PREFER = 'resolution=merge-duplicates,return=representation'

export async function pushMovement(movement: Movement): Promise<Movement> {
  const response = await request('/movements?on_conflict=id&select=*', {
    method: 'POST',
    headers: { Prefer: PREFER },
    body: JSON.stringify([fromMovement(movement)]),
  })
  const rows = (await ensureOk(response)) as RawMovement[]
  return rows?.[0] ? toMovement(rows[0]) : movement
}

export async function pushAccount(account: Account): Promise<Account> {
  const response = await request('/accounts?on_conflict=id&select=*', {
    method: 'POST',
    headers: { Prefer: PREFER },
    body: JSON.stringify([fromAccount(account)]),
  })
  const rows = (await ensureOk(response)) as RawAccount[]
  return rows?.[0] ? toAccount(rows[0]) : account
}

export async function pushSettings(settings: Settings): Promise<void> {
  const response = await request('/settings?id=eq.1', {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ data: settings }),
  })
  await ensureOk(response)
}
