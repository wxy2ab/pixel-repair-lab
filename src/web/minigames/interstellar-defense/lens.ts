// Where the battle is watched from. The commander looks down on the field and comes lower the closer he gets; every other view is
// that of a scout drone. Here is only the arithmetic: how one view turns into another, whom the drone keeps in the picture, and
// the round it flies over the whole field before it comes home. `scene/view.ts` puts the camera there.
import { HEIGHT, UNITS } from './content'
import { FRONT, HOLD } from './crowd'
import type { Battle, Struct } from './engine'
import { H, W } from './maps'
import type { Side } from './types'
import { hyp } from './vec'

/** How far the commander looks down when he sees the whole field, and right in front of the soldiers, in radians. */
export const TILT = 57 * Math.PI / 180, CLOSE_TILT = 33 * Math.PI / 180
/** The angle he sees between the upper and the lower edge: narrow enough for the far end of the field not to shrink away. */
export const CHIEF = .52
const WIDE = Math.tan(27 * Math.PI / 180), FAR = .6

/** What a camera with depth sees: the spot it looks at and how high that is, how many metres fit between the upper and the lower
 * edge of the picture there, how far it looks down, its turn about the vertical axis (0 looks towards the top of the map), its
 * lean to the side, and the angle between those two edges. All angles in radians. */
export interface Eye { x: number; y: number; high: number; span: number; pitch: number; yaw: number; roll: number; fov: number }
export const distance = ({ span, fov }: Eye) => span / 2 / Math.tan(fov / 2)
/** Which way it looks: on the field, up, and down the field. */
export const gaze = ({ pitch, yaw }: Pick<Eye, 'pitch' | 'yaw'>): [x: number, high: number, y: number] => [Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)]
export function position(eye: Eye): [x: number, high: number, y: number] {
  const d = distance(eye), [x, high, y] = gaze(eye)
  return [eye.x - x * d, eye.high - high * d, eye.y - y * d]
}
/** The other way round: what somebody at a spot sees who looks in a direction. */
function lookingFrom(x: number, high: number, y: number, pitch: number, yaw: number, roll: number, fov: number): Eye {
  // The middle of the picture lies on the ground, or some way off when it shows the sky.
  const d = pitch > .1 ? Math.max(8, Math.min(60, high / Math.sin(pitch))) : 60, [gx, gh, gy] = gaze({ pitch, yaw })
  return { x: x + gx * d, high: high + gh * d, y: y + gy * d, span: 2 * d * Math.tan(fov / 2), pitch, yaw, roll, fov }
}
/** How far one has to turn from one direction to another, the short way round. */
export const turned = (from: number, to: number) => { const d = to - from; return d - Math.round(d / (Math.PI * 2)) * Math.PI * 2 }
const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v)), mix = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
const bump = (from: number, to: number, v: number) => { const k = clamp((v - from) / (to - from)); return k * k * (3 - 2 * k) }

/** One view on its way to another one, `t` from 0 to 1. */
export function between(a: Eye, b: Eye, t: number): Eye {
  const span = a.span * (b.span / a.span) ** t
  // Whoever gets closer and moves at the same time keeps one spot of the picture where it is, instead of racing over the field at the end.
  const along = Math.abs(Math.log(b.span / a.span)) > .05 ? (a.span - span) / (a.span - b.span) : t
  return { x: mix(a.x, b.x, along), y: mix(a.y, b.y, along), high: mix(a.high, b.high, along), span, pitch: mix(a.pitch, b.pitch, t), yaw: a.yaw + turned(a.yaw, b.yaw) * t, roll: mix(a.roll, b.roll, t),
    fov: 2 * Math.atan(mix(Math.tan(a.fov / 2), Math.tan(b.fov / 2), t)) }
}

// ---- a camera on rails ---------------------------------------------------------------------------
/** What the camera sees at a second of the battle. Whatever is left out stays as it was in the one before. */
export interface Key extends Partial<Eye> { t: number }
/** A camera that needs nobody: for a picture so many times as wide as high, `share` of the way from one step to the next. */
export type Film = (aspect: number, share: number) => Eye
/** The way through all keys, without a corner anywhere. The first one has to be complete. */
export function rail(keys: readonly Key[]): (t: number) => Eye {
  const names = ['x', 'y', 'high', 'span', 'pitch', 'yaw', 'roll', 'fov'] as const, all: Eye[] = []
  for (const key of keys) { const last = all[all.length - 1], eye = { ...last, ...key } as Eye; if (last) eye.yaw = last.yaw + turned(last.yaw, eye.yaw); all.push(eye) }
  // Sizes change by factors, so that coming closer feels the same all the way.
  const value = (k: number, name: typeof names[number]) => name === 'span' ? Math.log(all[k].span) : all[k][name]
  const slope = (k: number, name: typeof names[number]) => {
    if (!k || k === all.length - 1) return 0
    const before = (value(k, name) - value(k - 1, name)) / (keys[k].t - keys[k - 1].t), after = (value(k + 1, name) - value(k, name)) / (keys[k + 1].t - keys[k].t)
    // Where the way turns round it stands still for a moment; elsewhere the slower side sets the pace, so it never swings too far.
    return before * after <= 0 ? 0 : 2 * before * after / (before + after)
  }
  return t => {
    let k = 0
    while (k < keys.length - 2 && t >= keys[k + 1].t) k++
    if (keys.length < 2) return { ...all[0] }
    const long = keys[k + 1].t - keys[k].t, u = clamp((t - keys[k].t) / long), out = {} as Eye
    for (const name of names) {
      const a = value(k, name), b = value(k + 1, name), v = a + (b - a) * (3 * u * u - 2 * u ** 3) + long * (slope(k, name) * (u ** 3 - 2 * u * u + u) + slope(k + 1, name) * (u ** 3 - u * u))
      out[name] = name === 'span' ? Math.exp(v) : v
    }
    return out
  }
}

// ---- the round over the whole field ------------------------------------------------------------
/** What the drone comes past: the own base, the enemy's, the fighting on a road, or a place by its number. */
export type Sight = 'home' | 'foe' | 'front' | number
export interface Round {
  /** One entry for every few steps of the way. `pace` is in metres per second. */
  x: Float32Array; y: Float32Array; high: Float32Array; yaw: Float32Array; pitch: Float32Array; roll: Float32Array; pace: Float32Array
  /** Metres covered so far. */
  far: Float32Array
  /** What there is to see, by the entry where it is closest. */
  sights: readonly { at: number; what: Sight }[]
}
const STRIDE = 1.5
interface Mark { x: number; y: number; high: number; what: Sight; pull: number; pace: number }
type Spot = readonly [x: number, y: number]

/** Runs the average of its neighbours over a row of numbers. */
function soften(row: Float32Array, reach: number, times: number) {
  for (let t = 0; t < times; t++) {
    const from = row.slice(), last = row.length - 1
    let sum = 0
    for (let k = -reach; k <= reach; k++) sum += from[clamp(k, 0, last)]
    for (let i = 0; i <= last; i++) { row[i] = sum / (reach * 2 + 1); sum += from[Math.min(last, i + reach + 1)] - from[Math.max(0, i - reach)] }
  }
  return row
}
/** The shortest way out over some of the marks and back over the others: past everything there is, without crossing the field twice. */
function tour(home: Spot, foe: Spot, marks: readonly Mark[]): [Mark[], Mark[]] {
  const ax = foe[0] - home[0], ay = foe[1] - home[1], list = [...marks].sort((a, b) => (a.x - b.x) * ax + (a.y - b.y) * ay)
  const cost = (way: readonly Mark[]) => {
    let sum = 0, [px, py] = home, dx = 0, dy = 0
    for (const { x, y } of [...way, { x: foe[0], y: foe[1] }]) {
      const d = hyp(x - px, y - py) || 1, nx = (x - px) / d, ny = (y - py) / d
      // A sharp turn is worth a detour.
      sum += d + (dx || dy ? (1 - nx * dx - ny * dy) * 14 : 0); [px, py, dx, dy] = [x, y, nx, ny]
    }
    return sum
  }
  let best = Infinity, out: Mark[] = [], back: Mark[] = []
  for (let k = 0; k < 1 << list.length; k++) {
    const one = list.filter((_, i) => k >> i & 1), two = list.filter((_, i) => !(k >> i & 1)), sum = cost(one) + cost(two)
    if (sum < best) { best = sum; out = one; back = two }
  }
  // The way out is the one that meets the fighting first.
  return out.some(m => m.what === 'front') ? [out, back] : [back, out]
}
const CELL = 8, COLS = Math.ceil(W / CELL), ROWS = Math.ceil(H / CELL), throng = [new Uint16Array(COLS * ROWS), new Uint16Array(COLS * ROWS)]
/** Where the fighting on a road is thickest, and how thick it is. An average will not do: with a fight at either end of the road there is
 *  nobody in the middle. `last` is what the eye rests on now; it stays there unless much more goes on elsewhere. */
export function fightOn(battle: Battle, road: number, last?: { x: number; y: number }): { x: number; y: number; n: number } {
  const { crowd, field } = battle, { x, y, side, alive, aiming, duty } = crowd
  const fights = (i: number) => alive[i] && aiming[i] && side[i] < 2 && duty[i] === FRONT && field.road[(y[i] | 0) * W + (x[i] | 0)] === road
  let all = 0, best = 0, n = 0, bx = 0, by = 0
  for (const list of throng) list.fill(0)
  for (let i = 0; i < crowd.top; i++) if (fights(i)) { throng[side[i]][(y[i] / CELL | 0) * COLS + (x[i] / CELL | 0)]++; all++ }
  if (all > 9) {
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      let a = 0, b = 0
      for (let v = Math.max(0, r - 1); v < Math.min(ROWS, r + 2); v++) for (let u = Math.max(0, c - 1); u < Math.min(COLS, c + 2); u++) { a += throng[0][v * COLS + u]; b += throng[1][v * COLS + u] }
      // It takes two to fight.
      const thick = Math.min(a, b) * 2 + (a + b) * .4, px = (c + .5) * CELL, py = (r + .5) * CELL, worth = last && hyp(px - last.x, py - last.y) < 18 ? thick * 1.5 : thick
      if (worth > best) { best = worth; n = thick; bx = px; by = py }
    }
    let sx = 0, sy = 0, m = 0
    for (let i = 0; i < crowd.top; i++) if (fights(i) && hyp(x[i] - bx, y[i] - by) < CELL * 2) { sx += x[i]; sy += y[i]; m++ }
    if (m) return { x: sx / m, y: sy / m, n }
  }
  const [fx, fy] = field.at(clamp(battle.front, .14, .86), 0, road)
  return { x: fx, y: fy, n: 0 }
}
/** Lays out the round: up from the own base, past the places and over the fighting, around the enemy's core and home on the other side. */
export function plan(battle: Battle, side: Side): Round {
  const { field, contest } = battle, home = field.cores[side], foe = field.cores[1 - side], roads = field.half.length
  const marks: Mark[] = contest.sites.map(({ x, y, index }) => ({ x, y, high: 10.5, what: index, pull: .9, pace: 13.5 }))
  for (let road = 0; road < roads; road++) {
    const { x, y } = fightOn(battle, road), c = clamp(y | 0, 0, H - 1) * W + clamp(x | 0, 0, W - 1), way = field.way[c], [ax, ay] = field.at(way - .04, 0, road), [bx, by] = field.at(way + .04, 0, road), d = hyp(bx - ax, by - ay) || 1
    // A single road is wide: the drone looks at both wings of the front.
    for (const off of roads > 1 ? [0] : [-.5, .5]) marks.push({ x: x - (by - ay) / d * field.half[road] * off, y: y + (bx - ax) / d * field.half[road] * off, high: 8.4, what: 'front', pull: .55, pace: 8 })
  }
  const [out, back] = tour(home, foe, marks), first: Spot = out.length ? [out[0].x, out[0].y] : foe, last: Spot = back.length ? [back[0].x, back[0].y] : first
  const toward = (a: Spot, b: Spot): [number, number] => { const d = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d] }
  const stops: (Mark | { x: number; y: number; high: number })[] = []
  // ---- it rises behind the own core and leaves over the base, a little to the side of it
  const [ox, oy] = toward(home, first)
  stops.push({ x: home[0] - ox * 19 - oy * 7, y: home[1] - oy * 19 + ox * 7, high: 14.5 }, { x: home[0] + ox * 4 - oy * 8, y: home[1] + oy * 4 + ox * 8, high: 14.5 })
  const pass = (list: readonly Mark[], before: Spot, after: Spot) => list.forEach((mark, k) => {
    // Beside a place and not over it, on the outside of the bend: from there one sees it all the way round.
    const [ax, ay] = toward([mark.x, mark.y], k ? [list[k - 1].x, list[k - 1].y] : before), [bx, by] = toward([mark.x, mark.y], k + 1 < list.length ? [list[k + 1].x, list[k + 1].y] : after), bend = hyp(ax + bx, ay + by)
    const [nx, ny] = bend > .25 ? [-(ax + bx) / bend, -(ay + by) / bend] : [ay, -ax], off = mark.what === 'front' ? 0 : 9
    stops.push({ ...mark, x: mark.x + nx * off, y: mark.y + ny * off })
  })
  pass(out, home, foe)
  // ---- once around the back of the enemy's core
  const from = out.at(-1), to = back.at(-1), axis = Math.atan2(foe[1] - home[1], foe[0] - home[0])
  const a0 = from ? Math.atan2(from.y - foe[1], from.x - foe[0]) : axis + 2.6, a1 = to ? Math.atan2(to.y - foe[1], to.x - foe[0]) : axis - 2.6, d0 = turned(a0, axis), d1 = turned(axis, a1)
  for (const a of [a0 + d0 * .3, a0 + d0 * .68, axis, axis + d1 * .32, axis + d1 * .7]) stops.push({ x: foe[0] + Math.cos(a) * 20, y: foe[1] + Math.sin(a) * 20, high: 17 })
  pass([...back].reverse(), foe, home)
  const [ex, ey] = toward(home, last)
  stops.push({ x: home[0] + ex * 24, y: home[1] + ey * 24, high: 15 })

  // ---- the way as a row of small steps, with its corners rounded off
  const xs: number[] = [], ys: number[] = [], highs: number[] = []
  for (let k = 1; k < stops.length; k++) {
    const a = stops[k - 1], b = stops[k], n = Math.max(1, Math.round(hyp(b.x - a.x, b.y - a.y) / STRIDE))
    for (let i = k > 1 ? 1 : 0; i <= n; i++) { xs.push(mix(a.x, b.x, i / n)); ys.push(mix(a.y, b.y, i / n)); highs.push(mix(a.high, b.high, bump(0, 1, i / n))) }
  }
  const x = soften(Float32Array.from(xs), 7, 3), y = soften(Float32Array.from(ys), 7, 3), high = soften(Float32Array.from(highs), 8, 2), size = x.length, far = new Float32Array(size)
  for (let i = 1; i < size; i++) far[i] = far[i - 1] + hyp(x[i] - x[i - 1], y[i] - y[i - 1])
  const close = (px: number, py: number, since = 0) => { let best = since; for (let i = since; i < size; i++) if (hyp(x[i] - px, y[i] - py) < hyp(x[best] - px, y[best] - py)) best = i; return best }
  // ---- where it looks: ahead, and at whatever comes up
  const draws: { x: number; y: number; pull: number; from: number }[] = [...marks.map(m => ({ x: m.x, y: m.y, pull: m.pull, from: 0 })), { x: foe[0], y: foe[1], pull: 1.7, from: 0 }, { x: home[0], y: home[1], pull: 1.7, from: size >> 1 }]
  const yaw = new Float32Array(size), pitch = new Float32Array(size), roll = new Float32Array(size), pace = new Float32Array(size), slow = [...marks.map(m => [m.x, m.y, m.pace, m.what === 'front' ? 30 : 20] as const), [foe[0], foe[1], 12, 30] as const]
  for (let i = 0; i < size; i++) {
    const j = Math.min(size - 1, i + 14), k = Math.max(0, j - 14), [ax, ay] = toward([x[k], y[k]], [x[j], y[j]])
    let gx = ax, gy = ay
    for (const { x: px, y: py, pull, from } of draws) {
      if (i < from) continue
      const d = hyp(px - x[i], py - y[i]) || 1, w = pull * bump(62, 24, d) * bump(6, 14, d) * bump(-.1, .55, ((px - x[i]) * ax + (py - y[i]) * ay) / d)
      gx += (px - x[i]) / d * w; gy += (py - y[i]) / d * w
    }
    const to = Math.atan2(gx, -gy)
    yaw[i] = i ? yaw[i - 1] + turned(yaw[i - 1], to) : to
    // The picture is full of what goes on some thirty metres ahead.
    pitch[i] = Math.atan(high[i] / 30)
    pace[i] = slow.reduce((v, [px, py, own, reach]) => Math.min(v, mix(own, 17, bump(reach * .5, reach * 1.4, hyp(px - x[i], py - y[i])))), 17)
  }
  soften(yaw, 9, 3); soften(pitch, 6, 2)
  // Never so quick through a bend that it makes one dizzy.
  for (let i = 1; i < size - 1; i++) pace[i] = Math.min(pace[i], .66 / (Math.abs(yaw[i + 1] - yaw[i - 1]) / (STRIDE * 2) + .01))
  soften(pace, 6, 2)
  for (let i = 1; i < size - 1; i++) roll[i] = clamp((yaw[i + 1] - yaw[i - 1]) / (STRIDE * 2) * 4.2, -.2, .2)
  soften(roll, 7, 2)
  // It gets going and comes to rest gently.
  for (let i = 0; i < size; i++) pace[i] = Math.min(pace[i], 3 + far[i] * .7, 3 + (far[size - 1] - far[i]) * .6)
  const sights = [{ at: 0, what: 'home' as Sight }, ...marks.map(m => ({ at: close(m.x, m.y), what: m.what })), { at: close(foe[0], foe[1]), what: 'foe' as Sight }, { at: size - 1, what: 'home' as Sight }].sort((a, b) => a.at - b.at)
  return { x, y, high, yaw, pitch, roll, pace, far, sights }
}
/** Seconds the whole round takes. */
export const lasting = ({ pace, far }: Round) => far.reduce((sum, d, i) => i ? sum + (d - far[i - 1]) / ((pace[i] + pace[i - 1]) / 2) : 0, 0)

// ---- whoever has the controls --------------------------------------------------------------------
/** About how high a building reaches, in metres. */
export const tallOf = ({ kind, level }: Pick<Struct, 'kind' | 'level'>) => kind === 'core' ? 4.2 + level * 1.05 : kind === 'turret' ? 3 : 2.2 + level * .9
export type View = 'chief' | 'front' | 'follow' | 'free'
export const VIEWS: readonly View[] = ['chief', 'front', 'follow', 'free']
interface Flight { round: Round; at: number; swift: number; aside: number; lift: number; turn: number; tip: number; held: boolean; steer: [number, number] }

/** Flies the drone: tells every frame what it sees, or null as long as the commander looks at the map. */
export class Pilot {
  view: View = 'chief'
  /** What is on screen now. */
  now: Eye | null = null
  flight: Flight | null = null
  /** Whom it follows, by place in the lists of the crowd, or -1. */
  star = -1
  /** No swaying and no long moves, for whoever has asked their machine for less motion. */
  calm = false
  /** A camera on rails: where it is at any moment. Nobody else has a say while there is one. */
  film: Film | null = null
  private from: Eye | null = null; private t = 1; private takes = 1
  private loose: Eye | null = null
  /** Where the fighting is and which way it goes, following slowly. */
  private readonly heat = { x: 0, y: 0, yaw: 0, road: 0, at: -9, tx: 0, ty: 0, tyaw: 0, fresh: true }
  private gen = -1; private lost = 0; private readonly seen: number[] = []
  private readonly post = { x: 0, y: 0, yaw: 0, fresh: true }
  /** How much closer or farther than usual the front and the one it follows are shown. */
  private near = 1
  private clock = 0; private aspect = 1.6
  /** How much higher than usual it hovers to look over a building; below zero when that has to be found out anew. */
  private lift = -1
  /** How far down the view looks that it is on its way to, in radians. */
  low = TILT

  constructor(private readonly battle: Battle, private side: Side) {}
  /** Whose soldiers it follows and from whose side it looks at the front. Only who watches two others changes that. */
  get beside() { return this.side }
  join(side: Side) { if (side === this.side) return; this.side = side; this.heat.fresh = true; if (this.view === 'follow') { this.gen = this.star = -1; this.lost = 9 } }
  /** Whether the drone looks, and not the commander. */
  get deep() { return this.view !== 'chief' || !!this.flight || !!this.film || this.t < 1 }
  /** Whether the commander's own view is not even where it is heading. */
  get away() { return this.view !== 'chief' || !!this.flight || !!this.film }
  private get fov() { return 2 * Math.atan(WIDE * clamp(this.aspect ** -.5, 1, 1.5)) }
  private leave(seconds: number, flat: Eye) { this.from = this.now ?? flat; this.t = this.calm ? 1 : 0; this.takes = seconds }

  choose(view: View, flat: Eye) {
    if (this.flight) this.flight = null
    else if (view === this.view && view !== 'follow') return
    if (view === 'follow') { this.gen = this.star = -1; this.lost = 9 }
    this.leave(view === 'chief' || this.view === 'chief' ? 1.5 : 1.2, flat)
    this.heat.fresh = this.post.fresh = true; this.near = 1; this.lift = -1
    if (view === 'free') this.loose = this.settle(this.now ?? { ...flat, span: Math.min(flat.span, 70), pitch: .7, fov: this.fov })
    this.view = view
  }
  /** Whatever the drone has in the picture right now, for somebody who wants to look around from there. */
  private settle(eye: Eye): Eye {
    // The middle of the picture moves down to the ground.
    const pitch = clamp(eye.pitch, .24, 1.35), [gx, gh, gy] = gaze({ pitch, yaw: eye.yaw }), [px, ph, py] = position(eye), d = Math.min(120, ph / -gh)
    return this.fence({ x: px + gx * d, y: py + gy * d, high: 0, span: clamp(2 * d * Math.tan(this.fov / 2), 9, 130), pitch, yaw: eye.yaw, roll: 0, fov: this.fov })
  }
  private fence(eye: Eye): Eye { eye.x = clamp(eye.x, -4, W + 4); eye.y = clamp(eye.y, -4, H + 4); return eye }
  /** A battle opens low behind the own core, with the whole field ahead, and climbs from there to where the commander sits. */
  arrive() {
    if (this.calm || this.flight) return
    const { cores } = this.battle.field, home = cores[this.side], foe = cores[1 - this.side], dx = foe[0] - home[0], dy = foe[1] - home[1], d = hyp(dx, dy) || 1
    this.from = { x: home[0] + dx / d * 10, y: home[1] + dy / d * 10, high: 2.5, span: this.wide(30), pitch: .27, yaw: Math.atan2(dx, -dy), roll: 0, fov: this.fov }; this.t = 0; this.takes = 3.6
  }
  launch(flat: Eye) { if (this.flight) return; this.leave(2.4, flat); this.flight = { round: plan(this.battle, this.side), at: 0, swift: 1, aside: 0, lift: 0, turn: 0, tip: 0, held: false, steer: [0, 0] } }
  /** Home, to the view it came from. */
  land(flat: Eye) { if (!this.flight) return; this.leave(2.1, flat); this.flight = null; this.heat.fresh = this.post.fresh = true }

  // ---- hands on
  /** Everything in shares of the height of the picture. */
  drag(dx: number, dy: number, flat: Eye) {
    const { flight } = this
    if (flight) { flight.held = true; flight.turn = clamp(flight.turn - dx * 1.5, -2.6, 2.6); flight.tip = clamp(flight.tip - dy * 1.1, -.75, .75); return }
    this.takeOver(flat)
    const eye = this.loose!, c = Math.cos(eye.yaw), s = Math.sin(eye.yaw), right = -dx * eye.span, on = dy * eye.span / Math.max(.3, Math.sin(eye.pitch))
    eye.x += c * right + s * on; eye.y += s * right - c * on; this.fence(eye)
  }
  release() { if (this.flight) this.flight.held = false }
  swing(turn: number, tip: number, flat: Eye) {
    if (this.flight) { this.drag(-turn / 1.5, -tip / 1.1, flat); return }
    this.takeOver(flat); this.loose!.yaw += turn; this.loose!.pitch = clamp(this.loose!.pitch + tip, .24, 1.35)
  }
  zoom(factor: number) {
    if (this.flight) { this.hurry(factor); return }
    if (this.view === 'free') { const eye = this.loose!; eye.span = clamp(eye.span / factor, 9, 130) } else this.near = clamp(this.near * factor, .5, 2.6)
  }
  hurry(factor: number) { if (this.flight) this.flight.swift = clamp(this.flight.swift * factor, .4, 3) }
  /** Arrow keys: to the side and up. */
  steer(aside: number, lift: number) { if (this.flight) this.flight.steer = [aside, lift] }
  visit(x: number, y: number, flat: Eye) { this.takeOver(flat); Object.assign(this.loose!, { x, y }); this.leave(.8, flat); this.fence(this.loose!) }
  /** A long, quiet move to a view somebody else has chosen: for whoever tells the story before a battle, and for the picture behind the menu. */
  glimpse(to: Partial<Eye>, seconds: number, flat: Eye) { this.takeOver(flat); this.leave(seconds, flat); this.fence(Object.assign(this.loose!, to)) }
  private takeOver(flat: Eye) { if (this.view !== 'free') { const before = this.now; this.choose('free', flat); if (before) this.t = 1 } }

  /** Whether the one it follows is still up. */
  get following() { const { star, battle: { crowd } } = this; return this.view === 'follow' && star >= 0 && crowd.alive[star] === 1 && crowd.gen[star] === this.gen }
  /** What the drone comes past right now. */
  get sight(): Sight | null {
    const { flight } = this
    if (!flight) return null
    let near: Sight | null = null, best = 30
    // The drone looks ahead, so what matters is a little in front of it.
    for (const { at, what } of flight.round.sights) { const d = at - flight.at - 8, away = d < 0 ? -d * 1.7 : d; if (away < best) { best = away; near = what } }
    return near
  }
  /** How much of the round is done, from 0 to 1. */
  get done() { const { flight } = this; return flight ? flight.at / (flight.round.x.length - 1) : 0 }

  /** Call once a frame with the seconds since the last one, what the commander sees, and how far between two steps of the battle it is. */
  update(seconds: number, flat: Eye, aspect: number, mixing: number): Eye | null {
    this.aspect = aspect; this.clock += seconds
    if (this.film) { this.now = this.film(aspect, mixing); this.low = this.now.pitch; return this.now }
    if (this.flight && this.fly(this.flight, seconds)) this.land(flat)
    const goal = this.flight ? this.aboard(this.flight) : this.view === 'chief' ? flat : this.view === 'front' ? this.over(this.watchFront(seconds), seconds) : this.view === 'follow' ? this.over(this.watchStar(seconds, mixing), seconds) : { ...this.loose!, fov: this.fov }
    this.low = goal.pitch
    if (this.t < 1) {
      this.t = Math.min(1, this.t + seconds / this.takes)
      if (this.t < 1 && this.from) return this.now = between(this.from, goal, ease(this.t))
    }
    this.from = null
    return this.now = this.view === 'chief' && !this.flight ? null : goal
  }

  // ---- views
  /** A building between the drone and what it watches would fill the picture, so it climbs until it can look over the roof. */
  private over(eye: Eye, seconds: number): Eye {
    const [x, high, y] = position(eye), dx = x - eye.x, dy = y - eye.y, long = hyp(dx, dy)
    let need = 0
    for (const s of this.battle.structs) {
      if (!s.alive) continue
      // Where it stands on the line from what is watched (0) to the drone (1), and how far beside that line.
      const at = ((s.x - eye.x) * dx + (s.y - eye.y) * dy) / long ** 2, aside = Math.abs((s.x - eye.x) * dy - (s.y - eye.y) * dx) / long
      const matters = bump(.08, .3, at) * bump(1 + (s.r + 5) / long, 1 + (s.r + 1) / long, at) * bump(s.r + 4, s.r + 1, aside)
      if (matters) need = Math.max(need, matters * ((tallOf(s) + 1.2 - eye.high) / clamp(at, .3, 1) + eye.high - high))
    }
    this.lift = this.lift < 0 ? need : this.lift + (need - this.lift) * (1 - Math.exp(-seconds / .8))
    if (this.lift < .02) return eye
    const up = high + Math.min(22, this.lift) - eye.high
    return { ...eye, pitch: Math.atan2(up, long), span: 2 * hyp(up, long) * Math.tan(eye.fov / 2) }
  }
  /** `metres` high on a wide screen; upright ones need more to be wide enough. */
  private wide(metres: number) { return metres * Math.max(1, .8 / this.aspect) }
  private watchFront(seconds: number): Eye {
    const { heat, battle, side } = this, { field } = battle
    if (heat.fresh || this.clock > heat.at + .5) {
      heat.at = this.clock
      const own = fightOn(battle, heat.road, heat.fresh ? undefined : { x: heat.tx, y: heat.ty })
      // It only changes to another road for a much bigger fight.
      let best = own
      for (let road = 0; road < field.half.length; road++) if (road !== heat.road) { const other = fightOn(battle, road); if (other.n > (heat.fresh ? 1 : 1.6) * best.n) { best = other; heat.road = road } }
      heat.tx = best.x; heat.ty = best.y
      const way = field.way[clamp(best.y | 0, 0, H - 1) * W + clamp(best.x | 0, 0, W - 1)], [ax, ay] = field.at(way - .07, 0, heat.road), [bx, by] = field.at(way + .07, 0, heat.road), on = side ? -1 : 1
      heat.tyaw = Math.atan2((bx - ax) * on, -(by - ay) * on)
      if (heat.fresh) { heat.x = heat.tx; heat.y = heat.ty; heat.yaw = heat.tyaw; heat.fresh = false }
    }
    const k = 1 - Math.exp(-seconds / 2.2)
    heat.x += (heat.tx - heat.x) * k; heat.y += (heat.ty - heat.y) * k; heat.yaw += turned(heat.yaw, heat.tyaw) * k * .6
    // A slow sway, as of something that hovers.
    const sway = this.calm ? 0 : this.clock
    return { x: heat.x, y: heat.y, high: 1, span: this.wide(44) / this.near, pitch: FAR + Math.sin(sway * .23) * .03, yaw: heat.yaw + Math.sin(sway * .17) * .14, roll: 0, fov: this.fov }
  }
  /** The mightiest of the own troops near the fighting, and not one of the last few it has watched. */
  private cast() {
    const { crowd, field, front } = this.battle, { x, y, type, side, alive, duty, rank, gen } = crowd
    let best = -1, most = 0
    for (let i = 0; i < crowd.top; i++) {
      if (!alive[i] || side[i] !== this.side || duty[i] === HOLD || this.seen.includes(i * 65536 + gen[i])) continue
      const away = Math.abs(field.way[(y[i] | 0) * W + (x[i] | 0)] - front), worth = UNITS[type[i]].power ** .7 * (1 + rank[i] * .2) * (1 + bump(.3, .05, away) * 2)
      if (worth > most) { most = worth; best = i }
    }
    this.star = best; this.gen = best < 0 ? -1 : gen[best]
    if (best >= 0) { this.seen.push(best * 65536 + gen[best]); if (this.seen.length > 5) this.seen.shift() }
  }
  private watchStar(seconds: number, mixing: number): Eye {
    const { post, battle } = this, { crowd } = battle, there = () => this.star >= 0 && crowd.alive[this.star] === 1 && crowd.gen[this.star] === this.gen
    if (!there()) {
      // It lingers where somebody has fallen, then moves on to the next one.
      this.lost += seconds
      if (this.lost > 1.5) {
        const moves = !post.fresh
        this.cast(); this.lost = this.star < 0 ? 1.2 : 0
        if (this.star >= 0) { if (moves && this.now) { this.from = this.now; this.t = this.calm ? 1 : 0; this.takes = 1.3 } post.fresh = true; this.lift = -1 }
      }
    }
    const i = this.star, alive = there(), def = UNITS[i >= 0 ? crowd.type[i] : 0], [hx, hy] = battle.field.cores[this.side]
    if (alive) {
      const x = crowd.px[i] + (crowd.x[i] - crowd.px[i]) * mixing, y = crowd.py[i] + (crowd.y[i] - crowd.py[i]) * mixing, a = crowd.heading[i], yaw = Math.atan2(Math.cos(a), -Math.sin(a))
      if (post.fresh) { post.x = x; post.y = y; post.yaw = yaw; post.fresh = false }
      const k = 1 - Math.exp(-seconds / .22)
      post.x += (x - post.x) * k; post.y += (y - post.y) * k; post.yaw += turned(post.yaw, yaw) * (1 - Math.exp(-seconds / 1.9))
    } else if (post.fresh) { post.x = hx; post.y = hy }
    const high = alive ? crowd.z[i] + HEIGHT[crowd.type[i]] * .6 : 1
    return { x: post.x, y: post.y, high, span: this.wide(clamp(def.r * 8 + 13, 17, 30)) / this.near, pitch: .56, yaw: post.yaw + .22, roll: 0, fov: this.fov }
  }
  /** Moves on along the round; true at its end. */
  private fly(flight: Flight, seconds: number) {
    const { round, steer } = flight, last = round.x.length - 1, i = Math.min(last, Math.round(flight.at)), dt = Math.min(seconds, .1), back = Math.exp(-dt / 1.6)
    flight.at = Math.min(last, flight.at + round.pace[i] * flight.swift * dt / STRIDE * bump(-.25, .6, this.t))
    flight.aside = clamp(steer[0] ? flight.aside + steer[0] * dt * 13 : flight.aside * back, -24, 24); flight.lift = clamp(steer[1] ? flight.lift + steer[1] * dt * 8 : flight.lift * back, -1.5, 18)
    // Whoever lets go looks ahead again.
    if (!flight.held) { flight.turn *= back; flight.tip *= back }
    return flight.at >= last
  }
  private aboard({ round, at, aside, lift, turn, tip }: Flight): Eye {
    const i = Math.min(round.x.length - 2, Math.floor(at)), u = at - i, of = (row: Float32Array) => mix(row[i], row[i + 1], u), yaw = of(round.yaw), sway = this.calm ? 0 : this.clock
    const x = of(round.x) + Math.cos(yaw) * aside, y = of(round.y) + Math.sin(yaw) * aside, high = of(round.high) + lift + Math.sin(sway * .9) * .22
    return lookingFrom(x, high, y, clamp(of(round.pitch) + lift * .018 + tip, -.35, 1.3), yaw + turn, this.calm ? 0 : of(round.roll) + aside * .002 + Math.sin(sway * .7) * .008, this.fov)
  }
}
