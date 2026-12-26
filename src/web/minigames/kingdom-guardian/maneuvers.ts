// What whole blocks do together, and what the game is about. A block is only as strong as those of its people who can reach
// somebody. So a wedge drives through it and leaves two halves; a snake winds round it until those inside can do nothing and
// each of those outside has several opponents; a flying wing opens in a V, takes it in and closes; and a half moon makes the
// many queue up before the few. Round a giant a snake throws ropes and pulls it down. The player calls for them in the thick of it and every block nearby joins in. A single block
// does the same on its own when it is drawn up in that shape, and so does the horde.
import { ARMS } from './arms'
import { blast } from './combat'
import { ALLY, DOWN, FOE, REEL } from './crowd'
import type { Battle } from './engine'
import { FORM_PLANS, filesOf, type Form } from './formations'
import { dist, layRoute, nearestOn, straightRoute, traced, type Point } from './ground'
import { SHOCK, shake } from './nerve'
import { clamp } from './rng'
import { DRIVE, type Squad } from './squads'
import { DRUMS, GRANDS, ROPES, type Grand } from './tactics'
import type { FoeKind } from './types'

export interface Spot extends Point { dx: number; dz: number; /** What it is drawn up in there. */ form: Form; hw: number; len: number }
/** A manoeuvre under way. */
export interface Feat {
  id: number
  kind: Grand
  side: 0 | 1
  squads: number[]
  spots: Spot[]
  /** The block it is meant for, or 0. */
  target: number
  x: number
  z: number
  dx: number
  dz: number
  /** 0 while everybody takes his place, 1 while it is carried out, 2 once it closes. */
  phase: 0 | 1 | 2
  t: number
  /** Radius of the ring, and where its middle was a moment ago. */
  r: number
  cx: number
  cz: number
  /** Called for by the player. */
  grand: boolean
  told: boolean
  /** How often its wings have closed. */
  folds: number
  /** Seconds for which somebody has been running up against the ring from inside. */
  bolt: number
  /** Seconds for which enough hands have been pulling at a giant, and how many there are. */
  heave: number
  hands: number
}
/** What a command would do: who takes part and where each of them goes. The picture shows it before it is given. */
export interface Foresight { kind: Grand; squads: Squad[]; spots: Spot[]; heads: number; x: number; z: number; dx: number; dz: number; target: Squad | null; r: number; /** Hands it takes to pull it down, if it is a giant. */ need?: number; /** Powder imps close by, who do not care whom they blow up. */ powder: number; /** Why it cannot be done. */ why?: 'nobody' | 'nothing' }

/** Seconds a block drives on in a wedge, and seconds it needs to catch its breath afterwards. */
const DASH = { last: 3.6, rest: 5.5 }
/** How far from the enemy a wedge breaks into a run, and a snake begins to wind round him. */
const NEAR = { wedge: 11, snake: 15 }
/** How long a ring holds, how long wings wait for somebody to run into them, and how long a half moon stands. */
const HOLDS = { ring: 9, wings: 15, moon: 15 }
/** How near a block has to be before those who stand ready for it set off, and how long they stand. */
const STRIKE = { wedge: 12.5, snake: 17 }, READY = 14
/** A block of fewer than this many is not worth splitting. Both halves of a bigger one stand and stare for so many seconds before it even occurs to them to run. */
const SPLIT = 12, STARE = 3
/** Feats that follow each other within so many seconds are one chain. The longer it is already, the less time there is for the next. */
export const linkTime = (n: number) => Math.max(4.5, 12 - n)
/** From this much crowding on somebody counts as shut in: he hardly gets his arms free. */
export const JAMMED = .5

/** Blocks of ours that could take part in something at a spot, the nearest first. */
export function callable(b: Battle, kind: Grand, x: number, z: number): Squad[] {
  const { reach, most } = GRANDS[kind], out: [number, Squad][] = []
  for (const q of b.squads.list) {
    if (!q.side || q.air || q.feat || q.enter || q.count < 4 && !q.def.big || q.def.kind === 'archer') continue
    const p = b.squads.centre(q)
    out.push([Math.hypot(p.x - x, p.z - z), q])
  }
  out.sort((p, q) => p[0] - q[0])
  // Whoever is close to the first of them comes along, however far off the spot still is.
  const first = out[0]?.[0] ?? 0, far = first < reach ? reach + Math.max(0, first - 14) : 0
  let heads = 0
  return out.filter(([d, q]) => d < far && heads < most && (heads += q.def.big ? q.count * 6 : q.count, true)).map(([, q]) => q)
}
/** The block of the horde that stands nearest to a spot. */
export function marked(b: Battle, x: number, z: number, reach: number): Squad | null {
  let best: Squad | null = null, bd = reach
  for (const o of b.squads.list) if (!o.side && !o.air && o.count && !o.flee && b.entered(o)) for (let e = 0; e <= o.len + 2; e += 2) { const p = b.squads.place(o, Math.min(e, o.len), 0), d = Math.hypot(p.x - x, p.z - z) - o.hw; if (d < bd) { bd = d; best = o } }
  return best
}
const free = (b: Battle, x: number, z: number, room: number) => { const { ground } = b.map; return ground.inside(x, z) && z > 1 && ground.clearAt(x, z) >= room && !ground.occ[ground.cell(x, z)] }
/** How wide and deep a block would be in some shape. */
function size(q: Squad, form: Form) {
  const { def, count } = q, plan = FORM_PLANS[form], files = form === 'block' ? q.files : filesOf(form, count, def, 24, q.trio)
  return { form, hw: (files - 1) / 2 * def.gapF * plan.gapF + def.r, len: Math.max(0, Math.ceil(count / files) - 1) * def.gapR * plan.gapR * (form === 'wedge' ? 1.6 : 1) }
}
/** The hardest hitters lead, and there have to be enough of them. */
const weight = (q: Squad) => q.def.mass * ARMS[q.def.kind].shock * Math.sqrt(q.count), heavier = (p: Squad, q: Squad) => weight(q) - weight(p)

/** Powder imps who are near a spot, or will be in a moment. */
export function kegs(b: Battle, x: number, z: number): number {
  let n = 0
  for (const q of b.squads.list) if (!q.side && q.def.powder && q.count) for (const ahead of [0, 5]) { const p = b.squads.place(q, Math.min(q.len / 2, 6) - ahead, 0); if (Math.hypot(p.x - x, p.z - z) < 10) { n += q.count; break } }
  return n
}
/** Metres before a block at which each manoeuvre is called for: a wedge needs a run-up, and whoever waits for somebody has to be there first. */
const LEAD: Record<Grand, number> = { wedge: 0, snake: 0, vee: 13, moon: 12 }
/** Where a manoeuvre against one block has to be called for: in its midst, or, for those who wait, some way before it. If ours could not be there in time, they take their stand where it runs into them. */
export function against(b: Battle, k: Grand, q: Squad): Point {
  if (!LEAD[k]) return b.squads.place(q, q.len / 2, 0)
  // Somebody holds it up already.
  if (q.v < .4) return b.squads.place(q, -4, 0)
  const p = b.squads.place(q, -LEAD[k], 0), near = callable(b, k, p.x, p.z), o = midst(b, near)
  return near.length && dist(o.x - p.x, o.z - p.z) > 8 ? meet(b, q, o, 5) : p
}
/** Works out a manoeuvre at a spot without beginning it. `aim` is where the player drew the command to, if he did more than tap. */
export function foresee(b: Battle, kind: Grand, x: number, z: number, aim?: Point): Foresight {
  // Whoever points at a block itself does not want them to take their places in the midst of it.
  const meant = LEAD[kind] ? marked(b, x, z, 2.5) : null
  if (meant) ({ x, z } = against(b, kind, meant))
  const { squads: S } = b, squads = callable(b, kind, x, z), up = b.upRoad(x, z), mark = marked(b, x, z, kind === 'snake' ? 7 : 9)
  const drawn = aim && Math.hypot(aim.x - x, aim.z - z) > 3 ? { x: aim.x - x, z: aim.z - z } : null, l = drawn ? Math.hypot(drawn.x, drawn.z) : 1
  const o: Foresight = { kind, squads, spots: [], heads: squads.reduce((n, q) => n + q.count, 0), x, z, dx: drawn ? drawn.x / l : up.dx, dz: drawn ? drawn.z / l : up.dz, target: mark, r: 0, powder: kegs(b, x, z) }
  if (!squads.length) { o.why = 'nobody'; return o }
  if (kind === 'wedge') spearhead(b, o, !!drawn)
  else if (kind === 'snake') {
    if (!mark) { o.why = 'nothing'; return o }
    const c = S.centre(mark)
    o.x = c.x; o.z = c.z; o.dx = mark.dx; o.dz = mark.dz
    o.r = ringOf(mark)
    o.need = handsFor(mark)
  } else if (kind === 'vee') flying(b, o)
  else bulwark(b, o)
  return o
}
/** Hands it takes to pull a giant off its feet, or 0 for whatever no rope can bring down. It learns from every fall and stands more firmly the next time. */
export const handsFor = (q: Squad) => q.air || q.vehicle >= 0 ? 0 : Math.ceil((ROPES.hands[q.def.kind as FoeKind] ?? 0) * (1 + ROPES.more * q.broke))
/** How far round a block the ring runs: just out of reach of whoever stands in its outer ranks. */
const berth = (t: Squad) => ARMS[t.def.kind].reach + t.def.r + 1.25
const ringOf = (t: Squad) => Math.max(t.hw, t.len / 2) + berth(t)
/** How far from its middle the ring runs, `a` being the angle from the way it looks. It hugs the block, so its corners are rounded and its sides nearly straight. */
const rim = (t: Squad, a: number) => (Math.abs(Math.sin(a) / (t.hw + berth(t))) ** 3 + Math.abs(Math.cos(a) / (t.len / 2 + berth(t))) ** 3) ** (-1 / 3)

/** The middle of several blocks together. */
export function midst(b: Battle, squads: readonly Squad[]): Point {
  let x = 0, z = 0, n = 0
  for (const q of squads) { const p = b.squads.centre(q); x += p.x * q.count; z += p.z * q.count; n += q.count }
  return { x: x / (n || 1), z: z / (n || 1) }
}
/** Where a block that is still far off will be met: the first place on its way that is no more than `near` metres from ours. */
export function meet(b: Battle, t: Squad, from: Point, near: number): Point {
  const c = b.squads.centre(t)
  let best = c, bd = dist(c.x - from.x, c.z - from.z)
  if (bd <= near + 4 || t.v < .4) return c
  for (let k = Math.ceil(t.ri), end = Math.min(t.route.n, k + 60); k < end && bd > near; k++) { const d = dist(t.route.x[k] - from.x, t.route.z[k] - from.z); if (d < bd) { bd = d; best = { x: t.route.x[k], z: t.route.z[k] } } }
  return best
}

/** Every block near falls in behind the heaviest, point first, a run-up away from the spot. */
function spearhead(b: Battle, o: Foresight, drawn: boolean) {
  const { squads: S } = b
  const ours = midst(b, o.squads)
  if (o.target) { const c = drawn ? S.centre(o.target) : meet(b, o.target, ours, 14); o.x = c.x; o.z = c.z }
  const at = { x: o.x, z: o.z }
  if (!drawn) {
    const dx = at.x - ours.x, dz = at.z - ours.z, l = Math.hypot(dx, dz)
    if (l >= 6) { o.dx = dx / l; o.dz = dz / l }
  }
  // The longest run-up there is room for, turning a little to either side if rock is in the way.
  let best: { dx: number; dz: number; back: number } | null = null, bs = 0
  o.squads.sort(heavier)
  const lead = S.centre(o.squads[0]), half = Math.min(4, size(o.squads[0], 'wedge').hw), most = clamp(dist(lead.x - at.x, lead.z - at.z), 9, 15)
  for (const turn of [0, .35, -.35, .7, -.7, 1.1, -1.1]) {
    const c = Math.cos(turn), s = Math.sin(turn), dx = o.dx * c - o.dz * s, dz = o.dx * s + o.dz * c
    let back = 0, wide = 0
    while (back < most && free(b, at.x - dx * (back + 1), at.z - dz * (back + 1), 1.1)) { back++; wide += Math.min(half, b.map.ground.clearAt(at.x - dx * back, at.z - dz * back)) }
    const fine = back > 5 ? back * .6 + wide / back * 2.2 - Math.abs(turn) * 2.2 : 0
    if (fine > bs) { bs = fine; best = { dx, dz, back } }
  }
  if (!best) best = { dx: o.dx, dz: o.dz, back: 6 }
  o.dx = best.dx; o.dz = best.dz
  // One in front, two behind it, three behind those.
  const nx = o.dz, nz = -o.dx, back = best.back - 1
  let row = 0, seat = 0, dep = 0, deep = 0
  for (const q of o.squads) {
    const s = size(q, 'wedge'), lat = (seat - row / 2) * (s.hw * 2 + .7)
    deep = Math.max(deep, s.len)
    let p = { x: at.x - o.dx * (back + dep) + nx * lat, z: at.z - o.dz * (back + dep) + nz * lat }
    if (!free(b, p.x, p.z, .4)) p = { x: at.x - o.dx * back, z: at.z - o.dz * back }
    o.spots.push({ ...p, dx: o.dx, dz: o.dz, ...s })
    if (++seat > row) { row++; seat = 0; dep += deep * .55 + 1.2; deep = 0 }
  }
}
/** Whether one can walk straight from one point to another. */
const sight = (b: Battle, x1: number, z1: number, x2: number, z2: number) => { const n = Math.ceil(dist(x2 - x1, z2 - z1)); for (let k = 1; k <= n; k++) if (!free(b, x1 + (x2 - x1) * k / n, z1 + (z2 - z1) * k / n, .3)) return false; return true }
/** How wide the middle of a flying wing grows before it takes a second rank, how many blocks long its arms are, how far they reach ahead of it, how much room there is between an arm and whoever comes in, and on how many blocks one after another the wings close. */
const FRONT = 13, ARM = 3, REACH = 5, ROOM = 1.3, BEATS = 2
/** Seconds a ring has to stop horses at a gallop before they are through it. */
const BOLT = .8
/** The first block of the horde that will run into a flying wing at a spot, and how far off its front still is. */
function comer(b: Battle, x: number, z: number, dx: number, dz: number, far: number): { prey: Squad | null; far: number } {
  let prey: Squad | null = null
  for (const o of b.squads.list) if (!o.side && !o.air && o.count && !o.flee) { const rx = o.x - x, rz = o.z - z, ahead = rx * dx + rz * dz; if (ahead > -4 && ahead < far && Math.abs(rx * dz - rz * dx) < 10) { far = ahead; prey = o } }
  return { prey, far }
}
/** The sturdiest in the middle, and everybody else in two arms that reach ahead of it on both sides. */
function flying(b: Battle, o: Foresight) {
  const { squads } = o, nx = o.dz, nz = -o.dx, stout = (q: Squad) => (q.def.big ? 9 : q.def.r > .5 ? 0 : 3) + q.count / 100
  squads.sort((p, q) => stout(q) - stout(p))
  // Two blocks are too few for a middle and two arms: each of them opens into a V of its own, one behind the other.
  if (squads.length < 3) {
    let back = 0
    for (const q of squads) { const s = size(q, 'vee'), p = { x: o.x - o.dx * back, z: o.z - o.dz * back }; o.spots.push({ ...(free(b, p.x, p.z, .4) ? p : { x: o.x, z: o.z }), dx: o.dx, dz: o.dz, ...s }); back += s.len + q.def.gapR + 1.2 }
    return
  }
  const mid = Math.max(1, Math.round(squads.length / 3)), sizes = squads.map((q, k) => size(q, k < mid ? 'line' : q.def.r > .5 ? 'wedge' : 'block'))
  const at = (ahead: number, lat: number): Point => ({ x: o.x + o.dx * ahead + nx * lat, z: o.z + o.dz * ahead + nz * lat }), put = (k: number, p: Point) => { o.spots[k] = { ...p, dx: o.dx, dz: o.dz, ...sizes[k] } }
  let behind = 0, wide = 0
  for (let k = 0; k < mid;) {
    let n = k, w = 0, deep = 0
    while (n < mid && (n === k || w + sizes[n].hw * 2 + .5 <= FRONT)) { w += sizes[n].hw * 2 + .5; deep = Math.max(deep, sizes[n].len); n++ }
    wide ||= w / 2
    for (let lat = -w / 2; k < n; k++) { const p = at(-behind, lat + sizes[k].hw); lat += sizes[k].hw * 2 + .5; put(k, free(b, p.x, p.z, .4) ? p : at(-behind, 0)) }
    behind += deep + 1.5
  }
  // The mouth of the V has to be wider than whoever is to come in, or he runs into the tips of its arms.
  const { prey } = comer(b, o.x, o.z, o.dx, o.dz, 40), mouth = Math.max(wide + .8, Math.min(7, (prey ? prey.hw : 3) + ROOM))
  const taken = Array(ARM * 2).fill(0)
  for (let k = mid; k < squads.length; k++) {
    const s = sizes[k], j = k - mid, side = j % 2 ? 1 : -1, row = (j >> 1) % ARM, seat = row * 2 + j % 2, ahead = REACH + row * 4.4, from = at(0, side * wide * .4), near = taken[seat] ? wide + .8 + row * 2.4 + taken[seat] + s.hw : wide * .4
    let out = mouth + row * 1.6 + taken[seat] + s.hw, p = at(ahead, side * out)
    // In a narrow place the arms stand closer, and whoever finds no room in them backs up the middle.
    while (out > near && !sight(b, from.x, from.z, p.x, p.z)) { out -= .8; p = at(ahead, side * out) }
    if (sight(b, from.x, from.z, p.x, p.z)) { taken[seat] += s.hw * 2 + .7; put(k, p) } else { p = at(-behind, 0); behind += s.len + 1.5; put(k, free(b, p.x, p.z, .4) ? p : at(0, 0)) }
  }
}
/** Everybody falls back to one spot and stands there in a bow drawn outwards, the broad blocks in the middle of it. */
function bulwark(b: Battle, o: Foresight) {
  const nx = o.dz, nz = -o.dx, sizes = new Map(o.squads.map(q => [q, size(q, q.def.big ? 'line' : 'moon')]))
  o.squads.sort((p, q) => sizes.get(q)!.hw - sizes.get(p)!.hw)
  const room = Math.min(o.squads.reduce((n, q) => n + sizes.get(q)!.hw * 2 + .4, 0), 17), R = o.r = Math.max(5.5, room * .62)
  // From the middle outwards, left and right in turn. Whoever finds no room any more stands behind the others.
  let left = 0, right = 0, back = 0
  o.squads.forEach((q, k) => {
    const s = sizes.get(q)!, w = s.hw * 2 + .4
    let lat = 0
    if (!k) left = right = w / 2
    else if (Math.min(left, right) + w / 2 > 9) back += s.len + 1.6
    else if (left <= right) { lat = -left - w / 2; left += w } else { lat = right + w / 2; right += w }
    const a = clamp(lat / R, -1.25, 1.25), dx = o.dx * Math.cos(a) + nx * Math.sin(a), dz = o.dz * Math.cos(a) + nz * Math.sin(a)
    const p = { x: o.x + dx * R - o.dx * (R - 1.5 + back), z: o.z + dz * R - o.dz * (R - 1.5 + back) }
    if (sight(b, o.x, o.z, p.x, p.z)) { o.spots.push({ ...p, dx, dz, ...s }); return }
    back += s.len + 1.6
    const r = { x: o.x - o.dx * back, z: o.z - o.dz * back }
    o.spots.push({ ...(free(b, r.x, r.z, .4) ? r : { x: o.x, z: o.z }), dx: o.dx, dz: o.dz, ...s })
  })
}

/** Begins one of the grand manoeuvres at a spot. False when nobody is near enough, or there is nobody to do it to. */
export function begin(b: Battle, kind: Grand, x: number, z: number, aim?: Point): boolean {
  const o = foresee(b, kind, x, z, aim)
  if (o.why) return false
  if (kind === 'snake') {
    const t = o.target!, c = b.squads.centre(t)
    if (o.squads.some(q => dist(q.x - c.x, q.z - c.z) - t.len / 2 < STRIKE.snake + 3)) return encircle(b, o.squads, t, true)
    // Still far off: they stretch out where they stand and wait for it.
    const f = open(b, { kind, side: 1, x: c.x, z: c.z, dx: t.dx, dz: t.dz, target: t.id, grand: true })
    f.r = o.r
    for (const q of o.squads) { const s = size(q, 'snake'); enlist(b, f, q); b.squads.shape(q, 'snake'); f.spots.push({ x: q.x, z: q.z, dx: q.dx, dz: q.dz, ...s }); b.take(q, straightRoute(q.x, q.z, q.x + q.dx, q.z + q.dz)) }
    return true
  }
  const f = open(b, { kind, side: 1, x: o.x, z: o.z, dx: o.dx, dz: o.dz, target: kind === 'wedge' ? o.target?.id ?? 0 : 0, r: o.r, grand: true })
  o.squads.forEach((q, k) => { enlist(b, f, q); b.squads.shape(q, o.spots[k].form); f.spots.push(o.spots[k]); send(b, q, o.spots[k]) })
  if (kind !== 'wedge') b.emit({ k: 'coil', x: o.x, z: o.z, r: 7, side: 1, kind })
  return true
}
function enlist(b: Battle, f: Feat, q: Squad) {
  q.feat = f.id
  q.mode = 'charge'; q.enter = false; q.lurks = false; q.near = false; q.drive = false; q.struck = 0; q.cap = 1e9
  q.target = f.target; q.think = 0; q.over = 0
  if (q.side) { const camp = b.byId(q.home); if (camp?.guard === q.id) camp.guard = 0 }
  f.squads.push(q.id)
}
const open = (b: Battle, o: Pick<Feat, 'kind' | 'side' | 'x' | 'z' | 'dx' | 'dz'> & Partial<Feat>): Feat => {
  const f: Feat = { id: ++b.featSeq, squads: [], spots: [], target: 0, phase: 0, t: 0, r: 0, cx: o.x, cz: o.z, grand: false, told: false, folds: 0, bolt: 0, heave: 0, hands: 0, ...o }
  b.feats.push(f)
  return f
}
/** Sends a block to its place by whatever way there is. */
function send(b: Battle, q: Squad, p: Point) {
  const { ground } = b.map
  let clear = true
  for (let k = 1; k < 8 && clear; k++) clear = free(b, q.x + (p.x - q.x) * k / 8, q.z + (p.z - q.z) * k / 8, .4)
  b.take(q, clear ? straightRoute(q.x, q.z, p.x, p.z) : layRoute(ground, b.fieldTo(-9000 - q.id, p.x, p.z), q.x, q.z, 1, { passes: 12, end: p }))
}
/** Straight on for so many metres. */
function onward(q: Squad, dx: number, dz: number, far: number, over = 0) { q.route = straightRoute(q.x, q.z, q.x + dx * far, q.z + dz * far); q.ri = 0; q.over = over }

/** Where a block will be by the time somebody who breaks into a run now gets to it. */
function ahead(b: Battle, q: Squad, t: Squad): Point {
  const c = b.squads.centre(t), v = q.speed * FORM_PLANS[q.form].pace * DRIVE
  if (t.v < .5) return c
  let p = c
  for (let k = 0; k < 3; k++) { const n = Math.round(t.ri + t.v * dist(p.x - q.x, p.z - q.z) / v - t.len / 2); if (n <= t.ri - t.len / 2) break; const i = clamp(n, 0, t.route.n - 1); p = { x: t.route.x[i], z: t.route.z[i] } }
  return p
}
/** Whether those who stand ready for a block may set off. They go to meet it when it does not come by itself, and take the next one when somebody else has got it. */
function ripe(b: Battle, f: Feat, list: Squad[], far: number): boolean {
  const wedge = f.kind === 'wedge'
  const { squads: S } = b
  let t = S.byId.get(f.target)
  if (!t?.count || t.flee) { t = marked(b, list[0].x, list[0].z, 26) ?? undefined; if (!t) return true; f.target = t.id; for (const q of list) q.target = t.id }
  const p = S.centre(t), lead = list[0], to = wedge ? ahead(b, lead, t) : p, room = Math.min(t.hw, t.len / 2)
  // Somebody holds it already: no need to wait until it comes nearer.
  if (wedge && t.v < .6 && b.clock - t.fray < 1) far = 22
  if (f.t > READY || (wedge ? [lead] : list).some(q => dist(q.x - to.x, q.z - to.z) - room < far) || list.some(q => b.crowd.nearest(FOE, q.x, q.z, 3.5) >= 0)) return true
  if (b.tick % 24 === 0 && (t.v < .4 || (lead.x - p.x) * t.dx + (lead.z - p.z) * t.dz < 0)) {
    const l = dist(p.x - lead.x, p.z - lead.z), go = (l - far + 2) / l
    for (const q of list) { const x = q.x + (p.x - lead.x) * go, z = q.z + (p.z - lead.z) * go; if (free(b, x, z, .4)) send(b, q, { x, z }) }
  }
  return false
}

/** The ring round a block as it is walked: `a0` is the angle from which our people come, and `cum[k]` how many metres of it lie behind them k steps further on. */
const TURNS = 96, TURN = Math.PI * 2 / TURNS
function hoop(t: Squad, a0: number) {
  const cum = [0]
  for (let k = 0; k < TURNS; k++) { const a = a0 + k * TURN, r = rim(t, a), s = rim(t, a + TURN); cum.push(cum[k] + dist(Math.sin(a + TURN) * s - Math.sin(a) * r, Math.cos(a + TURN) * s - Math.cos(a) * r)) }
  return cum
}
/** Winds one or more blocks round another. Two heads go round both sides when there are enough of them, and everybody gets his share of the ring: few have to stand further apart. */
function encircle(b: Battle, squads: Squad[], t: Squad, grand: boolean) {
  const { squads: S } = b, c = S.centre(t), f = open(b, { kind: 'snake', side: squads[0].side, x: c.x, z: c.z, dx: t.dx, dz: t.dz, target: t.id, grand })
  f.r = ringOf(t)
  f.phase = 1
  const angle = (x: number, z: number) => Math.atan2((x - c.x) * t.dz - (z - c.z) * t.dx, (x - c.x) * t.dx + (z - c.z) * t.dz), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
  const ours = midst(b, squads), a0 = angle(ours.x, ours.z), cum = hoop(t, a0), whole = cum[TURNS], broad = (q: Squad) => q.count * (q.def.r * 2 + .3), all = squads.reduce((n, q) => n + broad(q), 0), share = (q: Squad) => whole * broad(q) / all
  // From the left of them to the right, cut where both ways round come out about as long.
  const row = squads.map(q => ({ q, a: wrap(angle(q.x, q.z) - a0) })).sort((p, q) => p.a - q.a)
  let cut = 0, left = 0
  if (row.length > 1) { let sum = 0, best = Infinity; for (let k = 0; k < row.length - 1; k++) { sum += share(row[k].q); if (Math.abs(sum - whole / 2) < best) { best = Math.abs(sum - whole / 2); cut = k + 1; left = sum } } }
  else if (row[0].a < 0) { cut = 1; left = whole }
  t.wary = true
  // The outermost of each side goes furthest.
  const wind = (list: typeof row, turn: 1 | -1, reach: number) => { for (const { q, a } of list) {
    const s = share(q), step = q.def.gapR * FORM_PLANS.snake.gapR, files = q.trio ? 3 : clamp(Math.round(q.count * step / s), 1, q.def.big ? 1 : 3), rows = Math.ceil(q.count / files)
    enlist(b, f, q)
    S.shape(q, 'snake', files, q.trio, clamp(s / (rows * step), .85, 2.6))
    q.drive = true
    // How far round its head goes, as an angle: the last metres are its own place in the ring.
    const to = clamp(reach, 0, whole)
    let k = 0
    while (k < TURNS && (turn > 0 ? cum[k + 1] : whole - cum[TURNS - k - 1]) < to) k++
    coil(b, f, q, t, turn, a0 + a, a0 + turn * (k + .5) * TURN)
    reach -= s
  } }
  wind(row.slice(0, cut), -1, left)
  wind(row.slice(cut).reverse(), 1, whole - left)
  b.emit({ k: 'coil', x: c.x, z: c.z, r: f.r, side: f.side, kind: 'snake' })
  return true
}
/** The way of one block round the ring, from the angle at which it stands to the one where its head comes to rest. Where rock or water closes the ring already it goes no further. */
function coil(b: Battle, f: Feat, q: Squad, t: Squad, turn: 1 | -1, a: number, end: number) {
  const { dx, dz } = t, d0 = dist(q.x - f.cx, q.z - f.cz)
  const spot = (a: number, more: number): Point => { const r = rim(t, a) + more, s = Math.sin(a) * r, l = Math.cos(a) * r; return { x: f.cx + dx * l + dz * s, z: f.cz + dz * l - dx * s } }
  const r0 = rim(t, a), px: number[] = [q.x], pz: number[] = [q.z]
  // Straight for the edge of the ring, and round from there.
  if ((end - a) * turn > .3) a += turn * Math.min((end - a) * turn - .2, d0 > r0 + 1 ? Math.acos(clamp(r0 / d0, 0, 1)) * .7 : .15)
  let last = spot(a, 0), gone = 0, step = 1
  for (let k = 0; k < 400; k++) {
    const done = (end - a) * turn <= 0
    if (step >= 1 || done) {
      step = 0
      let at: Point | null = null
      for (const more of [0, .8, -.8, 1.8]) { const p = spot(a, more); if (free(b, p.x, p.z, .45)) { at = p; break } }
      if (at) { px.push(at.x); pz.push(at.z) } else if (gone > 4) break
    }
    if (done) break
    a += turn * Math.min(.05, Math.max(.001, (end - a) * turn))
    const p = spot(a, 0), l = dist(p.x - last.x, p.z - last.z)
    last = p; gone += l; step += l
  }
  if (px.length < 2) { px.push(f.cx); pz.push(f.cz) }
  q.route = traced(px, pz)
  q.ri = 0
  q.over = 0
}

/** Everybody goes back to his own orders. */
function release(b: Battle, f: Feat) {
  const { squads: S } = b
  for (const id of f.squads) {
    const q = S.byId.get(id)
    if (!q || q.feat !== f.id) continue
    letGo(b, q)
    q.feat = 0; q.drive = false; q.think = 0; q.near = true; q.cap = 1e9; q.winded = b.clock + DASH.rest
    if (q.side) { q.target = 0; continue }
    S.setRoute(q, layRoute(b.map.ground, b.toCore, q.x, q.z, 0, { end: b.map.core }))
    q.back = 0
  }
  const t = f.target ? S.byId.get(f.target) : undefined
  if (t) t.wary = false
  b.feats.splice(b.feats.indexOf(f), 1)
}
/** Breaks into a run: everybody is up to speed at once. */
function dash(b: Battle, q: Squad) {
  const c = b.crowd
  q.drive = true
  q.cap = 1e9
  q.struck = 0
  q.dash = b.clock + DASH.last
  for (const i of q.slots) if (i >= 0) c.mom[i] = Math.max(c.mom[i], .75)
  b.emit({ k: 'charge', x: q.x, z: q.z, a: Math.atan2(q.dx, q.dz), n: q.count, side: q.side, r: q.hw, kind: q.def.kind })
}
/** What push is left in a block, from 0 to 1. */
function push(b: Battle, q: Squad) {
  const { mom } = b.crowd
  let sum = 0, n = 0
  for (const i of q.slots) if (i >= 0) { sum += mom[i]; n++ }
  return n ? sum / n : 0
}

/** What a chain is made of. */
export type Deed = 'split' | 'ring' | 'wings' | 'moon' | 'rout' | 'topple'
/** The share of their rest a link takes off all commands. The same trick over again surprises nobody, so whatever was done in the last two links is worth little. */
export const LINK = { fresh: .12, each: .03, most: .27, stale: .05 }
/** One thing after another: whatever follows closely on the last success counts for more, and the third in a row carries the whole army away. */
export function chain(b: Battle, kind: Deed, x: number, z: number, ours = 0, foes = 0) {
  const { links, tally } = b
  // Whoever lends a hand there belongs to it as well, not only those who began it.
  if (ours) ours = Math.max(ours, b.crowd.around(ALLY, x, z, 10))
  // Taking on a crowd counts for more than taking on a handful, and it counts most when there are few to do it.
  const fame = (o: { ours: number; foes: number }) => o.foes ** 1.5 / (o.ours + 6)
  if (ours && foes > 9 && (!tally.finest || fame({ ours, foes }) > fame(tally.finest))) tally.finest = { kind, ours, foes, wave: b.wave }
  if (b.clock - links.t < linkTime(links.n)) links.n++
  else { links.n = 1; links.last = [] }
  links.t = b.clock
  const fresh = !links.last.includes(kind)
  links.last = [kind, ...links.last].slice(0, 2)
  b.tally.chain = Math.max(b.tally.chain, links.n)
  b.gain(fresh ? Math.min(LINK.most, LINK.fresh + LINK.each * links.n) : LINK.stale)
  b.emit({ k: 'chain', x, z, n: links.n, kind })
  if (links.n % 3 === 0 && b.drums < 1) { b.drums = Math.max(b.drums, 4); b.emit({ k: 'fervour', x: b.map.core.x, z: b.map.core.z, n: links.n, r: DRUMS.might }) }
}

const sum = (list: Squad[]) => list.reduce((n, q) => n + q.count, 0)
/** Everybody who rides in the same wedge as a block. */
const heads = (b: Battle, q: Squad) => { const f = q.feat ? b.feats.find(o => o.id === q.feat) : undefined; return f ? f.squads.reduce((n, id) => n + (b.squads.byId.get(id)?.count ?? 0), 0) : q.count }
/** The wedge has gone right through: what is left of the block stands on both sides of the gap, and each half is on its own from now on. */
function sever(b: Battle, q: Squad, t: Squad) {
  const { squads: S, crowd: c } = b, lat = (i: number) => (c.x[i] - q.x) * q.dz - (c.z[i] - q.z) * q.dx, right = t.slots.filter(i => i >= 0 && lat(i) > 0), all = t.count
  q.struck = 0
  if (right.length < 4 || all - right.length < 4) return
  const p = S.centre(t), files = (n: number) => Math.max(2, Math.min(t.full, Math.round(Math.sqrt(n * 1.5))))
  const n = S.make(t.def, t.x, t.z, t.dx, t.dz, t.route, files(right.length), { home: t.home, entry: t.entry, wave: t.wave, raider: t.raider, rem: t.rem, speed: t.speed, lane: t.lane, off: t.off, back: t.back, broke: t.broke, nerve: t.nerve, ri: t.ri })
  if (t.cover?.kind === 'ward') { const half = t.cover.hp * right.length / all; n.cover = { ...t.cover, hp: half, max: t.cover.max / 2 }; t.cover.hp -= half; t.cover.max /= 2 }
  for (const i of right) { S.leave(i); S.join(n, i) }
  S.closeRanks(t)
  for (const [h, side] of [[t, -1], [n, 1]] as const) {
    h.muster = Math.max(h.count, Math.round(t.muster / 2))
    h.form = 'block'
    S.rally(h, h.dx, h.dz, files(h.count))
    h.full = Math.max(h.files, files(h.count))
    // Each keeps to its own side of the road for now, instead of running back into the other.
    const at = nearestOn(h.route, h.x, h.z), e = Math.min(h.route.n - 1, at.index + 1), a = Math.max(0, e - 2), rx = h.route.x[e] - h.route.x[a], rz = h.route.z[e] - h.route.z[a], l = Math.hypot(rx, rz) || 1
    const off = ((h.x - h.route.x[at.index]) * rz - (h.z - h.route.z[at.index]) * rx) / l
    h.x -= rz / l * off; h.z += rx / l * off
    h.off = h.lane = off
    h.ri = at.index
    S.layTrail(h)
    h.upset = b.clock + 6
    h.dazed = b.clock + 4
    h.numb = b.clock + STARE
    for (const i of h.slots) if (i >= 0) { const near = Math.max(0, 2.4 - Math.abs(lat(i))); c.vx[i] += q.dz * side * near * 1.5; c.vz[i] -= q.dx * side * near * 1.5; if (near > .8) c.stunT[i] = Math.max(c.stunT[i], .35) }
  }
  b.tally.splits++
  b.emit({ k: 'split', x: p.x, z: p.z, a: Math.atan2(q.dx, q.dz), r: Math.hypot(t.hw, t.len / 2) + 2, n: all })
  chain(b, 'split', p.x, p.z, heads(b, q), all)
  shake(b, t, SHOCK.split); shake(b, n, SHOCK.split)
}
/** Whether a wedge has come out far enough on the other side of the block it is in. */
function pierced(b: Battle, q: Squad) {
  const t = q.struck ? b.squads.byId.get(q.struck) : undefined
  // Whoever follows in the same wedge runs through the gap: two halves are better than a dozen scraps.
  if (!t || !q.side || t.side || t.count < SPLIT || t.numb > b.clock || t.def.big || t.vehicle >= 0 || t.flee || t.cover?.kind === 'shields') return
  const p = b.squads.centre(t)
  if ((q.x - p.x) * q.dx + (q.z - p.z) * q.dz > .3) sever(b, q, t)
}

/** Drops whatever ropes the people of a block hold. */
function letGo(b: Battle, q: Squad) { const { rope } = b.crowd; for (const i of q.slots) if (i >= 0) rope[i] = -1 }
/** How many pull at each giant. */
const pulls = new Map<number, number>()
/** Whoever in the ring has his hands free throws a rope: over the nearest giant, but over no more of them than can be brought down together. Tells whether they pull hard enough, and from enough sides. */
function tie(b: Battle, f: Feat, list: Squad[], t: Squad, need: number) {
  const { crowd: c } = b, { x, z, rope } = c, free: number[] = []
  let sides = 0
  pulls.clear()
  for (const j of t.slots) if (j >= 0 && c.act[j] < REEL) pulls.set(j, 0)
  for (const q of list) for (const i of q.slots) {
    if (i < 0) continue
    const dx = x[i] - f.cx, dz = z[i] - f.cz, foe = c.foe[i]
    if (c.act[i] >= REEL || c.stunT[i] > 0 || foe >= 0 && !c.big[foe] || dist(dx, dz) > f.r + 2.8) { rope[i] = -1; continue }
    free.push(i)
    sides |= 1 << Math.floor((Math.atan2(dx, dz) + Math.PI) / (Math.PI / 3)) % 6
    if (pulls.has(rope[i])) pulls.set(rope[i], pulls.get(rope[i])! + 1)
  }
  f.hands = free.length
  // Those that most ropes are on already come first.
  const marks = [...pulls].sort((p, q) => q[1] - p[1] || p[0] - q[0]).slice(0, Math.max(1, Math.floor(free.length / need))).map(([j]) => j), most = Math.ceil(free.length / Math.max(1, marks.length))
  pulls.clear()
  for (const j of marks) pulls.set(j, 0)
  const take = (i: number, j: number) => { rope[i] = j; pulls.set(j, pulls.get(j)! + 1) }, loose: number[] = []
  for (const i of free) { const j = rope[i]; if (pulls.has(j) && pulls.get(j)! < most) take(i, j); else loose.push(i) }
  for (const i of loose) {
    let best = -1, bd = Infinity
    for (const j of marks) { const d = dist(x[j] - x[i], z[j] - z[i]); if (pulls.get(j)! < most && d < bd) { bd = d; best = j } }
    if (best >= 0) take(i, best); else rope[i] = -1
  }
  return free.length >= need && (f.t > 5 || [0, 1, 2, 3, 4, 5].filter(k => sides >> k & 1).length > 3)
}
/** Ropes on a giant: the more hands there are on them the less it gets away, and when enough have pulled together for a moment it comes crashing down, on top of whoever of its own people stands before it. For as long as it lies there everybody can get at it. */
function bind(b: Battle, f: Feat, list: Squad[], t: Squad, dt: number) {
  const { crowd: c } = b, need = handsFor(t), { falls, lies, rises } = ROPES
  if (f.phase === 1) {
    if (b.tick % 3) return
    const firm = tie(b, f, list, t, need)
    if (f.hands >= need / 2) t.trapped = b.clock + .3
    if (firm && !f.heave) b.emit({ k: 'heave', x: f.cx, z: f.cz, r: f.r, n: f.hands, kind: t.def.kind })
    f.heave = firm ? f.heave + dt * 3 : Math.max(0, f.heave - dt * 3)
    if (f.heave < ROPES.heave) { if (f.t > HOLDS.ring + 2) release(b, f); return }
    f.phase = 2
    f.t = 0
    f.told = false
    t.broke++
    for (const [j, hands] of pulls) if (hands >= need) {
      c.act[j] = DOWN; c.actT[j] = 0; c.actD[j] = falls + lies
      c.raise[j] = c.mom[j] = 0; c.foe[j] = -1
      c.weakT[j] = Math.max(c.weakT[j], falls + lies)
      c.rest[j] = Math.max(c.rest[j], falls + lies + rises + .4)
      b.tally.felled++
      b.emit({ k: 'topple', i: j, x: c.x[j], z: c.z[j], a: c.hd[j], r: c.def[j].height, n: hands, kind: t.def.kind })
    }
    chain(b, 'topple', f.cx, f.cz)
    return
  }
  if (!f.told && f.t >= falls) {
    f.told = true
    for (const j of t.slots) if (j >= 0 && c.act[j] === DOWN) {
      const { height, mass, kind } = c.def[j], a = c.hd[j], x = c.x[j] + Math.sin(a) * height * .25, z = c.z[j] + Math.cos(a) * height * .25
      blast(b, x, z, height * .42, c.atk[j] * 1.5, 'blast', { push: 5, source: 'troops' })
      b.emit({ k: 'felled', x, z, a, r: height * .42, n: mass, kind })
    }
    for (const q of list) letGo(b, q)
  }
  if (f.t < falls + lies + rises) t.trapped = b.clock + .3
  else release(b, f)
}

/** The giants on the ground before those who have pulled them down. */
export function sprawled(b: Battle, q: Squad): number[] {
  const f = b.feats.find(o => o.id === q.feat), t = f?.kind === 'snake' && f.phase === 2 && f.told ? b.squads.byId.get(f.target) : undefined
  return t?.def.big ? t.slots.filter(i => i >= 0 && b.crowd.act[i] === DOWN) : []
}
export function maneuver(b: Battle, dt: number) {
  const { squads: S, crowd: c } = b
  for (const f of [...b.feats]) {
    f.t += dt
    const list = f.squads.map(id => S.byId.get(id)).filter((q): q is Squad => !!q && q.feat === f.id && q.count > 0), t = f.target ? S.byId.get(f.target) : undefined, spot = (q: Squad) => f.spots[f.squads.indexOf(q.id)]
    if (!list.length) { b.feats.splice(b.feats.indexOf(f), 1); continue }
    if (f.kind === 'wedge') {
      if (f.phase === 0) {
        // Off they go once most of them stand where they should, or when the enemy is upon them already.
        let there = 0, close = false
        for (const q of list) { const p = spot(q); if (Math.hypot(q.x - p.x, q.z - p.z) < 2.4 && q.lag < 1.4) there++; if (c.nearest(FOE, q.x, q.z, 4) >= 0) close = true }
        if (there < list.length * .75 && f.t < 4.6 && !close) continue
        if (f.target && !close && !ripe(b, f, list, STRIKE.wedge)) continue
        f.phase = 1
        f.t = 0
        // The block has walked on in the meantime.
        const goal = S.byId.get(f.target)
        if (goal?.count) { const p = ahead(b, list[0], goal), o = midst(b, list), l = dist(p.x - o.x, p.z - o.z) || 1; f.x = p.x; f.z = p.z; if (((p.x - o.x) * f.dx + (p.z - o.z) * f.dz) / l < .92) { f.dx = (p.x - o.x) / l; f.dz = (p.z - o.z) / l } }
        for (const q of list) {
          // Everybody aims at the same spot, and out on the other side.
          const p = S.centre(q), dx = f.x - p.x, dz = f.z - p.z, l = Math.hypot(dx, dz) || 1, ahead = dx * f.dx + dz * f.dz > 2
          S.rally(q, ahead ? dx / l * .5 + f.dx * .5 : f.dx, ahead ? dz / l * .5 + f.dz * .5 : f.dz)
          onward(q, q.dx, q.dz, l + 13, 7)
          dash(b, q)
        }
        continue
      }
      // Until the first of them strikes home they follow the block they are after: it does not stand still for them.
      if (b.tick % 3 === 0 && t?.count && list.every(q => !q.struck)) for (const q of list) if (q.drive) {
        const p = ahead(b, q, t), dx = p.x - q.x, dz = p.z - q.z, l = dist(dx, dz)
        if (l > 1.5 && (dx * q.dx + dz * q.dz) / l > .6) onward(q, dx / l, dz / l, l + 13, 7)
      }
      for (const q of list) if (q.drive) { pierced(b, q); if (q.ri >= q.route.n - 1.5 || f.t > .9 && push(b, q) < .1) { q.drive = false; q.near = true } }
      if (f.t > 4.2 || list.every(q => !q.drive)) release(b, f)
      continue
    }
    if (f.kind === 'snake') {
      if (!f.phase) {
        if (!ripe(b, f, list, STRIKE.snake)) continue
        const goal = S.byId.get(f.target)
        if (!goal?.count || goal.flee) { release(b, f); continue }
        b.feats.splice(b.feats.indexOf(f), 1)
        encircle(b, list, goal, true)
        continue
      }
      if (!t || !t.count || t.flee && t.trapped < b.clock) { release(b, f); continue }
      const p = S.centre(t), mx = p.x - f.cx, mz = p.z - f.cz
      // The ring goes along with the block as long as that still walks.
      if (Math.abs(mx) + Math.abs(mz) > .02) {
        f.cx = p.x; f.cz = p.z
        for (const q of list) if (q.drive) for (let k = 1; k < q.route.n; k++) { q.route.x[k] += mx; q.route.z[k] += mz }
      }
      let round = 0
      const giant = f.side === 1 && handsFor(t) > 0
      for (const q of list) {
        if (q.drive && q.ri >= q.route.n - 2.2) q.drive = false
        // Nobody goes near a giant as long as it stands, and before it is up again they are all back in the ring.
        if (!q.drive) { q.near = !giant || f.phase === 2 && f.told && f.t < ROPES.falls + ROPES.lies; round++ }
      }
      if (giant) { bind(b, f, list, t, dt); continue }
      const around = c.around(f.side ? 1 : 0, f.cx, f.cz, f.r + 1.5)
      // Whoever comes behind needs a moment before he understands what he sees, and then he comes to help.
      if (f.phase === 2 && f.t > 3.5) t.wary = false
      // Horses at a gallop and madmen in full career do not let anybody shut them in: they have to be stopped first.
      const bolts = (ARMS[t.def.kind].mounted || t.def.kind === 'berserker') && push(b, t) > .3
      if (around > (f.side ? 7 : 10) && !t.def.big && !bolts) { t.trapped = b.clock + .5; t.fray = b.clock }
      if (f.phase === 1 && (round === list.length || round >= list.length * .6 && f.t > 4.5 || f.t > 8)) {
        if (bolts) {
          // They are given a moment to run themselves out against it. If they do not, there was never a ring.
          f.bolt += dt
          if (f.bolt > BOLT) { b.emit({ k: 'breakout', x: f.cx, z: f.cz, r: f.r, n: t.count, side: f.side, kind: t.def.kind }); release(b, f) }
          continue
        }
        f.phase = 2
        f.t = 0
        for (const q of list) { q.drive = false; q.near = true }
        t.upset = b.clock + HOLDS.ring
        t.dazed = b.clock + HOLDS.ring
        b.emit({ k: 'ring', x: f.cx, z: f.cz, r: f.r, n: around, side: f.side, kind: 'snake' })
        if (f.side) { b.tally.rings++; chain(b, 'ring', f.cx, f.cz, sum(list), t.count); shake(b, t, SHOCK.ring) }
      }
      if (f.phase === 2) {
        if (around > (f.side ? 6 : 8) && !bolts) { t.trapped = b.clock + .5; if (f.side) shake(b, t, SHOCK.shut * dt) }
        if (!f.told && f.t > 1.5) { f.told = true; count(b, f, t) }
        if (f.t > (t.flee ? HOLDS.ring + 4 : HOLDS.ring) || around < 5) release(b, f)
      } else if (Math.hypot(list[0].x - f.cx, list[0].z - f.cz) > 40) release(b, f)
      continue
    }
    if (f.kind === 'moon') {
      for (const q of list) {
        const p = spot(q), there = q.ri >= q.route.n - 1.6
        q.near = there && c.nearest(FOE, q.x, q.z, 3.4) >= 0
        if (there && q.dx * p.dx + q.dz * p.dz < .94 && q.v < .3 && !q.near) S.rally(q, p.dx, p.dz)
      }
      if (!f.phase && f.t > 2.2) { f.phase = 1; b.emit({ k: 'ring', x: f.x, z: f.z, r: 6, n: list.reduce((n, q) => n + q.count, 0), side: 1, kind: 'moon' }) }
      // It has done its work once a crowd has broken itself on it that was not much smaller than they are, or bigger.
      if (!f.told && f.t > 4 && b.tick % 6 === 0 && list.some(q => b.clock - q.fray < 1)) { const us = sum(list), them = c.around(FOE, f.x + f.dx * 4, f.z + f.dz * 4, 13); if (them >= Math.max(10, us * .55) || list.some(q => q.resolve > .2)) { f.told = true; b.tally.moons++; chain(b, 'moon', f.x, f.z, us, them) } }
      if (f.t > HOLDS.moon) release(b, f)
      continue
    }
    flap(b, f, list, spot)
  }
  if (b.tick % 3) return
  crowded(b)
  // Single blocks that are drawn up for it do the same on their own account.
  for (const q of S.list) {
    q.halt = q.trapped > b.clock
    if (q.air || q.feat || q.flee || !q.count || q.vehicle >= 0) continue
    if (q.drive) { pierced(b, q); if (b.clock > q.dash || b.clock > q.dash - DASH.last + .9 && push(b, q) < .1) { q.drive = false; q.winded = b.clock + DASH.rest; q.think = 0 } continue }
    if (b.clock < q.winded || q.form !== 'wedge' && q.form !== 'snake' || q.mode === 'muster' || q.enter || q.rush) continue
    const o = q.side ? S.byId.get(q.target) : prey(b, q)
    if (!o || !o.count || o.flee || o.feat && o.side) continue
    const p = S.centre(o), d = Math.hypot(p.x - q.x, p.z - q.z) - Math.min(o.hw, o.len / 2)
    if (q.form === 'wedge') { if (d < NEAR.wedge && d > 2 && (p.x - q.x) * q.dx + (p.z - q.z) * q.dz > 0) dash(b, q); continue }
    // One snake is enough for a block, and it has to be long enough to matter.
    if (d < NEAR.snake && q.count >= (q.side ? 8 : 14) && (q.side && handsFor(o) ? true : o.count >= 6 && !o.def.big) && o.trapped < b.clock && !b.feats.some(f => f.target === o.id)) {
      const pack = S.list.filter(k => k !== q && k.side === q.side && k.form === 'snake' && !k.feat && k.count > (q.side ? 4 : 9) && k.mode === q.mode && (q.side ? k.target === o.id : true) && b.clock > k.winded && Math.hypot(k.x - p.x, k.z - p.z) < 19).slice(0, 3)
      if (q.side && sum([q, ...pack]) < handsFor(o)) continue
      encircle(b, [q, ...pack], o, false)
    }
  }
}
/** Who is wedged in among his own people: those in the midst of a block that is shut in on several sides, and those who press on before a half moon. */
function crowded(b: Battle) {
  const { squads: S, crowd: c } = b, bow = b.feats.some(f => f.kind === 'moon') || S.list.some(q => q.side && q.form === 'moon' && q.count > 0)
  for (const q of S.list) {
    if (!q.count || q.def.big || q.vehicle >= 0 || q.air) continue
    const shut = q.trapped > b.clock
    let much = shut ? 1 : 0
    if (!shut && bow && !q.side && b.clock - q.fray < 1) { for (const o of S.list) if (o.side && o.form === 'moon' && o.count && dist(o.x - q.x, o.z - q.z) < q.len + o.hw + 3) { much = .85; break } }
    if (!much) { if (q.packed) { q.packed = false; for (const i of q.slots) if (i >= 0) c.jam[i] = 0 } continue }
    q.packed = true
    const room = q.def.r + .56, layer = q.side ? 1 : 0
    for (const i of q.slots) if (i >= 0 && (i + b.tick / 3) % 2 === 0) c.jam[i] = clamp((c.around(layer, c.x[i], c.z[i], room) - 2.5) / 3, 0, 1) * much
  }
}
/** How many are shut in, and how many of those can reach anybody at all. */
function count(b: Battle, f: Feat, t: Squad) {
  const { crowd: c } = b
  if (!f.side) return
  let m = 0
  for (const i of t.slots) if (i >= 0 && c.foe[i] >= 0) m++
  b.tally.shut += t.count
  if (t.count > 9) b.emit({ k: 'shut', x: f.cx, z: f.cz, r: f.r, n: t.count, m, kind: f.kind })
}
/** The flying wing takes shape, goes to meet whoever is coming, and folds its wings over the first block that runs into it. */
function flap(b: Battle, f: Feat, list: Squad[], spot: (q: Squad) => Spot | undefined) {
  const { squads: S } = b, mid = list[0]
  if (f.phase < 2) {
    const { prey, far } = comer(b, f.x, f.z, f.dx, f.dz, 30)
    let there = 0
    if (f.phase === 0) {
      for (const q of list) { const p = spot(q); if (!p || q.ri < q.route.n - 1.6) continue; there++; if (q.dx * p.dx + q.dz * p.dz < .9 && q.v < .3) S.rally(q, p.dx, p.dz) }
      if (prey && far > 9 && (there >= list.length * .8 || f.t > 4)) {
        // All of them at the pace of the slowest, so that the V keeps its shape.
        f.phase = 1
        const pace = Math.min(...list.map(q => q.speed)) * .85
        for (const q of list) { q.cap = pace; onward(q, f.dx, f.dz, 15) }
        b.emit({ k: 'wings', x: f.x, z: f.z, a: Math.atan2(f.dx, f.dz), n: list.reduce((n, q) => n + q.count, 0) })
      }
    } else if (mid) { f.x = mid.x; f.z = mid.z }
    // It closes once the front of whoever comes is well inside, or cannot get any further.
    const inside = prey && (far <= 3.4 || far < 7 && prey.v < .3 && b.clock - prey.fray < .5), c = inside && S.centre(prey)
    // While they are still on their way there is nothing to close, unless most of them have run into him already.
    if (c && (f.phase || there >= list.length / 2 || sum(list.filter(q => dist(q.x - c.x, q.z - c.z) < prey.len / 2 + prey.hw + 4)) > sum(list) / 2)) fold(b, f, list, prey)
    else if (f.t > HOLDS.wings) release(b, f)
    return
  }
  const t = S.byId.get(f.target)
  if (t && !f.told && f.t > 1.6) { f.told = true; f.r = Math.hypot(t.hw, t.len / 2) + 1; count(b, f, t) }
  if (t?.count && f.t < 6) t.trapped = Math.max(t.trapped, b.clock + .3)
  if (f.t <= 6 && t?.count && !t.flee) return
  // As long as others run in behind the first, the wings beat again.
  const p = midst(b, list), next = f.folds < BEATS ? comer(b, p.x, p.z, f.dx, f.dz, 11).prey : null
  if (next && next !== t && !next.def.big) fold(b, f, list, next)
  else release(b, f)
}
/** The wings close on a block that has run into them: the middle meets it head on, and the arms come in from both sides. */
function fold(b: Battle, f: Feat, list: Squad[], prey: Squad) {
  const { squads: S } = b, at = S.centre(prey)
  f.phase = 2
  f.t = 0
  f.told = false
  f.folds++
  f.target = prey.id
  f.cx = at.x; f.cz = at.z
  prey.upset = b.clock + 5
  b.emit({ k: 'ring', x: at.x, z: at.z, r: Math.hypot(prey.hw, prey.len / 2) + 1, n: prey.count, side: 1, kind: 'vee' })
  b.tally.wings++
  chain(b, 'wings', at.x, at.z, sum(list), prey.count)
  shake(b, prey, SHOCK.wings)
  for (const q of list) {
    q.target = prey.id
    q.near = true
    q.cap = 1e9
    const p = S.centre(q), dx = at.x - p.x, dz = at.z - p.z, l = Math.hypot(dx, dz) || 1
    if (Math.abs(dx * f.dz - dz * f.dx) / l < .4) { if (l - prey.len / 2 > 2) onward(q, dx / l, dz / l, l - prey.len / 2); continue }
    S.rally(q, dx, dz)
    onward(q, dx / l, dz / l, l + 4, 4)
    dash(b, q)
  }
}
/** The block of ours that stands in the way of one of the horde. */
function prey(b: Battle, q: Squad): Squad | null {
  let best: Squad | null = null, bd = 16
  for (const o of b.squads.list) {
    if (!o.side || o.air || !o.count || o.lurks) continue
    const p = b.squads.centre(o), dx = p.x - q.x, dz = p.z - q.z, d = dist(dx, dz)
    if (d < bd && dx * q.dx + dz * q.dz > d * .55) { bd = d; best = o }
  }
  return best
}
