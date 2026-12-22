// The life of the valley. One step is one minute there; everything is plain data, so a valley can be saved and replayed.
import { looksOf, NAMES, QUIRKS, TRAIT_IDS, type Age, type Trait } from './people'
import { SEATS, STANDS, standAt, type Stand } from './places'
import { CREATIONS, LIFE, PAIRS, QUARRELS, SOLO, STORIES, storyById, WISHES, wishById, type Act, type Happening, type MiracleId, type StoryId, type Weather, type WishDef } from './tales'
export type { Weather } from './tales'
import { GUESTS, HALLS, WORK_WORDS, fill, T, type GuestId, type Locale, type Text } from './words'
import { approach, FIELDS, LANDMARKS, NODES, PLOTS, plotById, roadMap, roomById, ROOMS, SPOTS, spotById, SQUARE, TUNNELS, wayDown, type RoomId, type SpotKind, type WorkId, type XZ } from './world'

export const HOUR = 60, DAY = 24 * HOUR, SEASON_DAYS = 4, YEAR = DAY * SEASON_DAYS * 4
/** Seconds one step takes at normal speed. */
export const STEP = .1
export type Held = '' | 'can' | 'basket' | 'rod' | 'hammer' | 'axe' | 'book' | 'lamp' | 'loaf' | 'cup' | 'brush' | 'leaf' | 'sack' | 'pick' | 'lute'
export const LEVELS: readonly MiracleId[][] = [['rain', 'sun', 'breeze'], ['spark'], ['thread'], ['lamp'], []]
const COST: Readonly<Record<MiracleId, number>> = { rain: 3, sun: 3, breeze: 2, spark: 4, thread: 4, lamp: 5 }
export const REACH: Readonly<Record<MiracleId, number>> = { rain: 7, sun: 6, breeze: 6, spark: 2, thread: 2, lamp: 6 }
export const OFFERING = [20, 30, 40, 50] as const

export type Job = '' | 'farm' | 'wood' | 'flock' | Exclude<WorkId, 'cottage' | 'field2' | 'field3' | 'footbridge' | 'lamps'>
export type Errand = { act: Act; x: number; z: number; y: number; face: number; gate: string; plot: string; indoors: boolean; mins: number; held: Held; sit: boolean; hall: RoomId | '' }
export type Memory = { t: number; key: string; who: number[]; more?: string }
export type Folk = {
  id: number; name: number; trait: Trait; quirk: number; age: Age; look: number; home: string; job: Job
  x: number; z: number; y: number; /** On the ground, or a height below it. */ deep: number; face: number
  /** Points still to walk to: x, z and a height, where -99 means the ground. */
  way: number[]; next: Errand | null; back: number[]; gate: string
  act: Act; until: number; inside: string; held: Held; sit: boolean; pace: number
  joy: number; bonds: Record<number, number>; love: number; wish: number; memories: Memory[]
}
export type Wish = { id: number; def: string; who: number; other: number; x: number; z: number; got: MiracleId[]; needs: MiracleId[]; open: boolean; until: number; story: StoryId | ''; part: number }
export type Cast = { id: number; kind: MiracleId; x: number; z: number; x2: number; z2: number; from: number; until: number; who: number[]; hall: RoomId | '' }
export type Story = { id: StoryId; a: number; b: number; part: number; wait: number }
export type Fly = { id: number; home: string; gold: boolean; n: number }
export type Field = { id: string; crop: 'cabbage' | 'wheat' | 'pumpkin' | 'sprout'; grow: number; wet: number }
export type Entry = { id: number; t: number; key: string; who: number[]; more?: string; kind: 'day' | 'life' | 'town' | 'wish'; big: boolean }
export type Guest = { id: GuestId; until: number; answer: '' | 'a' | 'b' }
export type Goal = { kind: 'gather' | 'grant' | 'build' | 'homes' | 'folk' | 'joy' | 'friends' | 'dear' | 'story' | 'lit' | 'keep' | 'harvest' | 'guest' | 'lantern' | 'level' | 'rainbow' | 'cast' | 'wake'; n: number; id?: string; text: Text }
export type GlenEvent =
  | { type: 'log'; entry: Entry } | { type: 'cast'; cast: Cast } | { type: 'wish'; id: number } | { type: 'granted'; x: number; z: number; who: number; glow: number } | { type: 'gone'; who: number } | { type: 'gather'; n: number; bonus: number }
  | { type: 'bond'; a: number; b: number; up: boolean } | { type: 'feel'; who: number; icon: Feel } | { type: 'site'; work: WorkId } | { type: 'built'; plot: string; work: WorkId } | { type: 'level' } | { type: 'hall'; room: RoomId; state: number } | { type: 'guest'; id: GuestId; answer: '' | 'a' | 'b' }
  | { type: 'festival'; season: number } | { type: 'season'; season: number } | { type: 'arrive'; who: number[] } | { type: 'mark'; id: StoryId } | { type: 'rainbow'; x: number; z: number } | { type: 'petals'; x: number; z: number; x2: number; z2: number } | { type: 'goal'; i: number } | { type: 'won' } | { type: 'dawn' } | { type: 'offers' }
export type Feel = 'heart' | 'note' | 'idea' | 'sweat' | 'cross' | 'zzz' | 'star' | 'food' | 'leaf'

export type Glen = {
  v: 1; seed: number; rng: number; t: number; t0: number; chapter: number; count: number
  /** Days the calendar has waited: a chapter keeps the last day of its season until it is finished. */
  late: number
  folk: Folk[]; built: string[]; works: WorkId[]; site: { work: WorkId; plot: string; done: number; need: number } | null; offers: WorkId[]; allow: WorkId[] | null; moving: number
  food: number; wood: number; glow: number; level: number; fed: number; known: MiracleId[]
  fields: Field[]; sky: { now: Weather; next: Weather[] }; casts: Cast[]; wishes: Wish[]; today: number; story: Story | null; marks: StoryId[]; storyWait: number
  flies: Fly[]; swarm: number; gate: boolean; halls: Record<RoomId, number>; /** Miracles the root heart has already been given. */ heart: MiracleId[]; keep: RoomId[]; scout: { who: number; room: RoomId } | null
  guest: Guest | null; guestDay: number; friends: GuestId[]; dance: number
  log: Entry[]; told: Record<string, number>; met: Record<string, number>; tally: Record<string, number>
  goals: Goal[]; extra: Goal[]; reached: boolean[]; won: boolean; wonAt: number; plan: { t: number; wish?: string; story?: StoryId; guest?: GuestId; sky?: Weather }[]; calm: boolean
  events: GlenEvent[]
}

// ---- Small tools -----------------------------------------------------------------------------------------------------
export function roll(g: Glen) { g.rng = (g.rng + 0x6d2b79f5) >>> 0; const s = g.rng; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const pick = <V,>(g: Glen, list: readonly V[]) => list[Math.floor(roll(g) * list.length)]
const between = (g: Glen, a: number, b: number) => a + (b - a) * roll(g)
export const hourOf = (g: Glen) => (g.t % DAY) / HOUR
/** Days since the valley began, counted from one. */
export const dayOf = (g: Glen) => Math.floor(g.t / DAY) - Math.floor(g.t0 / DAY) + 1
const calendar = (g: Glen) => g.t / DAY - g.late
export const seasonOf = (g: Glen) => Math.floor(calendar(g) / SEASON_DAYS) % 4
export const yearAt = (g: Glen) => calendar(g) / SEASON_DAYS % 4
export const lastDay = (g: Glen) => Math.floor(calendar(g)) % SEASON_DAYS === SEASON_DAYS - 1
export const festive = (g: Glen) => lastDay(g) && hourOf(g) >= 18 && hourOf(g) < 23
/** Work stops early that day: the square is made ready and people come together before the festival begins. */
export const gathering = (g: Glen) => lastDay(g) && hourOf(g) >= 16.5 && hourOf(g) < 23
export const folkById = (g: Glen, id: number) => g.folk.find(f => f.id === id)
export const nameOf = (f: Folk | undefined, locale: Locale) => f ? NAMES[f.name][locale] : ''
export const isBuilt = (g: Glen, id: string) => g.built.includes(id)
export const has = (g: Glen, room: RoomId) => g.keep.includes(room)
const tally = (g: Glen, key: string, n = 1) => { g.tally[key] = (g.tally[key] ?? 0) + n }
/** Gladness adds up quickly at first; the last few points take real friends and a good town. */
const cheer = (f: Folk, n: number) => { f.joy = Math.max(0, Math.min(100, f.joy + (n > 0 && f.joy > 50 ? n * Math.max(.06, (100 - f.joy) / 50) ** 1.3 : n))) }
export const warmth = (g: Glen) => g.folk.length ? g.folk.reduce((sum, f) => sum + f.joy, 0) / g.folk.length : 0
export const costOf = (g: Glen, kind: MiracleId) => Math.max(1, COST[kind] - (g.level > 4 ? 1 : 0) - (kind === 'breeze' && has(g, 'flutes') ? 1 : 0) - (kind === 'spark' && isBuilt(g, 'library') ? 1 : 0))
export const glowCap = (g: Glen) => 30 + 12 * (g.level - 1)
export const bondOf = (a: Folk, b: number) => a.bonds[b] ?? 0
export const relation = (a: Folk, b: Folk) => a.love === b.id ? 'love' : bondOf(a, b.id) >= 55 ? 'dear' : bondOf(a, b.id) >= 25 ? 'friend' : bondOf(a, b.id) <= -8 ? 'cross' : 'known'

/** Texts are looked up by key, so a saved chronicle can be read in either language. */
export function textOf(key: string): Text {
  const [kind, id, part] = key.split(':')
  if (kind === 'solo') return SOLO.find(h => h.id === id)!.text
  if (kind === 'pair') return PAIRS.find(h => h.id === id)!.text
  if (kind === 'wish') return wishById.get(id)!.done
  if (kind === 'quarrel') return QUARRELS[+id]
  if (kind === 'story') return part === 'end' ? storyById.get(id as StoryId)!.end : storyById.get(id as StoryId)!.steps[+part].done
  if (kind === 'make') return CREATIONS[id] ?? CREATIONS.other
  if (kind === 'guest') return part ? GUESTS[id as GuestId][part as 'a' | 'b'].out : GUESTS[id as GuestId].say
  return LIFE[id as keyof typeof LIFE]
}
const moreWord = (more: string | undefined, part: 'n' | 'm'): Text | undefined => {
  if (!more) return undefined
  const [kind, id] = more.split(':')
  if (kind === 'work') return WORK_WORDS[id as WorkId].name
  if (kind === 'hall') return part === 'n' ? roomById.get(id as RoomId)!.name : HALLS[id as RoomId].keep
  if (kind === 'field') return id === 'field1' ? T('河边田', 'The river field') : WORK_WORDS[id as 'field2'].name
  return undefined
}
export function tellEntry(entry: Pick<Entry, 'key' | 'who' | 'more'>, locale: Locale) {
  const [a, b, c] = entry.who.map(n => NAMES[n]?.[locale] ?? '')
  const said = fill(textOf(entry.key), locale, { a, b, c, n: moreWord(entry.more, 'n')?.[locale] ?? '', m: moreWord(entry.more, 'm')?.[locale] ?? '' })
  return said ? said[0].toUpperCase() + said.slice(1) : said
}
function tell(g: Glen, key: string, who: readonly Folk[], kind: Entry['kind'], options: { big?: boolean; more?: string } = {}) {
  const entry: Entry = { id: ++g.count, t: g.t, key, who: who.map(f => f.name), kind, big: !!options.big, ...(options.more ? { more: options.more } : {}) }
  g.log.push(entry); if (g.log.length > 220) g.log.splice(0, g.log.length - 220)
  for (const f of who) { f.memories.push({ t: g.t, key, who: entry.who, ...(options.more ? { more: options.more } : {}) }); if (f.memories.length > 9) f.memories.shift() }
  g.events.push({ type: 'log', entry })
}

// ---- Getting about ---------------------------------------------------------------------------------------------------
const maps = new Map<boolean, ReturnType<typeof roadMap>>()
const roads = (g: Glen) => { const open = g.works.includes('footbridge'); if (!maps.has(open)) maps.set(open, roadMap(() => open)); return maps.get(open)! }
const GROUND = -99, GATE: XZ = { x: 20.2, z: 18.2 }
const errand = (act: Act, at: XZ & { y?: number; face?: number }, gate: string, mins: number, more: Partial<Errand> = {}): Errand => ({ act, x: at.x, z: at.z, y: at.y ?? 0, face: at.face ?? 0, gate, plot: '', indoors: false, mins, held: '', sit: false, hall: '', ...more })
/** How far somebody has to walk to a place. */
const walkTo = (g: Glen, f: Folk, to: XZ & { gate: string }) => { let far = 0, at: XZ = f; for (const p of [...roads(g)(f.gate, to.gate), to]) { far += Math.hypot(p.x - at.x, p.z - at.z); at = p } return far }
/** Sends somebody along the roads to a place; what they do there begins on arrival. */
export function send(g: Glen, f: Folk, to: Errand) {
  const way: number[] = [...f.back]; let last = f.gate
  const line = roads(g)(last, to.gate); for (const p of line) way.push(p.x, p.z, GROUND); last = to.gate
  const lead: number[] = []
  if (to.hall) { lead.push(GATE.x, GATE.z - 1, GROUND, GATE.x, 21.2, GROUND); for (const [x, y] of wayDown(to.hall)) lead.push(x, 21.2, y); lead[lead.length - 3] = to.x }
  else if (to.plot) { const p = plotById.get(to.plot); if (p) for (const q of approach(p).slice(1)) lead.push(q.x, q.z, GROUND) }
  if (!to.hall) lead.push(to.x, to.z, GROUND)
  f.way = [...way, ...lead]; f.back = []
  // The way back to the crossing is the same line walked the other way.
  for (let i = lead.length - 6; i >= 0; i -= 3) f.back.push(lead[i], lead[i + 1], lead[i + 2])
  f.gate = to.gate; f.next = to; f.act = 'walk'; f.inside = ''; f.sit = false; f.y = 0; f.held = to.held === 'cup' || to.held === 'loaf' ? '' : to.held
}
function walk(g: Glen, f: Folk) {
  let left = .31 * f.pace * (g.sky.now === 'snow' ? .86 : 1) * (g.sky.now === 'rain' ? 1.12 : 1)
  while (f.way.length && left > 0) {
    const [x, z, y] = f.way, deep = y > GROUND, dy = deep ? y - (f.deep > GROUND ? f.deep : .9) : 0, dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz, dy)
    if (d <= left) { f.x = x; f.z = z; f.deep = y; f.way.splice(0, 3); left -= d; continue }
    const k = left / d; f.x += dx * k; f.z += dz * k; if (deep) f.deep = (f.deep > GROUND ? f.deep : .9) + dy * k
    if (Math.hypot(dx, dz) > .02) f.face = Math.atan2(dx, dz) * 180 / Math.PI
    left = 0
  }
  if (!f.way.length && f.next) { const e = f.next; f.next = null; f.act = e.act; f.until = g.t + e.mins; f.inside = e.indoors ? e.plot : ''; f.face = e.face; f.y = e.y; f.sit = e.sit; f.held = e.held; arrive(g, f, e) }
}

// ---- What people do --------------------------------------------------------------------------------------------------
const lean = (f: Folk) => ((f.look % 13) / 13 - .5) * 1.2
const taken = (g: Glen, me: Folk, x: number, z: number) => g.folk.some(f => f !== me && Math.hypot((f.next?.x ?? f.x) - x, (f.next?.z ?? f.z) - z) < .45 && !(f.next ? f.next.indoors : f.inside))
const atPlot = (g: Glen, f: Folk, plot: string, use: 'work' | 'guest', act: Act, mins: number, held: Held = ''): Errand | null => {
  const p = plotById.get(plot); if (!p || !isBuilt(g, plot)) return null
  const free = STANDS[p.work === 'home' ? 'home' : p.work]?.[use].filter(s => { const at = standAt(p, s); return !taken(g, f, at.x, at.z) }) ?? []; if (!free.length) return null
  const s: Stand = pick(g, free), at = standAt(p, s); return errand(act, at, p.gate, mins, { plot, held, sit: !!s.sit })
}
const inPlot = (plot: string, act: Act, mins: number): Errand => { const p = plotById.get(plot)!; return errand(act, p, p.gate, mins, { plot, indoors: true }) }
const atSpot = (g: Glen, f: Folk, kind: SpotKind, act: Act, mins: number, held: Held = ''): Errand | null => {
  const list = SPOTS.filter(s => s.kind === kind), s = pick(g, list); if (!s) return null
  for (let i = 0; i < 6; i++) { const a = roll(g) * 6.28, r = i ? .8 + i * .22 : kind === 'fish' || kind === 'paint' ? 0 : .5, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r * (kind === 'fish' ? .2 : 1); if (!taken(g, f, x, z)) return errand(act, { x, z, face: kind === 'fish' ? s.x < -8 ? 90 : -90 : kind === 'view' ? 0 : (roll(g) - .5) * 120 }, s.gate, mins, { held, sit: act === 'picnic' || act === 'rest' }) }
  return null
}
const goHome = (f: Folk, act: Act, mins: number): Errand => inPlot(f.home, act, mins)
const wet = (g: Glen) => g.sky.now === 'rain' || g.sky.now === 'snow'

function toWork(g: Glen, f: Folk): Errand | null {
  const mins = between(g, 130, 200), season = seasonOf(g)
  if (g.site && (f.job === 'wood' || f.job === '') && f.age !== 'kid' && (f.age === 'grown' || f.job === 'wood') && g.folk.filter(o => o !== f && (o.next?.act ?? o.act) === 'build').length < 3) { const e = siteStand(g, f); if (e) return e }
  switch (f.job) {
    case 'farm': {
      if (season === 3) return atSpot(g, f, 'forest', 'chop', mins, 'axe')
      const field = [...g.fields].sort((a, b) => (b.grow >= 1 ? 2 : 0) + (1 - b.wet) - (a.grow >= 1 ? 2 : 0) - (1 - a.wet) + (roll(g) - .5) * .4)[0], at = FIELDS.find(q => q.id === field?.id); if (!at) return null
      return errand('farm', { x: at.x + (roll(g) - .5) * (at.w - 1.4), z: at.z + (roll(g) - .5) * (at.d - 1.4), face: roll(g) < .5 ? 90 : -90 }, at.gate, mins, { held: field.grow >= 1 ? 'basket' : 'can' })
    }
    case 'wood': return atSpot(g, f, 'forest', 'chop', mins, 'axe')
    case 'flock': return atSpot(g, f, 'pasture', 'flock', mins)
    case 'bakery': return inPlot('bakery', 'bake', mins)
    case 'teahouse': return atPlot(g, f, 'teahouse', 'work', 'serve', mins, 'cup') ?? inPlot('teahouse', 'serve', mins)
    case 'school': return inPlot('school', 'teach', mins)
    case 'mill': return inPlot('mill', 'mill', mins)
    case 'sawmill': return atPlot(g, f, 'sawmill', 'work', 'saw', mins)
    case 'smithy': return atPlot(g, f, 'smithy', 'work', 'forge', mins, 'hammer')
    case 'kiln': return roll(g) < .4 ? atPlot(g, f, 'kiln', 'guest', 'paint', mins, 'brush') : inPlot('kiln', 'pot', mins)
    case 'library': return inPlot('library', 'read', mins)
    case 'greenhouse': return roll(g) < .5 ? atPlot(g, f, 'greenhouse', 'guest', 'tend', mins, 'can') : inPlot('greenhouse', 'tend', mins)
    case 'apiary': return atPlot(g, f, 'apiary', 'work', 'tend', mins, 'can')
    case 'market': return atPlot(g, f, 'market', 'work', 'sell', mins)
    case 'dock': return atPlot(g, f, 'dock', 'work', 'fish', mins, 'rod')
    case 'bath': return atPlot(g, f, 'bath', 'work', 'serve', mins)
    case 'stage': return atPlot(g, f, 'stage', 'work', 'act', mins, 'lute')
    default: return null
  }
}
function siteStand(g: Glen, f: Folk): Errand | null {
  const site = g.site; if (!site) return null
  if (site.work === 'footbridge') return errand('build', { x: -7.9 + (roll(g) - .5), z: -6.3 + (roll(g) - .5) * 1.6, face: -90 }, 'grove', between(g, 90, 150), { held: 'hammer' })
  if (site.work === 'lamps') { const n = pick(g, ['square', 'corner', 'east', 'south', 'cross', 'north']); return errand('build', { x: NODES[n].x + .9, z: NODES[n].z + .7, face: -120 }, n, between(g, 60, 100), { held: 'hammer' }) }
  const field = FIELDS.find(q => q.id === site.plot); if (field) return errand('build', { x: field.x + (roll(g) - .5) * 4, z: field.z + (roll(g) - .5) * 3, face: 0 }, field.gate, between(g, 90, 150), { held: 'hammer' })
  const p = plotById.get(site.plot)!, sides: Stand[] = [{ u: -2.7, v: 1.6, face: 90 }, { u: 2.75, v: 1.2, face: -90 }, { u: -1.2, v: 2.95, face: 180 }, { u: 1.4, v: 2.95, face: 180 }]
  for (const s of sides) { const at = standAt(p, s); if (!taken(g, f, at.x, at.z)) return errand('build', at, p.gate, between(g, 90, 150), { plot: p.id, held: 'hammer' }) }
  return null
}
function lunch(g: Glen, f: Folk): Errand {
  const mins = between(g, 45, 75), r = roll(g)
  if (r < .34) { const e = atPlot(g, f, 'teahouse', 'guest', 'sip', mins, 'cup'); if (e) return e }
  if (r < .66) { const e = atPlot(g, f, 'bakery', 'guest', 'eat', mins, 'loaf'); if (e) return e }
  if (r < .8 && !wet(g) && seasonOf(g) !== 3) { const e = atSpot(g, f, 'picnic', 'picnic', mins, 'loaf'); if (e) return e }
  if (r < .9) { const e = atPlot(g, f, 'market', 'guest', 'eat', mins, 'loaf'); if (e) return e }
  return goHome(f, 'eat', mins)
}
function leisure(g: Glen, f: Folk): Errand {
  const h = hourOf(g), mins = between(g, 70, 130), bad = wet(g), season = seasonOf(g), late = h > 18.5, options: [number, () => Errand | null][] = []
  const add = (w: number, make: () => Errand | null) => { if (w > 0) options.push([w, make]) }
  add(f.age === 'old' ? 1.6 : .7, () => goHome(f, 'rest', mins))
  add(bad ? .4 : 1.5, () => { const a = roll(g) * 6.28, r = SQUARE.r - .9; return errand(roll(g) < .5 ? 'stroll' : 'rest', { x: SQUARE.x + Math.cos(a) * r, z: SQUARE.z + Math.sin(a) * r, face: Math.cos(a) > 0 ? -90 : 90 }, 'plaza', mins) })
  add(1.6, () => atPlot(g, f, 'teahouse', 'guest', 'sip', mins, 'cup'))
  add(late ? 2.4 : .8, () => atPlot(g, f, 'stage', 'guest', 'watch', mins))
  add(f.age === 'old' ? 2 : 1, () => atPlot(g, f, 'bath', 'guest', 'bathe', mins))
  add(f.trait === 'curious' || f.trait === 'slow' ? 1.6 : .6, () => isBuilt(g, 'library') ? inPlot('library', 'read', mins) : null)
  add(h < 18 ? .9 : 0, () => atPlot(g, f, 'market', 'guest', 'stroll', mins, 'basket'))
  if (!bad) {
    add(f.trait === 'dreamer' ? 2 : .9, () => atSpot(g, f, 'view', 'view', mins)); add(f.age === 'kid' ? 0 : .8, () => atSpot(g, f, 'fish', 'fish', mins, 'rod')); add(f.age === 'kid' ? 3.4 : 0, () => atSpot(g, f, 'play', 'play', mins))
    add(season < 3 && f.age !== 'old' && h < 18 ? .6 : 0, () => atSpot(g, f, 'kite', 'stroll', mins)); add(f.trait === 'dreamer' || f.trait === 'shy' ? 1.3 : .4, () => atSpot(g, f, 'paint', 'paint', mins, 'brush')); add(season < 3 ? .8 : 0, () => atSpot(g, f, 'picnic', 'picnic', mins)); add(1, () => atSpot(g, f, 'bench', 'rest', mins)); add(1.1, () => atSpot(g, f, 'tree', 'rest', mins))
    add(g.marks.includes('bench') ? 1.4 : 0, () => errand('rest', { x: LANDMARKS.bench.x - .2, z: LANDMARKS.bench.z + (roll(g) < .5 ? -.35 : .35), face: -90, y: .1 }, 'west', mins, { sit: true }))
    add(g.marks.includes('lamb') && f.age !== 'grown' ? 1 : 0, () => atSpot(g, f, 'pasture', 'flock', mins)); add(g.marks.includes('sunring') ? .7 : 0, () => errand('rest', { x: LANDMARKS.sunring.x + .1, z: LANDMARKS.sunring.z + .1, y: .12 }, 'southeast', mins, { sit: true }))
  }
  // Friends like to go and see each other.
  const near = g.folk.filter(o => o !== f && !o.inside && !o.next && o.deep <= GROUND && o.act !== 'sleep' && o.act !== 'wish' && o.act !== 'bathe' && !o.sit && bondOf(f, o.id) >= 20)
  if (near.length) add(f.trait === 'warm' ? 3 : 1.8, () => { const o = pick(g, near), a = roll(g) * 6.28; return errand('chat', { x: o.x + Math.cos(a) * .8, z: o.z + Math.abs(Math.sin(a)) * .8, face: Math.atan2(-Math.cos(a), -Math.abs(Math.sin(a))) * 180 / Math.PI }, o.gate, mins) })
  for (let i = 0; i < 5; i++) { const total = options.reduce((s, o) => s + o[0], 0); let r = roll(g) * total; const o = options.find(q => (r -= q[0]) <= 0) ?? options[0], e = o[1](); if (e) return e }
  return goHome(f, 'rest', mins)
}
/** Drops whatever somebody is doing, unless it is a wish. Out on the road they turn off at the next crossing. */
function recall(g: Glen, f: Folk) {
  const act = f.next?.act ?? f.act; if (act === 'wish' || act === 'explore' || f.deep > GROUND || f.next?.gate === 'plaza') return
  if (!f.next) { f.until = g.t; return }
  for (let i = 0; i < f.way.length; i += 3) {
    const at = Object.keys(NODES).find(n => Math.hypot(NODES[n].x - f.way[i], NODES[n].z - f.way[i + 1]) < .05)
    if (at) { f.back = f.way.slice(0, i + 3); f.gate = at; decide(g, f); return }
  }
}
function decide(g: Glen, f: Folk) {
  const h = hourOf(g), wake = (f.age === 'old' ? 5.6 : f.age === 'kid' ? 6.8 : 6.2) + lean(f) * .6, bed = (f.age === 'kid' ? 20.4 : f.age === 'old' ? 21 : 21.8) + lean(f) + (festive(g) ? 2 : 0)
  if (h >= bed || h < wake) { if (f.act === 'sleep' && f.inside === f.home) { f.until = g.t + 20; return } send(g, f, goHome(f, 'sleep', 30)); return }
  if (f.act === 'sleep') { f.act = 'eat'; f.until = g.t + between(g, 15, 55); return }
  if (gathering(g) || g.dance > g.t && h >= 18) {
    // On the night of the Harvest Feast half the town sits at the long table, and the others dance inside its curve.
    const early = h < 18, feast = gathering(g) && seasonOf(g) === 2, seats = feast && roll(g) < .55 ? SEATS.filter(s => !taken(g, f, s.x, s.z)) : []
    if (seats.length) { send(g, f, errand('eat', pick(g, seats), 'plaza', Math.min(between(g, 50, 100), (23 - h) * HOUR), { held: roll(g) < .5 ? 'cup' : 'loaf', sit: true })); return }
    const a = (f.id * 2.39996) % 6.28, r = 1.5 + (f.id * 7 % 5) * (feast ? .3 : .55)
    send(g, f, errand(early ? roll(g) < .6 ? 'chat' : 'stroll' : roll(g) < .7 ? 'dance' : 'cheer', { x: SQUARE.x + Math.cos(a) * r, z: SQUARE.z + Math.sin(a) * r, face: Math.atan2(-Math.cos(a), -Math.sin(a)) * 180 / Math.PI }, 'plaza', early ? (18 - h) * HOUR : between(g, 40, 90))); return
  }
  let e: Errand | null = null
  if (h >= 12 && h < 13.6 && f.act !== 'eat' && f.act !== 'sip' && f.act !== 'picnic') e = lunch(g, f)
  else if (h < 12 || h >= 13.6 && h < 16.8) e = f.age === 'kid' ? h < 12 && isBuilt(g, 'school') ? inPlot('school', 'learn', (12 - h) * HOUR + 5) : null : toWork(g, f)
  send(g, f, e ?? leisure(g, f))
}
/** Things that happen the moment somebody gets to work, back home or to a hall. */
function arrive(g: Glen, f: Folk, e: Errand) {
  if (e.act === 'wish') { const w = g.wishes.find(q => q.id === f.wish); if (w && !w.open) { w.open = true; w.x = e.x; w.z = e.z; w.until = g.t + (w.story ? 14 : 9) * HOUR; g.events.push({ type: 'wish', id: w.id }) } }
  if (e.act === 'explore' && e.hall) f.until = g.t + 80
  // Whoever was still on the way somewhere else turns round and comes along.
  else if (gathering(g) && e.gate !== 'plaza' && e.act !== 'wish' && e.act !== 'sleep') f.until = g.t
}

// ---- A step ----------------------------------------------------------------------------------------------------------
export function step(g: Glen) {
  g.t++
  const minute = g.t % DAY, h = minute / HOUR
  if (minute === 5 * HOUR) dawn(g)
  if (minute === 5 * HOUR || minute === 14 * HOUR) turnSky(g)
  if (minute === 16.5 * HOUR && lastDay(g)) for (const f of g.folk) recall(g, f)
  if (minute === 18 * HOUR) { supper(g); if (lastDay(g)) { g.events.push({ type: 'festival', season: seasonOf(g) }); tell(g, 'life:fest' + seasonOf(g), [], 'town', { big: true }); for (const f of g.folk) { cheer(f, 7); if (f.act !== 'wish' && !f.next) f.until = g.t } } }
  if (minute === 0 && Math.floor(calendar(g)) % SEASON_DAYS === 0) { if (g.chapter && !g.won) g.late++; else newSeason(g) }
  for (const f of g.folk) {
    if (f.way.length) walk(g, f)
    else if (f.act !== 'wish' && g.t >= f.until) { finish(g, f); decide(g, f) }
    if ((g.t + f.id * 7) % 20 === 0) small(g, f)
  }
  if (g.t % 10 === 0) { town(g); fields(g); meetings(g); wishes(g); scoutOut(g); if (h >= 20 || h < 1.5) glowUp(g) }
  if (minute === 4.5 * HOUR) settle(g)
  for (const p of g.plan) if (p.t === g.t) { if (p.wish) makeWish(g, wishById.get(p.wish)!); if (p.story) beginStory(g, p.story); if (p.guest) call(g, p.guest); if (p.sky) g.sky.now = p.sky }
  if (g.t % 10 === 0) judge(g)
}
export function run(g: Glen, steps: number) { for (let i = 0; i < steps; i++) step(g) }

function newSeason(g: Glen) {
  const s = seasonOf(g); g.events.push({ type: 'season', season: s }); tell(g, 'life:' + ['spring', 'summer', 'autumn', 'winter'][s], [], 'town', { big: true })
  if (s === 0 && g.t - g.t0 > DAY * 2) {
    for (const f of g.folk) if (f.age === 'kid' && g.t - (g.told['born' + f.id] ?? 0) > YEAR * .7) { f.age = 'grown'; f.job = ''; tell(g, 'life:grown', [f], 'life'); break }
    const pairs = g.folk.filter(f => f.love > f.id && !g.folk.some(k => k.age === 'kid' && k.home === f.home)), one = pairs[0]
    if (one && g.folk.length < 40) { const other = folkById(g, one.love)!, kid = addFolk(g, one.home, 'kid'); if (kid) { kid.bonds[one.id] = one.bonds[kid.id] = 60; kid.bonds[other.id] = other.bonds[kid.id] = 60; tell(g, 'life:child', [one, other, kid], 'life', { big: true }) } }
  }
  for (const f of g.fields) if (s === 3) { f.grow = 0; f.crop = 'sprout' }
}
const CHANCE: readonly Record<Weather, number>[] = [{ clear: 5, cloud: 3, rain: 1.6, mist: 1, snow: 0 }, { clear: 7, cloud: 2, rain: 1.2, mist: .3, snow: 0 }, { clear: 4, cloud: 3, rain: 1.5, mist: 1.6, snow: 0 }, { clear: 4, cloud: 3, rain: 0, mist: .8, snow: 2.4 }]
const drawSky = (g: Glen, season: number): Weather => { const c = CHANCE[season], keys = Object.keys(c) as Weather[]; let r = roll(g) * keys.reduce((s, k) => s + c[k], 0); return keys.find(k => (r -= c[k]) <= 0) ?? 'clear' }
function turnSky(g: Glen) {
  g.sky.now = g.sky.next.shift() ?? 'clear'
  while (g.sky.next.length < 4) g.sky.next.push(drawSky(g, Math.floor((calendar(g) + g.sky.next.length * .5 + .5) / SEASON_DAYS) % 4))
  // Festivals always get a clear sky.
  if (lastDay(g) && hourOf(g) > 13 && (g.sky.now === 'rain' || g.sky.now === 'cloud' || g.sky.now === 'mist')) g.sky.now = 'clear'
  // Sometimes the sky is kind and does the work by itself.
  if (wet(g)) for (const w of [...g.wishes]) if (w.open) offer(g, w, 'rain')
}
function supper(g: Glen) {
  const need = g.folk.reduce((s, f) => s + (f.age === 'kid' ? .32 : .48), 0); g.food -= need
  if (g.food < 0) { g.food = 0; for (const f of g.folk) cheer(f, -5); if (g.t - (g.told.hungry ?? -1e9) > DAY * 2) { g.told.hungry = g.t; tell(g, 'life:hungry', [], 'town') } }
}
function dawn(g: Glen) {
  g.events.push({ type: 'dawn' }); g.today = 0; tally(g, 'dawns')
  // Food, comfort and friends set the level that joy drifts to.
  const comfort = ['bakery', 'teahouse', 'school', 'kiln', 'library', 'market', 'bath', 'stage', 'greenhouse', 'apiary'].filter(p => isBuilt(g, p)).length
  for (const f of g.folk) { const friends = Object.values(f.bonds).filter(b => b >= 25).length; cheer(f, (42 + Math.min(18, friends * 5) + comfort * 1.6 + (f.love ? 6 : 0) + g.marks.length * 1.2 - f.joy) * .1); for (const k in f.bonds) if (f.bonds[k] < 0) { f.bonds[k] += 3; if (f.bonds[k] >= 0) { const o = folkById(g, +k); if (o && o.id > f.id) { o.bonds[f.id] = f.bonds[k] = 6; tell(g, 'life:peace', [f, o], 'life') } } } }
  if (isBuilt(g, 'dock')) g.food += 1.6; if (isBuilt(g, 'greenhouse')) g.food += 2.2; if (isBuilt(g, 'apiary') && seasonOf(g) < 3) g.food += 1; if (g.marks.includes('lamb')) g.food += 1; if (g.marks.includes('redsail') && seasonOf(g) < 3) g.food += 1.2
  if (g.moving > 0) newcomers(g)
  if (!g.site && !g.offers.length) propose(g)
  if (g.guestDay > 0 && dayOf(g) >= g.guestDay && !g.guest) { const s = seasonOf(g), list = (Object.keys(GUESTS) as GuestId[]).filter(id => (id !== 'owl' || s === 3 || s === 2) && (id !== 'koi' || s !== 3) && g.told['guest' + id] === undefined), all = list.length ? list : (Object.keys(GUESTS) as GuestId[]).filter(id => id !== 'owl' || s === 3); call(g, pick(g, all)); g.guestDay = dayOf(g) + (g.marks.includes('spyglass') ? 3 : 4) }
  if (!g.story && !g.wishes.some(w => w.story) && g.storyWait > 0 && dayOf(g) >= g.storyWait) { const s = seasonOf(g), list = STORIES.filter(q => !g.marks.includes(q.id) && (!q.seasons || q.seasons.includes(s))); for (let i = 0; i < 4 && list.length; i++) if (beginStory(g, pick(g, list).id)) break }
}

// ---- Joy, happenings, bonds ------------------------------------------------------------------------------------------
const fits = (g: Glen, h: Happening, f: Folk) => { const at = hourOf(g); return (!h.acts || h.acts.includes(f.act)) && (!h.ages || h.ages.includes(f.age)) && (!h.traits || h.traits.includes(f.trait)) && (!h.seasons || h.seasons.includes(seasonOf(g))) && (!h.weather || h.weather.includes(g.sky.now)) && (!h.hours || at >= h.hours[0] && at < h.hours[1]) }
function small(g: Glen, f: Folk) {
  if (f.act === 'sip' || f.act === 'bathe' || f.act === 'watch' || f.act === 'picnic' || f.act === 'dance') cheer(f, .5)
  const chance = f.act === 'sleep' ? .0012 : f.way.length ? .006 : .02; if (f.act === 'wish' || f.deep > GROUND || roll(g) > chance) return
  const list = SOLO.filter(h => fits(g, h, f) && g.t - (g.told[h.id] ?? -1e9) > DAY * 3); if (!list.length) return
  const h = pick(g, list); g.told[h.id] = g.t; cheer(f, h.joy); tell(g, 'solo:' + h.id, [f], 'day'); g.events.push({ type: 'feel', who: f.id, icon: h.joy < 1 ? 'sweat' : h.id === 'dream' ? 'zzz' : pick(g, ['note', 'star', 'leaf']) })
}
/** Changes a friendship on both sides and notices when it becomes something new. */
export function tie(g: Glen, a: Folk, b: Folk, by: number) {
  const before = bondOf(a, b.id), warm = by > 0 ? by * (has(g, 'doors') ? 1.35 : 1) : by, after = Math.max(-30, Math.min(100, before + warm)); a.bonds[b.id] = b.bonds[a.id] = Math.round(after * 10) / 10
  if (before < 25 && after >= 25) { tell(g, 'life:friend', [a, b], 'life', { big: g.chapter > 0 }); g.events.push({ type: 'bond', a: a.id, b: b.id, up: true }); cheer(a, 5); cheer(b, 5) }
  if (before < 55 && after >= 55) { tell(g, 'life:dear', [a, b], 'life'); g.events.push({ type: 'bond', a: a.id, b: b.id, up: true }); cheer(a, 6); cheer(b, 6) }
  if (after >= 80 && a.age === 'grown' && b.age === 'grown' && !a.love && !b.love && a.home !== b.home) { a.love = b.id; b.love = a.id; tally(g, 'loves'); tell(g, 'life:love', [a, b], 'life', { big: true }); g.events.push({ type: 'bond', a: a.id, b: b.id, up: true }); for (const f of g.folk) cheer(f, 4) }
}
const IDLE = new Set<Act>(['rest', 'eat', 'sip', 'picnic', 'view', 'play', 'chat', 'dance', 'bathe', 'watch', 'stroll', 'cheer', 'flock', 'serve', 'sell', 'learn', 'fish'])
function meetings(g: Glen) {
  const out = g.folk.filter(f => !f.way.length && IDLE.has(f.act) && f.deep <= GROUND)
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
    const a = out[i], b = out[j]; if (a.inside !== b.inside || Math.abs(a.x - b.x) > 2.3 || Math.abs(a.z - b.z) > 2.3) continue
    const key = a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`; if (g.t - (g.met[key] ?? -1e9) < 7 * HOUR || roll(g) > .16) continue
    g.met[key] = g.t
    const cold = !g.calm && bondOf(a, b.id) < 40 && roll(g) < .055 + (a.trait === 'stubborn' ? .05 : 0) + (b.trait === 'stubborn' ? .05 : 0) - (a.trait === 'warm' || b.trait === 'warm' ? .04 : 0)
    if (cold) { tie(g, a, b, -24 - bondOf(a, b.id)); cheer(a, -4); cheer(b, -4); tell(g, 'quarrel:' + Math.floor(roll(g) * QUARRELS.length), [a, b], 'life'); g.events.push({ type: 'feel', who: a.id, icon: 'cross' }, { type: 'feel', who: b.id, icon: 'cross' }); continue }
    if (bondOf(a, b.id) < -5) continue
    const lit = g.casts.some(c => c.kind === 'lamp' && !c.hall && Math.hypot(c.x - a.x, c.z - a.z) < REACH.lamp), k = (a.inside === 'teahouse' || Math.hypot(a.x - 11.6, a.z + 3.4) < 3 ? 1.4 : 1) * (lit ? 1.5 : 1) * (g.marks.includes('bench') && Math.hypot(a.x - LANDMARKS.bench.x, a.z - LANDMARKS.bench.z) < 3 ? 1.5 : 1)
    const list = PAIRS.filter(h => (fits(g, { ...h, traits: undefined, ages: undefined }, a)) && (!h.ages || h.ages.includes(a.age) && h.ages.includes(b.age)) && (!h.traits || h.traits.includes(a.trait)) && g.t - (g.told[h.id] ?? -1e9) > DAY * 2)
    const notable = list.length && roll(g) < .45
    if (notable) { const h = pick(g, list); g.told[h.id] = g.t; tie(g, a, b, (h.bond ?? 4) * k); cheer(a, h.joy); cheer(b, h.joy); tell(g, 'pair:' + h.id, [a, b], 'day') } else { tie(g, a, b, 3.2 * k); cheer(a, 1); cheer(b, 1) }
    if (!a.sit && !b.sit && !a.inside && a.act !== 'fish' && b.act !== 'fish') { a.face = Math.atan2(b.x - a.x, b.z - a.z) * 180 / Math.PI; b.face = a.face + 180 }
    g.events.push({ type: 'feel', who: a.id, icon: notable ? 'heart' : 'note' })
  }
}

// ---- Fields, building, stores ----------------------------------------------------------------------------------------
const CROPS: readonly Field['crop'][] = ['cabbage', 'wheat', 'pumpkin', 'sprout'], GROW = [1, 1.15, .95, 0]
function fields(g: Glen) {
  const s = seasonOf(g)
  for (const f of g.fields) {
    f.wet = Math.max(0, Math.min(1, f.wet + (g.sky.now === 'rain' ? .022 : 0) - (has(g, 'well') ? .0021 : .0033) * (g.sky.now === 'clear' ? 1.25 : .8)))
    f.grow = Math.min(1, f.grow + .0036 * GROW[s] * (f.wet > .14 ? 1 : .2) * (g.marks.includes('sunring') && g.casts.some(c => c.kind === 'sun' && near(c, FIELDS.find(q => q.id === f.id)!, 9)) ? 1.8 : 1))
  }
}
function reap(g: Glen, f: Field) {
  const size = f.id === 'field3' ? 14 : f.id === 'field2' ? 10 : 11, got = Math.round(size * (isBuilt(g, 'mill') ? 1.33 : 1) * (has(g, 'seeds') ? 1.2 : 1)); g.food += got; tally(g, 'harvest', got); f.grow = 0; f.wet = Math.min(f.wet, .5); f.crop = CROPS[seasonOf(g)]
  const by = g.folk.filter(q => q.act === 'farm'); for (const q of by) cheer(q, 4); tell(g, 'life:harvest', [], 'town', { more: 'field:' + f.id })
}
/** What an hour or two of work leaves behind. */
function finish(g: Glen, f: Folk) {
  if (f.act === 'farm') { const at = [...FIELDS].sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0], field = g.fields.find(q => q.id === at.id); if (field) { if (field.grow >= 1) reap(g, field); else { field.wet = Math.min(1, field.wet + .13); field.grow = Math.min(1, field.grow + .02) } } }
  if (f.act === 'chop') g.wood += isBuilt(g, 'sawmill') ? 2.1 : 1.4
  if (f.act === 'saw') g.wood += .8
  if (f.act === 'fish' && f.held === 'rod') { g.food += .7; if (roll(g) < .3) g.events.push({ type: 'feel', who: f.id, icon: 'food' }) }
  if (f.act === 'explore' && g.scout?.who === f.id) found(g, f)
}
const PRICE: Readonly<Record<WorkId, readonly [number, number, number]>> = { cottage: [12, 6, 13], field2: [5, 2, 7], field3: [7, 3, 9], mill: [14, 4, 16], bakery: [11, 4, 13], teahouse: [13, 4, 14], school: [13, 5, 15], smithy: [13, 4, 14], kiln: [11, 3, 13], library: [18, 6, 20], sawmill: [10, 3, 11], greenhouse: [15, 4, 15], apiary: [8, 3, 9], market: [8, 3, 9], dock: [10, 3, 11], bath: [16, 5, 17], stage: [12, 4, 13], footbridge: [9, 2, 10], lamps: [9, 2, 8] }
export const priceOf = (work: WorkId) => { const [wood, food] = PRICE[work]; return { wood, food } }
export const affords = (g: Glen, work: WorkId) => g.wood >= PRICE[work][0] && g.food >= PRICE[work][1]
const HOMES = PLOTS.filter(p => p.work === 'home').map(p => p.id)
export const doneWork = (g: Glen, work: WorkId) => work === 'cottage' ? !HOMES.some(h => !isBuilt(g, h)) : work === 'field2' || work === 'field3' ? g.fields.some(f => f.id === work) : work === 'footbridge' || work === 'lamps' ? g.works.includes(work) : isBuilt(g, work)
const AFTER: Partial<Record<WorkId, WorkId>> = { field3: 'field2', library: 'school', stage: 'teahouse', bath: 'teahouse', greenhouse: 'field2', smithy: 'sawmill' }
function propose(g: Glen) {
  const order: WorkId[] = ['bakery', 'cottage', 'mill', 'teahouse', 'field2', 'sawmill', 'lamps', 'school', 'cottage', 'apiary', 'footbridge', 'market', 'kiln', 'dock', 'field3', 'smithy', 'stage', 'greenhouse', 'bath', 'library']
  const list = order.filter((w, i) => order.indexOf(w) === i && !doneWork(g, w) && (!g.allow || g.allow.includes(w)) && (!AFTER[w] || doneWork(g, AFTER[w]!) || g.allow?.includes(w))); if (!list.length) return
  const out: WorkId[] = [], homes = g.built.filter(b => b.startsWith('h')).length; if (list.includes('cottage') && g.built.length - homes >= homes - 3) out.push('cottage')
  for (const w of list) if (out.length < 3 && !out.includes(w) && (w !== 'cottage' || out.length === 2 && roll(g) < .5)) out.push(w)
  g.offers = out; g.events.push({ type: 'offers' })
}
function town(g: Glen) {
  const site = g.site
  if (site) {
    const hands = g.folk.filter(f => f.act === 'build' && !f.way.length).length; site.done += (hands * (isBuilt(g, 'smithy') ? 1.35 : 1) + (hourOf(g) > 7 && hourOf(g) < 19 ? .3 : .05)) / 6
    if (site.done >= site.need) {
      g.site = null; tally(g, 'built'); tally(g, 'built-' + site.work)
      if (site.work === 'field2' || site.work === 'field3') g.fields.push({ id: site.work, crop: CROPS[seasonOf(g)], grow: 0, wet: .6 })
      else if (site.work === 'footbridge' || site.work === 'lamps') g.works.push(site.work); else g.built.push(site.plot)
      if (site.work === 'cottage') g.moving++
      hire(g); for (const f of g.folk) { cheer(f, 5); if (f.act === 'build') { f.act = 'cheer'; f.held = ''; f.until = g.t + 40 } }
      tell(g, 'life:built', [], 'town', { big: true, more: 'work:' + site.work }); g.events.push({ type: 'built', plot: site.plot, work: site.work })
    }
  } else if (!g.offers.length && hourOf(g) > 6 && hourOf(g) < 20 && g.t % 120 === 0) propose(g)
  g.casts = g.casts.filter(c => c.until > g.t)
  if (g.guest && g.t >= g.guest.until) g.guest = null
  // Fair weather and lamplight do people good.
  for (const c of g.casts) for (const f of g.folk) if (!f.inside && !f.way.length && near(c, f, REACH[c.kind])) cheer(f, c.kind === 'sun' ? .12 : c.kind === 'lamp' && !c.hall ? .14 : c.kind === 'rain' && f.age === 'kid' ? .1 : 0)
}
const JOBS: readonly (readonly [Job, number, string])[] = [['farm', 2, 'field1'], ['wood', 1, ''], ['bakery', 1, 'bakery'], ['mill', 1, 'mill'], ['teahouse', 1, 'teahouse'], ['farm', 3, 'field2'], ['school', 1, 'school'], ['sawmill', 1, 'sawmill'], ['wood', 2, ''], ['smithy', 1, 'smithy'], ['kiln', 1, 'kiln'], ['apiary', 1, 'apiary'], ['market', 1, 'market'], ['dock', 1, 'dock'], ['farm', 4, 'field3'], ['greenhouse', 1, 'greenhouse'], ['stage', 1, 'stage'], ['library', 1, 'library'], ['bath', 1, 'bath'], ['flock', 1, 'lamb'], ['market', 2, 'market'], ['stage', 2, 'stage'], ['wood', 3, '']]
export function hire(g: Glen) {
  for (const [job, n, needs] of JOBS) {
    if (needs === 'lamb' ? !g.marks.includes('lamb') : needs.startsWith('field') ? !g.fields.some(f => f.id === needs) : needs && !isBuilt(g, needs)) continue
    while (g.folk.filter(f => f.job === job).length < n) { const f = g.folk.find(q => q.age === 'grown' && !q.job) ?? (job !== 'wood' && job !== 'farm' && job !== 'smithy' && job !== 'sawmill' ? g.folk.find(q => q.age === 'old' && !q.job) : undefined); if (!f) break; f.job = job }
  }
}
/** Arrivals land in the pedlar's balloon on the meadow by the spring. */
export const LANDING = { x: 23.4, z: 13.4, gate: 'spring' } as const
function newcomers(g: Glen) {
  g.moving--; const home = HOMES.find(h => isBuilt(g, h) && !g.folk.some(f => f.home === h)); if (!home) return
  const group = household(g, home, roll(g) < .55 ? ['grown', 'grown', 'kid'] : roll(g) < .5 ? ['grown', 'old'] : ['grown', 'grown'])
  for (const [i, f] of group.entries()) { f.x = LANDING.x + i * .7; f.z = LANDING.z + (i % 2) * .5; f.gate = LANDING.gate; f.back = []; f.inside = ''; f.act = 'cheer'; f.until = g.t + 60 + i * 12; f.held = i ? 'sack' : 'pick' }
  hire(g); tally(g, 'arrived', group.length); tell(g, group.length > 1 ? 'life:arrive2' : 'life:arrive', group.slice(0, 2), 'life', { big: true }); g.events.push({ type: 'arrive', who: group.map(f => f.id) })
}
export function household(g: Glen, home: string, ages: readonly Age[]) {
  const group = ages.map(age => addFolk(g, home, age)).filter((f): f is Folk => !!f)
  for (const a of group) for (const b of group) if (a !== b) a.bonds[b.id] = 34 + Math.floor(roll(g) * 16)
  return group
}
export function addFolk(g: Glen, home: string, age: Age): Folk | undefined {
  const free = NAMES.map((_, i) => i).filter(i => !g.folk.some(f => f.name === i)); if (!free.length) return undefined
  const p = plotById.get(home)!, look = Math.floor(roll(g) * 1e6), trait = pick(g, TRAIT_IDS), used = g.folk.map(f => f.quirk), quirks = QUIRKS.map((_, i) => i).filter(i => !used.includes(i))
  const f: Folk = { id: ++g.count, name: pick(g, free), trait, quirk: quirks.length ? pick(g, quirks) : Math.floor(roll(g) * QUIRKS.length), age, look, home, job: '', x: p.x, z: p.z, y: 0, deep: GROUND, face: p.face, way: [], next: null, back: [], gate: p.gate, act: 'rest', until: g.t + Math.floor(roll(g) * 40), inside: home, held: '', sit: false, pace: (trait === 'slow' ? .82 : trait === 'curious' ? 1.12 : 1) * (age === 'old' ? .8 : age === 'kid' ? 1.12 : 1), joy: 50 + Math.floor(roll(g) * 12), bonds: {}, love: 0, wish: 0, memories: [] }
  const way = approach(p).slice(1).reverse(); for (const q of way) f.back.push(q.x, q.z, GROUND)
  g.told['born' + f.id] = g.t; g.folk.push(f); return f
}

// ---- Fireflies and the tree ------------------------------------------------------------------------------------------
function glowUp(g: Glen) {
  // A lamp-lit, happy home sends out its fireflies one by one through the evening.
  const boost = (has(g, 'mirror') ? 1.2 : 1) * (g.works.includes('lamps') ? 1.15 : 1) * (festive(g) ? 1.8 : 1) * (g.swarm > g.t ? 1.7 : 1) * (g.marks.includes('snowlamp') && seasonOf(g) === 3 ? 1.25 : 1)
  for (const home of g.built) { if (!home.startsWith('h')) continue; const here = g.folk.filter(f => f.home === home); if (!here.length) continue
    const want = here.reduce((s, f) => s + .8 + f.joy / 28, 0) * boost, k = g.casts.some(c => c.kind === 'lamp' && !c.hall && near(c, plotById.get(home)!, 9)) ? 1.5 : 1
    if (roll(g) < want * k / 33) g.flies.push({ id: ++g.count, home, gold: roll(g) < .04, n: Math.floor(roll(g) * 1000) }) }
  if (g.flies.length > 160) g.flies.splice(0, g.flies.length - 160)
}
/** At dawn half of the fireflies nobody gathered go to rest in the great tree. */
function settle(g: Glen) { const n = Math.round(g.flies.length / 2); g.flies = []; if (n) { gain(g, n); tally(g, 'rested', n) } }
function gain(g: Glen, n: number) { const before = g.glow; g.glow = Math.min(glowCap(g), g.glow + n); return g.glow - before }
export const nextLevel = (g: Glen) => g.level < 5 ? OFFERING[g.level - 1] : 0

// ---- Miracles --------------------------------------------------------------------------------------------------------
const near = (c: Cast, p: XZ, r: number) => { if (c.hall) return false; const dx = c.x2 - c.x, dz = c.z2 - c.z, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((p.x - c.x) * dx + (p.z - c.z) * dz) / l)) : 0; return Math.hypot(p.x - c.x - dx * t, p.z - c.z - dz * t) <= r }
export type Action =
  | { type: 'cast'; kind: MiracleId; x: number; z: number; x2?: number; z2?: number; who?: number; other?: number; hall?: RoomId }
  | { type: 'gather'; ids: number[] } | { type: 'offer' } | { type: 'build'; work: WorkId } | { type: 'answer'; pick: 'a' | 'b' } | { type: 'lantern' }
export function canCast(g: Glen, kind: MiracleId) { return g.known.includes(kind) && g.glow >= costOf(g, kind) }
export function act(g: Glen, a: Action): boolean {
  switch (a.type) {
    case 'cast': return cast(g, a)
    case 'gather': {
      const ids = new Set(a.ids), got = g.flies.filter(f => ids.has(f.id)); if (!got.length) return false
      g.flies = g.flies.filter(f => !ids.has(f.id)); const n = got.reduce((s, f) => s + (f.gold ? 3 : 1), 0)
      // Every sixth firefly of one sweep brings another light along, however many strokes the sweep takes.
      const run = g.t - (g.told.sweep ?? -99) < 8 ? g.tally.run ?? 0 : 0, bonus = Math.floor((run + got.length) / 6) - Math.floor(run / 6); g.told.sweep = g.t; g.tally.run = run + got.length
      tally(g, 'gather', got.length); gain(g, n + bonus); g.events.push({ type: 'gather', n, bonus }); return true
    }
    case 'offer': {
      const need = nextLevel(g); if (!need || g.glow < 1) return false
      const n = Math.min(Math.floor(g.glow), need - g.fed); g.glow -= n; g.fed += n; tally(g, 'offered', n)
      if (g.fed >= need) { g.fed = 0; g.level++; for (const m of LEVELS[g.level - 1]) if (!g.known.includes(m)) g.known.push(m); if (g.level > 3 && !g.gate) { g.gate = true; tell(g, 'life:gate', [], 'town', { big: true }) } for (const f of g.folk) cheer(f, 4); tell(g, 'life:tree', [], 'town', { big: true }); g.events.push({ type: 'level' }) }
      return true
    }
    case 'build': {
      if (g.site || !g.offers.includes(a.work) || !affords(g, a.work)) return false
      const plot = a.work === 'cottage' ? HOMES.find(h => !isBuilt(g, h))! : a.work, [wood, food, need] = PRICE[a.work]; g.wood -= wood; g.food -= food; g.site = { work: a.work, plot, done: 0, need }; g.offers = []
      tell(g, 'life:site', [], 'town', { more: 'work:' + a.work }); g.events.push({ type: 'site', work: a.work }); return true
    }
    case 'answer': return answer(g, a.pick)
    case 'lantern': if (!festive(g)) return false; tally(g, 'lantern'); if ((g.tally.lantern ?? 0) % 3 === 0) for (const f of g.folk) cheer(f, .8); return true
  }
}
function cast(g: Glen, a: Extract<Action, { type: 'cast' }>): boolean {
  if (!canCast(g, a.kind)) return false
  const who: number[] = [], one = a.who ? folkById(g, a.who) : undefined, two = a.other ? folkById(g, a.other) : undefined
  if (a.hall) { if (!hallReady(g, a.hall, a.kind)) return false }
  else if (a.kind === 'spark') { if (!one) return false; who.push(one.id) }
  else if (a.kind === 'thread') { if (!one || !two || one === two) return false; who.push(one.id, two.id) }
  g.glow -= costOf(g, a.kind)
  const at = !a.hall && one ? one : { x: a.x, z: a.z }, c: Cast = { id: ++g.count, kind: a.kind, x: at.x, z: at.z, x2: two?.x ?? a.x2 ?? at.x, z2: two?.z ?? a.z2 ?? at.z, from: g.t, until: g.t + (a.kind === 'rain' ? 200 : a.kind === 'sun' ? 200 : a.kind === 'breeze' ? 60 : a.kind === 'lamp' ? Math.max(180, ((g.t % DAY < 6 * HOUR ? 0 : DAY) + 6 * HOUR) - g.t % DAY) : 50), who, hall: a.hall ?? '' }
  g.casts.push(c); tally(g, 'cast'); tally(g, 'cast-' + a.kind); g.events.push({ type: 'cast', cast: c })
  if (a.hall) { wake(g, a.hall, a.kind); return true }
  if (a.kind === 'rain') for (const f of g.fields) if (near(c, FIELDS.find(q => q.id === f.id)!, 9)) { if (seasonOf(g) < 3) { f.wet = 1; f.grow = Math.min(1, f.grow + .16) } }
  if (a.kind === 'sun') { for (const f of g.fields) if (near(c, FIELDS.find(q => q.id === f.id)!, 9) && f.wet > .14 && seasonOf(g) < 3) f.grow = Math.min(1, f.grow + (g.marks.includes('sunring') ? .24 : .12)); for (const f of g.folk) if (!f.inside && near(c, f, REACH.sun)) { cheer(f, 2); g.events.push({ type: 'feel', who: f.id, icon: 'note' }) } }
  if (a.kind === 'breeze') {
    for (const f of g.folk) if (!f.inside && near(c, f, REACH.breeze)) cheer(f, g.marks.includes('chimes') ? 3 : 1.4)
    // Wind carries clouds: a shower moves on to where the breeze ends.
    for (const r of g.casts) if (r.kind === 'rain' && !r.hall && near(c, r, 7)) { r.x = r.x2 = c.x2; r.z = r.z2 = c.z2; r.until += 40; for (const f of g.fields) if (near(r, FIELDS.find(q => q.id === f.id)!, 9) && seasonOf(g) < 3) { f.wet = 1; f.grow = Math.min(1, f.grow + .1) } for (const w of g.wishes) if (w.open && Math.hypot(w.x - r.x, w.z - r.z) <= REACH.rain + 1.5) offer(g, w, 'rain') }
    if (seasonOf(g) === 0 || seasonOf(g) === 2) { g.events.push({ type: 'petals', x: c.x, z: c.z, x2: c.x2, z2: c.z2 }); if (g.t - (g.told.petals ?? -1e9) > DAY * 2 && seasonOf(g) === 0) { g.told.petals = g.t; tell(g, 'life:petals', [], 'town') } }
  }
  if (a.kind === 'spark' && one) { cheer(one, 6); g.events.push({ type: 'feel', who: one.id, icon: 'idea' }); const key = one.job && one.job in CREATIONS ? one.job : 'other'; if (!g.wishes.some(w => w.who === one.id || w.other === one.id && w.story)) { tell(g, 'make:' + key, [one], 'day'); for (const f of g.folk) cheer(f, 1.2) } if (one.job === 'wood') g.wood += 2; if (one.job === 'farm') g.food += 2 }
  if (a.kind === 'thread' && one && two) { const lit = g.casts.some(q => q.kind === 'lamp' && !q.hall && (near(q, one, REACH.lamp) || near(q, two, REACH.lamp))); tie(g, one, two, Math.max(13, bondOf(one, two.id) < 0 ? 18 - bondOf(one, two.id) : 0) * (lit ? 2 : 1)); g.events.push({ type: 'feel', who: one.id, icon: 'heart' }, { type: 'feel', who: two.id, icon: 'heart' }) }
  // Rain that meets sun makes a rainbow.
  const mate = a.kind === 'rain' ? 'sun' : a.kind === 'sun' ? 'rain' : ''
  if (mate && seasonOf(g) < 3 && g.casts.some(q => q.kind === mate && !q.hall && Math.hypot(q.x - c.x, q.z - c.z) < 11)) { tally(g, 'rainbow'); g.events.push({ type: 'rainbow', x: c.x, z: c.z }); for (const f of g.folk) if (!f.inside) { cheer(f, 4); g.events.push({ type: 'feel', who: f.id, icon: 'star' }) } if (g.t - (g.told.rainbow ?? -1e9) > DAY) { g.told.rainbow = g.t; tell(g, 'life:rainbow', [], 'town', { big: true }) } }
  for (const w of [...g.wishes]) if (w.open && w.needs.includes(a.kind)) {
    if (a.kind === 'spark' ? who[0] === w.who || !!w.story && who[0] === w.other : a.kind === 'thread' ? who.includes(w.who) && who.includes(w.other) : near(c, w, REACH[a.kind] + 1.5)) offer(g, w, a.kind)
  }
  return true
}
function offer(g: Glen, w: Wish, kind: MiracleId) { if (!w.needs.includes(kind) || w.got.includes(kind)) return; w.got.push(kind); if (w.needs.every(n => w.got.includes(n))) grant(g, w) }

// ---- Wishes and promises ---------------------------------------------------------------------------------------------
function wishes(g: Glen) {
  for (const w of [...g.wishes]) if (w.open && g.t > w.until) { const f = folkById(g, w.who); g.wishes = g.wishes.filter(q => q !== w); for (const id of [w.who, w.other]) { const q = folkById(g, id); if (q && q.wish === w.id) { q.wish = 0; q.act = 'rest'; q.until = g.t } } if (f) g.events.push({ type: 'gone', who: f.id }); if (w.story && g.story) g.story.wait = g.t + 6 * HOUR }
  const h = hourOf(g), s = g.story
  if (s && !g.wishes.some(w => w.story) && g.t >= s.wait) { const part = storyById.get(s.id)!.steps[s.part]; if (h >= part.hours[0] && h < part.hours[1] - 3) storyWish(g, s) }
  if (h < 6.5 || h > 20.5 || g.calm && g.plan.some(p => p.wish && p.t > g.t) || festive(g)) return
  const quota = Math.min(7, 2 + g.folk.length / 5 + (g.marks.includes('postbox') ? 1 : 0)), room = Math.min(6, 2 + Math.floor(g.folk.length / 6))
  // The first morning brings its first wish early, so that there is something to do.
  if (g.today >= quota || g.wishes.length >= room || roll(g) > (g.wishes.length || g.t - g.t0 > 5 * HOUR ? .075 : .3)) return
  const cross = g.folk.some(f => Object.values(f.bonds).some(b => b < -7)), list = WISHES.filter(d => (!d.after || doneWork(g, d.after)) && (d.pair !== 'cross' || cross) && (!d.seasons || d.seasons.includes(seasonOf(g))) && h >= d.hours[0] && h < d.hours[1] - 1.5 && d.needs.every(n => g.known.includes(n)) && !g.wishes.some(w => w.def === d.id) && g.t - (g.told['w' + d.id] ?? -1e9) > DAY * 1.2 && !(d.needs.includes('rain') && wet(g)) && (!d.weather || d.weather.includes(g.sky.now)) && (d.where !== 'field' || g.fields.some(f => f.wet < .45)))
  if (!list.length) return
  let r = roll(g) * list.reduce((s, d) => s + (d.weight ?? 1), 0); const def = list.find(d => (r -= d.weight ?? 1) <= 0) ?? list[0]
  makeWish(g, def)
}
const freeFolk = (g: Glen, f: Folk) => !f.wish && f.act !== 'sleep' && f.deep <= GROUND && f.next?.act !== 'explore' && f.act !== 'explore' && !(g.story && (g.story.a === f.id || g.story.b === f.id) && g.story.wait - g.t < 5 * HOUR)
export function makeWish(g: Glen, def: WishDef): Wish | null {
  const able = g.folk.filter(f => freeFolk(g, f) && (!def.ages || def.ages.includes(f.age)) && (!def.traits || def.traits.includes(f.trait)) && (!def.jobs || def.jobs.includes(f.job)) && (def.where !== 'work' || !!f.job && f.job !== 'wood' && f.job !== 'farm' && f.job !== 'flock') && (def.pair !== 'cross' || Object.values(f.bonds).some(b => b < -7)))
  const all = able.length ? able : def.jobs || def.pair === 'cross' || def.where === 'work' ? [] : g.folk.filter(f => freeFolk(g, f)); if (!all.length) return null
  const f = pick(g, all); let other = 0
  if (def.pair === 'cross') { const id = Object.keys(f.bonds).map(Number).find(k => f.bonds[k] < -7 && folkById(g, k)); if (!id) return null; other = id }
  if (def.pair === 'any') { const list = g.folk.filter(o => o !== f && o.home !== f.home && o.age === 'kid' === (f.age === 'kid') && bondOf(f, o.id) >= -5 && bondOf(f, o.id) < 50); if (!list.length) return null; other = pick(g, list).id }
  let at: { x: number; z: number; gate: string; plot: string; face: number } | null = null
  if (def.where === 'home') { const p = plotById.get(f.home)!, s = standAt(p, STANDS.home.guest[1]); at = { ...s, gate: p.gate, plot: p.id } }
  else if (def.where === 'work') { const p = plotById.get(f.job), s = p && standAt(p, STANDS[p.work].guest[0]); if (p && s) at = { ...s, gate: p.gate, plot: p.id } }
  else if (def.where === 'field') { const dry = [...g.fields].sort((a, b) => a.wet - b.wet)[0], q = FIELDS.find(k => k.id === dry?.id); if (q) at = { x: q.x + (roll(g) - .5) * 3, z: q.z + q.d / 2 - .5, gate: q.gate, plot: '', face: 0 } }
  else { const list = SPOTS.filter(s => (def.where as readonly SpotKind[]).includes(s.kind) && !g.wishes.some(w => Math.hypot(w.x - s.x, w.z - s.z) < 3))
    // Mostly the closest place that will do, or the player waits half a day for the bubble.
    if (list.length) { const s = roll(g) < .8 ? list.map(q => ({ q, far: walkTo(g, f, q) })).sort((a, b) => a.far - b.far)[0].q : pick(g, list); at = { x: s.x, z: s.z, gate: s.gate, plot: '', face: 0 } } }
  if (!at) return null
  const w: Wish = { id: ++g.count, def: def.id, who: f.id, other, x: at.x, z: at.z, got: [], needs: [...def.needs], open: false, until: g.t + DAY, story: '', part: 0 }
  g.wishes.push(w); g.today++; g.told['w' + def.id] = g.t; f.wish = w.id; send(g, f, errand('wish', at, at.gate, 1e6, { plot: at.plot })); return w
}
export function beginStory(g: Glen, id: StoryId): boolean {
  if (g.story || g.marks.includes(id)) return false
  const def = storyById.get(id)!, free = g.folk.filter(f => !f.wish), as = free.filter(f => def.ages[0].includes(f.age)); if (!as.length) return false
  const a = pick(g, as), bs = free.filter(f => f !== a && f.home !== a.home && def.ages[1].includes(f.age) && bondOf(a, f.id) > -5); if (!bs.length) return false
  g.story = { id, a: a.id, b: pick(g, bs).id, part: 0, wait: g.t }; return true
}
function storyWish(g: Glen, s: Story) {
  const def = storyById.get(s.id)!, part = def.steps[s.part], a = folkById(g, s.a), b = folkById(g, s.b); if (!a || !b) { g.story = null; return }
  if (a.wish || b.wish || a.act === 'explore' || b.act === 'explore' || a.act === 'sleep' || b.act === 'sleep') return
  const [x, z, gate] = part.at, w: Wish = { id: ++g.count, def: '', who: a.id, other: b.id, x, z, got: [], needs: [...part.needs], open: false, until: g.t + DAY, story: s.id, part: s.part }
  g.wishes.push(w); a.wish = b.wish = w.id; const apart = part.needs[0] === 'thread' ? 1.5 : .5
  send(g, a, errand('wish', { x: x - apart, z, face: 30 }, gate, 1e6)); send(g, b, errand('wish', { x: x + apart, z: z + .1, face: -30 }, gate, 1e6))
}
function grant(g: Glen, w: Wish) {
  g.wishes = g.wishes.filter(q => q !== w); const a = folkById(g, w.who), b = w.other ? folkById(g, w.other) : undefined; if (!a) return
  const glow = 2 + (has(g, 'moths') ? 1 : 0) + (w.story ? 2 : 0); gain(g, glow); tally(g, 'grant'); a.wish = 0; cheer(a, 12); g.events.push({ type: 'granted', x: w.x, z: w.z, who: a.id, glow }, { type: 'feel', who: a.id, icon: 'heart' })
  const enjoy = (f: Folk, what: Act, mins: number) => { f.wish = 0; f.act = what; f.until = g.t + mins; f.held = what === 'fish' ? 'rod' : what === 'farm' ? 'can' : what === 'read' ? 'book' : what === 'chop' ? 'basket' : what === 'dance' && f.age !== 'kid' ? 'pick' : '' }
  if (w.story) {
    const def = storyById.get(w.story)!, s = g.story!; enjoy(a, def.steps[w.part].act, 130)
    if (b) { cheer(b, 12); enjoy(b, def.steps[w.part].act, 130); tie(g, a, b, 14); g.events.push({ type: 'feel', who: b.id, icon: 'heart' }) }
    tell(g, `story:${w.story}:${w.part}`, b ? [a, b] : [a], 'wish'); s.part++; s.wait = g.t + (g.chapter ? 5 : 14) * HOUR
    if (s.part > 2) { g.story = null; g.marks.push(w.story); g.storyWait = dayOf(g) + 2; tally(g, 'story'); tell(g, `story:${w.story}:end`, b ? [a, b] : [a], 'wish', { big: true }); g.events.push({ type: 'mark', id: w.story }); for (const f of g.folk) cheer(f, 5); hire(g) }
    return
  }
  const def = wishById.get(w.def)!; enjoy(a, def.act, 120); if (def.food) g.food += def.food
  if (def.pair && b) { tie(g, a, b, def.pair === 'cross' ? 10 : 6); cheer(b, 8); if (freeFolk(g, b)) send(g, b, errand('chat', { x: w.x + .8, z: w.z + .15, face: -80 }, a.gate, 110)); a.face = 80 }
  if (w.def === 'dark') { a.held = 'lamp'; a.until = g.t + 20 }
  // Children nearby come running when there is something to see.
  if (def.act === 'kite' || def.act === 'dance' || def.act === 'play') for (const k of g.folk) if (k !== a && k.age === 'kid' && !k.inside && !k.way.length && freeFolk(g, k) && Math.hypot(k.x - w.x, k.z - w.z) < 16 && roll(g) < .6) { send(g, k, errand('cheer', { x: w.x + between(g, -1.6, 1.6), z: w.z + 1 + roll(g) }, a.gate, 70)); cheer(k, 4) }
  tell(g, 'wish:' + w.def, b ? [a, b] : [a], 'wish')
}

// ---- Halls under the roots -------------------------------------------------------------------------------------------
export const hallOpen = (g: Glen, id: RoomId) => { if (!g.gate) return false; const back = TUNNELS.find(t => t.b === id)!; return back.a === 'gate' || g.halls[back.a] > 0 }
/** Whether this miracle does something in that hall right now. */
export function hallReady(g: Glen, id: RoomId, kind: MiracleId) {
  if (!hallOpen(g, id)) return false
  if (g.halls[id] === 0) return kind === 'lamp' && (id !== 'heart' || ROOMS.every(r => r.id === 'heart' || g.halls[r.id] > 2))
  return g.halls[id] === 1 && hallNeeds(g, id).includes(kind)
}
const ALL: readonly MiracleId[] = ['rain', 'sun', 'breeze', 'spark', 'thread', 'lamp']
/** What a lit hall is still waiting for. The heart wants every miracle once. */
export const hallNeeds = (g: Glen, id: RoomId): readonly MiracleId[] => HALLS[id].need === 'all' ? ALL.filter(k => k !== 'lamp' && !g.heart.includes(k)) : [HALLS[id].need as MiracleId]
function wake(g: Glen, id: RoomId, kind: MiracleId) {
  if (g.halls[id] === 0) { g.halls[id] = 1; tally(g, 'lit'); tell(g, 'life:hallLit', [], 'town', { more: 'hall:' + id, big: true }); g.events.push({ type: 'hall', room: id, state: 1 }); return }
  if (id === 'heart') { g.heart.push(kind); if (hallNeeds(g, id).length) { g.events.push({ type: 'hall', room: id, state: 1 }); return } }
  g.halls[id] = 2; tell(g, 'life:hallWoken', [], 'town', { more: 'hall:' + id }); g.events.push({ type: 'hall', room: id, state: 2 }); scoutOut(g)
}
/** Sends somebody to see a hall that has woken up. At night everybody is asleep, so this is asked again and again. */
function scoutOut(g: Glen) {
  if (g.scout) { const f = folkById(g, g.scout.who); if (f && (f.act === 'explore' || f.next?.act === 'explore')) return; g.scout = null }
  const room = ROOMS.find(r => g.halls[r.id] === 2); if (!room) return
  const able = g.folk.filter(f => freeFolk(g, f) && f.age !== 'old' && f.act !== 'build'); if (!able.length) return
  const f = able.find(q => q.trait === 'curious') ?? pick(g, able); g.scout = { who: f.id, room: room.id }
  send(g, f, errand('explore', { x: room.x + .4, z: 21.2, face: 180 }, 'gate', 80, { hall: room.id, held: 'lamp' }))
}
function found(g: Glen, f: Folk) {
  const id = g.scout!.room; g.scout = null; g.halls[id] = 3; g.keep.push(id); tally(g, 'keep'); cheer(f, 14); for (const o of g.folk) cheer(o, 4)
  tell(g, 'life:hallFound', [f], 'town', { more: 'hall:' + id, big: true }); g.events.push({ type: 'hall', room: id, state: 3 }); scoutOut(g)
}

// ---- Visitors --------------------------------------------------------------------------------------------------------
export function call(g: Glen, id: GuestId) { g.guest = { id, until: g.t + 15 * HOUR, answer: '' }; g.told['guest' + id] = g.t; tell(g, `guest:${id}`, [], 'town', { big: true }); g.events.push({ type: 'guest', id, answer: '' }) }
function answer(g: Glen, choice: 'a' | 'b'): boolean {
  const v = g.guest; if (!v || v.answer) return false
  v.answer = choice; v.until = Math.max(v.until, g.t + 6 * HOUR); tally(g, 'guest'); const all = (n: number, who = (_: Folk) => true) => { for (const f of g.folk) if (who(f)) cheer(f, n) }, key = v.id + choice
  if (key === 'staga') g.swarm = g.t + DAY; if (key === 'stagb') all(12, f => f.age !== 'old')
  if (key === 'koia') for (const f of g.fields) { f.wet = 1; if (seasonOf(g) < 3) f.grow = Math.min(1, f.grow + .25) } if (key === 'koib') g.food += 14
  if (key === 'gianta') { if (g.site) g.site.done += g.site.need * .7; else g.wood += 14 } if (key === 'giantb') all(7)
  if (key === 'banda') { g.dance = g.t - g.t % DAY + 23 * HOUR; all(5); for (let i = 0; i + 1 < g.folk.length; i += 2) if (bondOf(g.folk[i], g.folk[i + 1].id) >= 0) tie(g, g.folk[i], g.folk[i + 1], 9) } if (key === 'bandb') all(12, f => f.age === 'kid')
  if (key === 'owla') all(8); if (key === 'owlb') gain(g, 15)
  if (key === 'pedlara') g.wood += 16; if (key === 'pedlarb') { g.food += 14; for (const f of g.fields) f.grow = Math.min(1, f.grow + .1) }
  if (!g.friends.includes(v.id)) g.friends.push(v.id)
  tell(g, `guest:${v.id}:${choice}`, [], 'town', { big: true }); g.events.push({ type: 'guest', id: v.id, answer: choice }); return true
}

// ---- Goals -----------------------------------------------------------------------------------------------------------
export function progress(g: Glen, goal: Goal): number {
  const n = (() => { switch (goal.kind) {
    case 'gather': case 'grant': case 'harvest': case 'guest': case 'lantern': case 'rainbow': case 'keep': case 'lit': return g.tally[goal.kind] ?? 0
    case 'cast': return g.tally[goal.id ? 'cast-' + goal.id : 'cast'] ?? 0
    case 'wake': return goal.id ? g.halls[goal.id as RoomId] > 1 ? 1 : 0 : ROOMS.filter(r => g.halls[r.id] > 1).length
    case 'build': return goal.id ? doneWork(g, goal.id as WorkId) ? 1 : 0 : g.tally.built ?? 0
    case 'homes': return g.built.filter(b => b.startsWith('h')).length
    case 'folk': return g.folk.length
    case 'joy': return Math.floor(warmth(g))
    case 'friends': case 'dear': { let sum = 0; for (const f of g.folk) for (const k in f.bonds) if (+k > f.id && f.bonds[k] >= (goal.kind === 'dear' ? 55 : 25) && folkById(g, +k)?.home !== f.home) sum++; return sum }
    case 'story': return goal.id ? g.marks.includes(goal.id as StoryId) ? 1 : 0 : g.tally.story ?? 0
    case 'level': return g.level
  } })()
  return Math.min(goal.n, n)
}
function judge(g: Glen) {
  const all = [...g.goals, ...g.extra]
  for (const [i, goal] of all.entries()) if (!g.reached[i] && progress(g, goal) >= goal.n) { g.reached[i] = true; g.events.push({ type: 'goal', i }) }
  if (!g.won && g.goals.length && g.goals.every((_, i) => g.reached[i])) { g.won = true; g.wonAt = g.t; g.events.push({ type: 'won' }) }
}
/** One star for the goals, one for the extra goal, one for not taking too many days. */
export const starsOf = (g: Glen, days: number) => g.won ? 1 + (g.extra.every((_, i) => g.reached[g.goals.length + i]) ? 1 : 0) + ((Math.floor(g.wonAt / DAY) - Math.floor(g.t0 / DAY) + 1) <= days ? 1 : 0) : 0

export type Setup = { seed: number; chapter: number; season: number; day?: number; hour: number; homes: readonly (readonly [string, readonly Age[]])[]; built?: readonly string[]; works?: readonly WorkId[]; fields?: readonly string[]; food: number; wood: number; glow: number; level: number; gate?: boolean; halls?: readonly RoomId[]; marks?: readonly StoryId[]; allow?: readonly WorkId[]; goals?: readonly Goal[]; extra?: readonly Goal[]; sky?: Weather; next?: readonly Weather[]; plan?: readonly { day: number; hour: number; wish?: string; story?: StoryId; guest?: GuestId; sky?: Weather }[]; calm?: boolean; guests?: number; stories?: number; joy?: number; ripe?: number }
export function createGlen(s: Setup): Glen {
  const t0 = (s.season * SEASON_DAYS + (s.day ?? 0)) * DAY + Math.round(s.hour * HOUR), first = Math.floor(t0 / DAY) * DAY
  const g: Glen = { v: 1, seed: s.seed, rng: Math.imul(s.seed, 2654435761) >>> 0, t: t0, t0, chapter: s.chapter, count: 0, late: 0, folk: [], built: [...s.homes.map(h => h[0]), ...s.built ?? []], works: [...s.works ?? []], site: null, offers: [], allow: s.allow ? [...s.allow] : null, moving: 0, food: s.food, wood: s.wood, glow: s.glow, level: s.level, fed: 0, known: LEVELS.slice(0, s.level).flat(),
    fields: ['field1', ...s.fields ?? []].map((id, i) => ({ id, crop: CROPS[s.season], grow: s.season === 3 ? 0 : (s.ripe ?? .2) + i * .12, wet: .4 })), sky: { now: s.sky ?? 'clear', next: [...s.next ?? []] }, casts: [], wishes: [], today: 0, story: null, marks: [...s.marks ?? []], storyWait: s.stories ?? 0, flies: [], swarm: 0, gate: !!s.gate, halls: { well: 0, seeds: 0, flutes: 0, moths: 0, doors: 0, mirror: 0, heart: 0 }, heart: [], keep: [], scout: null, guest: null, guestDay: s.guests ?? 0, friends: [], dance: 0,
    log: [], told: {}, met: {}, tally: {}, goals: [...s.goals ?? []], extra: [...s.extra ?? []], reached: [], won: false, wonAt: 0, plan: (s.plan ?? []).map(({ day, hour, ...p }) => ({ t: first + day * DAY + Math.round(hour * HOUR), ...p })), calm: !!s.calm, events: [] }
  for (const id of s.halls ?? []) { g.halls[id] = 3; g.keep.push(id) }
  while (g.sky.next.length < 4) g.sky.next.push(drawSky(g, s.season))
  for (const [home, ages] of s.homes) household(g, home, ages)
  hire(g); if (s.joy !== undefined) for (const f of g.folk) f.joy = s.joy + (roll(g) - .5) * 8
  tell(g, g.chapter > 1 ? 'life:page' : 'life:begin', [], 'town'); g.events = []; if (!s.calm) propose(g)
  // Everybody starts the day where they would be at this hour, not all at their own door.
  for (const f of g.folk) { f.until = g.t; if (hourOf(g) > 6.5 && hourOf(g) < 21) { decide(g, f); for (let i = 0; i < 90 && f.way.length; i++) walk(g, f) } }
  return g
}
export const lookOf = (f: Folk) => looksOf(f.look, f.age)
export const spotName = (f: Folk): string => { if (f.inside === f.home) return 'home'; if (f.inside) return f.inside; const s = [...spotById.values()].sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0]; return Math.hypot(s.x - f.x, s.z - f.z) < 4 ? s.id : '' }
