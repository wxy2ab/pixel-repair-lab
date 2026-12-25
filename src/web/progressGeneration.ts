import type { MiniGameScope } from './miniGameProgress'

// A game being unloaded must not save a stale checkpoint after a reset.
// The same marker reaches other tabs and embedded games on this origin.
export const changeKey = 'pixel-repair-lab:progress-replaced'
export const miniGameClearEvent = 'mini-game-progress-cleared'
export let pendingChange: string | undefined

export function readProgressGeneration() {
  if (pendingChange) return pendingChange
  try { return localStorage.getItem(changeKey) ?? '' } catch { return '' }
}

export function markProgressReplaced(matchScope: string, miniGames?: MiniGameScope, gamesOnly = false) {
  const id = globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
  pendingChange = id + '/' + matchScope
  if (miniGames === '*') pendingChange += '/minigames'
  else if (miniGames?.length) pendingChange += '/minigames/' + miniGames.join(',') + (gamesOnly ? '/only' : '')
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

// Clearing other games can be applied without unloading this page.
// Advance the baseline so opening the reset game later allows fresh saves.
export function acceptOtherGameClear(generation: string, activeGame?: string) {
  const [, , category, target, scope] = generation.split('/')
  if (category !== 'minigames' || scope !== 'only' || !target || (activeGame && target.split(',').includes(activeGame))) return false
  initialGeneration = generation
  if (pendingChange === generation) pendingChange = undefined
  return true
}

export function miniGameWasCleared(gameId: string) {
  const current = readProgressGeneration()
  const [, , category, target] = current.split('/')
  return current !== initialGeneration && category === 'minigames' && (!target || target.split(',').includes(gameId))
}
