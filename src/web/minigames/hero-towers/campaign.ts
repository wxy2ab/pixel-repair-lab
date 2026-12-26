import { isCheckpoint, saveCheckpoint, type Checkpoint } from './checkpoint'
import type { Engine } from './engine'
import type { BotMode } from './bot'
import { LEVEL_COUNT } from './levels'
import { QUESTS } from './quests'
import { mine } from './realm'

export type AutoMode = 'off' | BotMode
export const AUTO_CYCLE: AutoMode[] = ['off', 'all', 'towers', 'hero']
export type Mode = 'story' | 'endless' | 'quest'
export type Slot = { battle: Checkpoint; at: number; auto: AutoMode }
const prefix = 'hero-towers:beacons:'
const slotKey = (mode: Mode) => mine(prefix + mode)
const battleMode = (battle: Checkpoint): Mode => battle.questId ? 'quest' : battle.endless ? 'endless' : 'story'

export function readSlot(mode: Mode): Slot | 'invalid' | null {
  try {
    const raw = localStorage.getItem(slotKey(mode))
    if (!raw) return null
    const slot = JSON.parse(raw) as Slot
    return slot && Number.isFinite(slot.at) && AUTO_CYCLE.includes(slot.auto) && isCheckpoint(slot.battle)
      && battleMode(slot.battle) === mode ? slot : 'invalid'
  } catch { return 'invalid' }
}

export function writeSlot(engine: Engine, auto: AutoMode) {
  try {
    const battle = saveCheckpoint(engine)
    if (!isCheckpoint(battle)) return false
    const slot: Slot = { battle, auto, at: Date.now() }
    localStorage.setItem(slotKey(battleMode(battle)), JSON.stringify(slot))
    return true
  } catch { return false }
}

export function clearSlot(mode: Mode) {
  try { localStorage.removeItem(slotKey(mode)) } catch { /* Play remains available without storage. */ }
}

export function endlessRecord(wave = 0) {
  const key = mine(prefix + 'record')
  try {
    const best = Number(localStorage.getItem(key))
    if (Number.isSafeInteger(best) && best >= wave) return best
    localStorage.setItem(key, String(wave))
  } catch { /* The final score is still visible in the result. */ }
  return wave
}

// Keep previously completed numbered levels playable even when older saves have gaps.
export function nextStoryLevel(cleared: Record<string, number>) {
  let n = 1
  while (n <= LEVEL_COUNT && cleared[n] >= 0) n++
  return n
}

// A later victory from classic level select cannot skip an unfinished stretch of the campaign.
export function questUnlocked(q: { unlock: number }, cleared: Record<string, number>) {
  return nextStoryLevel(cleared) > q.unlock
}

const questStarsKey = prefix + 'quest-stars'
const validStars = (stars: number) => Number.isInteger(stars) && stars >= 0 && stars <= 3
let pendingStars: Record<string, number> | undefined

/** A victory with zero stars still earns a dispatch. These stars never fund the campaign workshop. */
export function readQuestStars(): Record<string, number> {
  const best = { ...pendingStars }
  try {
    const stored = JSON.parse(localStorage.getItem(mine(questStarsKey)) ?? '{}')
    for (const { id } of QUESTS) {
      const stars = stored?.[id]
      if (validStars(stars) && stars > (best[id] ?? -1)) best[id] = stars
    }
  } catch { /* Keep any victories earned while storage was unavailable. */ }
  return best
}

export function saveQuestStars(id: string, stars: number): void {
  if (!QUESTS.some(q => q.id === id) || !validStars(stars)) return
  const best = readQuestStars()
  if (!pendingStars && stars <= (best[id] ?? -1)) return
  best[id] = Math.max(stars, best[id] ?? -1)
  try {
    localStorage.setItem(mine(questStarsKey), JSON.stringify(best))
    pendingStars = undefined
  } catch { pendingStars = best }
}
