import type { ProgressEntries } from '../shared/progressBackup'
import type { MiniGameId } from './minigames/gameCatalog'

export type MiniGameScope = readonly MiniGameId[] | '*'
export type MiniGameTarget = { gameIds: ReadonlySet<string>; levelIds: ReadonlySet<string> }

// The arcade has always saved on this device. Keep these keys out of account
// snapshots so that restoring an older backup cannot erase unrelated games.
const prefix = 'pixel-repair-lab:'
// Each pattern captures the complete game ID, even for shared storage formats.
const progressKeys = [
  /^mini-campaign:(?:recent|free):([\w-]+)$/,
  /^mini-best:([\w-]+):free$/,
  /^mini-numbers:(1024)(?::best)?$/,
  /^mini-numbers:(sudoku|kenken):(?:free-index|(?:level|free):\d+)$/,
  /^(?:boards|cards:session|solitaire):([\w-]+):(?:level|free)$/,
  /^(bridge|holdem):v1:(?:free|\d+)$/,
  /^(three-kingdoms):1:(?:free|\d+)$/,
  /^minigames:(jump)-best(?::\d+)?$/,
  /^minigames:(sky-runner):best(?::\d+)?$/,
  /^minigames:(hero-towers|kingdom-towers):(?:heroes|tech|stars|cleared|medals)$/,
  /^minigames:(horde-rush|kingdom-guardian):(?:records|battles)$/,
  /^(flying-dragon-legion):(?:honors:1|orders:\d+:(?:auto|manual|replay))$/,
  /^(interstellar-defense):(?:laurels|tale|records|house)$/,
  /^(cinderwatch):(?:upgrades|pass)$/,
  /^(firefly-glen):(?:chapter|valley)$/,
]
const unprefixedKeys = [
  /^(cinderwatch)\.best$/,
  /^(hero-towers|kingdom-towers):beacons:achievements$/,
  /^(mistvale):station:v1:\d+(?::recovery)?$/,
]

// Some games keep controls, graphics settings and records in a single object.
const recordFields = new Map<string, string[]>([
  ['dragon-claw', ['levels']],
  ['flying-dragon-legion', ['levels']],
  ['star-claw', ['levels', 'best']],
  ['interstellar-defense', ['levels', 'best']],
  ['firefly-glen', ['levels']],
])

function includesKey(key: string, suffix: string, target?: MiniGameTarget) {
  if (recordFields.has(suffix)) return !target || target.gameIds.has(suffix)
  if (suffix === 'mini-campaign:last') return true // The game ID is stored in the value.
  const levelId = /^(?:mini-campaign:won|mini-best):([\w-]+)$/.exec(suffix)?.[1]
  if (levelId) return !target || target.levelIds.has(levelId)
  for (const pattern of suffix ? progressKeys : unprefixedKeys) {
    const match = pattern.exec(suffix || key)
    if (match) return !target || target.gameIds.has(match[1])
  }
  return false
}

export function miniGameProgressChanges(target?: MiniGameTarget) {
  const before: ProgressEntries = {}, after: ProgressEntries = {}
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key) continue
    const suffix = key.startsWith(prefix) ? key.slice(prefix.length) : ''
    if (!includesKey(key, suffix, target)) continue
    const raw = localStorage.getItem(key)
    if (raw === null) continue
    if (target && suffix === 'mini-campaign:last' && !target.gameIds.has(raw.replace(/\/(free|full)$/, ''))) continue
    const fields = recordFields.get(suffix)
    if (fields) {
      let saved: unknown
      try { saved = JSON.parse(raw) } catch { continue }
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)) continue
      if (!fields.some(field => Object.hasOwn(saved, field))) continue
      for (const field of fields) Reflect.deleteProperty(saved, field)
      if (Object.keys(saved).length) after[key] = JSON.stringify(saved)
    }
    before[key] = raw
  }
  return { before, after }
}
