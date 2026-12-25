import { isProgressEntries, progressCategoryForKey, removeSelectedProgress, type ProgressCategory, type ProgressEntries } from '../shared/progressBackup'
import { miniGameProgressChanges, type MiniGameTarget } from './miniGameProgress'

export type ClearCategory = ProgressCategory | 'minigames'

const listeners = new Set<() => void>()

export function observeProgressWrites(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

// A native storage event only reaches other tabs. Notify the tab that actually made the move.
export function writeGameStorage(key: string, value: string | null) {
  const observed = listeners.size > 0 && progressCategoryForKey(key)
  if (observed && localStorage.getItem(key) === value) return
  if (value === null) localStorage.removeItem(key)
  else localStorage.setItem(key, value)
  if (observed) for (const listener of listeners) listener()
}

export function readProgressEntries(): ProgressEntries {
  const result: ProgressEntries = {}
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key || !progressCategoryForKey(key)) continue
    const value = localStorage.getItem(key)
    if (value !== null) result[key] = value
  }
  return result
}

// Release space held by changed entries first. If a write exceeds the device quota,
// remove only what this operation wrote, then put the original entries back.
function applyChanges(before: ProgressEntries, after: ProgressEntries) {
  const removed: [string, string][] = []
  const written: string[] = []
  try {
    for (const [key, value] of Object.entries(before)) {
      if (after[key] === value) continue
      localStorage.removeItem(key)
      removed.push([key, value])
    }
    for (const [key, value] of Object.entries(after)) {
      if (before[key] === value) continue
      localStorage.setItem(key, value)
      written.push(key)
    }
  } catch (error) {
    for (const key of written) localStorage.removeItem(key)
    for (const [key, value] of removed) localStorage.setItem(key, value)
    throw error
  }
}

function forgetMatchNavigation(levelId?: string) {
  const key = 'pixel-repair-lab:arena-reload'
  try {
    if (levelId !== undefined && JSON.parse(sessionStorage.getItem(key) ?? 'null')?.levelId !== levelId) return
    sessionStorage.removeItem(key)
  } catch { /* Unavailable storage or an unknown navigation format. */ }
}

export function replaceProgressEntries(entries: ProgressEntries) {
  if (!isProgressEntries(entries)) throw new Error('invalid-progress')
  applyChanges(readProgressEntries(), entries)
  forgetMatchNavigation()
}

export function clearProgressCategories(categories: readonly ClearCategory[], levelId?: string, miniGames?: MiniGameTarget) {
  const before = readProgressEntries()
  const after = removeSelectedProgress(before, categories.filter(category => category !== 'minigames'), levelId)
  if (levelId === undefined && categories.includes('minigames')) {
    const games = miniGameProgressChanges(miniGames)
    applyChanges({ ...before, ...games.before }, { ...after, ...games.after })
  } else applyChanges(before, after)
  if (categories.includes('matches')) forgetMatchNavigation(levelId)
}
