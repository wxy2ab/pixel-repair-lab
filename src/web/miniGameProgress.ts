import type { ProgressEntries } from '../shared/progressBackup'

// The arcade has always saved on this device. Keep these keys out of account
// snapshots so that restoring an older backup cannot erase unrelated games.
const prefix = 'pixel-repair-lab:'
const progressKeys = [
  /^mini-campaign:(?:last|(?:won|recent|free):[\w-]+)$/,
  /^mini-best:[\w-]+(?::free)?$/,
  /^mini-numbers:(?:1024(?::best)?|(?:sudoku|kenken):(?:free-index|(?:level|free):\d+))$/,
  /^(?:boards|cards:session|solitaire):[\w-]+:(?:level|free)$/,
  /^(?:bridge:v1|holdem:v1|three-kingdoms:1):(?:free|\d+)$/,
  /^minigames:(?:jump-best|sky-runner:best)(?::\d+)?$/,
  /^minigames:hero-towers:(?:heroes|tech|stars|cleared|medals)$/,
  /^minigames:horde-rush:(?:records|battles)$/,
  /^flying-dragon-legion:(?:honors:1|orders:\d+:(?:auto|manual|replay))$/,
  /^cinderwatch:(?:upgrades|pass)$/,
  /^firefly-glen:(?:chapter|valley)$/,
]

// Some games keep controls, graphics settings and records in a single object.
const recordFields = new Map<string, string[]>([
  ['dragon-claw', ['levels']],
  ['flying-dragon-legion', ['levels']],
  ['star-claw', ['levels', 'best']],
  ['interstellar-defense', ['levels', 'best']],
  ['firefly-glen', ['levels']],
])

export function miniGameProgressChanges() {
  const before: ProgressEntries = {}, after: ProgressEntries = {}
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key) continue
    const suffix = key.startsWith(prefix) ? key.slice(prefix.length) : ''
    const fields = recordFields.get(suffix)
    if (!fields && !progressKeys.some(pattern => pattern.test(suffix))
      && key !== 'cinderwatch.best' && key !== 'hero-towers:beacons:achievements'
      && !/^mistvale:station:v1:\d+(?::recovery)?$/.test(key)) continue
    const raw = localStorage.getItem(key)
    if (raw === null) continue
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
