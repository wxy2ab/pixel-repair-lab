/** Only game progress belongs in a player backup. Preferences stay on the device. */
export const progressCategories = ['learning', 'records', 'challenges', 'goals', 'drafts', 'matches', 'algorithms', 'repairs'] as const
export type ProgressCategory = typeof progressCategories[number]
export type ProgressEntries = Record<string, string>
export const maxProgressBytes = 16 * 1024 * 1024

export function isProgressCategory(value: unknown): value is ProgressCategory {
  return progressCategories.some(category => category === value)
}

const namespace = 'pixel-repair-lab:'
const singleKeys = new Map<string, ProgressCategory>([
  ['completed', 'learning'], ['last-lesson', 'learning'],
  ['learning-record', 'records'],
  ['challenge-scores', 'challenges'], ['last-challenge', 'challenges'], ['challenge-route-skips', 'challenges'],
  ['challenge-goals', 'goals'], ['replay-focus-history', 'goals'],
  ['algorithms', 'algorithms'],
])

// These follow the level schema and the ticket/event IDs accepted by the repair replay.
const levelId = '([A-Za-z0-9][A-Za-z0-9_-]{0,63})'
const levelIdPattern = new RegExp('^' + levelId + '$')
export function isProgressLevelId(value: unknown): value is string {
  return typeof value === 'string' && levelIdPattern.test(value)
}
const repairId = '[A-Za-z0-9-]{1,100}'
const keyFamilies: [RegExp, ProgressCategory][] = [
  [new RegExp('^runner-ghost:' + levelId + '$'), 'challenges'],
  [new RegExp('^(?:challenge-draft|laser-winning-program|ferry-winning-program):' + levelId + '$'), 'drafts'],
  [new RegExp('^arena-match:' + levelId + ':(?:relaxed|timed)$'), 'matches'],
  [new RegExp('^(?:breadboard|repair-ticket):' + levelId + '$'), 'repairs'],
  [new RegExp('^repair-history:' + levelId + ':' + repairId + '(?::measurement:[0-5])?$'), 'repairs'],
  [new RegExp('^repair-replay:(?:draft|archive):' + levelId + ':' + repairId + ':' + repairId + '$'), 'repairs'],
]

function progressKeyInfo(key: string) {
  if (!key.startsWith(namespace)) return
  const suffix = key.slice(namespace.length)
  const category = singleKeys.get(suffix)
  if (category) return { category, suffix, level: undefined }
  for (const [pattern, family] of keyFamilies) {
    const match = pattern.exec(suffix)
    if (match) return { category: family, suffix, level: match[1] }
  }
}

export function progressCategoryForKey(key: string): ProgressCategory | undefined {
  return progressKeyInfo(key)?.category
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

// Only edit recognized storage shapes. Re-serializing via a current game reader
// would silently discard fields or other levels that an older/newer version wrote.
function removeFromSharedKey(suffix: string, raw: string, target: string): string | undefined {
  if (suffix === 'algorithms') return raw
  if (suffix === 'last-lesson') return raw === target ? undefined : raw
  let stored: unknown
  try { stored = JSON.parse(raw) } catch { return raw }

  if (Array.isArray(stored)) {
    let kept: unknown[]
    if (suffix === 'completed' || suffix === 'challenge-route-skips') kept = stored.filter(id => id !== target)
    else if (suffix === 'replay-focus-history') kept = stored.filter(row => !record(row) || row.levelId !== target)
    else return raw
    if (kept.length === stored.length) return raw
    return kept.length ? JSON.stringify(kept) : undefined
  }
  if (!record(stored)) return raw
  if (suffix === 'last-challenge') return stored.levelId === target && typeof stored.routeType === 'string' ? undefined : raw
  if (suffix !== 'learning-record' && suffix !== 'challenge-scores' && suffix !== 'challenge-goals') return raw

  // The original goal format kept completed goals under each level. Later
  // versions also keep independent achievements in the top-level _achieved list.
  let changed = false
  if (Object.hasOwn(stored, target) && record(stored[target])) {
    delete stored[target]
    changed = true
  }
  if (suffix === 'challenge-goals' && Array.isArray(stored._achieved)) {
    const remaining = stored._achieved.filter(row => !record(row) || row.levelId !== target)
    if (remaining.length !== stored._achieved.length) {
      if (remaining.length) stored._achieved = remaining
      else delete stored._achieved
      changed = true
    }
  }
  if (!changed) return raw
  return Object.keys(stored).length ? JSON.stringify(stored) : undefined
}

export function removeSelectedProgress(entries: ProgressEntries, categories: readonly ProgressCategory[], levelId?: string): ProgressEntries {
  if (!categories.every(isProgressCategory)) throw new Error('invalid-progress-category')
  if (levelId !== undefined && !isProgressLevelId(levelId)) throw new Error('invalid-progress-level')
  let result = entries
  for (const [key, value] of Object.entries(entries)) {
    const info = progressKeyInfo(key)
    if (!info || !categories.includes(info.category)) continue
    let next: string | undefined
    if (levelId !== undefined) {
      if (info.level === undefined) next = removeFromSharedKey(info.suffix, value, levelId)
      else if (info.level !== levelId) continue
    }
    if (next === value) continue
    if (result === entries) result = { ...entries }
    if (next === undefined) delete result[key]
    else result[key] = next
  }
  return result
}

export function isProgressEntries(value: unknown): value is ProgressEntries {
  if (!value || typeof value !== 'object') return false
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) return false
  const keys = Reflect.ownKeys(value)
  if (keys.length > 65_536) return false
  let length = 0
  for (const key of keys) {
    if (typeof key !== 'string' || !progressCategoryForKey(key)) return false
    const entry = Object.getOwnPropertyDescriptor(value, key)!
    if (!entry.enumerable || typeof entry.value !== 'string') return false
    length += key.length + entry.value.length
    if (length > maxProgressBytes) return false
  }
  return new TextEncoder().encode(JSON.stringify(value)).byteLength <= maxProgressBytes
}
