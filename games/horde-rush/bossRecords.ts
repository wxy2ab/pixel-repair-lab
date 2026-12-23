import type { Battle } from '../../src/web/minigames/horde-rush/engine'
import type { Chief } from '../../src/web/minigames/horde-rush/levels'
import type { Text } from '../../src/web/minigames/horde-rush/types'
import { WRATH, type Blow } from '../../src/web/minigames/horde-rush/wrath'
import type { AchievementBook } from './achievements'
import { chapters, endlessChief, storyDef, type Champion } from './campaign'

const t = (zh: string, en: string): Text => ({ zh, en })
const moves: Partial<Record<Blow, [Text, Text]>> = {
  sweep: [t('巨棒横扫','Club sweep'), t('横扫前排，击退士兵并砸坏墙段。','Knocks back the front rank and damages walls.')],
  slam: [t('石拳震地','Seismic slam'), t('双拳震退周围士兵，并让他们眩晕半秒。','Knocks soldiers back and stuns them for half a second.')],
  rock: [t('熔岩投掷','Lava toss'), t('熔岩砸向远处的防线，落点燃烧 3 秒。','Scorches a distant position for three seconds.')],
  breath: [t('龙息','Dragon breath'), t('灼烧正前方的飞行守军。','Scorches flying defenders directly ahead.')],
  bomb: [t('连环火弹','Bombing run'), t('沿飞行路线投下四颗火弹，灼烧地面。','Drops four firebombs in a line along its flight path.')],
  stomp: [t('践踏','Stomp'), t('震退近处士兵，震塌紧挨着的塔和墙。','Throws troops back and batters nearby towers and walls.')],
  boulder: [t('巨石齐投','Boulder volley'), t('向远处密集的防线投掷三块巨石。','Hurls three boulders at a distant cluster of defenders.')],
  blaze: [t('烈焰剑','Blazing sword'), t('前方一片土地被点燃，持续灼烧 2.4 秒。','Ignites the ground ahead for 2.4 seconds.')],
  meteor: [t('流星雨','Meteor shower'), t('召来七颗流星，落点起火，离开后勿折返。','Calls down seven meteors. Stay clear of the burning impact zones.')],
}
const phase: Record<Champion, Text> = {
  ogre: t('半血后仍只会横扫。等它挥完棒再让英雄靠近。','The sweep stays the same. Move the hero in after the swing.'),
  golem: t('每次投掷从一块变成两块。让撤退路线避开两处火场。','Throws two rocks instead of one. Keep an escape lane clear of both fires.'),
  drake: t('每排仍是四颗火弹。不要把整排塔建在航线下。','Each run still drops four bombs. Keep towers off the flight path.'),
  titan: t('每轮巨石从三块增至五块。塔间留空，先撤出重叠的落点。','Volleys grow from three rocks to five. Space towers apart and dodge overlapping circles.'),
  overlord: t('每轮流星从七颗增至十一颗。预留空地让英雄绕出火圈。','Showers grow from seven meteors to eleven. Leave the hero a clear route out.'),
}
function entry(chief: Chief, level: number, wave: number) {
  const kind = chief.kind as Champion
  const skills = WRATH[kind]!.map(s => {
    const [name, detail] = moves[s.k]!
    return { ...s, name, detail }
  })
  return {
    key: level ? 'story-' + level : 'endless-' + wave, level, wave, kind,
    name: chief.name, rank: level ? 'chapter' as const : chief.rank,
    counter: chief.hint, phase: phase[kind], skills,
  }
}
// A title in a chapter and the rotating enemy of its species are different encounters.
// Derive their locations and ranks from the wave definitions, never from generic kills.
export const BOSS_ENTRIES = [
  ...chapters.map(c => {
    const def = storyDef(c.id * 6), n = def.waves.length
    return entry(def.chief!(n - 1)!, def.id, n)
  }),
  ...[5, 10, 15, 20].map(n => entry(endlessChief(n - 1, 1, 1)!, 0, n)),
]
export type BossEntry = typeof BOSS_ENTRIES[number]
export const BOSS_COUNT = BOSS_ENTRIES.length
const storageKey = () => 'horde-rush:' + (globalThis.location?.protocol === 'file:' ? 'offline' : 'web') + ':bosses-v1'
const temporary = new Map<string, string>()
function records() {
  try {
    const raw = JSON.parse(temporary.get(storageKey()) ?? localStorage.getItem(storageKey()) ?? '[]')
    if (Array.isArray(raw)) return new Set(BOSS_ENTRIES.filter(e => raw.includes(e.key)).map(e => e.key))
  } catch { /* Missing or unavailable storage. */ }
  return new Set<string>()
}
export function discovered(book: AchievementBook) {
  const seen = records()
  // Completed chapter finales and wholly cleared endless waves prove a past sighting.
  const held = Math.max(book.records.manual.endless, book.records.auto.endless, book.progress.hold100 ?? 0)
  for (const e of BOSS_ENTRIES) if (e.level ? book.stars[e.level] > 0 : held >= e.wave) seen.add(e.key)
  return seen
}
export function seenBosses(book: AchievementBook) { return discovered(book).size }
const watched = new WeakMap<Battle, Set<string>>()
export function observeBosses(book: AchievementBook, b: Battle): boolean {
  if (!b.level.chief) return false
  const active = b.bosses
  if (!active.length) return false
  let seen = watched.get(b)
  if (!seen) watched.set(b, seen = discovered(book))
  let changed = false
  for (const boss of active) {
    const hit = BOSS_ENTRIES.find(e => e.kind === boss.kind && (b.unlimited
      ? !e.level && e.wave === (boss.wave - 1) % 20 + 1
      : e.level === b.level.id && e.wave === boss.wave))
    if (hit && !seen.has(hit.key)) { seen.add(hit.key); changed = true }
  }
  if (!changed) return false
  const key = storageKey(), raw = JSON.stringify([...new Set([...records(), ...seen])])
  try {
    localStorage.setItem(key, raw)
    temporary.delete(key)
  } catch {
    if (!temporary.has(key) && typeof window !== 'undefined') window.dispatchEvent(new Event('horde-rush-storage-error'))
    temporary.set(key, raw)
  }
  return true
}

export function matchesBoss(e: BossEntry, seen: boolean, search: string) {
  const query = search.trim().toLowerCase()
  if (!query) return true
  if (/^\d+$/.test(query)) return Number(query) === (e.level || e.wave)
  return seen && [e.name, e.phase, e.counter, ...e.skills.map(s => s.name)]
    .some(s => s.zh.includes(query) || s.en.toLowerCase().includes(query))
}
