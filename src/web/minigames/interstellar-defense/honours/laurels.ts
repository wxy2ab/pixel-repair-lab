// What a player has earned over all battles: which achievements, when and by what proof, which rewards have been collected and what is worn.
// Pure functions over one plain object; `shelf.ts` keeps it on this device. Every battle stands in it by itself, with what it was the first
// to prove. So a battle that is settled, loaded or imported a second time adds nothing, and of two endings of the same battle only one can
// ever count. What the stars prove is read from the stars themselves; only the day is kept here.
import { BANDS } from '../bands'
import { RACES, UNITS } from '../content'
import { KLASSES } from '../klass'
import { getLevel, LESSONS, LEVEL_COUNT, TALES } from '../levels'
import { MAPS } from '../maps'
import { standard, type Purpose } from '../plan'
import type { Session } from '../session'
import { SITES } from '../sites'
import { SKIES } from '../sky'
import { FINALE, storyOf, TASK_COUNT, type Won } from '../tasks'
import { t, type RaceId, type Text } from '../types'
import { formal, idOf, type Proof, type Shelf } from './deeds'
import { honourById, HONOURS } from './list'
import { rewardById } from './rewards'
import type { Reward, Slot } from './types'

/** What several battles add up to, under the name of the collection: words, each counted once. The last four are added when a battle is settled. */
export type Collection = Shelf | 'maps' | 'peoples' | 'bands' | 'watches'
/** Which battle something comes from, for a line in the list. */
export interface Origin { purpose: Purpose; race: RaceId; foe?: RaceId; task?: number; map?: string }
/** What one battle was the first to prove. */
export interface Entry { /** When it was settled, in milliseconds. */ at: number; from: Origin; proofs: Record<string, Proof>; words: Partial<Record<Collection, string[]>> }
export interface Laurels {
  v: 1
  /** By the name of the battle, which is the same on every device. */
  entries: Record<string, Entry>
  /** Achievements that rest on stars, and when they were reached, in milliseconds; 0 for what was there before anybody kept a list. */
  stars: Record<string, number>
  /** The most a single battle has come to in those that count something. */
  best: Record<string, number>
  /** Battles that have been settled, the latest last. */
  settled: string[]
  /** Achievements whose reward has been collected. */
  claimed: string[]
  /** Rewards that are worn, by their place; those for one people only under the place and the people, `paint|human`. */
  wear: Record<string, string>
}
export const blankLaurels = (): Laurels => ({ v: 1, entries: {}, stars: {}, best: {}, settled: [], claimed: [], wear: {} })
/** So many battles are remembered. Those that have proven something are kept in any case. */
const SETTLED = 1000

// ---------------------------------------------------------------- what rests on stars
const range = (from: number, till: number) => Array.from({ length: till - from + 1 }, (_, k) => from + k)
const STORY = range(LESSONS + 1, LEVEL_COUNT), SIDE = range(LEVEL_COUNT + 1, LEVEL_COUNT + 10), TRIAL = range(LEVEL_COUNT + 11, LEVEL_COUNT + 20), LAST = range(FINALE, TASK_COUNT), OLD = range(1, LEVEL_COUNT), EVERY = range(1, TASK_COUNT)
/** Story battles in which the gate has to be held. */
const HOLDS = STORY.filter(n => getLevel(n).config.hold)
type Rule = readonly [what: 'won' | 'stars', tasks: readonly number[]]
export const BY_STARS: Readonly<Record<string, Rule>> = {
  A01: ['won', [1]], A02: ['won', range(1, LESSONS)], ...Object.fromEntries(TALES.map(({ race }, k): [string, Rule] => [idOf(3 + k), ['won', storyOf(race)]])), A08: ['won', STORY],
  A09: ['won', SIDE], A10: ['won', TRIAL], A11: ['won', LAST], A12: ['won', EVERY], A13: ['stars', OLD], A14: ['stars', OLD], A15: ['stars', OLD],
  A16: ['stars', HOLDS], A17: ['stars', SIDE], A18: ['stars', TRIAL], A19: ['stars', LAST], A20: ['stars', EVERY],
}
const starsOf = (won: Won, [what, tasks]: Rule) => tasks.reduce((sum, n) => sum + (won[n] ? what === 'won' ? 1 : Math.max(1, Math.min(3, won[n]!.stars)) : 0), 0)

// ---------------------------------------------------------------- what takes several battles
export const COLLECTED: Readonly<Record<string, Collection>> = { A35: 'answers', A39: 'gates', A50: 'places', A87: 'tactics', A91: 'maps', A92: 'peoples', A93: 'skies', A94: 'units', A95: 'classes', A96: 'bands', A100: 'watches' }
const peoples = RACES.map(({ id, name }) => ({ id: id as string, name }))
/** Every word there is in a collection, with its name. Nothing else is ever taken in. */
export const WORDS: Readonly<Record<Collection, readonly { id: string; name: Text }[]>> = {
  answers: peoples, gates: peoples, peoples, watches: peoples, maps: MAPS, bands: BANDS, places: SITES, skies: SKIES, tactics: RACES.flatMap(race => race.tactics),
  units: UNITS.filter(unit => !unit.minor && unit.race !== 'neutral'), classes: Object.entries(KLASSES).filter(([id]) => id !== 'small').map(([id, { name }]) => ({ id, name })),
}
const known = Object.fromEntries(Object.entries(WORDS).map(([shelf, list]) => [shelf, new Set(list.map(o => o.id))])) as Partial<Record<Collection, ReadonlySet<string>>> as Record<Collection, ReadonlySet<string>>
/** When each word of a collection came in for the first time, and with which battle. */
function wordsOf(laurels: Laurels, shelf: Collection): Map<string, { at: number; battle: string }> {
  const all = new Map<string, { at: number; battle: string }>()
  for (const [battle, { at, words }] of Object.entries(laurels.entries)) for (const word of words[shelf] ?? []) { const before = all.get(word); if (!before || at < before.at) all.set(word, { at, battle }) }
  return all
}
/** The pieces of an achievement that takes several battles, in a fixed order, so that a player can see what is still missing. Null for all others. */
export function piecesOf(laurels: Laurels, id: string): { id: string; name: Text; done: boolean }[] | null {
  const shelf = COLLECTED[id]
  if (!shelf) return null
  const have = wordsOf(laurels, shelf)
  return WORDS[shelf].map(({ id, name }) => ({ id, name, done: have.has(id) }))
}

// ---------------------------------------------------------------- how far one has come
/** The first battle that has proven an achievement on its own. */
function proven(laurels: Laurels, id: string): Entry | null {
  let first: Entry | null = null
  for (const entry of Object.values(laurels.entries)) if (entry.proofs[id] && (!first || entry.at < first.at)) first = entry
  return first
}
/** How much is done and how much there is to do; 1 of 1 for whatever is simply done or not. Whatever has been collected stays so: of two endings
 * of one battle only one counts when two histories come together, and nobody takes a reward back because of that. */
export function progressOf(laurels: Laurels, won: Won, id: string): { done: number; of: number } {
  const of = honourById.get(id)?.of ?? 1
  if (laurels.claimed.includes(id)) return { done: of, of }
  const rule = BY_STARS[id], shelf = COLLECTED[id]
  const n = rule ? starsOf(won, rule) : shelf ? wordsOf(laurels, shelf).size : proven(laurels, id) ? of : Math.min(of - 1, laurels.best[id] ?? 0)
  return { done: Math.min(of, n), of }
}
export const isEarned = (laurels: Laurels, won: Won, id: string) => { const { done, of } = progressOf(laurels, won, id); return done >= of }
/** `open` is still to be earned, `ready` waits for its reward to be collected, `claimed` has been. */
export type State = 'open' | 'ready' | 'claimed'
export const stateOf = (laurels: Laurels, won: Won, id: string): State => !isEarned(laurels, won, id) ? 'open' : laurels.claimed.includes(id) ? 'claimed' : 'ready'
/** Whether the name and the condition have to stay under a cover, because they would give away how a story ends. */
export const isVeiled = (laurels: Laurels, won: Won, id: string) => !!honourById.get(id)?.hidden && !isEarned(laurels, won, id)
/** Achievements whose reward waits to be collected. */
export const readyOf = (laurels: Laurels, won: Won) => HONOURS.filter(o => stateOf(laurels, won, o.id) === 'ready').map(o => o.id)

export const EARLY = t('早期记录', 'Early record')
/** Since when something has been earned, and what proves it. `at` is null for an early record, which nobody has dated. */
export interface Unlock { at: number | null; note: Text | null; from: Origin | null }
export function unlockOf(laurels: Laurels, won: Won, id: string): Unlock | null {
  if (!isEarned(laurels, won, id)) return null
  if (BY_STARS[id]) return { at: laurels.stars[id] || null, note: null, from: null }
  const shelf = COLLECTED[id]
  if (!shelf) { const entry = proven(laurels, id); return entry ? { at: entry.at, note: entry.proofs[id].note ?? null, from: entry.from } : { at: null, note: null, from: null } }
  const words = [...wordsOf(laurels, shelf)]
  if (words.length < (honourById.get(id)?.of ?? 1)) return { at: null, note: null, from: null }
  // It was complete with the word that came last.
  const [word, { at, battle }] = words.reduce((a, b) => b[1].at > a[1].at ? b : a), { name } = WORDS[shelf].find(o => o.id === word)!
  return { at, note: t(`最后补上的是${name.zh}`, `The last one missing was ${name.en}`), from: laurels.entries[battle].from }
}

// ---------------------------------------------------------------- settling a battle
/** All that has to be known of a battle to settle it. */
export interface Summary { id: string; /** Whether it may prove anything but stars. */ counts: boolean; from: Origin; proofs: Record<string, Proof>; words: Partial<Record<Collection, string[]>>; best: Record<string, number> }
/** What a battle has to say once it is decided. */
export function summaryOf(session: Session): Summary {
  const { plan, battle, deeds, mission, id } = session, { purpose, task, free, endless, config } = plan, [own, foe] = battle.sides, end = session.end(), race = own.race.id, at = battle.ticks
  deeds.close()
  const proofs = { ...deeds.earned }, best = { ...deeds.best }, words: Summary['words'] = Object.fromEntries(Object.entries(deeds.gathered).map(([shelf, list]) => [shelf, [...list]]))
  const from: Origin = { purpose, race, ...purpose !== 'endless' && { foe: foe.race.id }, ...task && { task }, map: config.map }
  // What only the task or the watch knows.
  const { home, held } = (mission ?? {}) as { home?: unknown; held?: unknown }
  if (task === CHILDREN) {
    if (typeof home === 'number') best.A49 = home
    if (end?.won && end.third) proofs.A49 = { t: at, n: 3, note: t('三名石童都到家了', 'All three stone children are home') }
  }
  if (endless && typeof held === 'number') {
    const note = t(`守住了 ${held} 波`, `${held} waves were held`)
    for (const id of ['A97', 'A98', 'A99']) { best[id] = held; if (held >= honourById.get(id)!.of!) proofs[id] = { t: at, n: held, note } }
    // The tenth wave is one of the elite waves, which are only over once they are beaten.
    if (held >= honourById.get('A98')!.of!) words.watches = [race]
  }
  if (free && standard(free) && end?.won) { words.maps = [free.map]; words.peoples = [free.race]; words.bands = [free.band] }
  return { id, counts: !!end && session.counts && formal(plan) && !session.chest, from, proofs, words, best }
}
/** The mission in which three stone children are brought home. */
const CHILDREN = 65

/** Enters what the stars prove and nobody has dated yet, as an early record. For the old save, and for anything that has come in from outside. */
export function credit(laurels: Laurels, won: Won): Laurels {
  const old = Object.keys(BY_STARS).filter(id => laurels.stars[id] === undefined && isEarned(laurels, won, id))
  return old.length ? { ...laurels, stars: { ...laurels.stars, ...Object.fromEntries(old.map(id => [id, 0])) } } : laurels
}
/** Settles a battle that has been decided. `won` holds the stars of all tasks, those of this battle included. `fresh` are the achievements it has completed, in the order of the list. */
export function settle(laurels: Laurels, battle: Session | Summary, won: Won, now: number): { laurels: Laurels; fresh: string[] } {
  const { id, counts, from, proofs, words, best } = 'battle' in battle ? summaryOf(battle) : battle
  // Whatever the other tasks prove without this one is older than this battle.
  const before = credit(laurels, from.task ? { ...won, [from.task]: undefined } : won), next: Laurels = { ...before, stars: { ...before.stars } }
  for (const o of Object.keys(BY_STARS)) if (before.stars[o] === undefined && isEarned(before, won, o)) next.stars[o] = now
  if (counts && !before.settled.includes(id)) {
    next.settled = [...before.settled, id].slice(-SETTLED)
    const entry: Entry = { at: now, from, proofs: {}, words: {} }
    for (const [o, proof] of Object.entries(proofs)) if (!proven(before, o)) entry.proofs[o] = proof
    for (const [shelf, list] of Object.entries(words) as [Collection, string[]][]) { const have = wordsOf(before, shelf), more = list.filter(word => known[shelf].has(word) && !have.has(word)); if (more.length) entry.words[shelf] = more }
    if (Object.keys(entry.proofs).length || Object.keys(entry.words).length) next.entries = { ...before.entries, [id]: entry }
    next.best = { ...before.best }
    for (const [o, n] of Object.entries(best)) if (n > (next.best[o] ?? 0)) next.best[o] = n
  }
  return { laurels: next, fresh: HONOURS.filter(({ id: o }) => BY_STARS[o] ? before.stars[o] === undefined && next.stars[o] !== undefined : !isEarned(before, won, o) && isEarned(next, won, o)).map(o => o.id) }
}

// ---------------------------------------------------------------- two histories
/** Achievements in the order of the list, each once. */
const inOrder = (...ids: string[]) => { const all = new Set(ids); return HONOURS.filter(o => all.has(o.id)).map(o => o.id) }
const sorted = (entry: Entry) => JSON.stringify([Object.entries(entry.proofs).map(([id, { t, n, note }]) => [id, t, n ?? 0, note?.zh ?? '']).sort(), Object.entries(entry.words).map(([shelf, list]) => [shelf, [...list].sort()]).sort(), entry.at, entry.from.task ?? 0])
const weight = (entry: Entry) => Object.keys(entry.proofs).length * 100 + Object.values(entry.words).reduce((sum, list) => sum + list.length, 0)
/** Of two endings of the same battle the one that has proven more; if they are as good as each other, always the same one of them. */
const better = (a: Entry, b: Entry) => (weight(a) - weight(b) || (sorted(a) > sorted(b) ? 1 : -1)) >= 0 ? a : b
/** Puts two histories together. Whatever both know counts once, and it does not matter which of them comes first, except that what is worn here stays on. */
export function merge(mine: Laurels, theirs: Laurels): Laurels {
  const entries = { ...theirs.entries }, stars = { ...theirs.stars }, best = { ...theirs.best }, wear = { ...mine.wear }, slots = new Set(Object.keys(wear).map(slotOf))
  for (const [id, entry] of Object.entries(mine.entries)) entries[id] = entries[id] ? better(entry, entries[id]) : entry
  for (const [id, at] of Object.entries(mine.stars)) stars[id] = Math.min(at, stars[id] ?? at)
  for (const [id, n] of Object.entries(mine.best)) best[id] = Math.max(n, best[id] ?? 0)
  for (const [key, id] of Object.entries(theirs.wear)) if (!slots.has(slotOf(key))) wear[key] = id
  const here = new Set(mine.settled)
  return { v: 1, entries, stars, best, settled: [...theirs.settled.filter(id => !here.has(id)), ...mine.settled].slice(-SETTLED), claimed: inOrder(...mine.claimed, ...theirs.claimed), wear }
}

// ---------------------------------------------------------------- rewards
export const rewardOf = (id: string): Reward => rewardById.get(honourById.get(id)!.reward)!
/** Which achievement brings a reward. */
export const sourceOf: ReadonlyMap<string, string> = new Map(HONOURS.map(o => [o.reward, o.id]))
/** Collects the reward of an achievement. Nothing happens if it has not been earned, or has been collected before. */
export const claim = (laurels: Laurels, won: Won, id: string): Laurels => stateOf(laurels, won, id) === 'ready' ? { ...laurels, claimed: inOrder(...laurels.claimed, id) } : laurels
export const has = (laurels: Laurels, reward: string) => laurels.claimed.includes(sourceOf.get(reward) ?? '')
const slotOf = (key: string) => key.split('|')[0]
const keyOf = (slot: Slot, race?: RaceId) => race ? slot + '|' + race : slot
/** Puts on a reward that has been collected, in the place of whatever is worn there. What is for one people only goes before what is for all, so a thing for all takes those off. */
export function wear(laurels: Laurels, reward: string): Laurels {
  const thing = rewardById.get(reward)
  if (!thing || !has(laurels, reward)) return laurels
  const kept = Object.entries(laurels.wear).filter(([key]) => thing.race ? key !== keyOf(thing.slot, thing.race) : slotOf(key) !== thing.slot)
  return { ...laurels, wear: { ...Object.fromEntries(kept), [keyOf(thing.slot, thing.race)]: reward } }
}
/** Takes off a reward, wherever it is worn. */
export const takeOff = (laurels: Laurels, reward: string): Laurels => Object.values(laurels.wear).includes(reward) ? { ...laurels, wear: Object.fromEntries(Object.entries(laurels.wear).filter(([, id]) => id !== reward)) } : laurels
/** What is worn in a place, by a people if it matters. */
export function worn(laurels: Laurels, slot: Slot, race?: RaceId): Reward | null {
  const id = race && laurels.wear[keyOf(slot, race)] || laurels.wear[slot]
  return id && has(laurels, id) ? rewardById.get(id) ?? null : null
}
const IN_BATTLE = ['banner', 'halo', 'lamp', 'sweep', 'paint'] as const
/** Everything a people wears into battle. `trying` is a reward that is only tried on, collected or not. */
export function regaliaOf(laurels: Laurels, race: RaceId, trying?: string): Partial<Record<typeof IN_BATTLE[number], Reward['look']>> {
  const tried = trying ? rewardById.get(trying) : undefined
  return Object.fromEntries(IN_BATTLE.flatMap(slot => { const thing = tried?.slot === slot && (!tried.race || tried.race === race) ? tried : worn(laurels, slot, race); return thing ? [[slot, thing.look]] : [] }))
}

// ---------------------------------------------------------------- what comes from outside
type Loose = Record<string, unknown>
const isMap = (raw: unknown): raw is Loose => !!raw && typeof raw === 'object' && !Array.isArray(raw)
const number = (raw: unknown, most = 1e15) => typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? Math.min(most, raw) : null
const strings = (raw: unknown, may: (word: string) => boolean) => Array.isArray(raw) ? [...new Set(raw.filter((o): o is string => typeof o === 'string' && o.length > 0 && o.length < 60 && may(o)))] : []
const raceIds = new Set<string>(RACES.map(o => o.id)), PURPOSES: readonly string[] = ['task', 'free', 'endless'] satisfies Purpose[]
/** Achievements that a battle can prove by itself. */
const byBattle = (id: string) => honourById.has(id) && !BY_STARS[id] && !COLLECTED[id]
function soundProof(raw: unknown): Proof | null {
  if (!isMap(raw)) return null
  const at = number(raw.t), n = number(raw.n), note = isMap(raw.note) && typeof raw.note.zh === 'string' && typeof raw.note.en === 'string' ? t(raw.note.zh.slice(0, 200), raw.note.en.slice(0, 300)) : null
  return at === null ? null : { t: at, ...note && { note }, ...n !== null && { n } }
}
function soundEntry(raw: unknown): Entry | null {
  if (!isMap(raw) || !isMap(raw.from) || !PURPOSES.includes(raw.from.purpose as string) || !raceIds.has(raw.from.race as string)) return null
  const { purpose, race, foe, task, map } = raw.from as unknown as Origin, at = number(raw.at), proofs: Entry['proofs'] = {}, words: Entry['words'] = {}
  if (isMap(raw.proofs)) for (const [id, o] of Object.entries(raw.proofs)) { const proof = byBattle(id) && soundProof(o); if (proof) proofs[id] = proof }
  if (isMap(raw.words)) for (const [shelf, list] of Object.entries(raw.words)) if (Object.hasOwn(known, shelf)) { const good = strings(list, word => known[shelf as Collection].has(word)); if (good.length) words[shelf as Collection] = good }
  if (at === null || !Object.keys(proofs).length && !Object.keys(words).length) return null
  return { at, from: { purpose, race, ...raceIds.has(foe as string) && { foe }, ...Number.isInteger(task) && task! > 0 && task! <= TASK_COUNT && { task }, ...known.maps.has(map as string) && { map } }, proofs, words }
}
/** Takes from an unknown thing whatever is sound. */
export function soundLaurels(raw: Record<string, unknown>): Laurels {
  const out = blankLaurels()
  if (isMap(raw.entries)) for (const [id, o] of Object.entries(raw.entries).slice(0, 2000)) { const entry = id.length > 0 && id.length < 60 && id !== '__proto__' && soundEntry(o); if (entry) out.entries[id] = entry }
  if (isMap(raw.stars)) for (const [id, o] of Object.entries(raw.stars)) { const at = number(o); if (Object.hasOwn(BY_STARS, id) && at !== null) out.stars[id] = at }
  if (isMap(raw.best)) for (const [id, o] of Object.entries(raw.best)) { const n = number(o, 9999); if (byBattle(id) && n) out.best[id] = Math.floor(n) }
  out.settled = strings(raw.settled, () => true).slice(-SETTLED)
  out.claimed = inOrder(...strings(raw.claimed, id => honourById.has(id)))
  if (isMap(raw.wear)) for (const [key, id] of Object.entries(raw.wear)) { const thing = rewardById.get(id as string); if (thing && has(out, thing.id) && key === keyOf(thing.slot, thing.race)) out.wear[key] = thing.id }
  return out
}
