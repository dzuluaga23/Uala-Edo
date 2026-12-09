import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Account, Movement, Settings, Snapshot } from '../domain/types'
import { DEFAULT_SETTINGS } from '../domain/engine'
import { todayISO } from '../domain/date'
import { fetchAll, fetchSince, pushAccount, pushMovement, pushSettings, type Pull } from './api'
import { CACHE_KEY, OUTBOX_KEY } from './config'

type Status = 'loading' | 'ready' | 'offline'

type OutboxItem =
  | { kind: 'movement'; row: Movement }
  | { kind: 'account'; row: Account }
  | { kind: 'settings'; data: Settings }

interface Ctx {
  snapshot: Snapshot
  status: Status
  syncing: boolean
  lastSyncedAt: string | null
  error: string | null
  refresh: () => Promise<void>
  addMovement: (input: Omit<Movement, 'id' | 'rev' | 'deleted' | 'createdAt'>) => Promise<void>
  editMovement: (id: string, patch: Partial<Movement>) => Promise<void>
  removeMovement: (id: string) => Promise<void>
  saveSettings: (patch: Partial<Settings>) => Promise<void>
  addAccount: (name: string, openingCents: number, openingDate?: string) => Promise<void>
  renameAccount: (id: string, name: string) => Promise<void>
  archiveAccount: (id: string) => Promise<void>
  adjustBalance: (accountId: string, targetCents: number, currentCents: number) => Promise<void>
  replaceData: (data: { settings?: Settings; accounts: Account[]; movements: Movement[] }) => Promise<void>
  resetData: (name: string, openingCents: number) => Promise<void>
}

const AppContext = createContext<Ctx | null>(null)

const emptySnapshot: Snapshot = {
  settings: DEFAULT_SETTINGS,
  accounts: [],
  movements: [],
  lastRev: 0,
  savedAt: new Date(0).toISOString(),
}

function readCache(): Snapshot | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Snapshot
    if (!parsed || typeof parsed !== 'object' || !parsed.settings) return null
    return {
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      accounts: parsed.accounts ?? [],
      movements: parsed.movements ?? [],
      lastRev: parsed.lastRev ?? 0,
      savedAt: parsed.savedAt ?? new Date().toISOString(),
    }
  } catch {
    return null
  }
}

function readOutbox(): OutboxItem[] {
  try {
    const raw = localStorage.getItem(OUTBOX_KEY)
    if (!raw) return []
    const items = JSON.parse(raw) as OutboxItem[]
    return Array.isArray(items) ? items : []
  } catch {
    return []
  }
}

function mergeById<T extends { id: string; rev: number }>(local: T[], incoming: T[]): T[] {
  if (!incoming.length) return local
  const map = new Map(local.map((row) => [row.id, row]))
  for (const row of incoming) {
    const current = map.get(row.id)
    if (!current || (row.rev ?? 0) >= (current.rev ?? 0)) map.set(row.id, row)
  }
  return [...map.values()]
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshotState] = useState<Snapshot>(() => readCache() ?? emptySnapshot)
  const [status, setStatus] = useState<Status>('loading')
  const [syncing, setSyncing] = useState(false)
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const snapRef = useRef(snapshot)
  const outboxRef = useRef<OutboxItem[]>(readOutbox())
  const flushing = useRef(false)

  const commit = useCallback((updater: (current: Snapshot) => Snapshot) => {
    const next = updater(snapRef.current)
    snapRef.current = next
    localStorage.setItem(CACHE_KEY, JSON.stringify(next))
    setSnapshotState(next)
  }, [])

  const saveOutbox = useCallback(() => {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(outboxRef.current))
  }, [])

  const enqueue = useCallback(
    (item: OutboxItem) => {
      const key = item.kind === 'settings' ? 'settings' : `${item.kind}:${item.row.id}`
      outboxRef.current = outboxRef.current.filter((existing) => {
        const existingKey = existing.kind === 'settings' ? 'settings' : `${existing.kind}:${existing.row.id}`
        return existingKey !== key
      })
      outboxRef.current.push(item)
      saveOutbox()
    },
    [saveOutbox],
  )

  const applyPull = useCallback(
    (pull: Pull, full = false) => {
      commit((current) => ({
        settings: pull.settings ?? current.settings,
        accounts: full ? mergeById(current.accounts, pull.accounts) : mergeById(current.accounts, pull.accounts),
        movements: mergeById(current.movements, pull.movements),
        lastRev: Math.max(current.lastRev, pull.lastRev),
        savedAt: new Date().toISOString(),
      }))
    },
    [commit],
  )

  const flush = useCallback(async () => {
    if (flushing.current) return
    if (!outboxRef.current.length) return
    flushing.current = true
    setSyncing(true)
    try {
      while (outboxRef.current.length) {
        const item = outboxRef.current[0]
        if (item.kind === 'movement') {
          const saved = await pushMovement(item.row)
          commit((current) => ({
            ...current,
            movements: mergeById(current.movements, [saved]),
            lastRev: Math.max(current.lastRev, saved.rev),
          }))
        } else if (item.kind === 'account') {
          const saved = await pushAccount(item.row)
          commit((current) => ({
            ...current,
            accounts: mergeById(current.accounts, [saved]),
            lastRev: Math.max(current.lastRev, saved.rev),
          }))
        } else {
          await pushSettings(item.data)
        }
        outboxRef.current = outboxRef.current.slice(1)
        saveOutbox()
      }
      setStatus('ready')
      setError(null)
      setLastSyncedAt(new Date().toISOString())
    } catch (err) {
      setStatus('offline')
      setError(err instanceof Error ? err.message : 'Sin conexión')
    } finally {
      flushing.current = false
      setSyncing(false)
    }
  }, [commit, saveOutbox])

  const refresh = useCallback(async () => {
    setSyncing(true)
    try {
      await flush()
      const pull = snapRef.current.lastRev
        ? await fetchSince(snapRef.current.lastRev)
        : await fetchAll()
      applyPull(pull, true)
      setStatus('ready')
      setError(null)
      setLastSyncedAt(new Date().toISOString())
    } catch (err) {
      setStatus((current) => (current === 'loading' ? 'offline' : current))
      setError(err instanceof Error ? err.message : 'Sin conexión')
    } finally {
      setSyncing(false)
    }
  }, [applyPull, flush])

  const pushRow = useCallback(
    async (item: OutboxItem) => {
      enqueue(item)
      await flush()
    },
    [enqueue, flush],
  )

  useEffect(() => {
    let cancelled = false
    const boot = async () => {
      setStatus('loading')
      try {
        await flush()
        const pull = await fetchAll()
        if (cancelled) return
        applyPull(pull, true)
        setStatus('ready')
        setLastSyncedAt(new Date().toISOString())
      } catch (err) {
        if (cancelled) return
        setStatus('offline')
        setError(err instanceof Error ? err.message : 'Sin conexión')
      }
    }
    void boot()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) void refresh()
    }
    const interval = window.setInterval(tick, 10000)
    const onOnline = () => void refresh()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    const onFocus = () => void refresh()
    window.addEventListener('online', onOnline)
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refresh])

  const addMovement = useCallback<Ctx['addMovement']>(
    async (input) => {
      const movement: Movement = {
        ...input,
        id: crypto.randomUUID(),
        rev: 0,
        deleted: false,
        createdAt: new Date().toISOString(),
      }
      commit((current) => ({ ...current, movements: [...current.movements, movement] }))
      await pushRow({ kind: 'movement', row: movement })
    },
    [commit, pushRow],
  )

  const editMovement = useCallback<Ctx['editMovement']>(
    async (id, patch) => {
      const current = snapRef.current.movements.find((row) => row.id === id)
      if (!current) return
      const updated: Movement = { ...current, ...patch, id }
      commit((state) => ({
        ...state,
        movements: state.movements.map((row) => (row.id === id ? updated : row)),
      }))
      await pushRow({ kind: 'movement', row: updated })
    },
    [commit, pushRow],
  )

  const removeMovement = useCallback<Ctx['removeMovement']>(
    async (id) => {
      const current = snapRef.current.movements.find((row) => row.id === id)
      if (!current) return
      const updated: Movement = { ...current, deleted: true }
      commit((state) => ({
        ...state,
        movements: state.movements.map((row) => (row.id === id ? updated : row)),
      }))
      await pushRow({ kind: 'movement', row: updated })
    },
    [commit, pushRow],
  )

  const saveSettings = useCallback<Ctx['saveSettings']>(
    async (patch) => {
      const data: Settings = { ...snapRef.current.settings, ...patch }
      commit((state) => ({ ...state, settings: data }))
      await pushRow({ kind: 'settings', data })
    },
    [commit, pushRow],
  )

  const addAccount = useCallback<Ctx['addAccount']>(
    async (name, openingCents, openingDate = todayISO()) => {
      const account: Account = {
        id: crypto.randomUUID(),
        name: name.trim() || 'Otra persona',
        position: snapRef.current.accounts.length,
        openingDate,
        openingCents: Math.round(openingCents),
        archived: false,
        rev: 0,
      }
      commit((state) => ({ ...state, accounts: [...state.accounts, account] }))
      await pushRow({ kind: 'account', row: account })
    },
    [commit, pushRow],
  )

  const renameAccount = useCallback<Ctx['renameAccount']>(
    async (id, name) => {
      const current = snapRef.current.accounts.find((row) => row.id === id)
      if (!current) return
      const updated = { ...current, name: name.trim() || current.name }
      commit((state) => ({
        ...state,
        accounts: state.accounts.map((row) => (row.id === id ? updated : row)),
      }))
      await pushRow({ kind: 'account', row: updated })
    },
    [commit, pushRow],
  )

  const archiveAccount = useCallback<Ctx['archiveAccount']>(
    async (id) => {
      const current = snapRef.current.accounts.find((row) => row.id === id)
      if (!current) return
      const updated = { ...current, archived: true }
      commit((state) => ({
        ...state,
        accounts: state.accounts.map((row) => (row.id === id ? updated : row)),
      }))
      await pushRow({ kind: 'account', row: updated })
    },
    [commit, pushRow],
  )

  const adjustBalance = useCallback<Ctx['adjustBalance']>(
    async (accountId, targetCents, currentCents) => {
      const delta = Math.round(targetCents - currentCents)
      if (Math.abs(delta) < 100) return
      await addMovement({
        accountId,
        date: todayISO(),
        kind: delta > 0 ? 'in' : 'out',
        amountCents: Math.abs(delta),
        note: 'Ajuste de saldo',
      })
    },
    [addMovement],
  )

  const replaceData = useCallback<Ctx['replaceData']>(
    async (data) => {
      const accounts = data.accounts.map((account, index) => ({
        ...account,
        position: account.position ?? index,
        archived: account.archived ?? false,
      }))
      commit((state) => ({
        settings: data.settings ?? state.settings,
        accounts,
        movements: data.movements,
        lastRev: state.lastRev,
        savedAt: new Date().toISOString(),
      }))
      for (const account of accounts) {
        await pushRow({ kind: 'account', row: { ...account, rev: 0 } })
      }
      for (const movement of data.movements) {
        await pushRow({ kind: 'movement', row: { ...movement, rev: 0 } })
      }
      if (data.settings) await pushRow({ kind: 'settings', data: data.settings })
      await refresh()
    },
    [commit, pushRow, refresh],
  )

  const resetData = useCallback<Ctx['resetData']>(
    async (name, openingCents) => {
      const now = new Date().toISOString()
      const softDeleted = snapRef.current.movements.map((movement) => ({
        ...movement,
        deleted: true,
      }))
      const archived = snapRef.current.accounts.map((account) => ({ ...account, archived: true }))
      const account: Account = {
        id: crypto.randomUUID(),
        name: name.trim() || 'Mi dinero',
        position: snapRef.current.accounts.length,
        openingDate: todayISO(),
        openingCents: Math.round(openingCents),
        archived: false,
        rev: 0,
      }
      commit((state) => ({
        ...state,
        accounts: [...archived, account],
        movements: softDeleted,
        settings: { ...state.settings, cardSpendSeed: null },
        savedAt: now,
      }))
      for (const row of archived) await pushRow({ kind: 'account', row })
      for (const row of softDeleted) await pushRow({ kind: 'movement', row })
      await pushRow({ kind: 'account', row: account })
      await pushRow({ kind: 'settings', data: { ...snapRef.current.settings, cardSpendSeed: null } })
      await refresh()
    },
    [commit, pushRow, refresh],
  )

  const value = useMemo<Ctx>(
    () => ({
      snapshot,
      status,
      syncing,
      lastSyncedAt,
      error,
      refresh,
      addMovement,
      editMovement,
      removeMovement,
      saveSettings,
      addAccount,
      renameAccount,
      archiveAccount,
      adjustBalance,
      replaceData,
      resetData,
    }),
    [
      snapshot,
      status,
      syncing,
      lastSyncedAt,
      error,
      refresh,
      addMovement,
      editMovement,
      removeMovement,
      saveSettings,
      addAccount,
      renameAccount,
      archiveAccount,
      adjustBalance,
      replaceData,
      resetData,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): Ctx {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp debe usarse dentro de AppProvider')
  return ctx
}
