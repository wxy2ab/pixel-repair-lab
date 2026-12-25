import type { MiniGameId } from './minigames/gameCatalog'

// A game being unloaded must not save a stale checkpoint after a reset.
// The same marker reaches other tabs and embedded games on this origin.
export const changeKey = 'pixel-repair-lab:progress-replaced'
export const miniGameClearEvent = 'mini-game-progress-cleared'
export let pendingChange: string | undefined

export function readProgressGeneration() {
  if (pendingChange) return pendingChange
  try { return localStorage.getItem(changeKey) ?? '' } catch { return '' }
}

export function markProgressReplaced(matchScope: string, miniGame?: MiniGameId | '*', singleGameOnly = false) {
  const id = globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
  pendingChange = id + '/' + matchScope
  if (miniGame) pendingChange += miniGame === '*' ? '/minigames' : '/minigames/' + miniGame
  if (singleGameOnly) pendingChange += '/only'
  try { localStorage.setItem(changeKey, pendingChange) } catch { /* This tab still reloads. */ }
  return pendingChange
}

export function matchWasReplaced(generation: string, levelId: string) {
  const current = readProgressGeneration()
  if (current === generation) return false
  const scope = current.split('/')[1]
  return scope === '*' || scope === levelId
}

let initialGeneration = readProgressGeneration()

// A reset of just one other game can be applied without unloading this page.
// Advance the baseline so opening the reset game later allows fresh saves.
export function acceptOtherGameClear(generation: string, activeGame?: string) {
  const [, , category, target, scope] = generation.split('/')
  if (category !== 'minigames' || scope !== 'only' || !target || target === activeGame) return false
  initialGeneration = generation
  if (pendingChange === generation) pendingChange = undefined
  return true
}

export function miniGameWasCleared(gameId: string) {
  const current = readProgressGeneration()
  const [, , category, target] = current.split('/')
  return current !== initialGeneration && category === 'minigames' && (!target || target === gameId)
}
