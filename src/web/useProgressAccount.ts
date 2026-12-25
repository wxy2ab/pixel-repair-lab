import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { isProgressEntries, type ProgressCategory, type ProgressEntries } from '../shared/progressBackup'
import { clearProgressCategories, readProgressEntries, replaceProgressEntries, type ClearCategory } from './progressStorage'
import { acceptOtherGameClear, changeKey, markProgressReplaced, miniGameClearEvent, miniGameWasCleared, pendingChange } from './progressGeneration'
import type { MiniGameScope, MiniGameTarget } from './miniGameProgress'
import { readArenaReload, saveArenaReload } from './arenaMatchProgress'
import { autoSaveKey, autoSettings, sameProgress, storeAutoSettings, watchAutoSave } from './progressAutoSave'

type Backup = { revision: number; savedAt: number | null; entries: ProgressEntries }
type BackupInfo = Pick<Backup, 'revision' | 'savedAt'>
const receiptKey = 'pixel-repair-lab:progress-notice'

function activeMiniGame() {
  return /^#minigames\/([\w-]+)/.exec(location.hash)?.[1]
}

function reloadProgress(receipt?: 'restored' | 'cleared') {
  if (receipt) {
    try { sessionStorage.setItem(receiptKey, receipt) } catch { /* The progress was applied. */ }
    if (/^#(?:prepare|review-challenge)\//.test(location.hash)) history.replaceState(history.state, '', location.pathname + location.search)
  }
  // Reopening a game immediately recreates its last-played and resume keys.
  const game = activeMiniGame()
  if (game && miniGameWasCleared(game)) history.replaceState(history.state, '', '#minigames')
  location.reload()
}

class AccountError extends Error {}

async function accountRequest<T>(route: string, method = 'GET', body?: unknown, user?: string, background = false) {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (user) headers['X-Progress-User'] = encodeURIComponent(user)
  const payload = body === undefined ? undefined : JSON.stringify(body)
  const response = await fetch('/api/account/' + route, {
    method, headers, credentials: 'same-origin', cache: 'no-store',
    body: payload,
    keepalive: background && document.hidden && !!payload && new Blob([payload]).size < 60_000,
  })
  const data = await response.json()
  if (response.status === 404 && data?.error === 'unknown-route') throw new AccountError('restart-service')
  if (!response.ok) throw new AccountError(typeof data?.error === 'string' ? data.error : 'unavailable')
  return data as T
}

function localEntries() {
  try { return readProgressEntries() } catch { throw new AccountError('local-storage') }
}

function hasProgress(entries: ProgressEntries) {
  return Object.values(entries).some(value => value !== '[]' && value !== '{}' && value !== '')
}

export function useProgressAccount() {
  const [user, setUser] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [backup, setBackupInfo] = useState<BackupInfo | null>(null)
  const latestBackup = useRef<BackupInfo | null>(null)
  const [hasLocal, setHasLocal] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [autoSave, setAutoEnabled] = useState(false)
  const [autoSaveNotice, setAutoNotice] = useState<{ kind: 'saved' | 'error'; id: number } | null>(null)
  const lastAutoError = useRef<string | null>(null)
  const [notice, setNotice] = useState<string | null>(() => {
    try { return sessionStorage.getItem(receiptKey) } catch { return null }
  })
  const pending = useRef(false)
  const background = useRef<Promise<'done' | 'retry'> | undefined>(undefined)

  const setBackup = useCallback((info: BackupInfo | null) => {
    latestBackup.current = info
    setBackupInfo(info)
  }, [])

  const handleError = useCallback((err: unknown) => {
    const code = err instanceof AccountError ? err.message : 'unavailable'
    if (code === 'conflict') setConflict(true)
    if (code === 'account-changed' || code === 'unauthorized') {
      setUser(null)
      setBackup(null)
      setReady(false)
      setAutoEnabled(false)
    }
    setError(code)
    return code
  }, [setBackup])

  const run = useCallback(async (work: () => Promise<void>, clearNotice = true) => {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    try {
      if (background.current) await background.current
      setError(null)
      if (clearNotice) setNotice(null)
      await work()
    } catch (err) {
      handleError(err)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }, [handleError])

  const readAccount = useCallback(async (name: string | null, newLogin = false) => {
    setReady(false)
    setUser(name)
    setBackup(null)
    if (name) {
      const { revision, savedAt } = await accountRequest<BackupInfo>('progress-info', 'GET', undefined, name)
      setBackup({ revision, savedAt })
      const settings = autoSettings(name)
      // The local game is shared with guests. Do not upload their previous session on sign-in.
      if (newLogin && settings?.dirty) storeAutoSettings(name, { ...settings, dirty: false })
      setAutoEnabled(!!settings)
    } else setAutoEnabled(false)
    setConflict(false)
    setReady(true)
    setHasLocal(hasProgress(localEntries()))
  }, [setBackup])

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
      if (acceptOtherGameClear(event.newValue, activeMiniGame())) return
      const matchScope = event.newValue.split('/')[1]
      if (matchScope === '*' || matchScope === readArenaReload()?.levelId) saveArenaReload()
      reloadProgress()
    }
    window.addEventListener('storage', changed)
    return () => window.removeEventListener('storage', changed)
  }, [refresh])

  function authenticate(route: 'login' | 'register', username: string, password: string) {
    return run(async () => {
      const session = await accountRequest<{ user: string }>(route, 'POST', { username, password })
      await readAccount(session.user, true)
    })
  }

  function acknowledge(owner: string, revision: number, uploaded?: ProgressEntries) {
    // Reads the current opt-in, as another tab can turn it off during the request.
    const settings = autoSettings(owner)
    if (settings && settings.revision <= revision) {
      const dirty = uploaded !== undefined && !sameProgress(uploaded, localEntries())
      storeAutoSettings(owner, { revision, dirty })
    }
  }

  async function upload(owner: string, revision: number, entries: ProgressEntries, automatic = false) {
    let saved: Backup
    try { saved = await accountRequest<Backup>('progress', 'PUT', { entries, revision }, owner, automatic) }
    catch (err) {
      if (!automatic || !(err instanceof AccountError) || err.message !== 'conflict') throw err
      // The previous reply may have been lost, or another tab may have saved the same snapshot.
      saved = await accountRequest<Backup>('progress', 'GET', undefined, owner)
      if (!sameProgress(entries, saved.entries)) throw err
    }
    setBackup({ revision: saved.revision, savedAt: saved.savedAt })
    acknowledge(owner, saved.revision, entries)
    setConflict(false)
  }

  function autoFailure(code: string) {
    if (lastAutoError.current !== code) setAutoNotice(previous => ({ kind: 'error', id: (previous?.id ?? 0) + 1 }))
    lastAutoError.current = code
  }

  function setAutoSave(enabled: boolean) {
    if (!user || !ready || !backup || (enabled && conflict)) return
    try {
      const includeCurrent = enabled && hasProgress(localEntries())
      storeAutoSettings(user, enabled ? { revision: backup.revision, dirty: includeCurrent } : null)
      setAutoEnabled(enabled)
      setAutoNotice(null)
      lastAutoError.current = null
    } catch { setError('local-storage') }
  }

  async function savePending(owner: string): Promise<'done' | 'retry'> {
    try {
      const settings = autoSettings(owner)
      if (!settings?.dirty) return 'done'
      const entries = localEntries()
      const populated = hasProgress(entries)
      setHasLocal(populated)
      if (!populated) { storeAutoSettings(owner, { ...settings, dirty: false }); return 'done' }
      await upload(owner, settings.revision, entries, true)
      if (lastAutoError.current) setError(null)
      lastAutoError.current = null
      if (autoSettings(owner)) setAutoNotice(previous => ({ kind: 'saved', id: (previous?.id ?? 0) + 1 }))
    } catch (err) {
      const code = handleError(err)
      autoFailure(code)
      if (code === 'conflict') {
        storeAutoSettings(owner, null)
        setAutoEnabled(false)
      } else if (code === 'unavailable' || code === 'restart-service' || code === 'internal') return 'retry'
    }
    return 'done'
  }

  const flushAutoSave = useEffectEvent(async (owner: string): Promise<'done' | 'busy' | 'retry'> => {
    if (owner !== user || !autoSave || pendingChange) return 'done'
    if (pending.current || background.current || !ready) return 'busy'
    background.current = savePending(owner)
    try { return await background.current } finally { background.current = undefined }
  })

  useEffect(() => {
    if (!user) return
    const syncPreference = (event: StorageEvent) => {
      if (event.key === autoSaveKey(user) || event.key === null) setAutoEnabled(!!autoSettings(user))
    }
    window.addEventListener('storage', syncPreference)
    return () => window.removeEventListener('storage', syncPreference)
  }, [user])

  useEffect(() => {
    if (user && autoSave) return watchAutoSave(user, () => flushAutoSave(user), () => {
      setError('local-storage')
      setAutoEnabled(false)
      autoFailure('local-storage')
    })
  }, [user, autoSave])

  function save() {
    return run(async () => {
      if (!user || !latestBackup.current) throw new AccountError('unauthorized')
      const entries = localEntries()
      await upload(user, latestBackup.current.revision, entries)
      setNotice('saved')
    })
  }

  function restore() {
    return run(async () => {
      if (!user || !latestBackup.current) throw new AccountError('unauthorized')
      const snapshot = await accountRequest<Backup>('progress', 'GET', undefined, user)
      if (snapshot.revision !== latestBackup.current.revision) throw new AccountError('conflict')
      if (snapshot.savedAt === null) throw new AccountError('no-backup')
      if (!isProgressEntries(snapshot.entries)) throw new AccountError('invalid-input')
      try { replaceProgressEntries(snapshot.entries) } catch { throw new AccountError('local-storage') }
      acknowledge(user, snapshot.revision)
      markProgressReplaced('*')
      reloadProgress('restored')
    })
  }

  function clear(categories: readonly ClearCategory[], levelId?: string, games?: MiniGameScope) {
    return run(async () => {
      if (!ready || !categories.length) throw new AccountError('invalid-input')
      const backedUp = categories.filter(category => category !== 'minigames')
      const gameScope = categories.includes('minigames') ? games : undefined
      if (categories.includes('minigames') && (levelId !== undefined || !gameScope?.length)) throw new AccountError('invalid-input')
      // Resolve exact level IDs before changing either the account or the device.
      let target: MiniGameTarget | undefined
      if (gameScope && gameScope !== '*') {
        const { default: campaigns } = await import('virtual:mini-game-levels')
        target = {
          gameIds: new Set(gameScope),
          levelIds: new Set(gameScope.flatMap(id => campaigns[id]?.map(level => level.id) ?? [])),
        }
      }
      let clearedRevision: number | undefined
      if (user && backedUp.length) {
        if (!latestBackup.current) throw new AccountError('unavailable')
        const { revision, savedAt } = await accountRequest<Backup>('progress', 'DELETE', { categories: backedUp, levelId, revision: latestBackup.current.revision }, user)
        setBackup({ revision, savedAt })
        clearedRevision = revision
      }
      try { clearProgressCategories(categories, levelId, target) } catch { throw new AccountError(clearedRevision !== undefined ? 'cleared-server-only' : 'local-storage') }
      if (user && clearedRevision !== undefined) acknowledge(user, clearedRevision)
      const matchScope = categories.includes('matches') ? levelId ?? '*' : ''
      const generation = markProgressReplaced(matchScope, gameScope, !backedUp.length)
      if (acceptOtherGameClear(generation, activeMiniGame())) {
        // Native storage events only update the gallery in other tabs.
        window.dispatchEvent(new Event(miniGameClearEvent))
        setNotice('cleared')
      } else reloadProgress('cleared')
    })
  }

  function logout() {
    return run(async () => {
      if (!user) throw new AccountError('unauthorized')
      if (autoSave) await savePending(user)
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
    hasLocal, conflict, save, restore, clear, report, refresh, logout, autoSave, setAutoSave, autoSaveNotice,
    register: (username: string, password: string) => authenticate('register', username, password),
    login: (username: string, password: string) => authenticate('login', username, password) }
}
