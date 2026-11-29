import { useCallback, useEffect, useRef, useState } from 'react'
import { isProgressEntries, type ProgressCategory, type ProgressEntries } from '../shared/progressBackup'
import { clearProgressCategories, readProgressEntries, replaceProgressEntries } from './progressStorage'
import { readArenaReload, saveArenaReload } from './arenaMatchProgress'

type Backup = { revision: number; savedAt: number | null; entries: ProgressEntries }
type BackupInfo = Pick<Backup, 'revision' | 'savedAt'>
const changeKey = 'pixel-repair-lab:progress-replaced'
const receiptKey = 'pixel-repair-lab:progress-notice'
let pendingChange: string | undefined

// An old arena must not put its checkpoint back during pagehide after a restore.
export function readProgressGeneration() {
  if (pendingChange) return pendingChange
  try { return localStorage.getItem(changeKey) ?? '' } catch { return '' }
}

export function matchWasReplaced(generation: string, levelId: string) {
  const current = readProgressGeneration()
  if (current === generation) return false
  const scope = current.split('/')[1]
  return scope === '*' || scope === levelId
}

function refreshGame(receipt: 'restored' | 'cleared', matchesChanged: boolean, levelId?: string) {
  const id = globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
  const matchScope = matchesChanged ? levelId ?? '*' : ''
  pendingChange = id + '/' + matchScope
  try { localStorage.setItem(changeKey, pendingChange) } catch { /* This tab still reloads. */ }
  try { sessionStorage.setItem(receiptKey, receipt) } catch { /* The progress was applied. */ }
  if (/^#(?:prepare|review-challenge)\//.test(location.hash)) history.replaceState(history.state, '', location.pathname + location.search)
  location.reload()
}

class AccountError extends Error {}

async function accountRequest<T>(route: string, method = 'GET', body?: unknown, user?: string) {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (user) headers['X-Progress-User'] = encodeURIComponent(user)
  const response = await fetch('/api/account/' + route, {
    method, headers, credentials: 'same-origin', cache: 'no-store',
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await response.json()
  if (response.status === 404 && data?.error === 'unknown-route') throw new AccountError('restart-service')
  if (!response.ok) throw new AccountError(typeof data?.error === 'string' ? data.error : 'unavailable')
  return data as T
}

function localEntries() {
  try { return readProgressEntries() } catch { throw new AccountError('local-storage') }
}

export function useProgressAccount() {
  const [user, setUser] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [backup, setBackup] = useState<BackupInfo | null>(null)
  const [hasLocal, setHasLocal] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(() => {
    try { return sessionStorage.getItem(receiptKey) } catch { return null }
  })
  const pending = useRef(false)

  const run = useCallback(async (work: () => Promise<void>, clearNotice = true) => {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError(null)
    if (clearNotice) setNotice(null)
    try { await work() } catch (err) {
      const code = err instanceof AccountError ? err.message : 'unavailable'
      if (code === 'conflict') setConflict(true)
      if (code === 'account-changed' || code === 'unauthorized') {
        setUser(null)
        setBackup(null)
        setReady(false)
      }
      setError(code)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }, [])

  const readAccount = useCallback(async (name: string | null) => {
    setReady(false)
    setUser(name)
    setBackup(null)
    if (name) {
      const { revision, savedAt } = await accountRequest<BackupInfo>('progress-info', 'GET', undefined, name)
      setBackup({ revision, savedAt })
    }
    setConflict(false)
    setReady(true)
    setHasLocal(Object.values(localEntries()).some(value => value !== '[]' && value !== '{}' && value !== ''))
  }, [])

  const refresh = useCallback(() => run(async () => {
    setReady(false)
    const session = await accountRequest<{ user: string | null }>('session')
    await readAccount(session.user)
  }, false), [readAccount, run])

  useEffect(() => {
    void refresh()
    try { sessionStorage.removeItem(receiptKey) } catch { /* Optional receipt. */ }
    const changed = (event: StorageEvent) => {
      if (event.key !== changeKey || !event.newValue) return
      const matchScope = event.newValue.split('/')[1]
      if (matchScope === '*' || matchScope === readArenaReload()?.levelId) saveArenaReload()
      location.reload()
    }
    window.addEventListener('storage', changed)
    return () => window.removeEventListener('storage', changed)
  }, [refresh])

  function authenticate(route: 'login' | 'register', username: string, password: string) {
    return run(async () => {
      const session = await accountRequest<{ user: string }>(route, 'POST', { username, password })
      await readAccount(session.user)
    })
  }

  function save() {
    return run(async () => {
      if (!user || !backup) throw new AccountError('unauthorized')
      const entries = localEntries()
      const { revision, savedAt } = await accountRequest<Backup>('progress', 'PUT', { entries, revision: backup.revision }, user)
      setBackup({ revision, savedAt })
      setConflict(false)
      setNotice('saved')
    })
  }

  function restore() {
    return run(async () => {
      if (!user || !backup) throw new AccountError('unauthorized')
      const snapshot = await accountRequest<Backup>('progress', 'GET', undefined, user)
      if (snapshot.revision !== backup.revision) throw new AccountError('conflict')
      if (snapshot.savedAt === null) throw new AccountError('no-backup')
      if (!isProgressEntries(snapshot.entries)) throw new AccountError('invalid-input')
      try { replaceProgressEntries(snapshot.entries) } catch { throw new AccountError('local-storage') }
      refreshGame('restored', true)
    })
  }

  function clear(categories: readonly ProgressCategory[], levelId?: string) {
    return run(async () => {
      if (!ready || !categories.length) throw new AccountError('invalid-input')
      if (user) {
        if (!backup) throw new AccountError('unavailable')
        const { revision, savedAt } = await accountRequest<Backup>('progress', 'DELETE', { categories, levelId, revision: backup.revision }, user)
        setBackup({ revision, savedAt })
      }
      try { clearProgressCategories(categories, levelId) } catch { throw new AccountError(user ? 'cleared-server-only' : 'local-storage') }
      refreshGame('cleared', categories.includes('matches'), levelId)
    })
  }

  function logout() {
    return run(async () => {
      if (!user) throw new AccountError('unauthorized')
      await accountRequest('logout', 'POST', {}, user)
      await readAccount(null)
      setNotice('logged-out')
    })
  }

  function report(category: ProgressCategory, message: string) {
    return run(async () => {
      if (!user) throw new AccountError('unauthorized')
      const { id } = await accountRequest<{ id: string }>('reports', 'POST', { category, message }, user)
      setNotice('reported:' + id)
    })
  }

  return { user, ready, busy, error, notice, savedAt: backup?.savedAt ?? null, hasBackup: backup?.savedAt != null,
    hasLocal, conflict, save, restore, clear, report, refresh, logout,
    register: (username: string, password: string) => authenticate('register', username, password),
    login: (username: string, password: string) => authenticate('login', username, password) }
}
