// Getting about: roads that open with every bridge, errands, and how everybody decides what to do next.
import { awaited, between, bondOf, gathering, HOUR, hourOf, isBuilt, mainLevel, pick, roll, seasonOf, seated, tierOf, type Errand, type Folk, type Glen, type Held, type Job, type Site } from './core'
import { SEATS, standAt, standsOf } from './places'
import { CORNERS, type Corner } from './cornerStories'
import { canMend, remembered } from './corners'
import type { Act } from './tales'
import { decoById, isGrand, isSpan } from './works'
import { approach, BOX, BRIDGES, COURTS, FIELDS, isleAt, LANDMARKS, landOf, landOfPlot, NODES, onHeadland, plotById, roadMap, ROADS, slotById, spanOf, SPOTS, wayDown, type LandId, type Spot, type SpotKind, type WorkId, type XZ } from './world'

export const GROUND = -99
const GATE: XZ = { x: 20.2, z: 18.2 }

// ---- Roads -----------------------------------------------------------------------------------------------------------
type Net = { way: ReturnType<typeof roadMap>; open: ReadonlySet<string> }
const GATED = [...new Set(ROADS.flatMap(r => r.plot ? [r.plot] : []))], nets = new Map<string, Net>(), known = new WeakMap<Glen, { n: number; net: Net }>()
/** The roads that are open at the moment, and every crossing that can be reached on them. */
function net(g: Glen): Net {
  const was = known.get(g); if (was?.n === g.works.length) return was.net
  const list = GATED.filter(w => g.works.includes(w)), key = list.join(); let hit = nets.get(key)
  if (!hit) {
    const open = (w: WorkId) => list.includes(w), seen = new Set(['plaza']), queue = ['plaza']
    for (const n of queue) for (const r of ROADS) if ((r.a === n || r.b === n) && (!r.plot || open(r.plot))) { const o = r.a === n ? r.b : r.a; if (!seen.has(o)) { seen.add(o); queue.push(o) } }
    hit = { way: roadMap(open), open: seen }; nets.set(key, hit)
  }
  known.set(g, { n: g.works.length, net: hit }); return hit
}
export const reaches = (g: Glen, gate: string) => net(g).open.has(gate)
/** Whether a land is joined to the town. */
export const opens = (g: Glen, land: LandId): boolean => land === 'glen' || reaches(g, COURTS[land].node)
export const errand = (act: Act, at: XZ & { y?: number; face?: number }, gate: string, mins: number, more: Partial<Errand> = {}): Errand => ({ act, x: at.x, z: at.z, y: at.y ?? 0, face: at.face ?? 0, gate, plot: '', indoors: false, mins, held: '', sit: false, hall: '', ...more })
const HEADLAND = plotById.get('altar')!
const onLand = (x: number, z: number) => x > BOX.x0 && x < BOX.x1 && z > BOX.z0 && z < BOX.z1 || !!isleAt(x, z, .98) || Math.hypot(x - HEADLAND.x, z - HEADLAND.z) < 4.2
/** A place near somebody, or the same on their other side if that would be in the water. */
export const ashore = (o: XZ, x: number, z: number): XZ => onLand(x, z) ? { x, z } : { x: 2 * o.x - x, z: 2 * o.z - z }
/** A step away from somebody, facing them. Where that would be in the water, it is a step to the other side. */
export function beside(o: XZ, angle: number): XZ & { face: number } {
  const c = Math.cos(angle), s = Math.sin(angle), at = (k: number) => ({ x: o.x + c * .8 * k, z: o.z + s * .8 * k, face: Math.atan2(-c * k, -s * k) * 180 / Math.PI }), one = at(1)
  return onLand(one.x, one.z) ? one : at(-1)
}
const CROSSINGS = new Map(Object.entries(NODES).map(([name, n]) => [`${n.x},${n.z}`, name]))
/** Where somebody turns off who is asked to go somewhere else, and the points on the way there. Whoever is still walking keeps to the road as far as the next crossing; behind the last one it is the way they have just come. */
function turning(f: Folk): { gate: string; way: number[] } {
  if (!f.next || !f.way.length) return { gate: f.gate, way: f.back }
  for (let i = 0; i < f.way.length; i += 3) { const gate = f.way[i + 2] === GROUND && CROSSINGS.get(`${f.way[i]},${f.way[i + 1]}`); if (gate) return { gate, way: f.way.slice(0, i + 3) } }
  return { gate: f.gate, way: f.back.slice(Math.min(f.back.length, Math.max(0, f.way.length - 3))) }
}
/** How far somebody has to walk to a place. */
export const walkTo = (g: Glen, f: Folk, to: XZ & { gate: string }) => { const { gate, way } = turning(f); let far = 0, at: XZ = f; const on = (p: XZ) => { far += Math.hypot(p.x - at.x, p.z - at.z); at = p }; for (let i = 0; i < way.length; i += 3) on({ x: way[i], z: way[i + 1] }); for (const p of net(g).way(gate, to.gate)) on(p); on(to); return far }
/** Sends somebody along the roads to a place; what they do there begins on arrival. */
export function send(g: Glen, f: Folk, to: Errand) {
  if (f.corner) delete f.corner
  const { gate, way: first } = turning(f), way = [...first]; for (const p of net(g).way(gate, to.gate)) way.push(p.x, p.z, GROUND)
  const lead: number[] = []
  if (to.hall) { lead.push(GATE.x, GATE.z - 1, GROUND, GATE.x, 21.2, GROUND); for (const [x, y] of wayDown(to.hall)) lead.push(x, 21.2, y); lead[lead.length - 3] = to.x }
  else if (to.plot) { const p = plotById.get(to.plot); if (p) for (const q of approach(p).slice(1)) lead.push(q.x, q.z, GROUND) }
  if (!to.hall) lead.push(to.x, to.z, GROUND)
  f.way = [...way, ...lead]; f.back = []
  // The way back to the crossing is the same line walked the other way.
  for (let i = lead.length - 6; i >= 0; i -= 3) f.back.push(lead[i], lead[i + 1], lead[i + 2])
  f.gate = to.gate; f.next = to; f.act = 'walk'; f.inside = ''; f.sit = false; f.y = 0; f.task = to.act === 'build' ? to.plot : ''; f.held = to.held === 'cup' || to.held === 'loaf' ? '' : to.held
}
/** What somebody turns to once a wish is over. Whoever was still on the way gets there first. */
export function turnTo(g: Glen, f: Folk, act: Act, mins: number, held: Held = '') {
  f.wish = 0; if (f.next && f.way.length) f.next = { ...f.next, act, mins, held }; else { f.act = act; f.until = g.t + mins; f.held = held }
}
/** The bridges over the clouds carry people along. */
const overClouds = (x: number, z: number) => (x < BOX.x0 || x > BOX.x1 || z < BOX.z0) && !isleAt(x, z, 1.03) && !onHeadland(x, z)
/** Moves somebody along for a minute. Returns the errand when they get there. */
export function walk(g: Glen, f: Folk): Errand | null {
  let left = .31 * f.pace * (g.sky.now === 'snow' ? .86 : 1) * (g.sky.now === 'rain' ? 1.12 : 1) * (g.works.includes('paving') ? 1.06 + .05 * tierOf(g, 'paving') : 1) * (f.age === 'old' && mainLevel(g, 'healtree') > 1 ? 1.2 : 1) * (overClouds(f.x, f.z) ? 2.6 : 1)
  while (f.way.length && left > 0) {
    const [x, z, y] = f.way, deep = y > GROUND, dy = deep ? y - (f.deep > GROUND ? f.deep : .9) : 0, dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz, dy)
    if (d <= left) { f.x = x; f.z = z; f.deep = y; f.way.splice(0, 3); left -= d; continue }
    const k = left / d; f.x += dx * k; f.z += dz * k; if (deep) f.deep = (f.deep > GROUND ? f.deep : .9) + dy * k
    if (Math.hypot(dx, dz) > .02) f.face = Math.atan2(dx, dz) * 180 / Math.PI
    left = 0
  }
  if (f.way.length || !f.next) return null
  if (f.next.corner) f.corner = f.next.corner
  const e = f.next; f.next = null; f.act = e.act; f.until = g.t + e.mins; f.inside = e.indoors ? e.plot : ''; f.face = e.face; f.y = e.y; f.sit = e.sit; f.held = e.held; return e
}

// ---- Places to be ----------------------------------------------------------------------------------------------------
export const taken = (g: Glen, me: Folk, x: number, z: number) => g.folk.some(f => f !== me && Math.hypot((f.next?.x ?? f.x) - x, (f.next?.z ?? f.z) - z) < .45 && !(f.next ? f.next.indoors : f.inside))
const atPlot = (g: Glen, f: Folk, plot: string, use: 'work' | 'guest', act: Act, mins: number, held: Held = ''): Errand | null => {
  const p = plotById.get(plot); if (!p || !isBuilt(g, plot)) return null
  const free = standsOf(p.work)[use].filter(s => { const at = standAt(p, s); return !taken(g, f, at.x, at.z) }); if (!free.length) return null
  const s = pick(g, free), at = standAt(p, s); return errand(act, at, p.gate, mins, { plot, held, sit: !!s.sit })
}
const inPlot = (plot: string, act: Act, mins: number): Errand => { const p = plotById.get(plot)!; return errand(act, p, p.gate, mins, { plot, indoors: true }) }
const SETS = new Map<string, Spot[]>()
for (const s of SPOTS) { const key = landOf(s.gate) + s.kind; SETS.set(key, [...SETS.get(key) ?? [], s]) }
/** Places of one kind on one land. */
export const spotsOn = (land: LandId, kind: SpotKind): readonly Spot[] => SETS.get(land + kind) ?? []
export const here = (f: Folk) => landOf(f.gate)
export const homeLand = (f: Folk) => landOfPlot(f.home)
const atSpot = (g: Glen, f: Folk, kind: SpotKind, act: Act, mins: number, held: Held = '', land = here(f)): Errand | null => {
  const s = pick(g, spotsOn(land, kind)); if (!s) return null
  for (let i = 0; i < 6; i++) {
    const a = roll(g) * 6.28, r = i ? .8 + i * .22 : kind === 'fish' || kind === 'paint' ? 0 : .5, along = Math.abs(s.face ?? 0) === 90, x = s.x + Math.cos(a) * r * (kind === 'fish' && along ? .2 : 1), z = s.z + Math.sin(a) * r * (kind === 'fish' && !along ? .2 : 1)
    if (!taken(g, f, x, z)) return errand(act, { x, z, face: s.face ?? (kind === 'fish' ? s.x < -8 ? 90 : -90 : kind === 'view' ? 0 : (roll(g) - .5) * 120) }, s.gate, mins, { held, sit: act === 'picnic' || act === 'rest' })
  }
  return null
}
export const goHome = (f: Folk, act: Act, mins: number): Errand => inPlot(f.home, act, mins)
export const wet = (g: Glen) => g.sky.now === 'rain' || g.sky.now === 'snow'

// ---- Work ------------------------------------------------------------------------------------------------------------
/** What the trades of the isles look like: the pose, what is carried, and how often it is done out of doors. */
const TRADES: Partial<Record<Job, readonly [Act, Held, number]>> = {
  loom: ['weave', '', .5], lanterns: ['fold', '', .6], inn: ['serve', 'cup', .7], post: ['sort', '', .6], herbalist: ['grind', '', .6], orchard: ['pick', 'basket', 1], jam: ['stir', '', .7], dairy: ['churn', '', .7], teagarden: ['pick', 'basket', 1], mason: ['carve', 'hammer', 1], music: ['act', 'lute', .6], museum: ['guide', '', .6],
  boatyard: ['saw', '', 1], glass: ['blow', '', .8], bazaar: ['sell', '', 1], noodle: ['stir', '', 1], clock: ['mend', 'hammer', .5], theatre: ['act', 'lute', 1], academy: ['teach', '', .4], moongarden: ['tend', 'can', 1], shrine: ['light', 'lamp', .8], healtree: ['tend', 'can', 1], temple: ['light', 'lamp', .8], beacon: ['light', 'lamp', .6], dome: ['guide', 'book', .6], tower: ['carve', 'hammer', .8],
}
const chop = (g: Glen, f: Folk, mins: number) => atSpot(g, f, 'forest', 'chop', mins, 'axe') ?? atSpot(g, f, 'forest', 'chop', mins, 'axe', homeLand(f)) ?? atSpot(g, f, 'forest', 'chop', mins, 'axe', 'glen')
function toWork(g: Glen, f: Folk): Errand | null {
  const mins = between(g, 130, 200), season = seasonOf(g)
  if (g.sites.length && (f.job === 'wood' || f.job === '' || f.job === 'build') && f.age !== 'kid' && (f.age === 'grown' || f.job === 'wood')) { const e = siteStand(g, f); if (e) return e }
  switch (f.job) {
    case 'farm': {
      if (season === 3 && mainLevel(g, 'temple') < 2) return chop(g, f, mins)
      const field = [...g.fields].sort((a, b) => (b.grow >= 1 ? 2 : 0) + (1 - b.wet) - (a.grow >= 1 ? 2 : 0) - (1 - a.wet) + (roll(g) - .5) * .4)[0], at = FIELDS.find(q => q.id === field?.id); if (!at) return null
      return errand('farm', { x: at.x + (roll(g) - .5) * (at.w - 1.4), z: at.z + (roll(g) - .5) * (at.d - 1.4), face: roll(g) < .5 ? 90 : -90 }, at.gate, mins, { held: field.grow >= 1 ? 'basket' : 'can' })
    }
    case 'wood': return chop(g, f, mins)
    case 'build': { const near = g.built.filter(b => landOfPlot(b) === homeLand(f)), at = near.length ? pick(g, near) : ''; return at ? atPlot(g, f, at, 'guest', 'mend', mins, 'hammer') : null }
    case 'flock': return atSpot(g, f, 'pasture', 'flock', mins, '', 'glen')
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
    default: {
      const trade = TRADES[f.job]; if (!trade) return null
      if (f.job === 'orchard' && season === 3) return chop(g, f, mins)
      const [act, held, out] = trade; return (roll(g) < out ? atPlot(g, f, f.job, 'work', act, mins, held) : null) ?? inPlot(f.job, act, mins)
    }
  }
}
/** Hands already at a site or on their way there. */
export const handsAt = (g: Glen, site: Site, me?: Folk) => g.folk.filter(o => o !== me && o.task === site.plot && (o.next?.act ?? o.act) === 'build').length
const AROUND: Readonly<Partial<Record<WorkId, readonly string[]>>> = { lamps: ['square', 'corner', 'east', 'south', 'cross', 'north'], paving: ['square', 'corner', 'cross', 'south', 'west'], avenue: ['corner', 'east', 'south', 'cross', 'lane'], plaza: ['plaza'], riverlight: ['pier', 'bank'], woodlight: ['forest', 'wood', 'pass'] }
function siteStand(g: Glen, f: Folk): Errand | null {
  // Everybody wants to help with a bridge or a main building; anything else is done by whoever lives nearby.
  const at = here(f), list = g.sites.map(s => ({ s, land: landOf(gateOfSite(s)), hands: handsAt(g, s, f), big: isGrand(s.work) })).filter(q => q.hands < (q.big ? 5 : 3) && reaches(g, gateOfSite(q.s)) && (q.land === at || q.land === 'glen' || at === 'glen'))
  const site = list.sort((a, b) => +b.big - +a.big || (a.land === at ? 0 : 1 + a.hands) - (b.land === at ? 0 : 1 + b.hands))[0]?.s; if (!site) return null
  const mins = between(g, 90, 150), more = { plot: site.plot, held: 'hammer' as const }
  if (site.work === 'footbridge') return errand('build', { x: -7.9 + (roll(g) - .5), z: -6.3 + (roll(g) - .5) * 1.6, face: -90 }, 'grove', mins, more)
  if (isSpan(site.work)) { const b = BRIDGES.find(q => q.id === site.work)!, gate = gateOfSite(site), n = NODES[gate], dx = b.b.x - b.a.x, dz = b.b.z - b.a.z, d = Math.hypot(dx, dz); return errand('build', { x: n.x + (roll(g) - .5) * 1.9, z: n.z + (roll(g) - .5) * 1.9, face: Math.atan2(dx / d, dz / d) * 180 / Math.PI }, gate, mins, more) }
  const nodes = AROUND[site.work as WorkId]; if (nodes) { const n = pick(g, nodes), out = n === 'plaza' ? 2.4 : .9, a = roll(g) * 6.28; return errand('build', { x: NODES[n].x + Math.cos(a) * out, z: NODES[n].z + Math.sin(a) * out * .8, face: Math.atan2(-Math.cos(a), -Math.sin(a)) * 180 / Math.PI }, n, between(g, 60, 100), more) }
  const field = FIELDS.find(q => q.id === site.plot); if (field) return errand('build', { x: field.x + (roll(g) - .5) * 4, z: field.z + (roll(g) - .5) * 3, face: 0 }, field.gate, mins, more)
  const p = plotById.get(site.plot)!, w = p.w / 2 + .5, d = p.d / 2 + .95
  for (const s of [{ u: -w, v: 1.6, face: 90 }, { u: w, v: 1.2, face: -90 }, { u: -1.2, v: d, face: 180 }, { u: 1.4, v: d, face: 180 }]) { const at = standAt(p, s); if (!taken(g, f, at.x, at.z)) return errand('build', at, p.gate, mins, more) }
  return null
}
/** The crossing people gather at to work on something. A bridge is built from the side that can already be reached. */
export const gateOfSite = (s: Pick<Site, 'work' | 'plot'>): string => s.work === 'footbridge' ? 'grove' : isSpan(s.work) ? { spanwish: 'millhill', spanherb: 'gardens', spanmount: 'stair', spanhaven: 'hnorth', spanstar: 'wback' }[s.work] : AROUND[s.work as WorkId]?.[0] ?? plotById.get(s.plot)?.gate ?? FIELDS.find(q => q.id === s.plot)?.gate ?? 'plaza'

// ---- Meals and leisure -----------------------------------------------------------------------------------------------
const TABLES_OUT: readonly (readonly [string, Act, Held])[] = [['inn', 'eat', 'cup'], ['jam', 'eat', 'loaf'], ['dairy', 'eat', 'loaf'], ['teagarden', 'sip', 'cup'], ['noodle', 'eat', 'cup'], ['bazaar', 'eat', 'loaf'], ['moongarden', 'sip', 'cup']]
function lunch(g: Glen, f: Folk): Errand {
  const mins = between(g, 45, 75), r = roll(g), land = here(f)
  if (land !== 'glen') { const open = TABLES_OUT.filter(([plot]) => landOfPlot(plot) === land && isBuilt(g, plot)); if (open.length && r < .7) { const [plot, act, held] = pick(g, open), e = atPlot(g, f, plot, 'guest', act, mins, held); if (e) return e } }
  else {
    if (r < .34) { const e = atPlot(g, f, 'teahouse', 'guest', 'sip', mins, 'cup'); if (e) return e }
    if (r < .66) { const e = atPlot(g, f, 'bakery', 'guest', 'eat', mins, 'loaf'); if (e) return e }
  }
  if (r < .8 && !wet(g) && seasonOf(g) !== 3) { const e = atSpot(g, f, 'picnic', 'picnic', mins, 'loaf'); if (e) return e }
  if (r < .9 && land === 'glen') { const e = atPlot(g, f, 'market', 'guest', 'eat', mins, 'loaf'); if (e) return e }
  // In a free town most of the others bring their bread to the square and eat in the sun.
  if (!g.chapter && !wet(g) && seasonOf(g) !== 3 && f.id % 4) { const c = COURTS[land], a = roll(g) * 6.28, d = c.r - .4 - roll(g) * 1.5, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; if (!taken(g, f, x, z)) return errand('eat', { x, z, face: Math.atan2(-Math.cos(a), -Math.sin(a)) * 180 / Math.PI }, c.node, mins, { held: 'loaf' }) }
  return goHome(f, 'eat', mins)
}
const USES: Readonly<Record<'sit' | 'play' | 'look', Act>> = { sit: 'rest', play: 'play', look: 'view' }
/** An unhurried builder may have left town or been called away by a wish. A neighbour can take over. */
function workshop(c: Corner): Errand {
  const a = c.face * Math.PI / 180
  return errand('mend', { x: c.x + .82 * Math.sin(a), z: c.z + .82 * Math.cos(a), face: c.face + 180 }, c.gate, 32, { held: 'hammer', corner: c.id })
}
export function inviteBuilder(g: Glen, c: Corner) {
  const p = g.corners?.places?.[c.id]
  if (!p || !opens(g, c.land) || hourOf(g) < 7 || hourOf(g) >= 19 || gathering(g) || awaited(g)) return
  const f = remembered(g, p.requested)
  if (f && !f.task && !f.wish && !f.way.length && !f.corner && f.deep <= GROUND &&
      ['rest', 'watch', 'stroll', 'view', 'read', 'chat'].includes(f.act)) send(g, f, workshop(c))
}
function visitCorner(g: Glen, f: Folk, c: Corner, mins: number): Errand | null {
  const sign = f.id % 2 ? -1 : 1
  const dx = c.id === 'storyseat' ? .52 * sign : c.id === 'shelter' ? .28 * sign : 0
  const dz = c.id === 'storyseat' ? .98 : c.id === 'shelter' ? -.77 : 1.05
  const a = c.face * Math.PI / 180, x = c.x + Math.cos(a) * dx + Math.sin(a) * dz, z = c.z + Math.cos(a) * dz - Math.sin(a) * dx
  if (taken(g, f, x, z)) return null
  const face = c.id === 'shelter' ? 0 : c.face + 180
  const held = c.use === 'sip' ? 'cup' : c.use === 'read' ? 'book' : c.use === 'sort' ? 'basket' : c.use === 'tend' ? 'can' : c.use === 'paint' ? 'brush' : ''
  return errand(c.use, { x, z, face, y: c.id === 'shelter' ? .42 : 0 }, c.gate, mins, { held, sit: c.use === 'rest' || c.use === 'watch', corner: c.id })
}
function leisure(g: Glen, f: Folk): Errand {
  const h = hourOf(g), mins = between(g, 70, 130), bad = wet(g), season = seasonOf(g), late = h > 18.5, land = here(f), court = COURTS[land], options: [number, () => Errand | null][] = []
  const add = (w: number, make: () => Errand | null) => { if (w > 0) options.push([w, make]) }
  if (g.corners?.places && !late) {
    for (const c of CORNERS) {
      const p = g.corners.places[c.id]
      if (!p?.ready || !opens(g, c.land)) continue
      if (!p.built || canMend(g, f, p)) {
        if (!g.folk.some(o => o.next?.corner === c.id || o.corner === c.id)) return workshop(c)
      } else if (land === c.land) add(!p.echo ? 3.5 : 1.1, () => visitCorner(g, f, c, mins))
      // A newly connected isle may still have no homes. Someone from across the bridge
      // can make a daytime excursion until that corner has its first remembered visit.
      else if (!p.echo && h >= 8 && h < 15 && !bad && !g.folk.some(o => o.next?.corner === c.id || o.corner === c.id)) {
        add(.18, () => visitCorner(g, f, c, mins))
      }
    }
  }
  add(f.age === 'old' ? 1.6 : .7, () => goHome(f, 'rest', mins))
  add(bad ? .4 : 1.5, () => { const a = roll(g) * 6.28, r = court.r - .9; return errand(roll(g) < .5 ? 'stroll' : 'rest', { x: court.x + Math.cos(a) * r, z: court.z + Math.sin(a) * r, face: Math.cos(a) > 0 ? -90 : 90 }, court.node, mins) })
  if (land === 'glen') {
    add(1.6, () => atPlot(g, f, 'teahouse', 'guest', 'sip', mins, 'cup'))
    add(late ? 2.4 : .8, () => atPlot(g, f, 'stage', 'guest', 'watch', mins))
    add(f.age === 'old' ? 2 : 1, () => atPlot(g, f, 'bath', 'guest', 'bathe', mins))
    add(f.trait === 'curious' || f.trait === 'slow' ? 1.6 : .6, () => isBuilt(g, 'library') ? inPlot('library', 'read', mins) : null)
    add(h < 18 ? .9 : 0, () => atPlot(g, f, 'market', 'guest', 'stroll', mins, 'basket'))
    add(isBuilt(g, 'tower') ? f.age === 'old' ? 1.8 : 1.1 : 0, () => atPlot(g, f, 'tower', 'guest', 'view', mins))
  } else {
    const open = (plot: string) => landOfPlot(plot) === land && isBuilt(g, plot), visit = (w: number, plot: string, act: Act, held: Held = '') => { if (open(plot)) add(w, () => atPlot(g, f, plot, 'guest', act, mins, held)) }
    visit(1.4, 'inn', 'sip', 'cup'); visit(late ? 1.6 : 1, 'music', 'watch'); visit(1.2, 'noodle', 'sip', 'cup'); visit(h < 18 ? 1.2 : .3, 'bazaar', 'stroll', 'basket'); visit(late ? 2.4 : .8, 'theatre', 'watch'); visit(late ? 1.6 : .6, 'moongarden', 'view'); visit(1, 'teagarden', 'sip', 'cup'); visit(.5, 'clock', 'view')
    if (open('museum')) add(f.trait === 'curious' ? 1.6 : .7, () => inPlot('museum', 'read', mins)); if (open('academy')) add(f.trait === 'curious' ? 1.4 : .5, () => inPlot('academy', 'read', mins))
  }
  if (!bad) {
    add(f.trait === 'dreamer' ? 2 : .9, () => atSpot(g, f, 'view', 'view', mins)); add(f.age === 'kid' ? 0 : .8, () => atSpot(g, f, 'fish', 'fish', mins, 'rod')); add(f.age === 'kid' ? 3.4 : 0, () => atSpot(g, f, 'play', 'play', mins))
    add(season < 3 && f.age !== 'old' && h < 18 ? .6 : 0, () => atSpot(g, f, 'kite', 'stroll', mins)); add(f.trait === 'dreamer' || f.trait === 'shy' ? 1.3 : .4, () => atSpot(g, f, 'paint', 'paint', mins, 'brush')); add(season < 3 ? .8 : 0, () => atSpot(g, f, 'picnic', 'picnic', mins)); add(1, () => atSpot(g, f, 'bench', 'rest', mins)); add(1.1, () => atSpot(g, f, 'tree', 'rest', mins))
    add(land === 'glen' ? 0 : 1.2, () => atSpot(g, f, 'main', roll(g) < .6 ? 'view' : 'cheer', mins)); add(season < 3 && land !== 'glen' ? .6 : 0, () => atSpot(g, f, 'garden', 'stroll', mins))
    if (land === 'glen') {
      // A walk up to the altar, more often while the flame is burning.
      add(isBuilt(g, 'altar') && h < 20 ? g.gods.flame > g.t ? 2.2 : 1 : 0, () => atPlot(g, f, 'altar', 'guest', roll(g) < .7 ? 'pray' : 'view', mins))
      add(g.marks.includes('bench') ? 1.4 : 0, () => errand('rest', { x: LANDMARKS.bench.x - .2, z: LANDMARKS.bench.z + (roll(g) < .5 ? -.35 : .35), face: -90, y: .1 }, 'west', mins, { sit: true }))
      if (g.corners?.sunring && g.marks.includes('sunring')) add(1.4, () => {
        const paint = f.id % 2 === 0, x = LANDMARKS.sunring.x + (paint ? -2.2 : 1.7), z = LANDMARKS.sunring.z + .8
        return taken(g, f, x, z) ? null : errand(paint ? 'paint' : 'pick', { x, z, face: paint ? 108 : -104 }, 'southeast', mins, { held: paint ? 'brush' : 'basket' })
      })
      add(g.marks.includes('lamb') && f.age !== 'grown' ? 1 : 0, () => atSpot(g, f, 'pasture', 'flock', mins)); add(g.marks.includes('sunring') ? .7 : 0, () => errand('rest', { x: LANDMARKS.sunring.x + .1, z: LANDMARKS.sunring.z + .1, y: .12 }, 'southeast', mins, { sit: true }))
    }
    // Something pretty by the road is there to be used.
    const pretty = Object.keys(g.decos).filter(id => decoById.get(g.decos[id])?.use && landOf(slotById.get(id)!.gate) === land)
    add(Math.min(2.2, pretty.length * .45), () => { const id = pick(g, pretty), slot = slotById.get(id)!, use = decoById.get(g.decos[id])!.use!, act = use === 'play' && f.age !== 'kid' && roll(g) < .5 ? 'view' : USES[use], out = (slot.big ? 1.9 : 1.05) + roll(g) * .3, a = (slot.face + (roll(g) - .5) * 130) * Math.PI / 180, x = slot.x + Math.sin(a) * out, z = slot.z + Math.cos(a) * out; return taken(g, f, x, z) ? null : errand(act, { x, z, face: Math.atan2(slot.x - x, slot.z - z) * 180 / Math.PI }, slot.gate, mins) })
    // A day out on another land, with plenty of time to get home again.
    const lands = h < 14 && f.age !== 'old' ? (Object.keys(COURTS) as LandId[]).filter(l => l !== land && (l === 'glen' || spanOf(l) && opens(g, l)) && Math.hypot(COURTS[l].x - court.x, COURTS[l].z - court.z) < 72) : []
    add(lands.length && !f.job ? .5 : lands.length ? .12 : 0, () => { const to = pick(g, lands); return atSpot(g, f, to === 'glen' ? 'tree' : 'main', 'view', mins, '', to) })
  }
  // Friends like to go and see each other.
  const near = g.folk.filter(o => o !== f && !o.inside && !o.next && o.deep <= GROUND && o.act !== 'sleep' && o.act !== 'wish' && o.act !== 'bathe' && !o.sit && bondOf(f, o.id) >= 20 && here(o) === land)
  if (near.length) add(f.trait === 'warm' ? 3 : 1.8, () => { const o = pick(g, near), a = roll(g) * 6.28; return errand('chat', beside(o, Math.atan2(Math.abs(Math.sin(a)), Math.cos(a))), o.gate, mins) })
  for (let i = 0; i < 5; i++) { const total = options.reduce((s, o) => s + o[0], 0); let r = roll(g) * total; const o = options.find(q => (r -= q[0]) <= 0) ?? options[0], e = o[1](); if (e) return e }
  return goHome(f, 'rest', mins)
}

// ---- Deciding --------------------------------------------------------------------------------------------------------
const lean = (f: Folk) => ((f.look % 13) / 13 - .5) * 1.2
/** Where somebody celebrates: on the land they live on, as long as a few others do too. */
export function courtFor(g: Glen, f: Folk): LandId {
  const crowd = (land: LandId) => land === 'glen' || g.folk.filter(o => homeLand(o) === land).length >= 5, land = homeLand(f)
  return crowd(land) ? land : land === 'haven' && crowd('herb') ? 'herb' : land === 'star' && crowd('wish') ? 'wish' : 'glen'
}
/** Drops whatever somebody is doing, unless it is a wish. Out on the road they turn off at the next crossing. */
export function recall(g: Glen, f: Folk) {
  const act = f.next?.act ?? f.act; if (act === 'wish' || act === 'explore' || f.deep > GROUND || f.next?.gate === COURTS[courtFor(g, f)].node) return
  if (!f.next) { f.until = g.t; return }
  for (let i = 0; i < f.way.length; i += 3) {
    const at = Object.keys(NODES).find(n => Math.hypot(NODES[n].x - f.way[i], NODES[n].z - f.way[i + 1]) < .05)
    if (at) { f.back = f.way.slice(0, i + 3); f.gate = at; decide(g, f); return }
  }
}
export function decide(g: Glen, f: Folk) {
  const h = hourOf(g), wake = (f.age === 'old' ? 5.6 : f.age === 'kid' ? 6.8 : 6.2) + lean(f) * .6, bed = (f.age === 'kid' ? 20.4 : f.age === 'old' ? 21 : 21.8) + lean(f) + (gathering(g) ? 2 : 0)
  if (h >= bed || h < wake) { if (f.act === 'sleep' && f.inside === f.home) { f.until = g.t + 20; return } send(g, f, goHome(f, 'sleep', 30)); return }
  if (f.act === 'sleep') { f.act = 'eat'; f.until = g.t + between(g, 15, 55); return }
  // When one of the gods is near, everybody comes together and looks up.
  const sent = awaited(g)
  if (sent) {
    const court = COURTS[courtFor(g, f)], here = g.t >= sent.from, a = (f.id * 2.39996) % 6.28, r = Math.min(court.r - .6, 1.5 + (f.id * 7 % 5) * .55), mood = roll(g)
    send(g, f, errand(here ? mood < .55 ? 'cheer' : mood < .8 ? 'dance' : 'view' : 'chat', { x: court.x + Math.cos(a) * r, z: court.z + Math.sin(a) * r, face: here ? 160 + (f.id * 13 % 60) : Math.atan2(-Math.cos(a), -Math.sin(a)) * 180 / Math.PI }, court.node, (here ? sent.until : sent.from) - g.t + 1)); return
  }
  if (gathering(g) || g.dance > g.t && h >= 18) {
    // On the night of the Harvest Feast half the town sits at the long table, and the others dance inside its curve.
    const land = courtFor(g, f), court = COURTS[land], early = h < 18, feast = seated(g), seats = feast && land === 'glen' && roll(g) < .55 ? SEATS.filter(s => !taken(g, f, s.x, s.z)) : []
    if (seats.length) { send(g, f, errand('eat', pick(g, seats), 'plaza', Math.min(between(g, 50, 100), (23 - h) * HOUR), { held: roll(g) < .5 ? 'cup' : 'loaf', sit: true })); return }
    const a = (f.id * 2.39996) % 6.28, r = Math.min(court.r - .6, 1.5 + (f.id * 7 % 5) * (feast ? .3 : .55))
    const next = errand(early ? roll(g) < .6 ? 'chat' : 'stroll' : roll(g) < .7 ? 'dance' : 'cheer', { x: court.x + Math.cos(a) * r, z: court.z + Math.sin(a) * r, face: Math.atan2(-Math.cos(a), -Math.sin(a)) * 180 / Math.PI }, court.node, early ? (18 - h) * HOUR : between(g, 40, 90))
    // Change dance steps in place instead of walking to the crossing and straight back.
    // Chapters keep their original timing.
    if (!g.chapter && !f.next && f.x === next.x && f.z === next.z) { turnTo(g, f, next.act, next.mins); f.face = next.face; return }
    send(g, f, next); return
  }
  let e: Errand | null = null
  if (h >= 12 && h < 13.6 && f.act !== 'eat' && f.act !== 'sip' && f.act !== 'picnic') e = lunch(g, f)
  else if (h < 12 || h >= 13.6 && h < 16.8) { const lessons = homeLand(f) === 'glen' ? 'school' : homeLand(f) === 'star' ? 'academy' : ''; e = f.age === 'kid' ? h < 12 && lessons && isBuilt(g, lessons) ? inPlot(lessons, 'learn', (12 - h) * HOUR + 5) : null : toWork(g, f) }
  send(g, f, e ?? leisure(g, f))
}
