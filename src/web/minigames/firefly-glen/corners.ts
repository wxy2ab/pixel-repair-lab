import { dayOf, seasonOf, stableResidentId as identity, tell, yearOf, type Cast, type Folk, type Glen, type Wish } from './core'
import { CORNERS, cornerById, type Corner, type Side } from './cornerStories'
import { NAMES } from './people'
import { landOfPlot } from './world'

export type Stamp = { person: string; name: number; chapter: number; year: number; season: number; day: number }
export type Project = {
  requested: Stamp
  side: Side
  ready: boolean
  built?: Stamp
  echo?: Stamp
  mended?: Stamp
}
export type CornerRecords = {
  places?: Record<string, Project>
  chart?: Stamp
  bench?: [Stamp, Stamp]
  sunring?: [Stamp, Stamp]
}
export type CornerAction = { type: 'corner'; id: string; side: Side | '' }
export const remembered = (g: Glen, who: Stamp) => g.folk.find(f => identity(g, f.id) === who.person)
const stamp = (g: Glen, f: Folk): Stamp => ({
  person: identity(g, f.id), name: f.name, chapter: g.chapter, year: yearOf(g), season: seasonOf(g), day: dayOf(g),
})
const later = (g: Glen, when: Stamp) => g.chapter !== when.chapter || dayOf(g) > when.day

/** A proposal belongs to a real resident. A wayfarer may leave before the work is finished. */
export function proposer(g: Glen, corner: Corner) {
  const local = g.folk.filter(f => landOfPlot(f.home) === corner.land)
  const candidates = local.length ? local : g.folk
  return candidates[(g.seed + corner.id.charCodeAt(0) + corner.id.length) % candidates.length]
}

export function planCorner(g: Glen, a: CornerAction, open: boolean): boolean {
  const c = cornerById.get(a.id)
  if (!g.corners || !c || !open) return false
  const places = g.corners.places ??= {}
  if (places[c.id]?.ready) return false
  if (!a.side) { delete places[c.id]; return true }
  places[c.id] = { requested: places[c.id]?.requested ?? stamp(g, proposer(g, c)), side: a.side, ready: false }
  return true
}

/** Only a successfully paid miracle at the place itself sets the plan in motion. */
export function blessCorner(g: Glen, cast: Cast) {
  const projects = g.corners?.places
  if (!projects || cast.hall) return
  for (const c of CORNERS) {
    const p = projects[c.id]
    if (p && !p.ready && c[p.side].need === cast.kind && Math.hypot(c.x - cast.x, c.z - cast.z) < 2.2) {
      p.ready = true
      return c
    }
  }
}

/** Finishing is tied to a real errand. Interrupted journeys and new chapters simply offer it again. */
export function finishCorner(g: Glen, f: Folk) {
  const id = f.corner
  if (!id) return
  delete f.corner
  const place = g.corners?.places?.[id], c = cornerById.get(id)
  if (!place?.ready || !c) return
  if (!place.built && f.act === 'mend') {
    place.built = stamp(g, f)
    tell(g, 'corner:' + id + ':' + place.side, [f], 'town', { mark: true })
    g.events.push({ type: 'bloom', x: c.x, z: c.z })
  } else if (place.built && later(g, place.built)) {
    if (f.act === 'mend' && !place.mended && f.up.some(i => identity(g, i) === place.built!.person)) {
      place.mended = stamp(g, f)
      const parent = remembered(g, place.built) ?? g.gone.find(t => identity(g, t.id) === place.built!.person)
      tell(g, 'corner:' + id + ':child', [f, parent ?? { name: place.built.name, life: [] }], 'life', { mark: true })
    } else if (!place.echo && f.act === c.use) {
      place.echo = stamp(g, f)
      tell(g, 'corner:' + id + ':echo', [f], 'life', { mark: true })
    }
  }
}

export function canMend(g: Glen, f: Folk, p: Project) {
  return !p.mended && p.built && later(g, p.built) && f.up.some(id => identity(g, id) === p.built!.person)
}

export function rememberWish(g: Glen, w: Wish, a: Folk, b?: Folk) {
  if (!g.corners || w.part !== 2) return
  if (w.dream === 'starmap') g.corners.chart ??= stamp(g, a)
  if (b && (w.story === 'bench' || w.story === 'sunring')) g.corners[w.story] ??= [stamp(g, a), stamp(g, b)]
}

export function validCorners(raw: unknown): raw is CornerRecords {
  const r = raw as CornerRecords
  const record = (o: unknown) => !!o && typeof o === 'object' && !Array.isArray(o)
  const whole = (n: number) => Number.isSafeInteger(n) && n >= 0
  const valid = (s: Stamp) => !!s && typeof s.person === 'string' && /^\d{1,2}:\d{1,12}$/.test(s.person) &&
    whole(s.name) && !!NAMES[s.name] && whole(s.year) && whole(s.day) && s.day > 0 &&
    whole(s.chapter) && s.chapter <= 50 && whole(s.season) && s.season < 4
  if (!record(r) || r.chart !== undefined && !valid(r.chart)) return false
  for (const pair of [r.bench, r.sunring]) if (pair !== undefined && (!Array.isArray(pair) || pair.length !== 2 || !pair.every(valid))) return false
  return r.places === undefined || record(r.places) && Object.entries(r.places).every(([id, p]) =>
    cornerById.has(id) && !!p && valid(p.requested) && (p.side === 'a' || p.side === 'b') && typeof p.ready === 'boolean' &&
    (p.built === undefined || p.ready && valid(p.built)) && (p.echo === undefined || !!p.built && valid(p.echo)) &&
    (p.mended === undefined || !!p.built && valid(p.mended)))
}
