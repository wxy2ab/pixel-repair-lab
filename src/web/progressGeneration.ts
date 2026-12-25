// A game being unloaded must not save a stale checkpoint after a reset.
// The same marker reaches other tabs and embedded games on this origin.
export const changeKey = 'pixel-repair-lab:progress-replaced'
export let pendingChange: string | undefined

export function readProgressGeneration() {
  if (pendingChange) return pendingChange
  try { return localStorage.getItem(changeKey) ?? '' } catch { return '' }
}

export function markProgressReplaced(matchScope: string, miniGames: boolean) {
  const id = globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
  pendingChange = id + '/' + matchScope + (miniGames ? '/minigames' : '')
  try { localStorage.setItem(changeKey, pendingChange) } catch { /* This tab still reloads. */ }
}

export function matchWasReplaced(generation: string, levelId: string) {
  const current = readProgressGeneration()
  if (current === generation) return false
  const scope = current.split('/')[1]
  return scope === '*' || scope === levelId
}

const initialGeneration = readProgressGeneration()
export function miniGameWasCleared() {
  const current = readProgressGeneration()
  return current !== initialGeneration && current.split('/')[2] === 'minigames'
}
