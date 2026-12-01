import type { ProgressEntries } from '../shared/progressBackup'
import { observeProgressWrites } from './progressStorage'

// Keep the last agreed server revision across reloads, even while a device is offline.
type AutoSettings = { revision: number; dirty: boolean }
export const autoSaveKey = (user: string) => 'pixel-repair-lab:auto-save:' + user

export function autoSettings(user: string): AutoSettings | null {
  const raw = localStorage.getItem(autoSaveKey(user))
  if (!raw) return null
  try {
    const value = JSON.parse(raw)
    return value && Number.isSafeInteger(value.revision) && value.revision >= 0 && typeof value.dirty === 'boolean' ? value : null
  } catch { return null }
}

export function storeAutoSettings(user: string, value: AutoSettings | null) {
  if (value) localStorage.setItem(autoSaveKey(user), JSON.stringify(value))
  else localStorage.removeItem(autoSaveKey(user))
}

export function sameProgress(left: ProgressEntries, right: ProgressEntries) {
  const keys = Object.keys(left)
  return keys.length === Object.keys(right).length && keys.every(key => left[key] === right[key])
}

export function watchAutoSave(user: string, flush: () => Promise<'done' | 'busy' | 'retry'>, onStorageError: () => void) {
  let timer: number | undefined
  let firstChange = 0
  let retryAfter = 0
  let active = true

  async function attempt() {
    window.clearTimeout(timer)
    firstChange = 0
    const result = await flush()
    if (!active || result === 'done') return
    if (result === 'retry') retryAfter = Date.now() + 30_000
    schedule()
  }

  function schedule() {
    window.clearTimeout(timer)
    const now = Date.now()
    if (!firstChange) firstChange = now
    // Continuous editing also gets checkpoints, without uploading every keystroke.
    const due = Math.max(retryAfter, Math.min(now + 1000, firstChange + 8000))
    timer = window.setTimeout(attempt, Math.max(0, due - now))
  }

  const unsubscribe = observeProgressWrites(() => {
    try {
      const settings = autoSettings(user)
      if (!settings) return
      if (!settings.dirty) storeAutoSettings(user, { ...settings, dirty: true })
      schedule()
    } catch { onStorageError() }
  })
  function resume() {
    try {
      retryAfter = 0
      if (autoSettings(user)?.dirty) schedule()
    } catch { onStorageError() }
  }
  function onVisibility() {
    if (document.hidden) void attempt()
    else resume()
  }
  resume()
  window.addEventListener('online', resume)
  document.addEventListener('visibilitychange', onVisibility)
  return () => {
    active = false
    window.clearTimeout(timer)
    unsubscribe()
    window.removeEventListener('online', resume)
    document.removeEventListener('visibilitychange', onVisibility)
  }
}
