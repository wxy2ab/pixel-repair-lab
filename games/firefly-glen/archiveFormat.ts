// The data on the shelf and in a transfer file use the same, language-independent identifiers.
import { type YearViews } from '../../src/web/minigames/firefly-glen/annals'
import { CHAPTERS, freeSetup } from '../../src/web/minigames/firefly-glen/chapters'
import { validCorners } from '../../src/web/minigames/firefly-glen/corners'
import { dreamById } from '../../src/web/minigames/firefly-glen/dreams'
import { createGlen, revive, tellEntry, yearOf, type Entry, type Glen } from '../../src/web/minigames/firefly-glen/glen'
import type { Notebook } from '../../src/web/minigames/firefly-glen/notebook'
import { TOP_FORM, TOP_OMEN, omenById } from '../../src/web/minigames/firefly-glen/omens'
import { NAMES, TRAITS } from '../../src/web/minigames/firefly-glen/people'
import { type Kept, type Photo } from '../../src/web/minigames/firefly-glen/save'
import { storyById } from '../../src/web/minigames/firefly-glen/tales'
import { wishById } from '../../src/web/minigames/firefly-glen/wishes'
import { GUESTS, MIRACLE_WORDS, WEATHERS, WORK_WORDS } from '../../src/web/minigames/firefly-glen/words'
import { COATS, PORTS, blessById, decoById, isMain } from '../../src/web/minigames/firefly-glen/works'
import { FIELDS, LAND_NAMES, plotById, slotById } from '../../src/web/minigames/firefly-glen/world'
import { validJourney } from './story'

export type Mode = 'story' | 'classic' | 'endless'
export type Snapshot = { mode: Mode; name: string; g: Glen; album: Photo[]; views: YearViews['views'] }
export type Bundle = Snapshot & { kept: Kept }
export const MAX_FILE = 24 * 1024 * 1024
export const VERSION = 1
const FORMAT = 'firefly-glen'
const integer = (n: number, low: number, high = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= low && n <= high
const object = (o: unknown) => !!o && typeof o === 'object' && !Array.isArray(o)
const image = (src: string) => typeof src === 'string' && src.length < 1024 * 1024 && /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+={0,2}$/.test(src)
const camera = (eye: NonNullable<Photo['eye']>) => !!eye &&
  [eye.x, eye.y, eye.z, eye.d, eye.tilt, eye.az].every(Number.isFinite) && eye.d > 0
function validNotebook(b: Notebook) {
  return !!b && Array.isArray(b.favourites) && b.favourites.every(id => typeof id === 'string') &&
    Array.isArray(b.views) && b.views.every(v => camera(v.eye) && Object.hasOwn(LAND_NAMES, v.land) &&
      integer(v.season, 0, 3) && typeof v.name === 'string') &&
    object(b.stamps) && Object.values(b.stamps).every(m => integer(m.day, 1) &&
      integer(m.chapter, 0, CHAPTERS.length) && integer(m.season, 0, 3)) &&
    object(b.counts) && Object.values(b.counts).every(Number.isFinite) &&
    (b.skip === undefined || typeof b.skip === 'boolean') && (b.stamp === undefined || typeof b.stamp === 'string')
}
const line = (e: Pick<Entry, 'who' | 'key' | 'more'>) =>
  typeof e.key === 'string' && Array.isArray(e.who) && e.who.every(n => integer(n, 0, NAMES.length - 1)) &&
  (e.more === undefined || typeof e.more === 'string') && typeof tellEntry(e, 'en') === 'string'
export function validPhoto(p: Photo) {
  return !!p && integer(p.id, 1) && integer(p.day, 1) && integer(p.season, 0, 3) && Number.isFinite(p.hour) && p.hour >= 0 && p.hour < 24 &&
    (p.words === null || line(p.words)) && image(p.src) && (p.chapter === undefined || integer(p.chapter, 0, CHAPTERS.length)) &&
    (p.person === undefined || typeof p.person === 'string') && (p.land === undefined || Object.hasOwn(LAND_NAMES, p.land)) &&
    (p.eye === undefined || camera(p.eye))
}
function shape(actual: object, example: object) {
  return Object.entries(example).every(([key, value]) => {
    const got = actual[key as keyof typeof actual]
    if (value === null) return key in actual
    if (typeof value === 'number') return Number.isFinite(got)
    if (Array.isArray(value)) return Array.isArray(got)
    return typeof value === 'object' ? object(got) : typeof got === typeof value
  })
}
let template: Glen | undefined
function freshTemplate() {
  const g = createGlen(freeSetup(1))
  g.folk[0].next = null
  return g
}
/** Check identifiers before passing them to renderers which use fixed lookup tables. */
function validTown(g: Glen) {
  return integer(g.form, 0, TOP_FORM) &&
    (g.allow === null || Array.isArray(g.allow) && g.allow.every(id => Object.hasOwn(WORK_WORDS, id))) &&
    g.works.every(id => Object.hasOwn(WORK_WORDS, id)) &&
    g.sites.every(s => (s.work === 'home' || Object.hasOwn(WORK_WORDS, s.work)) && [s.done, s.need, s.tier].every(Number.isFinite)) &&
    g.fields.length && g.fields.every(f => FIELDS.some(p => p.id === f.id) && [f.grow, f.wet].every(Number.isFinite)) &&
    Object.hasOwn(WEATHERS, g.sky.now) && g.sky.next.every(id => Object.hasOwn(WEATHERS, id)) &&
    Object.entries(g.decos).every(([slot, item]) => slotById.has(slot) && decoById.has(item)) &&
    Object.entries(g.coats).every(([id, n]) => plotById.has(id) && integer(n, 1, COATS.length)) &&
    Object.entries(g.omens).every(([id, n]) => omenById.has(id) && integer(n, 0, TOP_OMEN)) &&
    Object.entries(g.mains).every(([id, n]) => isMain(id) && integer(n, 0, 7)) &&
    g.bless.ids.every(id => blessById.has(id)) &&
    (g.boat === null || integer(g.boat.port, 0, PORTS.length - 1) && Array.isArray(g.boat.deals)) &&
    (g.story === null || storyById.has(g.story.id)) && (g.dream === null || dreamById.has(g.dream.id)) &&
    g.gone.every(t => integer(t.name, 0, NAMES.length - 1) && Array.isArray(t.letters) && t.life.every(line)) &&
    [...g.goals, ...g.extra].every(o => Number.isFinite(o.n) && typeof o.text.zh === 'string' && typeof o.text.en === 'string')
}
/** Run the original game's v1/v2 migrations before checking the fields the simulation and book need. */
export function restoreGlen(raw: unknown): Glen {
  if (Number((raw as Glen)?.v) > 2) throw Error('newer')
  const g = revive(raw)
  const base = template ??= freshTemplate()
  if (g?.albumBook !== undefined && !validNotebook(g.albumBook) || g?.corners !== undefined && !validCorners(g.corners) ||
    g?.journey !== undefined && !validJourney(g.journey)) throw Error('damaged')
  if (!g || !shape(g, base) || !integer(g.chapter, 0, CHAPTERS.length) || !integer(g.stage, 1, 6) || !integer(g.level, 1, 5) ||
    !integer(g.t0, 0) || !integer(g.t, g.t0) || !integer(g.rng, 0, 0xffffffff) || !integer(g.count, 0) ||
    !shape(g.gods, base.gods) || !shape(g.sky, base.sky) || !shape(g.bless, base.bless) || !shape(g.halls, base.halls) || !validTown(g) ||
    g.gods.gifts.length !== 4 || g.gods.met.length !== 4 || !g.gods.gifts.every(n => integer(n, 0, 3)) ||
    g.gods.visit && !integer(g.gods.visit.god, 0, 3) || g.guest && !Object.hasOwn(GUESTS, g.guest.id) ||
    !g.built.every(id => plotById.has(id)) || !g.offers.every(id => Object.hasOwn(WORK_WORDS, id)) ||
    !g.known.every(id => Object.hasOwn(MIRACLE_WORDS, id)) || !g.marks.every(id => storyById.has(id)) ||
    !g.log.every(line) || !g.tower.every(c => line(c.note)) ||
    !g.folk.every(f => shape(f, base.folk[0]) && integer(f.id, 1) && integer(f.name, 0, NAMES.length - 1) &&
      Object.hasOwn(TRAITS, f.trait) && ['kid', 'grown', 'old'].includes(f.age) && g.built.includes(f.home) &&
      f.way.length % 3 === 0 && f.way.every(Number.isFinite) && f.back.every(Number.isFinite) && f.life.every(line) && f.memories.every(line)) ||
    new Set(g.folk.map(f => f.id)).size !== g.folk.length ||
    !g.wishes.every(w => Array.isArray(w.got) && Array.isArray(w.needs) && (w.story ? storyById.get(w.story)?.steps[w.part] :
      w.dream ? dreamById.get(w.dream)?.steps[w.part] : wishById.has(w.def)))) throw Error('damaged')
  // A legacy annals key must never be carried over to the independent store.
  delete (g as Glen & { annalsId?: string }).annalsId
  return g
}
export function checked(s: Snapshot): Snapshot {
  if (!s || !['story', 'classic', 'endless'].includes(s.mode) || typeof s.name !== 'string' || s.name.length > 64) throw Error('damaged')
  const g = restoreGlen(s.g)
  if ((s.mode === 'endless') !== (g.chapter === 0) || !Array.isArray(s.album) || s.album.length > 12 ||
    !s.album.every(validPhoto) || new Set(s.album.map(p => p.id)).size !== s.album.length ||
    !Array.isArray(s.views) || s.views.length > 12 || !s.views.every((v, i) =>
      !g.chapter && integer(v.year, 1, yearOf(g)) && (!i || v.year > s.views[i - 1].year) &&
      integer(v.season, 0, 3) && [v.folk, v.homes, v.joy].every(Number.isFinite) && image(v.src))) throw Error('damaged')
  return { mode: s.mode, name: s.name, g, album: s.album, views: s.views }
}
export function preferences(raw?: Partial<Kept> | null): Kept {
  const levels: Kept['levels'] = {}
  for (const [key, v] of Object.entries(raw?.levels ?? {})) {
    if (integer(+key, 1, CHAPTERS.length) && v && integer(v.stars, 1, 3) && integer(v.days, 1)) levels[+key] = { stars: v.stars, days: v.days }
  }
  const qualities = ['high', 'mid', 'low']
  return {
    levels, speed: raw?.speed && [1, 2, 4].includes(raw.speed) ? raw.speed : 1,
    autoVisits: raw?.autoVisits !== false, autoWatch: raw?.autoWatch !== false,
    finish: raw?.finish && qualities.includes(raw.finish) ? raw.finish : 'auto',
    settled: raw?.settled && qualities.includes(raw.settled) ? raw.settled : '',
    seen: Array.isArray(raw?.seen) ? raw.seen.filter(s => typeof s === 'string') : [],
  }
}
/** A checksum detects interrupted copies and altered bytes. Always check the decoded payload as well. */
function checksum(data: string) {
  let n = 2166136261
  for (let i = 0; i < data.length; i++) n = Math.imul(n ^ data.charCodeAt(i), 16777619)
  return (n >>> 0).toString(16).padStart(8, '0')
}
export function pack(s: Bundle) {
  const data = JSON.stringify(s)
  return JSON.stringify({ game: FORMAT, version: VERSION, checksum: checksum(data), data })
}
export function unpack(text: string): Bundle {
  if (text.length > MAX_FILE) throw Error('large')
  const file = JSON.parse(text)
  if (file?.game !== FORMAT) throw Error('damaged')
  if (file.version > VERSION) throw Error('newer')
  if (file.version !== VERSION || typeof file.data !== 'string' || checksum(file.data) !== file.checksum) throw Error('damaged')
  const s = JSON.parse(file.data, (k, v) => {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype' || (typeof v === 'number' && !Number.isFinite(v))) throw Error('damaged')
    return v
  })
  return { ...checked(s), kept: preferences(s.kept) }
}
