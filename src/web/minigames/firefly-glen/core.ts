// What a valley is made of, and the small tools every part of the engine uses. Everything is plain data, so a valley can
// be saved, sent through JSON and replayed.
import { NAMES, type Age, type Trait } from './people'
import { cornerText } from './cornerStories'
import { hopeByKey } from './hopes'
import { extraById, type ExtraId } from './lofts'
import { giftById, type GiftId } from './gods'
import { FORMS, omenById, type OmenId } from './omens'
import { CREATIONS, LETTERS, LIFE, PAIRS, QUARRELS, QUIET, SOLO, storyById, type Act, type MiracleId, type StoryId, type Weather } from './tales'
import { dreamById, type DreamId } from './dreams'
import { AGAIN, wishById } from './wishes'
import { blessById, boughById, decoById, COATS, PORTS, SIGN_STARS, SIGNS, STAGES, type BlessId, type BoughId, type DecoId, type Store } from './works'
import { fill, GUESTS, HALLS, JOB_WORDS, MAIN_WORDS, SEASONS, T, TRADE_WORDS, WORK_WORDS, type GuestId, type Locale, type Text } from './words'
import { LAND_NAMES, roomById, type LandId, type MainId, type RoomId, type WorkId } from './world'

export const HOUR = 60, DAY = 24 * HOUR, SEASON_DAYS = 4, YEAR_DAYS = SEASON_DAYS * 4, YEAR = DAY * YEAR_DAYS
/** Seconds one step takes at normal speed. */
export const STEP = .1
export type Held = '' | 'can' | 'basket' | 'rod' | 'hammer' | 'axe' | 'book' | 'lamp' | 'loaf' | 'cup' | 'brush' | 'leaf' | 'sack' | 'pick' | 'lute' | 'orange'

export type Job = '' | 'farm' | 'wood' | 'flock' | 'build' | Exclude<WorkId, 'cottage' | 'field2' | 'field3' | 'footbridge' | 'lamps' | 'paving' | 'avenue' | 'plaza' | 'riverlight' | 'woodlight' | 'spanwish' | 'spanherb' | 'spanmount' | 'spanhaven' | 'spanstar' | 'altar'>
export type Errand = { act: Act; x: number; z: number; y: number; face: number; gate: string; plot: string; indoors: boolean; mins: number; held: Held; sit: boolean; hall: RoomId | ''; corner?: string }
export type Memory = { t: number; key: string; who: number[]; more?: string }
export type Folk = {
  corner?: string
  id: number; name: number; trait: Trait; quirk: number; age: Age; look: number; home: string; job: Job
  x: number; z: number; y: number; /** On the ground, or a height below it. */ deep: number; face: number
  /** Points still to walk to: x, z and a height, where -99 means the ground. */
  way: number[]; next: Errand | null; back: number[]; gate: string
  act: Act; until: number; inside: string; held: Held; sit: boolean; pace: number; /** The building site somebody has gone to help at. */ task: string
  joy: number; bonds: Record<number, number>; love: number; wish: number; memories: Memory[]
  /** Minute of birth, and of moving here. */
  born: number; came: number
  /** Stints of work in the present trade. */
  skill: number
  /** Parents by id. */
  up: number[]
  /** Turning points, kept for good. */
  life: Memory[]
  /** Wishes that came true. */
  granted: number; title: DreamId | ''
}
export type Wish = { id: number; def: string; who: number; other: number; x: number; z: number; got: MiracleId[]; needs: MiracleId[]; open: boolean; until: number; story: StoryId | ''; part: number; dream: DreamId | ''; /** The free corner somebody would like something on. */ slot: string }
export type Cast = { id: number; kind: MiracleId; x: number; z: number; x2: number; z2: number; from: number; until: number; who: number[]; hall: RoomId | '' }
export type Story = { id: StoryId; a: number; b: number; part: number; wait: number }
export type Dream = { id: DreamId; who: number; part: number; wait: number }
export type Fly = { id: number; home: string; gold: boolean; n: number }
export type Field = { id: string; crop: 'cabbage' | 'wheat' | 'pumpkin' | 'sprout'; grow: number; wet: number }
export type Entry = { id: number; t: number; key: string; who: number[]; more?: string; kind: 'day' | 'life' | 'town' | 'wish'; big: boolean }
/** `back` is what was asked of the same guest last time, `more` whether the answer turns out the other way. */
export type Guest = { id: GuestId; until: number; answer: '' | 'a' | 'b'; back?: 'a' | 'b'; more?: boolean }
/** Something being built. `tier` is 1 for something new, 2 or 3 for an improvement. */
export type Site = { work: WorkId | 'home'; plot: string; done: number; need: number; tier: number; /** The floor that goes in under the roof, or what is made of the yard. */ loft?: ExtraId }
/** One course of the Tower of Years: when it was laid, in which season, and what is carved on it. */
export type Course = { t: number; s: number; note: Memory }
export type Deal = { give: { k: Store; n: number }; get: Gift; done: boolean }
export type Boat = { port: number; until: number; deals: Deal[] }
/** A god of the seasons on the way, here, or gone again. `called`: the flame on the altar has asked for it. */
export type Visit = { god: number; from: number; until: number; called: boolean }
export type GoalKind = 'gather' | 'grant' | 'build' | 'homes' | 'folk' | 'joy' | 'friends' | 'dear' | 'story' | 'lit' | 'keep' | 'harvest' | 'guest' | 'lantern' | 'level' | 'rainbow' | 'cast' | 'wake'
  | 'raise' | 'deco' | 'main' | 'stage' | 'bough' | 'ring' | 'skilled' | 'master' | 'dream' | 'bless' | 'trade' | 'star' | 'sign' | 'heal' | 'crafts' | 'prosper' | 'love' | 'wed' | 'child' | 'settle' | 'gift' | 'pray' | 'leave' | 'letter' | 'banquet' | 'grown' | 'paint' | 'loft' | 'form' | 'omen' | 'dawns'
export type Goal = { kind: GoalKind; n: number; id?: string; text: Text; /** A connected chapter can count from an existing total. */ from?: number }
export type Gift = { k: Store | 'glow' | 'deco' | 'star'; n: number; deco?: DecoId }
/** What the town looks forward to next: a goal that counts from the day it was set, and a small reward. */
export type Hope = { id: number; key: string; n: number; from: number; gift: Gift }
/** Parts of the game a chapter may leave out. The free valley has them all. */
export type Feature = 'tier' | 'deco' | 'bough' | 'lives' | 'dream' | 'hope' | 'stage' | 'gift' | 'omen'
export const FEATURES: readonly Feature[] = ['tier', 'deco', 'bough', 'lives', 'dream', 'hope', 'stage', 'gift', 'omen']
export type YearNote = { y: number; folk: number; homes: number; built: number; grant: number; child: number; wed: number; joy: number; star: number; best: number }
/** Somebody who went to see what lies beyond the clouds. */
export type Traveller = { id: number; name: number; look: number; age: Age; trait: Trait; quirk: number; born: number; came: number; left: number; title: DreamId | ''; job: Job; skill: number; granted: number; port: number; life: Memory[]; letters: { t: number; n: number; port: number }[] }
export type GlenEvent =
  | { type: 'log'; entry: Entry } | { type: 'cast'; cast: Cast } | { type: 'wish'; id: number } | { type: 'granted'; x: number; z: number; who: number; glow: number } | { type: 'gone'; who: number } | { type: 'gather'; n: number; bonus: number }
  | { type: 'bond'; a: number; b: number; up: boolean } | { type: 'feel'; who: number; icon: Feel } | { type: 'site'; work: WorkId | 'home'; plot: string } | { type: 'built'; plot: string; work: WorkId | 'home'; tier: number } | { type: 'level' } | { type: 'hall'; room: RoomId; state: number } | { type: 'guest'; id: GuestId; answer: '' | 'a' | 'b' }
  | { type: 'festival'; season: number } | { type: 'season'; season: number } | { type: 'arrive'; who: number[] } | { type: 'mark'; id: StoryId } | { type: 'rainbow'; x: number; z: number } | { type: 'petals'; x: number; z: number; x2: number; z2: number } | { type: 'goal'; i: number } | { type: 'won' } | { type: 'dawn'; got: Partial<Record<Store | 'glow', number>> } | { type: 'offers' }
  | { type: 'pray'; god: number }
  | { type: 'main'; id: MainId; level: number } | { type: 'bough'; id: BoughId } | { type: 'ring'; n: number } | { type: 'form'; n: number } | { type: 'omen'; id: OmenId; level: number } | { type: 'deco'; slot: string; id: DecoId | '' } | { type: 'stage'; n: number } | { type: 'land'; id: LandId } | { type: 'near'; id: LandId } | { type: 'bless'; id: BlessId } | { type: 'boat'; here: boolean } | { type: 'deal' } | { type: 'star'; n: number } | { type: 'sign'; i: number } | { type: 'hope'; key: string; gift: Gift } | { type: 'year'; y: number } | { type: 'skill'; who: number; rank: number } | { type: 'dream'; who: number; id: DreamId; end: boolean } | { type: 'leave'; x: number; z: number; name: number } | { type: 'banquet' } | { type: 'song'; x: number; z: number } | { type: 'bloom'; x: number; z: number } | { type: 'paint'; plot: string } | { type: 'carve'; n: number } | { type: 'god'; god: number; state: 'near' | 'here' | 'gone'; called: boolean; gift: GiftId | '' }
export type Feel = 'heart' | 'note' | 'idea' | 'sweat' | 'cross' | 'zzz' | 'star' | 'food' | 'leaf'

export type Glen = {
  /** The book remembers people across chapters whose local IDs start over. */
  journey?: import('../../../../games/firefly-glen/story').Journey
  /** Optional notebook of a standalone town. It never participates in simulation. */
  albumBook?: import('./notebook').Notebook
  /** Standalone valleys remember the little places built together, separately from chapter targets. */
  corners?: import('./corners').CornerRecords
  v: 2; seed: number; rng: number; t: number; t0: number; chapter: number; count: number
  /** Days the calendar has waited: a chapter keeps the last day of its season until it is finished. */
  late: number
  folk: Folk[]; built: string[]; works: WorkId[]; sites: Site[]; offers: WorkId[]; allow: WorkId[] | null; moving: number
  food: number; wood: number; glow: number; crafts: number; level: number; fed: number; known: MiracleId[]
  fields: Field[]; sky: { now: Weather; next: Weather[] }; casts: Cast[]; wishes: Wish[]; today: number; story: Story | null; marks: StoryId[]; storyWait: number
  flies: Fly[]; swarm: number; gate: boolean; halls: Record<RoomId, number>; /** Miracles the root heart has already been given. */ heart: MiracleId[]; keep: RoomId[]; scout: { who: number; room: RoomId } | null
  guest: Guest | null; guestDay: number; friends: GuestId[]; dance: number
  log: Entry[]; told: Record<string, number>; met: Record<string, number>; tally: Record<string, number>
  goals: Goal[]; extra: Goal[]; reached: boolean[]; won: boolean; wonAt: number; plan: { t: number; wish?: string; story?: StoryId; guest?: GuestId; sky?: Weather; dream?: DreamId; boat?: boolean }[]; calm: boolean
  // ---- Growth of the town
  can: Feature[]; stage: number
  /** Improved homes, workshops and shared works; what is not listed is still in its first state. */
  tiers: Record<string, number>
  /** Floors that a few houses have put on since, the lowest first, and what has made the others prettier. */
  lofts: Record<string, ExtraId[]>
  /** Courses of the Tower of Years, the lowest first, and the houses that have been painted another colour. */
  tower: Course[]; coats: Record<string, number>
  /** Levels of the main buildings, and light given towards the next one. */
  mains: Partial<Record<MainId, number>>; given: Record<string, number>
  /** Boughs of the great tree. */
  boughs: Partial<Record<BoughId, number>>; /** Rings the tree has put on since all its boughs were full. */ rings: number; /** How often the tree has outgrown itself: from the firefly tree to the world tree. */ form: number
  /** Good omens that have come to stay, and how far each has grown. */
  omens: Partial<Record<OmenId, number>>
  /** The gods of the four seasons: the season of the last visit that came by itself, how often each has been here, how many lasting gifts each has given, the latest visit, until when the flame on the altar burns, and who was asked for with it. */
  gods: { came: number; met: number[]; gifts: number[]; visit: Visit | null; flame: number; asked: number }
  /** What stands on the free corners, and the special things the town has been given. */
  decos: Record<string, DecoId>; gifts: DecoId[]
  bless: { at: number; ids: BlessId[] }; boat: Boat | null; boatDay: number; /** Stars lit, and people that constellations are named after. */ stars: number; signs: number[]
  hopes: Hope[]; hopeDay: number; years: YearNote[]
  // ---- Lives
  dream: Dream | null; dreamDay: number; dreamt: DreamId[]; gone: Traveller[]
  /** The isle that has drifted into sight and still wants a bridge. */
  near: LandId | ''
  /** How often each kind of wish has been made, so that the town keeps coming up with other ones. */
  seen: Record<string, number>
  events: GlenEvent[]
}

// ---- Small tools -----------------------------------------------------------------------------------------------------
export function roll(g: Glen) { g.rng = (g.rng + 0x6d2b79f5) >>> 0; const s = g.rng; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
export const pick = <V,>(g: Glen, list: readonly V[]) => list[Math.floor(roll(g) * list.length)]
export const between = (g: Glen, a: number, b: number) => a + (b - a) * roll(g)
export const hourOf = (g: Glen) => (g.t % DAY) / HOUR
export const stableResidentId = (g: Glen, id: number) => g.journey?.here[id] ?? g.chapter + ':' + id
/** Days since the valley began, counted from one. */
export const dayOf = (g: Glen) => Math.floor(g.t / DAY) - Math.floor(g.t0 / DAY) + 1
export const calendar = (g: Glen) => g.t / DAY - g.late
export const seasonOf = (g: Glen) => Math.floor(calendar(g) / SEASON_DAYS) % 4
export const yearAt = (g: Glen) => calendar(g) / SEASON_DAYS % 4
/** Seasons since the calendar began; a blessing lasts for one of them. */
export const seasonCount = (g: Glen) => Math.floor(calendar(g) / SEASON_DAYS)
/** Years are counted from the spring the valley began in. */
export const yearOf = (g: Glen, t = g.t) => Math.floor((t / DAY - g.late) / YEAR_DAYS) - Math.floor((g.t0 / DAY) / YEAR_DAYS) + 1
export const lastDay = (g: Glen) => Math.floor(calendar(g)) % SEASON_DAYS === SEASON_DAYS - 1
export const festive = (g: Glen) => lastDay(g) && hourOf(g) >= 18 && hourOf(g) < 23
/** The player has the long table set today. */
export const feasting = (g: Glen) => g.told.banquet === Math.floor(g.t / DAY)
/** Work stops early that day: the square is made ready and people come together before the festival begins. */
export const gathering = (g: Glen) => (lastDay(g) || feasting(g)) && hourOf(g) >= 16.5 && hourOf(g) < 23
/** Evenings with the long table: the Harvest Feast and every banquet. */
export const seated = (g: Glen) => gathering(g) && (feasting(g) || seasonOf(g) === 2)
export const folkById = (g: Glen, id: number) => g.folk.find(f => f.id === id)
export const nameOf = (f: Pick<Folk, 'name'> | undefined, locale: Locale) => f ? NAMES[f.name][locale] : ''
export const isBuilt = (g: Glen, id: string) => g.built.includes(id)
/** How far a home, a workshop or a shared work has been improved: 1 when it is new. */
export const tierOf = (g: Glen, id: string) => g.tiers[id] ?? 1
/** The same without floors and gardens: how good a place is at what it does. */
export const gradeOf = (g: Glen, id: string) => Math.min(3, tierOf(g, id))
export const mainLevel = (g: Glen, id: MainId) => g.mains[id] ?? 0
export const boughLevel = (g: Glen, id: BoughId) => g.boughs[id] ?? 0
/** Minutes before a visit in which it can be felt coming. */
export const FORETOLD = 60
/** The god who is here right now. */
export const visited = (g: Glen) => { const v = g.gods.visit; return v && g.t >= v.from && g.t < v.until ? v : null }
/** People stop work, come together and look up: a god of the seasons is near or here. */
export const awaited = (g: Glen) => { const v = g.gods.visit; return v && g.t >= v.from - FORETOLD && g.t < v.until ? v : null }
/** Whether a god of the seasons has given this to the town for good. */
export const gifted = (g: Glen, id: GiftId) => { const q = giftById.get(id)!; return g.gods.gifts[q.god] >= q.level }
/** Nothing grows in winter, unless the temple keeps one of its doors open. */
export const growsNow = (g: Glen) => seasonOf(g) < 3 || mainLevel(g, 'temple') > 1
/** The temple's blessing of this season. */
export const blessed = (g: Glen, id: BlessId) => g.bless.at === seasonCount(g) && g.bless.ids.includes(id)
/** Whether a constellation of the first eight is complete. */
export const signed = (g: Glen, i: number) => g.stars >= (i + 1) * SIGN_STARS
export const hasDeco = (g: Glen, id: DecoId) => Object.values(g.decos).includes(id)
export const has = (g: Glen, room: RoomId) => g.keep.includes(room)
export const tally = (g: Glen, key: string, n = 1) => { g.tally[key] = (g.tally[key] ?? 0) + n }
/** Gladness adds up quickly at first; the last few points take real friends and a good town. */
export const cheer = (f: Folk, n: number) => { f.joy = Math.max(0, Math.min(100, f.joy + (n > 0 && f.joy > 50 ? n * Math.max(.06, (100 - f.joy) / 50) ** 1.3 : n))) }
export const warmth = (g: Glen) => g.folk.length ? g.folk.reduce((sum, f) => sum + f.joy, 0) / g.folk.length : 0
export const bondOf = (a: Folk, b: number) => a.bonds[b] ?? 0
export const relation = (a: Folk, b: Folk) => a.love === b.id ? 'love' : a.up.includes(b.id) || b.up.includes(a.id) ? 'kin' : bondOf(a, b.id) >= 55 ? 'dear' : bondOf(a, b.id) >= 25 ? 'friend' : bondOf(a, b.id) <= -8 ? 'cross' : 'known'
export const agesOf = (g: Glen, f: Pick<Folk, 'born'>, t = g.t) => Math.max(0, Math.floor((t - f.born) / YEAR))

// ---- Trades ----------------------------------------------------------------------------------------------------------
/** Stints that make an apprentice skilled, a master and a grand master. */
export const SKILL = [0, 10, 42, 120] as const
export const rankOf = (skill: number) => skill >= SKILL[3] ? 3 : skill >= SKILL[2] ? 2 : skill >= SKILL[1] ? 1 : 0
export const CRAFT = [1, 1.12, 1.3, 1.5] as const

// ---- Texts -----------------------------------------------------------------------------------------------------------
/** One wording out of several. A saved line without a number means the first. */
const oneOf = (texts: Text | readonly Text[] | undefined, n?: string): Text => !texts ? QUIET : 'zh' in texts ? texts : texts[+(n ?? 0)] ?? texts[0]
/** Texts are looked up by key, so a saved chronicle can be read in either language. */
export function textOf(key: string): Text {
  const [kind, id, part, other] = key.split(':')
  if (kind === 'corner') return cornerText(id, part) ?? QUIET
  if (kind === 'solo') return SOLO.find(h => h.id === id)?.text ?? QUIET
  if (kind === 'pair') return PAIRS.find(h => h.id === id)?.text ?? QUIET
  if (kind === 'wish') return (part ? AGAIN[id]?.[1] : wishById.get(id)?.done) ?? QUIET
  if (kind === 'quarrel') return QUARRELS[+id] ?? QUARRELS[0]
  if (kind === 'story') { const s = storyById.get(id as StoryId); return !s ? QUIET : part === 'end' ? s.end : s.steps[+part].done }
  if (kind === 'dream') { const d = dreamById.get(id as DreamId); return !d ? QUIET : part === 'end' ? d.end : part === 'say' ? d.say : d.steps[+part].done }
  if (kind === 'make') return oneOf(CREATIONS[id] ?? CREATIONS.other, part)
  if (kind === 'guest') { const v = GUESTS[id as GuestId]; return !part ? v.say : part === 'back' ? v.again[other as 'a' | 'b'] : v[part as 'a' | 'b'][other ? 'more' : 'out'] }
  if (kind === 'stage') return STAGES[+id - 1].say
  if (kind === 'letter') return LETTERS[+id] ?? LETTERS[0]
  return oneOf(LIFE[id], part)
}
/** What a guest has to say at the moment. */
export const guestKey = (v: Guest) => `guest:${v.id}${v.answer ? `:${v.answer}${v.more ? ':1' : ''}` : v.back ? ':back:' + v.back : ''}`
/** Chooses the wording that has gone unused the longest. Every town and every chapter begins with another one. */
function worded(g: Glen, key: string) {
  const [kind, id, part] = key.split(':'), texts = part ? undefined : kind === 'life' ? LIFE[id] : kind === 'make' ? CREATIONS[id] : undefined; if (!texts || 'zh' in texts) return key
  const n = g.told['n:' + key] ?? (g.seed + g.chapter) % texts.length; g.told['n:' + key] = n + 1; return `${key}:${n % texts.length}`
}
export const signName = (g: Pick<Glen, 'signs'>, i: number, locale: Locale) => i < SIGNS.length ? SIGNS[i].name[locale] : fill(T('{a}座', 'The {a}'), locale, { a: NAMES[g.signs[i - SIGNS.length]]?.[locale] ?? '?' })
export const workName = (work: WorkId | 'home'): Text => work === 'home' ? T('屋子', 'home') : WORK_WORDS[work].name
export const moreWord = (more: string | undefined, part: 'n' | 'm'): Text | undefined => {
  if (!more) return undefined
  const [kind, id, extra] = more.split(':')
  switch (kind) {
    case 'work': return part === 'n' ? workName(id as WorkId) : extra ? T(extra, extra) : undefined
    case 'at': { const name = NAMES[+extra], work = extra ? undefined : workName(id as WorkId); return part === 'm' ? undefined : work ? { zh: work.zh, en: 'the ' + work.en } : name && { zh: name.zh + '家', en: name.en + (name.en.endsWith('s') ? "'" : "'s") + ' house' } }
    case 'extra': return part === 'n' ? extraById.get(id)?.name : undefined
    case 'hall': return part === 'n' ? roomById.get(id as RoomId)!.name : HALLS[id as RoomId].keep
    case 'field': return id === 'field1' ? T('河边田', 'The river field') : id === 'field2' ? T('西边田', 'The west field') : T('南边田', 'The south field')
    case 'hope': { const text = hopeByKey.get(id)?.text; return text && { zh: fill(text, 'zh', { n: extra ?? '' }), en: fill(text, 'en', { n: extra ?? '' }) } }
    case 'main': return part === 'n' ? MAIN_WORDS[id as MainId].name : T(extra ?? '', extra ?? '')
    case 'deco': return decoById.get(id as DecoId)?.name
    case 'bough': return boughById.get(id as BoughId)?.name
    case 'form': return FORMS[+id]?.name
    case 'omen': return omenById.get(id)?.name
    case 'gift': return giftById.get(id as GiftId)?.name
    case 'bless': return blessById.get(id as BlessId)?.name
    case 'land': return LAND_NAMES[id as LandId]
    case 'stage': return STAGES[+id - 1].name
    case 'job': return TRADE_WORDS[id] ?? { zh: JOB_WORDS[id].zh, en: JOB_WORDS[id].en.toLowerCase() }
    case 'title': return dreamById.get(id as DreamId)?.title
    case 'port': return PORTS[+id].name
    case 'sign': return SIGNS[+id]?.name
    case 'who': return NAMES[+id]
    case 'course': return part === 'n' ? T(id, id) : { zh: SEASONS[+extra].zh + '天', en: SEASONS[+extra].en.toLowerCase() }
    case 'coat': return { zh: COATS[+id - 1].name.zh, en: COATS[+id - 1].name.en.toLowerCase() }
    case 'num': return part === 'n' ? T(id, id) : T(extra ?? '', extra ?? '')
  }
  return undefined
}
export function tellEntry(entry: Pick<Entry, 'key' | 'who' | 'more'>, locale: Locale) {
  const [a, b, c] = entry.who.map(n => NAMES[n]?.[locale] ?? '')
  const said = fill(textOf(entry.key), locale, { a, b, c, n: moreWord(entry.more, 'n')?.[locale] ?? '', m: moreWord(entry.more, 'm')?.[locale] ?? '' })
  return said ? said[0].toUpperCase() + said.slice(1) : said
}
/** Writes a line into the chronicle and into the memory of everybody it is about. `mark` keeps it there for good. */
export function tell(g: Glen, key: string, who: readonly (Pick<Folk, 'name' | 'life'> & Partial<Pick<Folk, 'memories'>>)[], kind: Entry['kind'], options: { id?: number; big?: boolean; more?: string; /** Keeps it, or says for whom. */ mark?: boolean | ((life: readonly Memory[]) => boolean); /** Only the people remember it. */ quiet?: boolean } = {}) {
  key = worded(g, key); const more = options.more ? { more: options.more } : {}, entry: Entry = { id: options.id ?? ++g.count, t: g.t, key, who: who.map(f => f.name), kind, big: !!options.big, ...more }
  if (!options.quiet) { g.log.push(entry); if (g.log.length > 240) shorten(g); g.events.push({ type: 'log', entry }) }
  const line: Memory = { t: g.t, key, who: entry.who, ...more }
  for (const f of who) { if (f.memories) { f.memories.push(line); if (f.memories.length > 9) f.memories.shift() } if (typeof options.mark === 'function' ? options.mark(f.life) : options.mark) { f.life.push(line); if (f.life.length > 40) f.life.splice(3, 1) } }
}
/** Writes a line into somebody's own story and nowhere else. No dice and no numbers are used up, so the town goes the same way with or without it. */
export function jot(g: Glen, f: Folk, key: string, who: readonly Folk[] = [f], more?: string) { f.life.push({ t: g.t, key: worded(g, key), who: who.map(q => q.name), ...(more ? { more } : {}) }) }
/** Whether the chronicle has spoken of such a thing within the last days. A chapter is short and mentions everything. */
export function often(g: Glen, key: string, days: number) { if (!g.chapter && g.t - (g.told['o:' + key] ?? -1e9) < DAY * days) return true; g.told['o:' + key] = g.t; return false }
/** Old everyday lines are forgotten first; what was big stays for longer. */
function shorten(g: Glen) { const early = g.log.length - 90, i = g.log.findIndex((e, k) => !e.big && k < early); g.log.splice(i < 0 ? 0 : i, 1) }
