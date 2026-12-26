// The stage: one place, everybody who belongs into the scene, and the camera. It follows a `Play`, which knows the time and the lines;
// `direct.ts` decides what everybody does, `view.ts` draws it. Whoever closes it gets every piece of memory back.
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import type { Vec } from '../art/forge'
import { PROP } from '../art/moves'
import { LEAST, Pace } from '../scene/pace'
import type { Quality } from '../scene/stage'
import type { Shot } from '../story/types'
import { clamp, doing, drift, hash, mix, PALM, smooth } from './body'
import { PEOPLE, type Glow } from './cast'
import { Direction, near, round, type Role } from './direct'
import { needsOf, placeOf, type Site } from './places'
import { propOf } from './props'
import type { Beat, Play } from './script'
import { CONE, FLAME, HALO, LAMPS, rgb, SPRITES, STEAM, type Burning, type Rgb } from './shade'
import { View, type Puppet } from './view'

const { abs, atan, atan2, cos, hypot, max, min, PI, sin, tan } = Math
/** Half of the picture is this high, a metre away from the eye. Upright phones see more of the floor and the sky instead of less of the room. */
const OPEN = tan(.31), WIDEST = .72
/** Where the camera is: the spot it looks at and how high, how far away it stands, how high, and on which side. */
interface Pose { x: number; y: number; high: number; far: number; up: number; from: number }
/** On a phone a face in a long view is a few dots wide. There the lens closes in on whoever speaks until his face has about so many, and never fewer than `LEAST_FACE`. */
const FACE = 48, LEAST_FACE = 32
/** It is on its way so many seconds before he begins, if he can be seen already. */
const AHEAD = .4
/** Pulls a value to its goal without a jerk at the start: `speed` remembers how fast it is on its way. */
const pull = (speed: number[], k: number, value: number, goal: number, rate: number, dt: number) => { const a = value - goal, b = speed[k] + rate * a, e = Math.exp(-rate * dt); speed[k] = e ? (speed[k] - rate * b * dt) * e : 0; return e ? goal + (a + b * dt) * e : goal }
/** Whom the lens looks at for which beat. `close`, on a phone, is how it stands for his face: how much it sees, and where in the picture his eyes are. */
interface Sight { k: number; who: Role | null; close: { tall: number; side: number; high: number } | null }
const NOBODY: Sight = { k: -1, who: null, close: null }
/** Seconds the dark of a gentle cut lasts. */
const DIP = .3
/** Halos and flames that are left for beams and lamps of the place. */
const ROOM = SPRITES - 2
interface Lit { lamp: Burning; score: number; id: number }

export class Stage {
  readonly view: View; readonly site: Site; readonly direction: Direction
  private readonly puppets = new Map<Role, Puppet>(); private readonly gate: Puppet | null = null
  private shot = -1; private now = 0; private level = .5; private goal = .5; private veil = 1; private dip = 0; private shown = 0
  private pose: Pose = { x: 0, y: 0, high: 1.2, far: 6, up: 1.8, from: -PI / 2 }; private start: Pose = this.pose; private end: Pose = this.pose; private along = 0; private pan = 0
  /** How many seconds the camera has for its way in this picture. */
  private travel = 1
  private aspect = 16 / 9; private size: [number, number] = [0, 0]; private readonly pace = new Pace()
  /** Half of the picture is this high, a metre away: as the pictures are composed, and just now. On a phone, whose picture is `dots` wide, the lens comes closer to whoever speaks. */
  private open = OPEN; private tall = OPEN; private dots = 0
  /** Whom it looks at, the beat it cannot glide to, and how much higher than the pose the camera looks for it. */
  private sight = NOBODY; private waits = -1; private rapt = 0; private lift = 0; private readonly speed = [0, 0, 0]
  /** Where the lens was to stand a moment ago, and for whom. */
  private aimed: { sight: Sight; at: readonly [pan: number, tall: number, lift: number] } = { sight: NOBODY, at: [0, OPEN, 0] }
  /** Who matters most in this picture, and where the light for his face is: his eyes, his size, how bright, and from which side. */
  private star: Role | null = null; private face: { x: number; y: number; z: number; size: number; power: number; side: number } | null = null
  /** How far an upright picture looks to the side while nobody in it speaks. */
  private rest = 0
  /** By how much the camera has stepped aside, in this picture and in the one it comes from. */
  private turned = 0; private before = 0
  /** What something happens to in this picture, besides people: a lamp that is lit, an egg that nods. */
  private marks: readonly Role[] = []
  /** Letters for whoever has nothing else to work on. */
  private readonly letters = new Map<Role, Puppet>()
  /** How brightly each lamp shines just now, so that none of them jumps when another one is closer. */
  private readonly burning = new Map<number, number>()
  /** The share of the picture at its foot that the words cover. */
  foot = .22
  /** `target` is a canvas, or an engine for whoever has no canvas. */
  constructor(target: HTMLCanvasElement | AbstractEngine, readonly play: Play, readonly options: { quality: Quality; calm?: boolean }) {
    const { scene } = play, needs = needsOf(scene), site = this.site = placeOf(scene.place, needs), view = this.view = new View(target, options.quality, site.hours)
    try {
      for (const { name, shape, look } of site.sets) view.scenery(name, shape, look)
      view.panes(site.panes)
      const direction = this.direction = new Direction(scene, site); direction.still = !!options.calm
      for (const role of direction.roles) { const { actor: { figure, race }, seed } = role; this.puppets.set(role, view.puppet(role.figure, `${figure}.${race ?? ''}.${SAME.has(figure) ? 0 : seed}`, role.figure.colors ?? PEOPLE[race ?? 'human'], seed)) }
      for (const role of direction.roles) if (role.figure.reads && scene.shots.some(s => s.acts?.some(a => a.who === role.id && a.does === 'work'))) this.letters.set(role, view.puppet(propOf('paper')!, 'paper..0', PEOPLE.human, 1))
      if (site.gate) { const figure = propOf('gate')!; this.gate = view.puppet(figure, 'gate..0', PEOPLE.human, 3) }
      view.air()
    } catch (error) { view.dispose(); throw error }
    this.tick(0, 0)
  }
  /** Whether the picture can be seen: everything has reached the graphics card. */
  get ready() { return this.shown > 2 }
  /** In pixels of the page, and how many of the screen's go into one of them. */
  resize(width: number, height: number, dpr: number) {
    const { view: { engine, quality }, pace: { down } } = this, sharp = min(dpr, quality > 2 ? 2 : quality > 1 ? 1.6 : quality ? 1.25 : 1) * [1, .8, .64, .5][min(LEAST, down)], w = max(2, Math.round(width * sharp)), h = max(2, Math.round(height * sharp))
    if (!width || !height || this.size[0] === w && this.size[1] === h) return
    this.size = [w, h]; engine.setSize(w, h)
    const { aspect, dots } = this
    this.aspect = width / height; this.open = this.aspect > 1.25 ? OPEN : min(WIDEST, .56 / this.aspect); this.dots = min(width, height) < 560 ? width : 0
    if (abs(aspect - this.aspect) > .01 || dots !== this.dots) { this.tall = this.open; this.sight = NOBODY; if (this.shot >= 0) { this.end = this.compose(this.play.scene.shots[this.shot]); if (this.options.calm) this.pose = { ...this.end } } }
  }

  // ---- the course of things -----------------------------------------------------------------------------------
  /** Goes on: by `gone` seconds of the scene, which are more in the fast lane and none while it waits, and by `real` seconds of the clock on the wall. */
  tick(gone: number, real: number) {
    const { play, direction, options: { calm } } = this, { beat } = play, k = beat ? beat.shot : play.scene.shots.length - 1
    while (this.shot < k) this.begin(this.shot + 1)
    // Small steps, so that nobody in the fast lane walks through a table.
    for (let left = gone; left > 1e-5;) { const h = min(left, .05); direction.tick(h, play.spoken ? beat : null); left -= h }
    this.now += gone + (gone ? 0 : real * .5)
    this.level = near(this.level, this.goal, 1.7, gone)
    // ---- the camera: slowly from one pose to the next, always there when the shot is over
    const { course } = play
    this.along = min(1, this.along + gone / this.travel)
    const t = calm ? 1 : this.along, u = mix(t, smooth(t), .75), goal = lerp(this.start, this.end, u), rate = calm ? 1e6 : 5
    this.pose.high -= this.lift
    for (const key of KEYS) this.pose[key] = near(this.pose[key], goal[key], rate, max(gone, 1e-9))
    this.pose.high += this.lift
    this.follow(gone)
    // ---- the darkness at the beginning, at the end, and in a gentle cut
    if (this.view.ready) this.shown++
    const last = course.seconds - play.time, closing = play.over ? 1 : smooth(1 - last / .7)
    this.veil = this.shown > 2 ? max(0, this.veil - real / .8) : 1; this.dip = max(0, this.dip - real / DIP)
    this.view.light(this.level, max(smooth(this.veil), closing, this.dip * .75)); this.view.lights.air.z = mix(this.site.least, 1, this.level)
  }
  private begin(k: number) {
    const { scene, course } = this.play, shot = scene.shots[k], cut = !!shot.cut || !k, { at, till } = course.shots[k], calm = this.options.calm
    this.shot = k; this.direction.begin(k, till - at); this.goal = shot.light ?? this.goal; if (cut) this.level = this.goal
    this.marks = (shot.acts ?? []).flatMap(({ who, does, to }) => { const r = this.direction.by.get(who); return !r || does === 'enter' || does === 'leave' ? [] : r.alive ? does === 'light' ? this.direction.lamp(r, to) ?? [] : [] : r.flies || r.actor.figure === 'door' || r.actor.figure === 'gate' ? [] : r })
    // As long as nothing is cut the camera stays on the side it has stepped to.
    this.before = cut ? 0 : this.turned
    const end = this.compose(shot)
    // After a cut the camera is nearly there already, and comes a little closer.
    this.start = cut ? { ...end, far: end.far * 1.07 + .06, from: end.from + (k % 2 ? .045 : -.045), high: end.high + .02 } : { ...this.pose, from: end.from + round(this.pose.from - end.from) }
    // The last picture stands for a moment before it gets dark.
    this.end = end; this.along = 0; this.travel = max(.1, till - at - (k === scene.shots.length - 1 ? min(1.4, (till - at) * .3) : 0))
    // Nobody speaks before he can be seen: then the camera has to hurry a little.
    if (!cut) for (const { from, words } of course.beats) if (words && from >= at - .01 && from < till) { const who = this.direction.voice(words.who); if (!who || this.shows(this.pose, who)) continue; this.travel = clamp(from - at + .5, 1.1, this.travel); break }
    if (cut) { this.pose = { ...calm ? end : this.start }; this.pan = this.rest; this.lift = this.rapt = 0; this.tall = this.open; this.sight = NOBODY; this.face = null; this.speed.fill(0); this.follow(1e9) }
    if (calm && k) this.dip = 1
  }
  /** Turns the few numbers of a shot into a picture: how high the camera has to look for everybody to have his head in it, and nobody behind the words. */
  private compose(shot: Shot): Pose {
    const { direction } = this, a = shot.from * PI / 180, talk = new Set(shot.lines.map(l => direction.voice(l.who)).filter(r => !!r)), ends = new Map((shot.acts ?? []).flatMap(q => { const r = direction.by.get(q.who); return q.to && r?.alive !== false ? [[q.who, q.does === 'leave' && r ? [mix(r.x, q.to[0], .22), mix(r.y, q.to[1], .22)] as const : q.to] as const] : [] }))
    const spots = direction.roles.map((role): Seen => { const [x, y] = ends.get(role.id) ?? headOf(role); return { role, x, y, talks: talk.has(role), acts: !!shot.acts?.some(q => q.who === role.id), top: this.crown(role) } }).filter(s => s.role.here || shot.acts?.some(q => q.who === s.role.id && q.does === 'enter'))
    // Whoever works at the foot of a lamp looks at something there, and so do we.
    for (const s of [...spots]) if (shot.acts?.some(q => q.who === s.role.id && q.does === 'work')) { const lamp = spots.find(q => q.role.actor.figure === 'lampstand' && hypot(q.x - s.x, q.y - s.y) < 1.7); if (lamp) spots.push({ ...lamp, foot: true }) }
    let best: Pose = { x: shot.at[0], y: shot.at[1], high: 1.25, far: shot.far, up: shot.up, from: a }, cost = Infinity
    // The camera stands where the scene wants it. It only steps back or aside if somebody would be cut off or hidden there, and it goes down on its knees for a mountain.
    const ups = shot.up > 1.1 && shot.far < 11 && spots.some(({ role }) => role.alive && role.figure.eyes > GIANT) ? [shot.up, .9] : [shot.up]
    for (const up of ups) for (const aside of ASIDE) for (const back of BACK) {
      const pose: Pose = { ...best, far: shot.far * back, from: a + aside, high: 1.25, up }, extra = (back - 1) * .62 + abs(aside - this.before) * 1.5 + (up < shot.up ? .16 : 0)
      if (extra >= cost) continue
      const [high, sum, star] = this.height(pose, spots, !shot.lines.length)
      if (sum + extra < cost) { cost = sum + extra; best = { ...pose, high }; this.star = star }
    }
    this.turned = best.from - a; this.rest = this.open > OPEN ? this.aside(best, spots) : 0
    return best
  }
  /** An upright picture cuts through whatever stands at its sides. While nobody speaks it may look a little to the left or right, so that a face is either in it or not. */
  private aside(pose: Pose, spots: readonly Seen[]): number {
    const eye = this.inside(pose), gx = pose.x - eye[0], gy = pose.y - eye[1], dist = hypot(gx, gy) || .1, half = atan(this.open * clamp(pose.far / max(.5, dist), 1, 1.3) * this.aspect)
    const all = spots.filter(s => !s.foot).flatMap(({ role, x, y, acts }) => {
      const { alive, figure, size, actor } = role, giant = alive && figure.eyes > GIANT, gate = actor.figure === 'gate', mark = this.marks.includes(role) || pose.far > 11 && actor.figure === 'lampstand', dx = x - eye[0], dy = y - eye[1], ahead = (dx * gx + dy * gy) / dist, far = hypot(dx, dy) || .1
      if (ahead < .5 || !alive && !gate && !mark) return []
      const at = atan2((dx * gy - dy * gx) / dist, ahead), own = atan((gate ? 3 : giant ? 1.9 : alive ? .24 : BULK[actor.figure] ?? .15) * size / far)
      return [{ at, own, acts, worth: gate ? 1.4 : giant && !acts ? .5 : alive ? 1 : .6, cut: gate ? 1.2 : alive ? 2 : .6 }]
    })
    const seen = (q: typeof all[number], way: number) => clamp((.97 * half + q.own - abs(q.at - way * half)) / (2 * q.own))
    let best = 0, least = Infinity
    for (let u = 0; u < .65; u += .05) for (const way of u ? [u, -u] : [0]) {
      let sum = .5 * u + .8 * u * u
      // Whoever does something has to be seen. Others are not to be lost, but nobody turns round for those who were never in it.
      for (const q of all) { const now = seen(q, way); sum += q.worth * (q.acts ? 1 - now : max(0, seen(q, 0) - now)) + q.cut * now * (1 - now) }
      if (sum < least - .02) { least = sum; best = way }
    }
    return tan(best * half)
  }
  /** Where a spot is in the picture the camera has from there, from -1 at the left and at the foot to 1, how far ahead it is, and what part of the picture's width a metre is there. `turn` is how much the camera looks to the side. */
  private framed(pose: Pose, x: number, y: number, high: number, turn = 0): [u: number, v: number, ahead: number, metre: number] {
    const eye = this.inside(pose), gx = pose.x - eye[0], gy = pose.y - eye[1], dist = hypot(gx, gy) || .1, ax = gx + gy * turn, ay = gy - gx * turn, long = hypot(ax, ay) || .1, dx = x - eye[0], dy = y - eye[1], d = (dx * ax + dy * ay) / long, side = (dx * ay - dy * ax) / long
    const tall = this.tall * clamp(pose.far / max(.5, dist), 1, 1.3), pitch = atan2(pose.high - eye[2], long), up = high - eye[2], ahead = d * cos(pitch) + up * sin(pitch)
    return [side / (ahead * tall * this.aspect), (up * cos(pitch) - d * sin(pitch)) / (ahead * tall) + this.foot * .92, ahead, .5 / (ahead * tall * this.aspect)]
  }
  /** Whether somebody's face is well inside the picture that the camera has from there. */
  private shows(pose: Pose, { x, y, eyes }: Role): boolean { const [u, v, ahead] = this.framed(pose, x, y, eyes); return ahead > .4 && abs(u) < .9 && v < .95 && v > -1 + 2 * this.foot + .16 }
  /** Where somebody's face is in the picture just now, see `framed`. */
  faceAt(role: Role) { const [x, y] = headOf(role); return this.framed(this.pose, x, y, role.eyes, this.pan) }
  /** How high the topmost bit of somebody is, or of something. */
  private crown(role: Role) {
    const { figure, size, eyes, alive } = role, top = this.puppets.get(role)?.top ?? figure.eyes * 1.2
    return role.actor.figure === 'gate' ? role.high + 6.6 * size : figure.wall !== undefined || figure.hung !== undefined || role.actor.figure === 'clock' ? eyes + .34 * size : alive ? eyes + min(figure.eyes > GIANT ? 1.5 : .62, top - figure.eyes) * size : role.high + min(top, 2.6) * size
  }
  /** The height to look at that shows most of what matters, what is wrong with the picture nevertheless, and who matters most in it. A quiet picture has all of the screen, the others leave room for the words. */
  private height({ x, y, far, up, from }: Pose, spots: readonly Seen[], quiet: boolean): [high: number, cost: number, star: Role | null] {
    const eye = this.inside({ x, y, high: 1, far, up, from }), dist = hypot(eye[0] - x, eye[1] - y) || .1, tall = this.open * clamp(far / max(.5, dist), 1, 1.3), wide = tall * this.aspect, cx = (x - eye[0]) / dist, cy = (y - eye[1]) / dist, middle = this.foot * .92, floor = -1 + 2 * middle * (quiet ? .6 : 1), heart = quiet ? .12 : mix(this.heart, min(this.heart, middle + .13 * (1 - middle)), clamp((dist * tall - 1.7) / 1.3))
    const points: { low: number; mid: number; top: number; d: number; w: number; talks: boolean; must: boolean; chin: number; whole: boolean }[] = [], heads: { s: Seen; d: number; side: number; w: number }[] = [], things: { d: number; side: number; high: number; r: number; clock: boolean }[] = []
    let first: { mid: number; d: number; w: number } | null = null, star: Role | null = null, most = 0, fixed = 0
    for (const s of spots) {
      const { role, talks, acts, foot } = s, { figure, alive, size } = role, dx = s.x - eye[0], dy = s.y - eye[1], d = dx * cx + dy * cy, side = dx * cy - dy * cx, gate = role.actor.figure === 'gate', giant = figure.eyes > GIANT && alive
      if (d < .5) continue
      const out = abs(side) / (d * wide)
      // A long view of the gate has all of its lamps in it, on an upright screen as well.
      if (far > 11 && role.actor.figure === 'lampstand') fixed += .32 * clamp((out - .93) / .12)
      if (talks && !giant) fixed += 5 * max(0, out - .84) ** 2
      // On a phone the lens turns to people outside the composed picture, and there nothing may hang before their faces either.
      const inside = out <= (talks || giant ? 1.3 : 1.02)
      if (!inside && !(this.dots && out < 2.6)) continue
      const near_ = hypot(s.x - x, s.y - y), mid = gate ? role.high + 3.2 * size : role.eyes, w = gate ? 1.1 * clamp(max(dist - 11, size < 1 ? d / size - 14 : 0) / 3, .15) : foot ? 2.2 : giant && !talks && !acts ? .4 : (talks ? 3 : 0) + (acts ? 1.6 : 0) + (alive ? .5 : 0) + max(0, 1 - near_ / max(.6, dist * .16)) * (dist < 4 || alive ? 2.6 : 1)
      if (alive && !foot) heads.push({ s, d, side, w: talks ? 1 : acts ? .3 : 0 })
      const bulk = foot ? undefined : BULK[role.actor.figure]
      if (bulk) things.push({ d, side, high: role.eyes, r: bulk * size, clock: role.actor.figure === 'clock' })
      if (alive && inside && w > most) { most = w; star = role }
      if (w < .3 || !inside) continue
      const p = foot ? { low: 0, mid: .3, top: .55 } : { low: max(role.high, mid - (giant ? 1.6 : alive ? .55 : .3)), mid, top: s.top }
      points.push({ ...p, d, w, talks: talks && alive, must: alive && (talks || acts), chin: giant ? out < .9 ? mid - BEARD * size : -9 : 9, whole: giant && this.open > OPEN && out < .75 })
      if (!first || w > first.w) first = { mid: p.mid, d, w }
    }
    if (!first) return [1.25, .5, null]
    // Nobody may stand in front of the one who speaks.
    for (const a of heads) if (a.w) for (const b of heads) if (b !== a && b.d < a.d - .15) {
      const ha = a.s.role.eyes, room = (.1 * min(1.4, a.s.role.figure.eyes) * a.s.role.size) / a.d + min(1.2, b.s.role.figure.r * b.s.role.size * .82) / b.d, over = clamp((room - abs(a.side / a.d - b.side / b.d)) / (room * .7)), hides = clamp(((b.s.top - eye[2]) / b.d - (ha - .16 - eye[2]) / a.d) / .08)
      fixed += 1.5 * a.w * over * hides
    }
    // No lamp and no clock hangs before a face either.
    for (const { s: { role }, d, side, w } of heads) if (w || role.figure.eyes < GIANT) for (const q of things) if (q.d < d - .1) {
      const own = .11 * min(1.5, role.figure.eyes) * role.size / d, room = own + q.r / q.d, over = clamp((room - abs(side / d - q.side / q.d)) / own), up = clamp((room - abs((role.eyes - eye[2]) / d - (q.high - eye[2]) / q.d)) / own)
      fixed += (w ? 1.2 * w : .3) * over * up
    }
    // And a clock right behind a head looks like a hat, just as somebody taller does.
    for (const { s: { role }, d, side, w } of heads) if (role.figure.eyes < GIANT) {
      const top = (role.eyes + .16 * role.size - eye[2]) / d
      for (const q of things) if (q.clock && q.d > d + .3) { const room = .15 * role.size / d + q.r / q.d; fixed += .5 * clamp(1.5 * (1 - hypot(side / d - q.side / q.d, top - (q.high - eye[2]) / q.d) / room)) }
      if (w) for (const b of heads) if (b.d > d + .3 && b.s.role.figure.eyes < GIANT) { const { eyes, size } = b.s.role, room = .15 * role.size / d + .15 * size / b.d, low = (eyes - .1 * size - eye[2]) / b.d, high = (b.s.top - eye[2]) / b.d; fixed += .5 * clamp(1.5 * (1 - hypot(side / d - b.side / b.d, max(0, low - top, top - high)) / room)) }
    }
    const busy = quiet ? points.filter(p => p.must) : [], lead = busy.length ? busy : [first]
    let best = 1.2, cost = Infinity, need = 0
    for (let high = -.4; high < 7.5; high += .05) {
      const pitch = atan2(high - eye[2], dist), c = cos(pitch), s = sin(pitch), rise = (h: number, d: number) => { const a = d * c + (h - eye[2]) * s, b = (h - eye[2]) * c - d * s; return a > .05 ? b / (a * tall) + middle : 9 }
      let sum = pitch * pitch * .35, must = 0
      for (const p of lead) sum += (rise(p.mid, p.d) - heart) ** 2 * .5 * p.w
      for (const p of points) {
        const eyes = rise(p.mid, p.d)
        const bad = p.w * ((p.chin < 9 && !p.must ? 0 : max(0, rise(p.top, p.d) - .92) ** 2 * 9) + max(0, floor + (p.talks ? .34 : .1) - eyes) ** 2 * 9 + max(0, floor - rise(p.low, p.d)) ** 2 * 2)
        sum += bad; if (p.must) must += bad
        // A beard that hangs into the picture from above is worse than no face at all. An upright picture has room for the face.
        if (abs(p.chin) < 9) { const hangs = 4 * max(0, min(eyes - .74, 1.04 - rise(p.chin, p.d))) + (p.whole ? .5 * clamp((eyes - .74) / .1) : 0); sum += hangs; must += hangs }
      }
      if (sum < cost) { cost = sum; best = high; need = must }
    }
    return [best, need + fixed, star]
  }
  /** How high in the picture the eyes belong when somebody is near; from far away he stands lower, with his feet on less of the floor. An upright one has more room below them than anybody needs, so they stand lower there, with more sky. */
  private get heart() { const middle = this.foot * .92; return middle + mix(.3, .08, clamp((this.open - OPEN) / (WIDEST - OPEN))) * (1 - middle) }
  /** Keeps whoever speaks inside a narrow picture. On a phone it comes closer to him as well: it glides over if he can be seen already, and cuts to him if not. */
  private follow(dt: number) {
    const { play, pose, aspect, open, speed, options: { calm } } = this, eye = this.inside(pose), dx = pose.x - eye[0], dy = pose.y - eye[1], d = hypot(dx, dy) || 1, wider = clamp(pose.far / max(.5, d), 1, 1.3), base = pose.high - this.lift
    const seen = (who: Role | null) => { const [x, y] = who ? headOf(who) : eye, px = x - eye[0], py = y - eye[1]; return { ahead: (px * dx + py * dy) / d, side: (px * dy - py * dx) / d, pitch: who ? atan2(who.eyes - eye[2], hypot(px, py)) : 0 } }
    const aim = ({ who, close }: Sight): [pan: number, tall: number, lift: number] => {
      const { ahead, side, pitch } = seen(who)
      if (!who?.here || ahead < .4) return [this.rest, open, 0]
      if (!close) { const half = ahead * open * aspect, room = half - min(half * .45, who.figure.r * who.size * 1.5 + .12); return [(side - clamp(side, -room, room)) / ahead, open, 0] }
      // The face keeps its place in the picture, wherever he goes.
      const pan = tan(clamp(atan2(side, ahead) - close.side, -1.2, 1.2))
      return [pan, close.tall / wider, eye[2] + d * hypot(1, pan) * tan(pitch - close.high) - base]
    }
    const { beats } = play.course, next = beats[play.k + 1], early = !!this.dots && !calm && !!next?.words && next.shot === this.shot && next.from - play.time < AHEAD, k = early ? play.k + 1 : play.k
    let jump = calm || dt > 1e3
    // What happens is seen first: a mountain that turns round, a lamp that lights up by itself. Whoever speaks in the meantime is heard already.
    if (this.dots && this.direction.roles.some(({ here, figure, queue: [q], turn }) => here && figure.r > 3 && q?.does === 'turn' && abs(round((q.turn ?? turn) - turn)) > .25)) { this.sight = NOBODY; this.rapt = this.now + .6; this.travel = min(this.travel, .7) }
    if (this.dots && !this.sight.who && this.marks.some(r => { if (r.queue[0]?.does !== 'light' && r.goal < r.lit + .4) return false; const [u, v, ahead] = this.faceAt(r); return ahead > .4 && abs(u) < .92 && v < .95 })) this.rapt = this.now + .6
    if (k < beats.length && k > this.sight.k && !(early && this.waits === k) && this.now >= this.rapt) {
      const who = this.direction.voice(beats[k].words?.who), { ahead, side, pitch } = seen(who), axis = atan(this.pan), look = atan2(pose.high - eye[2], d * hypot(1, this.pan))
      const sight: Sight = { k, who, close: this.dots && who?.here && ahead > .4 ? this.closer(who, beats[k], { tall: this.tall * wider, side: atan2(side, ahead) - axis, high: pitch - look }, axis, look) : null }, [pan, tall] = aim(sight), now = who ? this.faceAt(who) : [0, 0, 1], size = max(tall, this.tall) / min(tall, this.tall)
      const cut = !jump && !!this.dots && !!who?.here && (now[2] < .4 || abs(now[0]) > .97 || now[1] > .97 || size > 1.9)
      if (calm && k && (size > 1.1 || abs(pan - this.pan) > .1 * this.tall)) this.dip = 1
      if (cut && early) this.waits = k
      else { this.sight = sight; jump ||= cut }
    }
    const at = aim(this.sight), [pan, tall, lift] = at, rate = this.dots ? 5.2 : 4, step = jump ? 1e9 : dt
    // It goes with whoever walks, instead of always being a step behind.
    if (this.sight.close && this.aimed.sight === this.sight) { const was = this.aimed.at; this.pan += pan - was[0]; this.tall += tall - was[1]; this.lift += lift - was[2] }
    this.aimed = { sight: this.sight, at }
    this.pan = pull(speed, 0, this.pan, pan, rate, step); this.tall = pull(speed, 1, this.tall, tall, rate, step); this.lift = pull(speed, 2, this.lift, lift, rate, step)
    pose.high = base + this.lift
  }
  /** How the lens has to stand for the face of whoever speaks: it tries sizes and places, and takes the best picture. Whoever talks with him stays in it if there is room, and nobody's head is cut in two. As it stands `now`, if that is nearly as good, so that it does not nudge about from line to line; nothing, if the picture is good as it was composed. */
  private closer(who: Role, { shot, from, till }: Beat, now: NonNullable<Sight['close']>, axisNow: number, pitchNow: number): Sight['close'] {
    // As long as nothing is cut the camera is on its way. What counts is where it will be in the middle of the line.
    const { direction, marks, open, aspect, dots, foot, heart, play, options: { calm } } = this, { cut } = play.scene.shots[shot], t = cut || !shot || calm ? 1 : min(1, this.along + max(0, mix(from, till, .5) - play.time) / this.travel), end = lerp(this.start, this.end, mix(t, smooth(t), .75)), eye = this.inside(end), gx = end.x - eye[0], gy = end.y - eye[1], dist = hypot(gx, gy) || .1, widest = open * clamp(end.far / max(.5, dist), 1, 1.3), middle = foot * .92, floor = -1 + 2 * middle
    // A picture that has only just been found is not given up for a single word.
    const stay = this.sight.who ? clamp(2.2 / (till - from), .6, 2.6) : 0
    const talks = new Set(this.play.scene.shots[shot].lines.map(l => direction.voice(l.who)))
    // Whoever walks takes the picture along, or walks out of it. What counts is where the others are beside him, now and towards the end of the line.
    const later = .7 * (till - from), spot = (r: Role, t: number) => { const [x, y] = t && r.goes ? direction.soon(r, t) : headOf(r), dx = x - eye[0], dy = y - eye[1], ahead = (dx * gx + dy * gy) / dist; return { x, y, ahead, far: hypot(dx, dy) || .1, turn: atan2((dx * gy - dy * gx) / dist, ahead) } }
    const own = spot(who, 0), eyes = who.eyes - eye[2]
    const heads = direction.roles.filter(r => r.here && (r.alive || marks.includes(r))).flatMap(r => (r !== who && (r.goes || who.goes) ? [0, later] : [0]).map((t, _, { length }) => { const giant = r.figure.eyes > GIANT, bulk = r.alive ? .22 : BULK[r.actor.figure] ?? .15, { x, y, ahead, far, turn } = spot(r, t), him = spot(who, t), rise = t ? atan2(eyes, own.far) - atan2(eyes, him.far) : 0, up = (h: number) => atan2(h - eye[2], far) + rise; return { r, ahead, far, turn: turn + own.turn - him.turn, own: (giant ? 1.9 : r.alive ? .2 : bulk) * r.size / far, eyes: up(r.eyes), top: up(this.crown(r)), brow: up(min(this.crown(r), r.eyes + (giant ? 1.2 : r.alive ? .36 : bulk) * r.size)), chin: up(r.eyes - (giant ? BEARD : bulk) * r.size), giant, talks: talks.has(r), mark: !r.alive, near: clamp(2 - hypot(x - him.x, y - him.y) / 1.6), part: length < 2 ? 1 : t ? .7 : .3 } })).filter(h => h.ahead > .5), me = heads.find(h => h.r === who)
    if (!me) return null
    // What the picture is worth that sees so much of the room and looks there.
    const cost = (tall: number, axis: number, pitch: number, stay: number) => {
      const wide = tall * aspect, face = (me.giant ? 3.6 : .26) * who.size * dots / (2 * wide * me.far)
      let sum = 5 * max(0, 1 - face / FACE) ** 2 + 9 * max(0, 1 - face / LEAST_FACE) + .22 * (1 - tall / widest) + stay * (.08 + .16 * abs(Math.log(tall / now.tall)) + .1 * min(1, abs(axis - axisNow) / atan(wide)))
      // Whoever talks with him is weighed like himself, so that the same picture is right for the answer as well.
      let n = 0, us = 0, m = 0, vs = 0
      for (const h of heads) {
        const at = (angle: number) => tan(clamp(angle - pitch, -1.4, 1.4)) / tall + middle, u = tan(clamp(h.turn - axis, -1.4, 1.4)) / wide, w = h.own / wide, top = at(h.top), chin = at(h.chin)
        if (h === me) { sum += 9 * max(0, abs(u) + 1.4 * w - .96) + 6 * max(0, top - .95) + 9 * max(0, floor + .08 - chin); n++; us += u; m++; vs += at(h.eyes); continue }
        const seen = clamp(((h.talks ? .96 + .6 * w : 1 + w) - abs(u)) / (2 * w)), over = clamp(max((at(h.brow) - .97) / .14, (floor + .08 - chin) / .12)), all = seen * (1 - over)
        // Whoever only listens is a reason to show a little more, not more than that; the lamp that is being lit is a better one. If it is higher up than the speaker it needs room above it.
        const say = h.part * (h.talks ? 1 : h.giant ? 0 : (h.mark ? 1 : .35) * h.near), above = h.talks || h.eyes > me.eyes ? say : 0
        n += say * all; us += say * all * u; m += above * all; vs += above * all * at(h.eyes)
        sum += (h.talks ? .55 * h.part : .5 * say) * (1 - all) + h.part * ((h.talks || h.mark && h.near > .6 ? 2.4 : 1.6) * seen * (1 - seen) + (h.talks || h.giant ? .5 : .7) * seen * over)
      }
      return sum + (aspect > 1 ? .7 : .4) * (us / n - lead) ** 2 + 1.2 * (vs / m - heart) ** 2
    }
    // Whoever walks through the picture sees some of it before him.
    const lead = who.goes ? -.4 * (cos(who.turn) * gy - sin(who.turn) * gx) / dist : 0
    const half = widest * aspect, room = atan(half) - min(atan(half) * .45, (who.figure.r * who.size * 1.5 + .12) / me.far)
    let best: Sight['close'] = null, least = cost(widest, me.turn - clamp(me.turn, -room, room), atan2(end.high - eye[2], dist), stay) - .1
    if (stay) { const sum = cost(now.tall, axisNow, pitchNow, 0) - .06; if (sum < least) { least = sum; best = now } }
    for (const part of [1, .88, .77, .68, .6, .52, .45, .39, .34, .29, .25, .21, .18]) {
      const tall = widest * part, reach = atan(tall * aspect)
      for (let u = -.6; u < .61; u += .15) for (const v of [-.1, .1, .25, .4, .55]) {
        const side = u * reach, high = atan((v - middle) * tall), sum = cost(tall, me.turn - side, me.eyes - high, stay)
        if (sum < least) { least = sum; best = { tall, side, high } }
      }
    }
    return best
  }
  /** Where the eye really is: rooms end somewhere. */
  private inside({ x, y, far, up, from }: Pose): [x: number, y: number, high: number] {
    const { room } = this.site, a = x + cos(from) * far, b = y + sin(from) * far
    return room ? [clamp(a, room.left + .35, room.right - .35), clamp(b, room.front + .35, room.back - .35), clamp(up, .12, room.top - .3)] : [a, b, max(.12, up)]
  }

  // ---- the picture ----------------------------------------------------------------------------------------------
  draw() {
    const { view, pose, aspect, tall, options: { calm }, now, foot } = this, eye = this.inside(pose), d = hypot(eye[0] - pose.x, eye[1] - pose.y), breath = calm ? 0 : 1, turn = this.pan
    // A hand that holds a camera is never quite still.
    const sway = breath * .006 * d, ex = eye[0] + sway * drift(now * .21, 5), ey = eye[1] + sway * .6 * drift(now * .17, 9), eh = eye[2] + sway * .6 * drift(now * .19, 13)
    // To the side it turns by as much as the one who speaks needs.
    const dx = pose.x - ex, dy = pose.y - ey, lx = pose.x + dy / (d || 1) * turn * d, ly = pose.y - dx / (d || 1) * turn * d
    // When the mountain turns round, one feels it.
    const shake = calm ? 0 : this.direction.quake * .016, jx = shake * sin(now * 41) * d * .3, jy = shake * sin(now * 53 + 1) * d * .3
    view.look([ex, eh, -ey], [lx + jx, pose.high + jy, -ly])
    // Whoever had to stay inside the room sees a little more of it instead.
    const open = tall * clamp(pose.far / max(.5, d), 1, 1.3), middle = foot * .92 // the same as in `height`
    view.lens(2 * Math.atan(open), aspect, 0, middle)
    view.begin(); this.people([ex, eh, -ey]); view.render()
  }
  /** Tells how long the last picture took; it gets less sharp when that is too long. */
  took(real: number) { return this.pace.frame(real) }
  private people(eye: Vec) {
    const { view, direction, site, level, now } = this, lamps: Lit[] = [], halos: { far: number; draw(): void }[] = []
    const shine = (id: number, x: number, y: number, z: number, reach: number, color: Rgb, power: number, way?: number) => { if (power > .01) { const far = hypot(x - this.pose.x, (y - this.pose.high) * .6, z + this.pose.y); lamps.push({ id, lamp: { x, y, z, reach, color, power, way }, score: power * reach * reach / (6 + far * far) }) } }
    for (const role of direction.roles) {
      const puppet = this.puppets.get(role)!, { d, figure, x, y, high, turn, grow, hand } = role, seen = role.here && grow > .01
      puppet.seen = seen
      if (!seen) continue
      const size = role.size * (hand ? 1 : smooth(grow)), yaw = -turn
      let px = x, py = high, pz = -y, qx = yaw
      if (hand && role.grip > 0) { const p = this.palm(hand), t = smooth(role.grip), [hx, hy, hz] = [p[0], p[1] - this.grip(role) * size, p[2]]; px = mix(px, hx, t); py = mix(py, hy, t) + .22 * sin(t * PI) * (figure.small ? 1 : .3); pz = mix(pz, hz, t); qx = yaw + round(-hand.turn - yaw) * t }
      // A lantern leaves its chain on the hook when somebody takes it. The feet of two lampstands are never quite the same.
      if (role.actor.figure === 'lantern') d.sit = hand ? smooth(role.grip * 4) : 0
      if (role.actor.figure === 'lampstand') d.pitch = (hash(role.seed) - .5) * .7
      puppet.show(d, px, py, pz, qx, size); puppet.mine.z = smooth(role.pale) * .92
      const letter = this.letters.get(role)
      if (letter) { letter.seen = d.read > .4; if (d.read > .4) { const a = this.spot(puppet, PALM[0], [.02, -.075, 0], [px, py, pz], qx, size), b = this.spot(puppet, PALM[1], [.02, -.075, 0], [px, py, pz], qx, size); letter.show(STILL, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + .055 * size, (a[2] + b[2]) / 2, qx, size * smooth(d.read * 2 - .8), .95) } }
      // ---- the dark on the ground
      if (!hand && !role.flies && figure.wall === undefined && figure.hung === undefined && role.actor.figure !== 'gate') view.blot(px, py + .012 + .0004 * role.seed % .004, pz, max(.09, figure.r * size) * (figure.small ? 1.25 : 1.35), (figure.small ? .5 : .62) * (role.alive ? .9 : 1))
      // ---- its light
      const { glow, steam } = figure
      if (glow) this.glow(role, puppet, glow, [px, py, pz], qx, size, eye, shine, halos)
      if (steam && d.now > 0) { const p = this.spot(puppet, steam.bone, steam.at, [px, py, pz], qx, size), s = steam.size * size * 2.4; view.sprite(STEAM, p[0], p[1] + s * 1.5, p[2], s, 1.6, [.62, .66, .74], .2 + .1 * level, role.seed) }
    }
    // ---- what belongs to the place
    const least = mix(site.least, 1.1, level), door = direction.roles.find(r => r.actor.figure === 'door'), open = door ? door.d.work : 0
    site.lamps.forEach(({ at: [x, y, z], color, reach, power, halo, flame, push, by }, k) => {
      const c = rgb(color), on = least * (by === 'gate' ? direction.gate : by === 'door' ? .25 + .75 * open : 1) * this.flicker(k * 7 + 3, .05), far = hypot(x - eye[0], y - eye[1], z - eye[2])
      if (on < .01) return
      shine(1000 + k, x, y, z, reach, c, power * on)
      if (halo || flame) halos.push({ far, draw: () => { if (halo) view.sprite(HALO, x, y, z, halo, 1, c, .42 * on, k, push ?? .02); if (flame) view.sprite(FLAME, x, y + flame * .4, z, flame, 1.7, c, .9 * min(1, on * 1.4), k, push ?? .02) } })
    })
    for (const { at: [x, y, z], wide, tall, color, power } of site.beams) view.sprite(3, x, y - wide * tall, z, wide, tall, rgb(color), power * least, 1)
    if (this.gate && site.gate) { const { at, high, turn, size } = site.gate, { gate } = this; GATE.lit = direction.gate; GATE.now = now; gate.show(GATE, at[0], high, -at[1], -turn * PI / 180, size); if (direction.gate > .01) shine(999, at[0] + cos(turn * PI / 180) * .5, high + 3.1 * size, -at[1] - sin(turn * PI / 180) * .5, 11 * size, rgb(0xffd39a), 1.6 * direction.gate) }
    // ---- eight lamps count: the ones that light most of what is seen. The others fade, none of them goes out at once.
    lamps.sort((a, b) => b.score - a.score)
    const own = this.beside(eye), hung: Burning[] = [], fresh = !this.burning.size, dt = this.lag, chosen = new Set(lamps.slice(0, LAMPS - (own ? 1 : 0)).map(l => l.id))
    for (const { id, lamp } of lamps) {
      const before = this.burning.get(id) ?? 0, goal = chosen.has(id) ? 1 : 0, v = fresh ? goal : goal > before ? min(goal, before + dt * 2.5) : max(goal, before - dt * 4)
      if (v > 0) this.burning.set(id, v); else this.burning.delete(id)
      if (v > .01) hung.push({ ...lamp, power: lamp.power * smooth(v) })
    }
    hung.sort((a, b) => b.power * b.reach - a.power * a.reach); hung.length = min(hung.length, LAMPS - (own ? 1 : 0)); if (own) hung.push(own)
    halos.sort((a, b) => a.far - b.far).slice(0, ROOM).forEach(h => h.draw())
    view.finish(now, hung)
  }
  /** At night a little light beside the camera follows whoever speaks, so that one can read his face. It comes from the side the great light comes from. */
  private beside(eye: Vec): Burning | null {
    const { direction, play, site, level, lag } = this, who = direction.voice(play.beat?.words?.who), role = who?.here ? who : this.star?.here ? this.star : null
    if (!role && !this.face) return null
    if (role) {
      const size = clamp(role.figure.eyes * role.size * .62, .5, 3.4), [x, y, z] = [role.x, role.eyes, -role.y], want = mix(.62, .1, smooth(level * 1.15)) * (who ? 1 : .7), dx = eye[0] - x, dz = eye[2] - z, key = site.hours[0].climate.key, kx = key.at ? key.at[0] - x : key.way![0], kz = key.at ? key.at[2] - z : key.way![2], side = dx * kz - dz * kx < 0 ? -1 : 1
      const f = this.face ??= { x, y, z, size, power: want, side }
      f.x = near(f.x, x, 4, lag); f.y = near(f.y, y, 4, lag); f.z = near(f.z, z, 4, lag); f.size = near(f.size, size, 4, lag); f.side = near(f.side, side, 2, lag); f.power = near(f.power, want, 3, lag)
    } else this.face!.power = near(this.face!.power, 0, 3, lag)
    const { x, y, z, size, power, side } = this.face!, dx = eye[0] - x, dz = eye[2] - z, d = hypot(dx, dz) || 1, far = min(size * 1.5, d * .8 + .1), ax = dx / d, az = dz / d, at = [x + (ax * .8 - az * .55 * side) * far, y + .32 * far, z + (az * .8 + ax * .55 * side) * far]
    if (power < .01) return null
    // Whoever stands nearer to it than the one it is meant for is not to be dazzled.
    let mild = 1
    for (const r of direction.roles) if (r.alive && r.here && r !== role) mild = min(mild, 1.2 * (.55 + hypot(at[0] - r.x, at[1] - r.eyes, at[2] + r.y) ** 2) / (.55 + far * far))
    return { x: at[0], y: at[1], z: at[2], reach: 2.6 * far, color: [1, .9, .78], power: power * max(.2, mild) * (.55 + far * far) / .72 }
  }
  /** Seconds since the last picture, for whatever fades by itself. */
  lag = 1 / 60
  private flicker(seed: number, much: number) { return 1 + much * (drift(this.now * 3.1, seed) + .6 * drift(this.now * 7.3, seed + 40)) }
  /** A spot of a body in the space of the picture. */
  private spot(puppet: Puppet, bone: number, at: Vec, [x, y, z]: Vec, yaw: number, size: number): Vec { const s = puppet.body.spot(bone, at), c = cos(yaw), q = sin(yaw); return [x + (c * s[0] - q * s[2]) * size, y + s[1] * size, z + (c * s[2] + q * s[0]) * size] }
  private palm(role: Role): Vec { const { figure: { bones, back, left }, size } = role, own = bones > PALM[1], [bone, at]: [number, Vec] = back ? [back.bone, back.at] : own ? [PALM[left ? 1 : 0], [.012, -.07, 0]] : [0, [.3, .6, 0]]; return this.spot(this.puppets.get(role)!, bone, at, [role.x, role.high, -role.y], -role.turn, size) }
  /** How high above its own foot a thing is held. */
  private grip({ actor: { figure } }: Role) { return figure === 'lantern' ? 2.46 : figure === 'toolbox' ? .26 : figure === 'kettle' ? .23 : figure === 'coat' ? 1.7 : .03 }
  private glow(role: Role, puppet: Puppet, glow: Glow, at: Vec, yaw: number, size: number, eye: Vec, shine: (id: number, x: number, y: number, z: number, reach: number, color: Rgb, power: number, way?: number) => void, halos: { far: number; draw(): void }[]) {
    const { view } = this, { d, seed, actor: { figure } } = role, on = d.lit * this.flicker(seed * 13, figure === 'gate' || figure === 'console' || role.flies ? .015 : .07) * smooth(role.grow)
    if (on < .01) return
    const p = this.spot(puppet, glow.bone, glow.at, at, yaw, size), c = rgb(glow.color), far = hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]), way = glow.ahead ? yaw + d.yaw : 0
    const ax = cos(way), az = sin(way), angle = atan2(az, ax) || 1e-3, facing = glow.ahead ? (ax * (eye[0] - p[0]) + az * (eye[2] - p[2])) / (hypot(eye[0] - p[0], eye[2] - p[2]) || 1) : 1, seen = glow.ahead ? mix(.3, 1, smooth((facing + .35) / .9)) : 1
    shine(role.seed, p[0] + ax * (glow.ahead ? .16 : 0), p[1], p[2] + az * (glow.ahead ? .16 : 0), glow.reach * Math.sqrt(size), c, glow.power * on, glow.ahead ? angle : undefined)
    halos.push({ far, draw: () => {
      if (glow.halo && (glow.bone === PROP || role.hand)) view.carry(p, glow.halo * size, c, .5 * on * seen, !!role.hand)
      if (glow.halo) view.sprite(HALO, p[0], p[1], p[2], glow.halo * size, 1, c, .5 * on * seen, seed, .02)
      if (glow.flame) view.sprite(FLAME, p[0], p[1] + glow.flame * .4 * size, p[2], glow.flame * size, 1.7, c, min(1, on) * (seen > .5 ? 1 : seen), seed, glow.push ?? 0)
      if (glow.ahead) view.sprite(CONE, p[0] + ax * .12, p[1], p[2] + az * .12, 2.5 * size, 7.5 * size, PALE, .115 * on, angle, -.075)
    } })
  }
  dispose() { for (const puppet of this.puppets.values()) puppet.dispose(); this.gate?.dispose(); this.view.dispose() }
}

/** Things that all look the same; whatever else there is differs from piece to piece. */
const SAME = new Set<string>(['cendeng', 'xiaohui', 'xianzhao', 'lingqi', 'shanya', 'laoshan', 'muhou', 'recruit', 'logbook', 'desk', 'chair', 'stool', 'table', 'lamp', 'lampstand', 'lantern', 'candle', 'stove', 'kettle', 'plate', 'bread', 'egg', 'cradle', 'iou', 'ledger', 'manual', 'toolbox', 'wrench', 'console', 'recorder', 'tape', 'bell', 'clock', 'locker', 'coat', 'barrel', 'ladder', 'gate', 'shuttle', 'ship', 'window', 'door', 'seal'])
const KEYS = ['x', 'y', 'high', 'far', 'up', 'from'] as const
/** Half the width of things that can hang in front of a face. */
const BULK: Readonly<Record<string, number>> = { lantern: .17, lampstand: .34, clock: .27, lamp: .16 }
/** Whose eyes are higher than this is a mountain, and so far below them its beard ends. */
const GIANT = 3, BEARD = 2.8
/** Where somebody's head is on the floor plan. That of a mountain is a good step before its middle. */
const headOf = ({ x, y, turn, size, figure }: Role): readonly [x: number, y: number] => figure.eyes > GIANT ? [x + cos(turn) * 1.6 * size, y + sin(turn) * 1.6 * size] : [x, y]
/** By how much the camera may step aside, and by how much further away it may stand than a scene says. */
const ASIDE = [0, .13, -.13, .2, -.2, .3, -.3, .4, -.4], BACK = [1, 1.1, 1.22, 1.36, 1.52, 1.7]
/** Somebody or something a picture has to show, where he will be at its end. */
interface Seen { role: Role; x: number; y: number; talks: boolean; acts: boolean; top: number; foot?: true }
/** Dust and mist in the light of a lamp are paler than the lamp. */
const PALE = rgb(0xffe9cc)
const STILL = doing(1)
const lerp = (a: Pose, b: Pose, t: number): Pose => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), high: mix(a.high, b.high, t), far: mix(a.far, b.far, t), up: mix(a.up, b.up, t), from: a.from + (b.from - a.from) * t })
/** What the gate far away outside a window does: it burns, or it does not. */
const GATE = doing(3)
