// A page takes its pace and economy from the authored chapter. The book supplies
// the people and the things the player actually did with them.
import { CHAPTERS, chapterBy } from '../../src/web/minigames/firefly-glen/chapters'
import { stableResidentId } from '../../src/web/minigames/firefly-glen/core'
import type { Stamp } from '../../src/web/minigames/firefly-glen/corners'
import { dreamById } from '../../src/web/minigames/firefly-glen/dreams'
import { createGlen, DAY, dayOf, FEATURES, gathering, awaited, hourOf, measure, SEASON_DAYS, tell, tellEntry, YEAR_DAYS, type Entry, type Folk, type Glen, type GlenEvent, type Traveller } from '../../src/web/minigames/firefly-glen/glen'
import { errand, send } from '../../src/web/minigames/firefly-glen/going'
import { propose } from '../../src/web/minigames/firefly-glen/growth'
import { AGES, NAMES, QUIRKS, TRAITS } from '../../src/web/minigames/firefly-glen/people'
import { T, type Locale } from '../../src/web/minigames/firefly-glen/words'
import { LANDMARKS } from '../../src/web/minigames/firefly-glen/world'

type Person = Pick<Folk, 'id'> | number
type Portrait = Pick<Folk, 'name' | 'look' | 'quirk' | 'trait' | 'age' | 'pace' | 'title' | 'home' | 'granted'> & {
  last: number; up: string[]; love: string; bonds: Record<string, number>
}
export type StoryMemory = Pick<Entry, 'key' | 'who' | 'more'> & {
  chapter: number; day: number; season: number; people: string[]
}
export type Journey = {
  v: 1; first: number
  /** A local ID only has meaning on its own page. Newcomers use the page on which they arrived. */
  here: Record<number, string>
  cast: Record<string, Portrait>
  leaves: StoryMemory[]
  read: number
}
export function personId(g: Glen, f: Person): string {
  return stableResidentId(g, typeof f === 'number' ? f : f.id)
}
export const resident = (g: Glen, id: string) => g.folk.find(f => personId(g, f) === id)
const traveller = (g: Glen, id: string) => g.gone.find(f => personId(g, f) === id)
export function personName(g: Glen, id: string, locale: Locale): string {
  const f = resident(g, id) ?? traveller(g, id) ?? g.journey?.cast[id]
  return f ? NAMES[f.name]?.[locale] ?? '' : ''
}
export function memories(g: Glen, id?: string): readonly StoryMemory[] {
  const leaves = g.journey?.leaves ?? []
  return id ? leaves.filter(m => m.people.includes(id)) : leaves
}

// Retain turning points, a handful of everyday lines, and the full sequence of
// each promise. The ordinary chronicle forgets old lines after 240 entries.
const special = /^(story:|corner:|dream:starmap:|life:bench|life:wind)/
const significant = /^(guest:[^:]+:[ab](?:$|:)|letter:|dream:.+:end|life:(love|wed|leave|child|grown|older|span|tree|signOf|form|banquet|fest|paint|carve|ring)|wish:kite)/
function remember(g: Glen, book: Journey, entry: Entry) {
  if (entry.id <= book.read) return
  book.read = entry.id
  const { key, who, more } = entry
  const first = !book.leaves.some(m => m.chapter === g.chapter)
  if (!special.test(key) && !significant.test(key) && !(first && (entry.big || who.length))) return
  const people: string[] = []
  for (const name of who) {
    // Names are unique among current neighbours. On long journeys a name can be
    // used again, so a letter is matched to the sender's own dated outbox.
    const f = key.startsWith('letter:') ? g.gone.find(t => t.letters.some(l => l.t === entry.t && 'letter:' + l.n === key))
      : /^life:(leave|benchPost)/.test(key) ? g.gone.findLast(t => t.name === name)
      : g.folk.find(o => o.name === name && o.came <= entry.t) ??
        g.gone.find(t => t.name === name && t.came <= entry.t && t.left >= entry.t)
    if (f) people.push(personId(g, f))
  }
  const day = 1 + Math.floor(entry.t / DAY) - Math.floor(g.t0 / DAY)
  // A chapter can wait on its festival for weeks. On import, only subtract
  // the days that had actually been held back when this line was written.
  const lastDay = (Math.floor(g.t0 / DAY / SEASON_DAYS) + 1) * SEASON_DAYS - 1
  const held = Math.min(g.late, Math.max(0, Math.floor(entry.t / DAY) - lastDay))
  const season = Math.floor((entry.t / DAY - held) / SEASON_DAYS) % 4
  const leaf = { chapter: g.chapter, day, season, key, people, who: [...who], ...(more ? { more } : {}) }
  const limit = g.chapter ? 12 : 96
  if (!special.test(key)) {
    const older = book.leaves.filter(m => m.chapter === g.chapter && !special.test(m.key))
    if (older.length >= limit) {
      const old = g.chapter ? older.find(m => !/^(guest:|wish:kite|letter:|life:(love|wed|leave|child|span))/.test(m.key)) ?? older[1] : older[0]
      book.leaves.splice(book.leaves.indexOf(old), 1)
    }
  } else if (book.leaves.some(m => m.key === key && m.chapter === g.chapter)) return
  book.leaves.push(leaf)
}
const endings = [12, 20, 28, 36, 43, 50]
function closePage(g: Glen, book: Journey) {
  const year = endings.indexOf(g.chapter) + 1
  if (!year || book.leaves.some(m => m.chapter === g.chapter && m.key.startsWith('life:wind'))) return
  const flowers = book.leaves.some(m => m.key === 'story:sunring:end')
  const kite = book.leaves.find(m => m.chapter === 1 && m.key.startsWith('wish:kite'))?.people[0]
  const host = year === 6 && kite ? resident(g, kite) : undefined
  const key = host ? 'life:windKite' : year === 3 && !flowers ? 'life:windHerb' : 'life:windYear' + year
  book.leaves.push({ chapter: g.chapter, day: dayOf(g), season: Math.floor((g.t / DAY - g.late) / SEASON_DAYS) % 4,
    people: host ? [personId(g, host)] : [], who: host ? [host.name] : [], key })
}
/** Attach only the history present in this save, including when migrating from the minigame. */
export function adoptStory(g: Glen): Glen {
  if (!g.journey) {
    const book: Journey = { v: 1, first: g.chapter, here: {}, cast: {}, leaves: [], read: 0 }
    g.journey = book
    for (const entry of g.log) remember(g, book, entry)
    // A late start may contain a bench in the scenery. Only a dated record
    // of its completion can tell us who shared the orange.
    for (const m of book.leaves) {
      if (m.who.length !== m.people.length) continue
      const stamp = (i: number): Stamp => ({ person: m.people[i], name: m.who[i], chapter: m.chapter,
        day: m.day, season: m.season, year: 1 + Math.floor((m.day - 1) / YEAR_DAYS) })
      if (m.key === 'dream:starmap:end' && m.people.length) (g.corners ??= {}).chart ??= stamp(0)
      for (const key of ['bench', 'sunring'] as const) if (m.key === 'story:' + key + ':end' && m.people.length === 2) {
        (g.corners ??= {})[key] ??= [stamp(0), stamp(1)]
      }
    }
  }
  return g
}
export function observeStory(g: Glen, events: readonly GlenEvent[]): void {
  if (!g.chapter && !g.journey) adoptStory(g)
  const book = g.journey
  if (!book) return
  for (const event of events) {
    if (event.type === 'log') remember(g, book, event.entry)
    if (event.type === 'won' && g.won) closePage(g, book)
  }
}
export function startStory(n = 1): Glen {
  const chapter = chapterBy(n)
  if (!chapter) throw new RangeError('chapter')
  return adoptStory(createGlen(chapter.setup))
}

function takeRoll(g: Glen): Journey {
  if (!g.journey || !g.chapter || !g.won) throw new Error('unfinished')
  const book = structuredClone(g.journey)
  for (const e of g.log) remember(g, book, e)
  for (const f of g.folk) {
    const { name, look, quirk, trait, age, pace, title, home, granted } = f
    const id = personId(g, f), prev = book.cast[id], bonds = prev?.bonds ?? {}
    for (const [local, strength] of Object.entries(f.bonds)) bonds[personId(g, +local)] = strength
    const love = f.love ? personId(g, f.love) : prev?.love && !resident(g, prev.love) && !traveller(g, prev.love) ? prev.love : ''
    const up = [...new Set([...prev?.up ?? [], ...f.up.map(i => personId(g, i))])]
    book.cast[id] = { name, look, quirk, trait, age, pace, title, home, granted, last: g.chapter, love, up, bonds }
  }
  for (const t of g.gone) delete book.cast[personId(g, t)]
  return book
}
/** The chapter clock restarts within each season. Shift elapsed times, never
 * copies of the old clock, so a traveller can still write from the right port. */
function carryMail(prev: Glen, g: Glen, book: Journey) {
  const move = (t: number) => g.t0 - (prev.t - t)
  for (const t of prev.gone) {
    const id = ++g.count
    book.here[id] = personId(prev, t)
    g.gone.push({ ...t, id, born: move(t.born), came: move(t.came), left: move(t.left),
      life: t.life.map(m => ({ ...m, who: [...m.who], t: move(m.t) })),
      letters: t.letters.map(l => ({ ...l, t: move(l.t) })) })
  }
}
function settle(g: Glen, book: Journey) {
  const favourite = new Set(g.albumBook?.favourites)
  const leads = new Set(book.leaves.filter(m => /^(story:bench:end|dream:starmap:end|story:sunring:end)$/.test(m.key) || m.chapter === 1 && m.key.startsWith('wish:kite')).flatMap(m => m.people))
  // Never turn an elder into a child to fill a vacant place. An absent person
  // keeps a page, and can rejoin the cast when the town has room again.
  const rank = (id: string) => {
    const p = book.cast[id]
    return +leads.has(id) * 1000 + +favourite.has(id) * 500 + p.last * 10 + +!!p.love * 3 + +!!p.title
  }
  const seats = new Map<string, Folk>(), free = new Set(g.folk)
  const used = new Set(g.gone.map(t => t.name))
  for (const id of Object.keys(book.cast).sort((a, b) => rank(b) - rank(a))) {
    const p = book.cast[id]
    if (used.has(p.name)) continue
    const mate = seats.get(p.love), parent = seats.get(p.up[0])
    const fit = (f: Folk) => +(f.home === p.home) * 4 + +(f.trait === p.trait) + +(parent?.home === f.home) * 7 + +(mate?.home === f.home && p.home === book.cast[p.love]?.home) * 8
    const f = [...free].filter(f => f.age === p.age).sort((a, b) => fit(b) - fit(a))[0]
    if (!f) continue
    free.delete(f)
    seats.set(id, f)
    book.here[f.id] = id
    used.add(p.name)
    const { name, look, quirk, trait, pace, title, granted } = p
    Object.assign(f, { name, look, quirk, trait, pace, title, granted })
  }
  const reserved = new Set(Object.values(book.cast).map(p => p.name)), living = new Set([...seats.values()].map(f => f.name))
  for (const f of free) {
    if (used.has(f.name) || reserved.has(f.name)) {
      const fresh = NAMES.findIndex((_, i) => !used.has(i) && !reserved.has(i))
      f.name = fresh >= 0 ? fresh : NAMES.findIndex((_, i) => !living.has(i))
    }
    living.add(f.name)
    used.add(f.name)
  }
  const local = (id: string) => seats.get(id)?.id ?? traveller(g, id)?.id
  for (const f of g.folk) {
    const id = personId(g, f), p = book.cast[id]
    const oldMate = f.love
    if (p) {
      f.up = p.up.map(local).filter((id): id is number => id !== undefined)
      f.love = book.cast[p.love]?.love === id ? seats.get(p.love)?.id ?? 0 : 0
      // Random ties in the tableau describe new neighbours. Two old neighbours
      // already have their own history; being strangers is a valid history too.
      for (const local of Object.keys(f.bonds)) if (book.here[+local]) delete f.bonds[+local]
      for (const [other, strength] of Object.entries(p.bonds)) {
        const b = seats.get(other)
        if (b) f.bonds[b.id] = strength
      }
    } else if (book.here[oldMate]) f.love = 0
    // A preset couple can now be two lodgers. Do not give them an invented romance.
    if (oldMate && oldMate !== f.love && f.bonds[oldMate] === 86) f.bonds[oldMate] = 34
  }
  // Friendship goals count the whole town. If the returning cast already
  // meets a threshold, ask for one more pair instead of granting a free star.
  const adjust = (goal: Glen['goals'][number]) => {
    if (goal.kind !== 'friends' && goal.kind !== 'dear') return goal
    const have = measure(g, goal.kind)
    if (have < goal.n) return goal
    const close = goal.kind === 'dear'
    return { ...goal, n: 1, from: have, text: close ? T('让镇上再多 1 对挚友', 'Help the town gain one more pair of dear friends') : T('让镇上再多 1 对朋友', 'Help the town gain one more pair of friends') }
  }
  g.goals = g.goals.map(adjust)
  g.extra = g.extra.map(adjust)
}

/** No writes into the old page. A cancelled save or preview leaves it intact. */
export function continueStory(prev: Glen): Glen {
  const book = takeRoll(prev)
  const g = startStory(prev.chapter + 1)
  book.here = {}
  book.read = 0
  g.journey = book
  if (prev.corners) g.corners = structuredClone(prev.corners)
  if (prev.albumBook) g.albumBook = structuredClone(prev.albumBook)
  carryMail(prev, g, book)
  settle(g, book)
  for (const [k, v] of Object.entries(prev.told)) if (/^(answer|asked)/.test(k)) g.told[k] = v
  g.friends = [...prev.friends]
  for (const mark of prev.marks) if (!g.marks.includes(mark) && !g.goals.some(q => q.kind === 'story' && q.id === mark)) g.marks.push(mark)
  g.dreamt = prev.dreamt.filter(id => !g.plan.some(p => p.dream === id))
  for (const [house, coat] of Object.entries(prev.coats)) if (g.built.includes(house)) g.coats[house] = coat
  return g
}

/** A new town, on the very same night, using the living engine state rather
 * than a reconstruction. The first natural visit is still in the future. */
export function afterStory(prev: Glen): Glen {
  if (prev.chapter !== CHAPTERS.length) throw new Error('unfinished')
  const book = takeRoll(prev)
  const g = structuredClone(prev)
  for (const f of [...prev.folk, ...prev.gone]) book.here[f.id] = personId(prev, f)
  g.journey = book
  g.chapter = 0
  g.allow = null
  g.calm = false
  g.can = [...FEATURES]
  g.plan = []; g.goals = []; g.extra = []; g.reached = []; g.won = false; g.wonAt = 0
  g.guestDay ||= dayOf(g) + 1
  g.storyWait ||= dayOf(g) + 1
  g.dreamDay ||= dayOf(g) + 2
  g.boatDay ||= dayOf(g) + 1
  g.offers = []
  propose(g)
  g.events = []
  return g
}

/** An explicit invitation is a real errand; opening the memory card is not.
 * Use the roads and never interrupt sleep, a work site, a wish or a festival. */
export function revisitBench(g: Glen): 'together' | 'letter' | 'away' | 'busy' | 'unknown' {
  const ids = memories(g).find(m => m.key === 'story:bench:end')?.people
  if (!ids || ids.length !== 2 || !g.marks.includes('bench')) return 'unknown'
  const [a, b] = ids.map(id => resident(g, id))
  if (!a || !b) {
    const away = ids.map(id => traveller(g, id)).find((t): t is Traveller => !!t)
    if (!away) return 'away'
    if (!memories(g).some(m => m.key === 'life:benchPost') && !away.life.some(m => m.key === 'life:benchPost')) {
      tell(g, 'life:benchPost', [away], 'life', { mark: true, big: true, more: 'port:' + away.port })
    }
    return 'letter'
  }
  const at = LANDMARKS.bench
  if (gathering(g) || awaited(g) || hourOf(g) < 7 || hourOf(g) > 20 || [a, b].some(f =>
    g.story?.a === f.id || g.story?.b === f.id || g.dream?.who === f.id ||
    f.wish || f.task || f.act === 'sleep' || f.next?.act === 'sleep' || f.act === 'explore' || f.next?.act === 'explore' || f.deep > -50 ||
    f.next?.sit && f.next.x === at.x - .03 || f.sit && Math.abs(f.x - at.x) < .25)) return 'busy'
  for (const [i, f] of [a, b].entries()) {
    // Otherwise an everyday wish can call one of them away en route.
    g.told['bench' + f.id] = g.t + 220
    send(g, f, errand('rest', { x: at.x - .03, z: at.z + (i ? .35 : -.35), y: .31, face: -90 }, 'west', 200, { sit: true }))
  }
  if (!memories(g).some(m => m.key === 'life:benchAgain')) tell(g, 'life:benchAgain', [a, b], 'life', { mark: true, big: true })
  return 'together'
}

export function validJourney(raw: unknown): raw is Journey {
  const b = raw as Journey
  const number = (n: number, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= 0 && n <= max
  const identity = (id: string) => typeof id === 'string' && /^([0-9]|[1-4][0-9]|50):[1-9][0-9]*$/.test(id)
  const record = (o: object) => o && typeof o === 'object' && !Array.isArray(o)
  try {
    return !!b && b.v === 1 && number(b.first, CHAPTERS.length) && number(b.read) &&
      record(b.here) && Object.entries(b.here).every(([n, id]) => number(+n) && identity(id)) && new Set(Object.values(b.here)).size === Object.keys(b.here).length &&
      record(b.cast) && Object.entries(b.cast).every(([id, p]) =>
        identity(id) && number(p.name, NAMES.length - 1) && number(p.look) && number(p.quirk, QUIRKS.length - 1) &&
        Object.hasOwn(TRAITS, p.trait) && Object.hasOwn(AGES, p.age) && Number.isFinite(p.pace) && p.pace > 0 && p.pace < 2 &&
        typeof p.home === 'string' && number(p.granted) && (p.title === '' || dreamById.has(p.title)) &&
        number(p.last, CHAPTERS.length) && Array.isArray(p.up) && p.up.every(identity) && (!p.love || identity(p.love)) &&
        record(p.bonds) && Object.entries(p.bonds).every(([who, strength]) => identity(who) && Number.isFinite(strength))) &&
      Array.isArray(b.leaves) && b.leaves.every(m =>
        number(m.chapter, CHAPTERS.length) && number(m.day) && number(m.season, 3) && Array.isArray(m.people) && m.people.every(identity) &&
        Array.isArray(m.who) && m.who.every(n => number(n, NAMES.length - 1)) && typeof m.key === 'string' &&
        (m.more === undefined || typeof m.more === 'string') && typeof tellEntry(m, 'en') === 'string')
  } catch { return false }
}
