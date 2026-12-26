// What stands at the wonders of the maps, and how it moves: a lever is thrown over and drawn back notch by notch, a bell swings out, a
// golem climbs out of the forge, logs are rolled back onto their rack while the slide gets ready again. The rules only know places,
// states and seconds; everything one sees of them is made here.
import { BEAMS, RESCUE_TIME, WINDS } from '../../hero-towers/wonderPlay'
import type { Spot, WonderWorks } from '../../hero-towers/wonderWorks'
import type { PropDef } from '../../hero-towers/wonders'
import { type ClipName, type Quat, times, turn } from '../art/moves'
import { Actor } from '../scene/actor'
import { turned } from '../scene/cast'
import { between, ink, type Paint } from '../scene/fx'
import { POOL } from '../scene/marks'
import { BUBBLE, CHIP, DROP, DUST, EMBER, FIRE, GLOW, HOOP, NOTE, RUNE, SMOKE, SPARK, STAR, WISP } from '../scene/motes'
import { BURNING, CHAIN, LIGHTLINE, ROPE, WATER } from '../scene/strands'
import { breathe } from './breath'
import { Bodies, type Coat, hue, type Kit, lay, plate, Stock, tame } from './wondersKit'
import { froth } from './wondersRoad'
import { around, clamp, cos, ease, hypot, max, min, random, sin, some, springy, toward, type World, yawOf } from './world'

const { PI, floor, exp, abs, atan2 } = Math, TAU = PI * 2
export type V3 = [number, number, number]
const mix = (a: number, b: number, k: number) => a + (b - a) * k
/** Goes towards an angle the short way round, no faster than `by`. */
export const turnTo = (a: number, to: number, by: number) => a + clamp(around(a, to), -by, by)

/** A part of a piece, or the whole of it: how far it is off its place and how it is turned there, in its own axes and size. */
class Limb {
  x = 0; y = 0; z = 0; yaw = 0; pitch = 0; roll = 0; size = 1; high = 1; hide = false
  /** Looks this way in the world, however its base stands. */
  face: number | null = null
  /** Moved away from where it belongs, in the world. */
  shift: V3 | null = null
  coat: Coat = {}
  clear() { this.x = this.y = this.z = this.yaw = this.pitch = this.roll = 0; this.size = this.high = 1; this.hide = false; this.face = this.shift = null; this.coat = {} }
}
export class Prop {
  /** How far it has come up, 0 to 1; less than nothing before anybody has looked. */
  grown = -1
  /** Numbers its own motion keeps: an angle, a height, the time of the next small thing. */
  a = 0; b = 0; next = 0
  x = 0; y = 0; z = 0; yaw = 0; size = 1
  readonly at: Readonly<Record<string, V3 | readonly number[]>>; readonly body = new Limb(); readonly limbs = new Map<string, Limb>(); readonly actor: Actor | null; readonly loose = new Map<string, Actor>(); readonly tilt: number
  /** The colour the rules give to it, as this kingdom sees it. */
  readonly tone: number | undefined
  constructor(w: World, readonly def: PropDef, readonly kit: Kit, readonly k: number, readonly over: boolean, readonly mates: number) {
    this.tilt = -(def.roll ?? 0); this.tone = def.c === undefined ? undefined : tame(ink(def.c).p, true); this.actor = kit.base ? new Actor(w.crowd.form(kit.base), 1, (k * .37 + .13) % 1) : null
    // What was drawn where it belongs in the whole lies on the ground while it has not been found.
    this.at = Object.fromEntries(Object.entries(kit.parts).map(([j, { model, at }]) => { const { box } = w.crowd.form(model); return [j, !kit.base && def.on === 'ready' ? [-(box[0] + box[1]) / 2, -box[2], -(box[4] + box[5]) / 2] : at] }))
    for (const j in kit.parts) { this.limbs.set(j, new Limb()); this.loose.set(j, new Actor(w.crowd.form(kit.parts[j].model), 1, .3)) }
  }
}
/** What the picture remembers of one place. */
export class Site {
  /** Seconds since something was last done here, a light that eases, and whether what falls still stands. */
  since = 99; lit = 0; stands = true; busy = false; top = 1.4; charge = 1
  /** What the beast that lives here has just leapt at. */
  aim: { x: number; z: number } | null = null
  readonly props: Prop[] = []; readonly over: Prop[] = []; readonly seed: number
  constructor(readonly spot: Spot) { this.seed = spot.i * 2.3 + spot.x * .3 }
}

/** Directions in which the statues can look, as the rules count them: west, north, east, south. */
const LOOKS = [-PI / 2, PI, PI / 2, 0]
/** Which of several shapes fits best where another piece has to lie on top of it. */
const SHAPE: Readonly<Record<string, number>> = { crag: 2 }
/** Colours the rules give to whole pieces are painted over what these are made of; everything else is only dipped into them. */
const PAINTED: Readonly<Record<string, number>> = { crystal: .85, dragon: .72, golem: .4, lectern: .8, deer: .35 }
const JAR: Readonly<Record<string, number>> = { frog: 0x8c9a4c, toadstool: 0xa8607a, moongrass: 0x7f9cc8, scale: 0xd89a44 }
const WATERY = ink(0x9fd0e0).l, MOLTEN = ink(0xff8a34).l, IRON: readonly [number, number, number] = [.2, .2, .22], HEMP: readonly [number, number, number] = [.42, .33, .2]

/** Everything a motion may need to know. There is one of them, handed from piece to piece. */
class Mover {
  site!: Site; prop!: Prop; spot!: Spot; dt = 0; now = 0; since = 99; busy = false; charge = 1; lit = 0; near = true; seed = 0
  constructor(readonly w: World, readonly works: WonderWorks, readonly bodies: Bodies) {}
  get body() { return this.prop.body }
  /** A part that may be there or not: nobody minds if a motion moves one that is missing. */
  limb(name: string) { return this.prop.limbs.get(name) ?? spare }
  /** Where a spot of the piece is in the world: so far ahead, up and to the right, before it is scaled. */
  out(ahead: number, up: number, side: number): V3 { const { prop: p } = this, c = cos(p.yaw), s = sin(p.yaw); return [p.x + (c * ahead - s * side) * p.size, p.y + up * p.size, p.z + (s * ahead + c * side) * p.size] }
  often(times: number) { return this.near && this.w.often(times) }
  /** True once in so many seconds. */
  beat(gap: number) { const { prop, now } = this; if (now < prop.next) return false; prop.next = now + gap; return this.near }
  mote(shape: number, [x, y, z]: V3, spread: number, vy: number, life: number, from: number, to: number, tone: Paint, { power = 1, gravity = 0, wild = .3, drag = .5, late = 0 }: { power?: number; gravity?: number; wild?: number; drag?: number; late?: number } = {}) { this.w.fx.motes.add(shape, x + some(spread), y + some(spread * .4), z + some(spread), some(wild), vy * (.7 + random() * .6), some(wild), life * (.7 + random() * .6), from, to, gravity, drag, ink(tone).p, power, 0, late) }
  /** Flames that burn here, so many a second, in any colour. */
  fire(at: V3, wide: number, much: number, size: number, tone: Paint = 0xff9038) { if (this.often(much)) this.mote(FIRE, at, wide, .95, .42, .09 * size, .3 * size, tone, { power: 1.25, gravity: -.6 }); if (this.often(much * .12)) this.mote(EMBER, at, wide, 1.5, .9, .045, .016, between(tone, 0xffe0a0, .4), { power: 1.6, wild: .5, gravity: -.2 }) }
  /** The light a fire throws on the ground around it. */
  shine(r: number, tone: Paint, much: number) { const { fx, light } = this.w; fx.marks.put(POOL, this.prop.x, this.prop.z, r, ink(tone).l, much * (.45 + light.weather.w * .6) * (.92 + .08 * sin(this.now * 11 + this.seed))) }
  get tone() { return ink(hue(this.works.def)).p }
}
const spare = new Limb(), STAYS: V3 = [0, 0, 0]

/** How each kind of piece behaves. Whatever is not in this list simply stands there. */
const MOVES: Readonly<Record<string, (m: Mover) => void>> = {
  lever(m) {
    const arm = m.limb('arm'), { since, now } = m
    if (m.busy) { arm.pitch = .6 - sin(now * 11) * .16; if (m.often(6)) m.mote(DUST, m.out(0, .4, 0), .3, .4, .6, .1, .3, 0xb8a184, { power: .4 }); return }
    if (m.charge >= 1) { arm.pitch = .6 + sin(now * .9 + m.seed) * .012; return }
    // It flies over in no time, trembles at the stop, and is drawn back notch by notch while the thing gets ready again.
    const u = clamp(m.charge * 1.04) * 14, notch = min(1, (floor(u) + ease((u % 1) * 3.4)) / 14)
    arm.pitch = since < .16 ? .6 - 1.2 * (since / .16) ** 2 : -.6 + 1.2 * notch + exp(-since * 5) * sin(since * 38) * .15; if (since < .3 && m.often(40)) m.mote(CHIP, m.out(.2, .5, 0), .2, 2, .7, .07, .05, 0x8a6a44, { gravity: 9, wild: 2 })
  },
  windlass(m) {
    const drum = m.limb('drum'), { prop: p, since, now, dt, w, works } = m, { strands } = w.fx
    p.a += (since < 1.1 ? 22 * (1 - since / 1.1) : m.busy ? -3 * (1 + sin(now * 12)) : m.charge < 1 ? -.9 : 0) * dt; drum.pitch = -p.a; if (since < .9 && m.often(30)) m.mote(SPARK, m.out(0, .78, some(.6)), .1, 1.4, .35, .045, .012, 0xffd890, { power: 1.8, gravity: 7, wild: 2.6 })
    if (since < .9 || m.busy) p.body.roll = sin(now * 47) * .008
    // What it holds hangs on it: the gate on a chain, a bridge or a floating stone on ropes.
    const at = works.place(m.spot), [x, y, z] = m.out(.1, .95, 0), id = works.def.id, dx = at.x - x, dz = at.z - z, far = hypot(dx, dz) || 1
    if (id === 'portcullis') { const [road] = works.stretch(at, 0, 0), side = Math.sign((x - at.x) * road.dz - (z - at.z) * road.dx) || 1; strands.span(x, y, z, at.x + road.dz * side * 1.9, 3.1, at.z - road.dx * side * 1.9, .085, IRON, 1, CHAIN, .1, .2); strands.span(at.x + road.dz * side * 1.9, 3.1, at.z - road.dx * side * 1.9, at.x, 3.05, at.z, .085, IRON, 1, CHAIN, 0, .5) }
    else if (id !== 'broken-gate') { const slack = since < 60 && m.charge < 1 ? .35 : .06, reach = max(0, far - 1.5) / far; for (const s of [-1, 1]) strands.span(x - dz / far * .25 * s, y, z + dx / far * .25 * s, x + dx * reach - dz / far * .8 * s, .1, z + dz * reach + dx / far * .8 * s, .05, HEMP, 1, ROPE, slack, .3 + s * .2) }
  },
  portcullis(m) {
    const gate = m.limb('gate'), { prop: p, since, dt, w } = m, shut = w.engine.barriers.some(b => b.wonder === 'portcullis') || m.works.spots[0].cool > 0 && since < .4
    p.a = shut ? min(1, p.a + dt * 3.2) : max(0, p.a - dt * .55); gate.y = 1.9 * (1 - (shut ? p.a * p.a : ease(p.a))); if (shut && p.a < 1 && m.often(60)) for (const s of [-1.45, 1.45]) m.mote(SPARK, m.out(.05, gate.y + 2.1, s), .12, -1, .4, .05, .014, 0xffce80, { power: 1.8, gravity: 6, wild: 1.8 })
    if (!shut && p.a > .02 && p.a < .98) gate.x = sin(m.now * 31) * .008
  },
  bell(m) {
    const bell = m.limb('bell'), { works, now } = m, k = min(m.since, works.cool > 0 ? works.coolMax - works.cool : 99), { fx } = m.w; bell.pitch = k < 5 ? -.75 * sin(k * 6.2) * exp(-k * .75) : sin(now * 1.6 + m.seed) * .06 * m.lit
    // It hums as long as it swings.
    if (k < 2.6 && m.beat(.5)) { const [x, y, z] = m.out(0, 1.45, 0); fx.motes.add(HOOP, x, y, z, 0, 0, 0, .8, .3 * m.prop.size, (1.7 - k * .3) * m.prop.size, 0, 0, m.tone, .9 - k * .25); m.mote(NOTE, m.out(.2, 1.5, 0), .6, 1, 1.1, .15, .11, 0xffe9b0, { gravity: -.3, wild: .8 }) }
    if (m.lit > .3) { const [x, y, z] = m.out(0, 1.5, 0); if (m.often(5)) m.mote(EMBER, [x, y, z], .8, .5, 1.1, .055, .02, m.tone, { power: 1.4 }) }
  },
  minecart(m) {
    const ore = m.limb('ore'), share = m.works.step / 5, { prop: p } = m; p.a += (share - p.a) * min(1, m.dt * 8); ore.hide = p.a < .03; ore.size = .45 + p.a * .55; ore.high = .3 + p.a * .7
    if (p.a > .1 && m.often(p.a * 5)) m.mote(STAR, m.out(0, .75, 0), .7, .1, .4, .16, .03, 0xe4f4ff, { power: 1.3 }); if (share > p.a + .02) p.body.y = abs(sin(m.now * 24)) * .025
  },
  steamvent(m) {
    const cap = m.limb('cap'), { since, now, w } = m, windy = m.works.def.play.kind === 'wind', f = windy ? .35 : m.spot.gauge, tone = windy ? 0xd8cf8c : 0xe8eef0
    // Under pressure the lid rattles louder and louder, until it is blown off.
    if (since < 1.2) { const k = since / 1.2; cap.y = 2.6 * sin(PI * k); cap.pitch = -k * TAU * 1.5; cap.roll = sin(k * PI) * .8; if (m.often(70)) m.mote(DUST, m.out(0, .7, 0), .3, 5, .8, .2, .9, tone, { power: .6, drag: 1.6 }) }
    else { cap.y = abs(sin(now * 31)) * .09 * f * f; cap.z = sin(now * 47) * .035 * f; cap.roll = sin(now * 39) * .1 * f * f }
    if (m.often(2 + f * 10)) m.mote(DUST, m.out(0, .62, 0), .4, .8 + f * 1.6, 1.1, .12 + f * .1, .5 + f * .4, tone, { power: .34 + f * .2, gravity: -.1 })
    if (f > .6 && m.often((f - .6) * 90)) { const a = random() * TAU, [x, y, z] = m.out(0, .58, 0), v = 1.6 + f; w.fx.motes.add(DUST, x + cos(a) * .3, y, z + sin(a) * .3, cos(a) * v, .5, sin(a) * v, .45, .08, .42, -.1, 2.2, ink(tone).p, .55) }
    if (f > .85) m.body.z = sin(now * 61) * .012
  },
  ladle(m) {
    const pot = m.limb('pot'), { since, now, works } = m, gun = works.def.id === 'dragonfire-gun', heat = 0xffa04a
    if (gun) { pot.pitch = since < .5 ? .5 * (1 - since / .5) : m.busy ? sin(now * 9) * .05 : sin(now * 1.4 + m.seed) * .03; m.shine(1.2, heat, .5); m.fire(m.out(1.1, 1.95, 0), .4, 7, .8); return }
    const pour = since < 2.2 ? since < .5 ? ease(since / .5) : since < 1.5 ? 1 : 1 - ease((since - 1.5) / .7) : 0; pot.pitch = -1.45 * pour + (1 - pour) * (m.busy ? sin(now * 10) * .08 : sin(now * 1.4 + m.seed) * .03)
    m.shine(1.5 + pour, heat, .5 + pour * .5); if (m.often(5)) m.mote(EMBER, m.out(1.1, 2, 0), .6, .9, 1, .05, .018, heat, { power: 1.5, gravity: -.2 })
    if (pour > .75) { const [x, y, z] = m.out(1.62, 1.72, 0), [tx, , tz] = [m.spot.stand.x, 0, m.spot.stand.z], way = new Float32Array(24); for (let i = 0; i < 8; i++) { const k = i / 7; way[i * 3] = mix(x, tx, k * .55); way[i * 3 + 1] = y - k * k * (y - .06); way[i * 3 + 2] = mix(z, tz, k * .55) } const { strands } = m.w.fx; strands.line(way, 8, .16, .26, MOLTEN, 1.5, LIGHTLINE, .3); strands.line(way, 8, .24, .36, MOLTEN, 1, BURNING, .7); if (m.often(40)) m.mote(SPARK, [way[21], .15, way[23]], .4, 2.6, .5, .05, .014, 0xffd080, { power: 1.9, gravity: 8, wild: 2.4 }) }
  },
  sluice(m) {
    const gate = m.limb('gate'), { prop: p, since, works, now, w } = m, id = works.def.id, hot = id === 'lava-sluice', swell = works.def.play.kind === 'swell' ? m.spot.gauge : 0, open = since < 2 || works.floods.length > 0
    p.a = toward(p.a, open ? 1 : 0, m.dt * (open ? 9 : 1.4)); gate.y = .9 * p.a + (swell > .6 && !open ? abs(sin(now * 29)) * .03 * swell : 0); if (m.busy) gate.y += .06 + sin(now * 11) * .03
    // The higher the wave behind it stands, the more of it comes through the cracks.
    if (swell && m.often(26 * swell ** 3)) m.mote(DROP, m.out(.1, .5 + random() * .6, some(1.1)), .1, 1.6, .7, .05, .03, 0x9cbec8, { gravity: 7, wild: 1.6 }); if (!swell && m.often(3)) hot ? m.mote(EMBER, m.out(.15, .3, some(.9)), .1, .8, .9, .05, .018, 0xffa04a, { power: 1.6 }) : m.mote(DROP, m.out(.1, .5, some(1)), .1, .2, .5, .05, .03, 0xcfe6ee, { gravity: 7, wild: .3 })
    if (hot) m.shine(1.7, 0xff8a34, .45 + p.a * .6)
    if (p.a > .05) {
      const steps = 8, sheet = new Float32Array(steps * 6), power = min(1, p.a * 1.3); for (let i = 0; i < steps; i++) { const k = i / (steps - 1), y = .12 + (.75 * p.a) * (1 - k * k), wide = .58 + k * .3, a = m.out(.05 + k * 1.5, y, -wide); sheet.set(a, i * 6); sheet.set(m.out(.05 + k * 1.5, y, wide), i * 6 + 3) }
      const { strands } = w.fx; strands.sweep(sheet, steps, hot ? MOLTEN : WATERY, power, hot ? BURNING : WATER, .4); if (hot) strands.sweep(sheet, steps, MOLTEN, power * .8, WATER, .1)
      if (m.often(34)) hot ? m.mote(EMBER, m.out(1.3, .2, some(1.4)), .2, 2.2, .8, .06, .02, 0xffb050, { power: 1.7, gravity: 4, wild: 1.6 }) : froth(w, ...m.out(1.4, .15, some(1.5)), some(1.6), 1.2 + random(), some(1.6))
    }
  },
  chest(m) {
    const lid = m.limb('lid'), { prop: p, spot, since } = m, open = !p.def.still && spot.stage ? 1 : 0; p.a = toward(p.a, open, m.dt * 5); const k = springy(p.a), at = m.out(-.05, .55, 0); lid.pitch = 1.83 * k * (p.a > 0 ? 1 : 0)
    m.limb('hoard').hide = !spot.lit || p.a < .05
    if (m.busy) { lid.pitch = abs(sin(m.now * 13)) * .07; p.body.roll = sin(m.now * 21) * .02 }
    if (p.a < .5) { if (p.def.still && since < 1.6 && m.often(12)) m.mote(STAR, m.out(0, .75, 0), .5, .4, .5, .18, .03, 0xffe9a8, { power: 1.4 }); return }
    if (spot.lit) { m.shine(1.3, 0xffd070, .8); if (m.often(10)) m.mote(STAR, at, .6, .5, .5, .2, .03, 0xffe9a8, { power: 1.4 }); if (since < .8 && m.often(20)) m.mote(EMBER, at, .5, 1.8, .9, .07, .02, 0xffd070, { power: 1.6 }) }
    else if (m.often(since < 2 ? 26 : 5)) m.mote(SMOKE, at, .5, .9, 1.2, .16, .6, 0x3a3048, { power: .6 })
  },
  runestone(m) {
    const rune = m.limb('rune'), { lit, spot, works, w } = m; rune.hide = lit < .15; rune.coat.gone = 1 - lit; m.body.coat.flash = exp(-m.since * 5) * .4
    if (works.def.play.kind === 'order' && spot.mark) { const [x, y, z] = m.out(.029, .755, 0), q = turn(m.prop.yaw, .611), { bodies } = m; bodies.put(plate(spot.mark, false), x, y, z, q, m.prop.size); if (lit > .05) bodies.put(plate(spot.mark, true), x, y + .004, z, q, m.prop.size, { gone: 1 - lit }) }
    // One breath of the sleeping isle: it glows as he draws it in.
    if (works.def.play.kind === 'moment') { const k = spot.cool > 0 ? 0 : spot.gauge; m.shine(1.2 + k * 1.2, hue(works.def), .3 + k * .8); if (m.often(k * k * 24)) { const a = random() * TAU, d = 1.3 + random(), [x, y, z] = m.out(0, .7, 0); w.fx.motes.add(EMBER, x + cos(a) * d, .2, z + sin(a) * d, -cos(a) * d / .7, (y - .2) / .7, -sin(a) * d / .7, .7, .07, .025, 0, 0, m.tone, 1.4) } }
    if (lit > .2) { m.shine(1.2, hue(works.def), .6 * lit); if (m.often(5 * lit)) m.mote(RUNE, m.out(.1, .8, 0), .7, .7, 1, .14, .06, m.tone, { power: 1.1 }) }
  },
  cauldron(m) {
    const brew = m.limb('brew'), { works, now, prop: p } = m, jars = works.marks as readonly string[], resting = works.cool > 0 || m.spot.cool > 0, tone = resting ? 0x5e6248 : jars.length ? JAR[jars[0]] ?? 0x9aa060 : 0x8aa488, n = resting ? 0 : jars.length; p.a += (.4 + n * 1.6) * m.dt
    brew.yaw = p.a; brew.y = sin(now * 2.6) * .02 + (m.since < .5 ? sin(m.since * TAU) * .09 : 0); brew.coat.tint = jars.length > 1 && !resting ? between(tone, JAR[jars[1]] ?? tone, .5) : tone; brew.coat.much = .8
    m.fire(m.out(some(.3), .12, some(.3)), .5, 14, .9); m.shine(1.5, 0xff9a48, .7); if (m.often(2 + n * 8)) m.mote(BUBBLE, m.out(0, 1, 0), .7, .5, .8, .06, .13, tone, { gravity: -.2 }); if (m.often(1.4 + n * 4)) m.mote(DUST, m.out(0, 1.1, 0), .5, .7, 1.3, .16, .6, between(tone, 0xffffff, .3), { power: .38, gravity: -.1 })
  },
  brazier(m) {
    const flame = m.limb('flame'), { works, spot, lit, now } = m, kind = works.def.play.kind, tone = ink(m.prop.tone === undefined ? 0xffa040 : hue(works.def)).p, size = kind === 'upkeep' ? lit * (.35 + .75 * spot.gauge) : kind === 'friend' ? 1 : lit
    flame.hide = size < .06; flame.size = .75 * size * (1 + sin(now * 13 + m.seed) * .06); flame.high = 1.1 + sin(now * 17 + m.seed * 3) * .16; flame.yaw = now * 1.6; flame.coat.tint = tone; flame.coat.much = .55; const at = m.out(0, 1.2, 0)
    if (size > .06) { m.fire(at, .34, 16 * size, .55 + size * .75, tone); m.shine(1.2 + size * 1.5, tone, .75 * size) } else if (m.often(1.5)) m.mote(SMOKE, at, .2, .5, 1.6, .08, .4, 0x7a726a, { power: .3 })
    // A lamp that is going out gutters and smokes.
    if (kind === 'upkeep' && spot.gauge < .25 && m.often(7)) m.mote(SMOKE, at, .2, .8, 1.4, .12, .5, 0x4a443e, { power: .5 })
  },
  prism(m) {
    const gem = m.limb('gem'), { works, spot, prop: p, now, since } = m, aims = works.def.play.kind === 'beam'
    if (aims) { const to = works.place(spot, BEAMS[works.step] ?? BEAMS[0]); p.a = turnTo(p.a, atan2(to.z - spot.z, to.x - spot.x), m.dt * 6); gem.face = p.a } else { p.a += (.4 + (since < 1.2 ? 14 * (1 - since / 1.2) : 0)) * m.dt; gem.yaw = p.a }
    gem.y = sin(now * 1.7) * .03; gem.coat.flash = exp(-since * 3) * .5; m.shine(1.3, hue(works.def), .5); if (m.often(4)) m.mote(STAR, m.out(0, 1.3, 0), .9, .1, .45, .18, .03, m.tone, { power: 1.3 })
  },
  bigegg(m) {
    const egg = m.limb('egg'), { spot, now: t } = m, k = spot.stage / 3; egg.pitch = -sin(t * (3 + k * 14)) * .03 * (1 + k * 3); egg.roll = cos(t * (2.6 + k * 11)) * .04 * (1 + k * 3); egg.coat.burn = k * .35; egg.coat.flash = k * .12 * (1 + sin(t * (4 + k * 9))) + exp(-m.since * 4) * .4
    if (m.prop.k) return; for (let i = 0; i < 2; i++) { const a = random() * TAU, d = .25 + random() * .45; m.fire(m.out(cos(a) * d, .14, sin(a) * d), .1, 5 + spot.stage * 9, .8 + k * .6) } m.shine(1.3 + k, 0xff9a48, .6 + k * .4)
  },
  windvane(m) { const arrow = m.limb('arrow'), { works, spot, prop: p, now } = m, to = works.place(spot, WINDS[works.step] ?? 0); p.a = turnTo(p.a, atan2(to.z - p.z, to.x - p.x), m.dt * 3); arrow.face = p.a + sin(now * 2.3) * .09; if (m.often(3)) { const [x, y, z] = m.out(0, 2.4, 0); m.w.fx.motes.add(DUST, x + some(.6), y + some(.3), z + some(.6), cos(p.a) * 2.4, 0, sin(p.a) * 2.4, .8, .07, .3, 0, .4, 0xe6e6d4, .3) } },
  lectern(m) {
    const tome = m.limb('tome'), { lit, now, prop: p } = m, tone = p.tone ?? hue(m.works.def); tome.y = lit * (.22 + sin(now * 3 + m.seed) * .05); tome.yaw = lit * sin(now * 1.4) * .12; tome.coat.tint = tone; tome.coat.much = .8; tome.coat.flash = lit * .12 + exp(-m.since * 4) * .4
    if (p.kit.base) return; if (lit > .2) { m.shine(1.2, tone, .7 * lit); if (m.often(12)) m.mote(random() < .3 ? RUNE : EMBER, m.out(0, 1.25, 0), .6, 1, .9, random() < .3 ? .13 : .06, .03, tone, { power: 1.3 }) }
  },
  crocodile(m) {
    const jaw = m.limb('jaw'), { now, seed, since, site, prop: p, body } = m, { aim } = site
    if (aim && since < 1.45) {
      // It is upon its prey before anybody sees it coming, shakes it, and slides back into the water with it.
      const dx = aim.x - p.x, dz = aim.z - p.z, far = max(0, hypot(dx, dz) - 1.1 * p.size), out = since < .2 ? (since / .2) ** 1.6 : since < .55 ? 1 : 1 - ease((since - .55) / .9); body.face = turnTo(p.yaw, atan2(dz, dx), 2.6 * min(1, since * 8) * (since < 1 ? 1 : max(0, 1 - (since - 1) / .45))); body.shift = [dx / (hypot(dx, dz) || 1) * far * out, since < .2 ? sin(since / .2 * PI) * .7 : 0, dz / (hypot(dx, dz) || 1) * far * out]
      jaw.pitch = since < .17 ? .78 * min(1, since * 9) : .1; if (since > .2 && since < .55) body.roll = sin(since * 50) * .16; if (m.often(30)) m.mote(DROP, m.out(some(2), .2, some(.8)), .4, 2.4, .7, .055, .03, 0x86a8b2, { gravity: 9, wild: 2 }); return
    }
    const yawn = max(0, sin(now * .7 + seed) - .75) * 2.4; body.yaw = sin(now * .5 + seed) * .06; jaw.pitch = yawn; body.y = sin(now * 1.1) * .012
    if (m.charge < 1 && since < 6) jaw.pitch = .04 + max(0, sin(now * 7)) * .12
    if (m.often(1.6)) m.mote(BUBBLE, m.out(some(2), .08, some(.8)), .2, .25, .7, .05, .1, 0xcfdcc8)
  },
  core(m) {
    const orb = m.limb('orb'), { spot, now, prop: p, works } = m, k = spot.gauge; p.a += (.6 + 7 * k) * m.dt; orb.yaw = p.a; orb.size = (spot.cool > 0 ? .6 : .85) + k * .65; orb.y = sin(now * 1.7) * .06; orb.x = sin(now * 47) * .02 * k; orb.z = cos(now * 41) * .02 * k; orb.coat.flash = k * k * (.25 + .2 * sin(now * (10 + 20 * k)))
    m.shine(1.4 + k * 2.4, hue(works.def), .5 + k * .7); if (m.often(3 + 40 * k)) { const a = random() * TAU, d = 1.2 + random() * 1.4, h = some(1.6), [x, y, z] = m.out(0, 1.25, 0); m.w.fx.motes.add(random() < .3 ? WISP : EMBER, x + cos(a) * d, max(.1, y + h), z + sin(a) * d, -cos(a) * d / .6, -h / .6, -sin(a) * d / .6, .6, .1, .03, 0, 0, m.tone, 1.4) }
  },
  statue(m) { const { prop: p, spot } = m, to = yawOf(LOOKS[spot.turn] ?? 0); if (p.grown < .01 || p.b === 0) { p.a = to; p.b = 1 } const far = abs(around(p.a, to)); p.a = turnTo(p.a, to, m.dt * 3.4); m.body.face = p.a; if (far > .02 && m.often(24)) m.mote(DUST, m.out(some(.9), .1, some(.9)), .2, .4, .7, .12, .4, 0xc8b698, { power: .5, wild: .8 }); if (far > .02) m.body.roll = sin(m.now * 43) * .006 },
  monkey(m) {
    const { now, since, seed, prop: p, body } = m, act = m.works.def.acts[0]?.deeds?.find(d => d.do === 'rain'), long = act && act.do === 'rain' ? act.n * act.every : 6, t = now + p.k * .44, mood = (now * .12 + seed + p.k * .37) % 1
    if (m.charge < 1 && since < long) { body.coat.clip = 'hit'; body.coat.when = t * .75 % 1; body.yaw = sin(t * 1.9) * .3; return }
    const [clip, lasts]: [ClipName, number] = mood < .62 ? ['guard', 1.1] : mood < .74 ? ['cheer', .9] : ['idle', 2.6]; body.coat.clip = clip; body.coat.when = t / lasts % 1; body.yaw = sin(now * .7 + seed + p.k) * .35
  },
  goblin(m) { const { now, since, prop: p, body } = m, [clip, lasts]: [ClipName, number] = since < 2.2 ? ['cheer', .9] : p.k % 2 ? ['work', 1.9] : ['channel', 2.4]; body.coat.clip = clip; body.coat.when = (now / lasts + p.k * .37) % 1; body.yaw = sin(now * .6 + p.k * 3) * .2 },
  deer(m) { m.body.coat.flash = .06 + .04 * sin(m.now * 2); m.shine(1.8, 0xffe9b8, .8); if (m.often(9)) m.mote(EMBER, m.out(0, .2, 0), 1.7, 1, 1.3, .065, .02, 0xffe9b0, { power: 1.4, gravity: -.2 }) },
  lift(m) { const { prop: p, since } = m; p.a = (p.a + (since < 2.4 ? 1 / 2.4 : m.busy ? .5 : .035) * m.dt) % 1; m.body.coat.clip = 'idle'; m.body.coat.when = p.a; if (since < 2.4 && m.often(8)) m.mote(DUST, m.out(0, .1, 0), 1.4, .5, .9, .16, .6, 0xb8a78c, { power: .45 }) },
  windmill(m) {
    const { prop: p, since } = m, v = .7 + (since < 2.5 ? (1 - since / 2.5) * 15 : 0) + (m.spot.t > 0 && m.spot.t < 3 ? (3 - m.spot.t) : 0); p.a = (p.a + v * m.dt / TAU) % 1; m.body.coat.clip = 'idle'; m.body.coat.when = p.a
    if (since < 2 && m.often(20)) { const [x, y, z] = m.out(1.2, 3.7, 0), to = m.works.place(m.spot), dx = to.x - x, dz = to.z - z, d = hypot(dx, dz) || 1; m.w.fx.motes.add(DUST, x + some(2.4), y + some(2.4), z + some(2.4), dx / d * 7, -1.4, dz / d * 7, .7, .2, .8, 0, .8, 0xe6ecea, .4) }
  },
  golem(m) {
    const k = m.spot.stage / 3, { prop: p } = m; p.b = toward(p.b, k, m.dt * .5); m.body.y = -1.55 * (1 - ease(p.b)); m.body.yaw = sin(m.now * .8) * .06; m.body.coat.burn = .25 + .2 * sin(m.now * 3); m.body.coat.clip = 'idle'; m.body.coat.when = m.now * .25; m.shine(1.6, 0xff9040, .8)
    m.fire(m.out(some(.6), .1, some(.6)), .4, 14, 1); if (abs(p.b - k) > .01 && m.often(20)) m.mote(CHIP, m.out(0, .1, 0), 1.2, 2.4, .9, .1, .07, 0x6a5444, { gravity: 9, wild: 2 })
  },
  eldertree(m) { const { prop: p, spot } = m; p.a += (spot.gauge - p.a) * min(1, m.dt * 2); m.body.size = 1 + .34 * p.a; m.body.coat.flash = exp(-m.since * 2.4) * .22; if (m.often(1.4 + spot.gauge * 9)) m.mote(EMBER, m.out(some(3), 2 + random() * 3, some(3)), .3, -.1, 2, .075, .03, 0xe8e6a0, { power: 1.3, wild: .4 }); if (spot.gauge > .1) m.shine(2.6, 0xe0dc90, spot.gauge * .5) },
  rodspire(m) {
    const { prop: p, spot, now, w, lit } = m; p.a = toward(p.a, lit > .5 ? 1 : 0, m.dt * 2.6); m.body.high = .72 + .5 * ease(p.a); const tip = m.out(0, 5.2 * m.body.high, 0); if (p.a < .4) return; const k = spot.gauge
    // The longer it stands up there, the more the clouds take notice of it.
    if (m.often(4 + 22 * k)) m.mote(SPARK, tip, .3, .6, .4, .05, .014, 0xe8f0ff, { power: 1.9, wild: 2.4, gravity: 3 }); if (random() < m.dt * (1 + 9 * k)) { const a = random() * TAU, h = 1 + random() * 3; w.fx.bolt([{ x: tip[0], y: tip[1], z: tip[2] }, { x: tip[0] + cos(a) * .9, y: tip[1] - h * .5, z: tip[2] + sin(a) * .9 }], 0xbcd4ff, .05 + .05 * k, .14, { forks: 0, hits: false }) }
    w.fx.motes.add(GLOW, tip[0], tip[1], tip[2], 0, 0, 0, .05, .3 + k * .8, .3 + k * .7, 0, 0, 0xc4d8ff, .5 + k * .5 + .2 * sin(now * 21))
  },
  reeds(m) { const { prop: p, spot, now, seed } = m, sway = sin(now * 1.6 + p.k * 2 + seed) * .06, out = atan2(p.def.x ?? 0, p.def.z ?? 0); p.a = toward(p.a, spot.stage ? 1 : 0, m.dt * 2.4); const lean = .6 * springy(p.a) * Number(p.a > 0); m.body.pitch = -cos(out) * lean + sway; m.body.roll = -sin(out) * lean + sway * .6; if (p.a > .02 && p.a < .9 && m.often(12)) m.mote(DROP, m.out(0, .2, 0), .4, 1.2, .6, .045, .03, 0x9cb8b4, { gravity: 7, wild: 1 }) },
  tortoise(m) {
    const { now, seed, w } = m, breath = (now * .28 + seed) % 1; m.body.y = sin(now * 1.3) * .03; m.body.high = 1 + .025 * sin(breath * TAU); m.body.coat.flash = exp(-m.since * 2) * .25
    // Old as the hills, it lets out its breath in long clouds.
    if (breath > .55 && breath < .82 && m.often(26)) { const [x, y, z] = m.out(1.5, .95, some(.1)), c = cos(m.prop.yaw), s = sin(m.prop.yaw); w.fx.motes.add(DUST, x, y, z, c * 1.3 + some(.3), .25, s * 1.3 + some(.3), 1.5, .08, .6, -.06, 1, 0xe2eee6, .5) } if (m.often(2.4)) m.mote(EMBER, m.out(some(1), 1.6, some(1)), .4, .4, 1.4, .06, .02, m.tone, { power: 1.2 })
  },
  penguin(m) { const { now: t, prop: p, since, body } = m, mood = (t * .16 + p.k * .29) % 1, [clip, lasts]: [ClipName, number] = since < 3 ? ['cheer', .8] : mood < .3 ? ['guard', 1.6] : mood < .42 ? ['shout', 1.2] : ['idle', 2.2]; body.coat.clip = clip; body.coat.when = (t / lasts + p.k * .23) % 1; body.yaw = sin(t * .8 + p.k * 1.7) * .4 },
  foxspirit(m) {
    const { now, since, prop: p } = m; m.body.y = .1 + sin(now * 1.5) * .08; if (since < 2.4) p.a += 5.2 * m.dt; else p.a = turnTo(p.a, Math.round(p.a / TAU) * TAU, m.dt * 4); m.body.yaw = p.a; m.body.coat.flash = .05 + exp(-since) * .15
    // Foxfire goes round with her, as many flames as she has tails.
    for (let i = 0; i < 9; i++) if (m.often(7)) { const a = now * (1.1 + (since < 2.4 ? 3 : 0)) + i / 9 * TAU, r = 1.5 + .15 * sin(now * 2 + i); m.mote(WISP, m.out(cos(a) * r, .9 + .5 * sin(now * 1.4 + i * 1.3), sin(a) * r), .05, .35, .5, .15, .05, i % 3 ? 0x9cc4e8 : 0xe0b4c4, { power: 1, wild: .1 }) }
  },
  phoenix(m) { const { now, seed } = m; m.body.coat.clip = 'idle'; m.body.coat.when = (now * .3 + seed) % 1; m.body.y = sin(now * 1.3) * .05; m.body.coat.burn = .35; m.fire(m.out(some(1.2), .2, some(1)), .3, 22, 1); m.shine(1.8, 0xff9a48, .9) },
  dragon(m) { m.body.coat.clip = 'idle'; m.body.coat.when = m.now * .22; if (m.spot.mark === 'east') { m.body.coat.wash = null; m.body.coat.tint = 0x8ecfd8; m.body.coat.much = .6 } if ((m.now * .3 + m.seed) % 1 > .8 && m.often(16)) m.mote(SMOKE, m.out(1.9, 1, 0), .1, .5, 1.2, .06, .34, 0xb4a894, { power: .4 }); if (m.often(2)) m.mote(STAR, m.out(some(2.6), .6 + random(), some(1.4)), .1, 0, .4, .2, .03, m.prop.tone ?? m.tone, { power: 1.2 }) },
  whitetiger(m) { m.body.coat.clip = 'idle'; m.body.coat.when = m.now * .3; if (m.often(3)) m.mote(DUST, m.out(1.7, 1.2, 0), .1, .2, .8, .06, .26, 0xf0f4f8, { power: .4 }) },
  crow(m) { const { now, prop: p } = m, t = now * .9 + p.k * 1.7; m.body.coat.clip = 'idle'; m.body.coat.when = .02; m.body.y = abs(sin(now * 3 + p.k * 2)) * .03; m.body.yaw = Math.round(sin(t) * 1.6) * .4; m.body.pitch = max(0, sin(t * 1.7) - .8) * -1.6 },
  eggs(m) {
    if (m.works.def.play.kind !== 'seal' || !m.spot.lit) return; const { gauge } = m.spot, { now } = m, k = .05 + gauge * .2, beat = max(0, sin(now * (4 + gauge * 12))); m.body.size = 1 + beat * k; m.body.coat.flash = beat * (.1 + gauge * .35); m.body.roll = sin(now * 31) * .05 * gauge * gauge; m.shine(1.3 + gauge, 0xb088d8, .6 + gauge * .6)
    if (m.often(3 + gauge * 18)) m.mote(WISP, m.out(0, .5, 0), .8, .8, .8, .14, .05, 0xb898dc, { power: 1 }); if (gauge > .6 && m.often(gauge * 14)) m.mote(CHIP, m.out(0, .6, 0), .6, 1.8, .7, .07, .05, 0xcfb8dc, { gravity: 9, wild: 1.6 })
  },
  crystal(m) {
    const { lit, since, prop: p, now } = m, tone = p.tone ?? hue(m.works.def), ring = max(0, 1 - since / .5), sings = m.works.def.play.kind === 'tune'; m.body.size = 1 + ring * (sings ? .18 : .1) + lit * .06; m.body.coat.flash = ring * .5 + lit * .16 * (1 + .4 * sin(now * 5 + m.seed)); if (ring > 0) m.body.roll = sin(since * 60) * .03 * ring
    if (p.k === 0 && (sings || m.works.def.play.kind === 'light')) m.shine(1.2 + lit * .8, tone, .3 + lit * .6); if (lit > .2 && m.often(9)) m.mote(sings ? NOTE : EMBER, m.out(0, 1, 0), .8, .9, 1, sings ? .15 : .07, .05, tone, { power: 1.3 })
  },
  house(m) {
    const { spot, prop: p, now } = m
    if (spot.stage < 0) { m.body.high = .34; m.body.coat.tint = 0x3a302c; m.body.coat.much = .85; if (m.often(2.4)) m.mote(SMOKE, m.out(some(1.4), .6, some(1.4)), .3, .7, 2.2, .2, .9, 0x4c4640, { power: .5 }); if (m.often(1)) m.mote(EMBER, m.out(some(1.4), .4, some(1.4)), .3, .8, 1.2, .05, .02, 0xff8a40, { power: 1.4 }); return }
    p.a = toward(p.a, spot.lit ? 1 : 0, m.dt * .9); if (p.a <= 0) return; const k = spot.lit ? 1 - spot.t / RESCUE_TIME : .2, char = min(.55, k * .7) * p.a
    // It burns from the eaves up, and blackens as the seconds run out.
    m.body.coat.burn = p.a * (.25 + k * .55); m.body.coat.tint = 0x4a3a32; m.body.coat.much = char; m.shine(2.4 + k, 0xff8a3a, 1.1 * p.a); m.body.y = sin(now * 23) * .004 * k
    for (const [a, h, s] of FIRES) m.fire(m.out(a, h * (.8 + k * .2), s), .5, (6 + 11 * k) * p.a, 1.5 + k * .9); if (m.often((6 + 9 * k) * p.a)) m.mote(SMOKE, m.out(some(1), 2.7, some(1)), .4, 1.6, 2.4, .3, 1.5, random() < .5 ? 0x4c443e : 0x2e2a28, { power: .62, gravity: -.12 })
  },
  obelisk(m) { const { spot, now, works } = m, n = works.def.play.kind === 'tide' ? works.step : spot.stage; for (let i = 0; i < n; i++) { const a = now * 2.4 + i / max(1, n) * TAU, [x, y, z] = m.out(cos(a) * .85, 1.1 + i * .45, sin(a) * .85); m.w.fx.motes.add(GLOW, x, y, z, 0, 0, 0, .05, .26, .24, 0, 0, m.tone, 1); if (m.often(22)) m.mote(EMBER, [x, y, z], .04, .1, .5, .07, .02, m.tone, { power: 1.4, wild: .1 }) } m.body.coat.flash = n / 4 * (.08 + .05 * sin(now * 4)) + exp(-m.since * 3) * .3; if (n) m.shine(1.2 + n * .2, hue(works.def), .3 + n * .14) },
  spiritlamp(m) { const { since } = m, live = since < 4 ? 1 : 0, tone = 0x9cc4f0, at = m.out(0, 1.2, -.3); m.fire(at, .16, 6 + live * 26, .7 + live * .8, tone); m.shine(1.3 + live * 1.6, tone, .6 + live * .5); if (m.often(1 + live * 7)) m.mote(WISP, at, .5, .5, 1.1, .16, .06, tone, { power: .9 }) },
  campfire(m) { m.fire(m.out(0, .22, 0), .34, 20, 1.2); m.shine(1.7, 0xff9a48, .9); if (m.often(2)) m.mote(SMOKE, m.out(0, .7, 0), .2, .7, 2, .12, .6, 0x8a8278, { power: .34 }) },
  forge(m) { m.fire(m.out(.5, .55, 0), .5, 12 + m.spot.stage * 5, 1); m.shine(2, 0xff9a48, .8); if (m.since < 1.5 && m.often(40)) m.mote(SPARK, m.out(.6, .7, 0), .5, 2.6, .6, .05, .014, 0xffd080, { power: 1.9, gravity: 7, wild: 2.6 }) },
  fountain(m) { if (m.often(5)) m.mote(STAR, m.out(some(1.3), .8, some(1.3)), .2, .2, .5, .18, .03, 0xe8fbff, { power: 1.2 }); if (m.often(12)) m.mote(DROP, m.out(0, 1.6, 0), .1, 1.6, .7, .045, .03, 0x9cbec8, { gravity: 6, wild: 1.2 }); m.shine(1.6, hue(m.works.def), .35 + exp(-m.since) * .8) },
  bonedragon(m) {
    const { spot, now, since, prop: p, works, w } = m, name = p.def.j?.[0] ?? 'spine', part = m.limb(name), alive = spot.i === 0 && works.solved; if (name === 'skull') { part.y = alive ? sin(now * 1.4) * .06 : 0; part.pitch = alive ? sin(now * 1.1) * .06 : 0 } if (name === 'wings' && alive) part.high = 1 + .04 * sin(now * 1.4)
    if (!alive) { if (m.often(1.2)) m.mote(WISP, m.out(some(1), .5, some(1)), .2, .5, 1.2, .13, .05, 0x9ccfca, { power: .7 }); return }
    if (name !== 'skull') return; const [x, y, z] = m.out(1.6, 1.9, 0); if (m.often(8)) m.mote(WISP, [x, y, z], .4, .4, .7, .18, .06, 0x8fc8c4, { power: 1 })
    if (since < 3.6 && m.often(50)) { const { stand } = spot, dx = stand.x - x, dz = stand.z - z, d = hypot(dx, dz) || 1; w.fx.motes.add(FIRE, x, y - .3, z, dx / d * 5 + some(1), -1.6 + some(.6), dz / d * 5 + some(1), .6, .16, .8, -.6, 1, 0x4aa0a8, 1.2) }
  },
  kegs(m) { if (m.works.def.id === 'powder-store') { if (m.busy) m.body.roll = sin(m.now * 23) * .015; if (m.often(m.busy ? 26 : 1.2)) m.mote(SPARK, m.out(.4, .3, .4), .1, 1, .4, .05, .014, 0xffce70, { power: 1.8, gravity: 5, wild: 1.6 }) } },
  echohorn(m) { const { since, busy, now } = m; if (busy) { m.body.high = 1 - .03 * abs(sin(now * 9)); return } if (since < 1.4) { const k = 1 - since / 1.4; m.body.high = 1 + .05 * sin(now * 55) * k; m.body.pitch = .06 * k; if (m.often(24)) m.mote(NOTE, m.out(1.3, 1.6, 0), .4, .8, 1, .18, .1, m.tone, { wild: 2.4 }) } },
  'standard-silk'(m) { m.body.roll = sin(m.now * 1.4 + m.seed) * .025; m.body.pitch = sin(m.now * 1.1 + m.seed * 2) * .02 },
  palm(m) { const shaken = m.charge < 1 && m.since < 10 ? 1 : 0; m.body.roll = sin(m.now * 9) * .035 * shaken; m.body.pitch = sin(m.now * 7.3) * .03 * shaken; if (shaken && m.often(3)) m.mote(CHIP, m.out(some(1.4), 2.1, some(1.4)), .2, .4, 1.1, .08, .06, 0x7d8a4c, { gravity: 5 }) },
  deadtree(m) { if (m.since < 3 && m.often(6)) m.mote(CHIP, m.out(some(1), 1.4, some(1)), .3, .6, 1.4, .07, .06, 0x2e2c34, { gravity: 1.6, wild: 1.2 }) },
  boulder(m) { if (m.busy) { m.body.pitch = -abs(sin(m.now * 11)) * .1; if (m.often(8)) m.mote(CHIP, m.out(some(.8), -.6, some(.8)), .1, .2, 1, .08, .06, 0x8a7a64, { gravity: 9, wild: .8 }) } },
}
const FIRES: readonly V3[] = [[.55, 1.3, .5], [.5, 1.5, -.5], [-.5, 1.5, .55], [-.55, 1.3, -.5], [0, 2.4, 0]]

export class Props {
  readonly sites: Site[]; readonly stock: Stock; readonly bodies: Bodies; private readonly m: Mover; private readonly here: V3 = [0, 0, 0]
  constructor(private readonly w: World, private readonly works: WonderWorks) {
    const stock = this.stock = new Stock(w), make = (list: readonly PropDef[] | undefined, spot: Spot, over: boolean) => (list ?? []).map((def, k, all) => new Prop(w, def, stock.kit(def.m, SHAPE[def.m] ?? spot.i + k, def.j), all.slice(0, k).filter(d => d.m === def.m).length, over, all.filter(d => d.m === def.m).length)); this.bodies = new Bodies(w); this.m = new Mover(w, works, this.bodies)
    this.sites = works.spots.map(spot => { const site = new Site(spot); site.props.push(...make(spot.def.props, spot, false)); site.over.push(...make(spot.def.over, spot, true)); return site })
  }
  /** Whether a piece is there at all just now. */
  private shows(site: Site, p: Prop): boolean {
    const { def } = p, { spot: s } = site, { works } = this, row = works.def.play.kind === 'domino'
    if (def.from !== undefined && s.stage < def.from || def.until !== undefined && s.stage > def.until || def.m === 'golem' && s.lit) return false
    switch (def.on) {
      case 'ready': return row ? site.stands : !s.gone && !works.spent(s) && (s.cool <= 0 || site.charge >= this.due(site, p))
      case 'cool': return row ? !site.stands : s.cool > 0
      case 'lit': return s.lit; case 'dark': return !s.lit; case 'solved': return works.solved; case 'unsolved': return !works.solved; default: return true
    }
  }
  /** What has been used up is brought back piece by piece while the place gets ready again: at which share this one is due. */
  private due(site: Site, p: Prop) { return !BACK.has(p.def.m) ? 2 : p.mates > 1 ? (p.k + 1) / (p.mates + .35) * .98 : 1 - 1 / (COMES[p.def.m] ?? 1) / max(3, site.spot.coolMax) }
  begin() { this.bodies.begin() }
  frame() {
    const { w, works, m } = this, { dt, now } = w; m.dt = dt; m.now = now
    for (const site of this.sites) {
      const { spot: s } = site; site.since += dt; site.lit = toward(site.lit, s.lit ? 1 : 0, dt * 5); site.charge = works.charge(s); site.busy = !!works.job?.begun && works.job.spot === s.i; if (!site.stands && s.cool <= 0 && site.since > .5) site.stands = true
      let top = 0; m.site = site; m.spot = s; m.since = site.since; m.busy = site.busy; m.charge = site.charge; m.lit = site.lit; m.seed = site.seed
      for (const p of site.props) { this.place(site, p); if (p.def.m === 'minecart') this.bodies.put(w.roster.kin.things['minecart:rail'], p.x, p.y, p.z, turn(p.yaw), p.size); this.draw(site, p); if (p.grown > .3) top = max(top, (p.def.y ?? 0) * s.r / s.def.r + p.kit.tall * p.size * min(1, p.body.high)) }
      for (const p of site.over) { this.place(site, p); this.draw(site, p) }
      site.top += (max(.6, top) - site.top) * min(1, dt * 5 + Number(site.top === 1.4))
    }
  }
  private place(site: Site, p: Prop) {
    const { def, kit } = p, { spot: s } = site
    if (p.over) { const at = this.works.place(s), [road] = this.works.stretch(at, 0, 0); p.x = at.x; p.y = def.y ?? 0; p.z = at.z; p.yaw = yawOf(atan2(road.dx, road.dz) + (def.rot ?? 0)); p.size = (def.s ?? 1) * kit.scale; return }
    const S = s.r / s.def.r, c = cos(s.rot), n = sin(s.rot), lx = def.x ?? 0, lz = def.z ?? 0; p.x = s.x + (lx * c + lz * n) * S; p.y = (def.y ?? 0) * S; p.z = s.z + (-lx * n + lz * c) * S; p.yaw = yawOf(s.rot + (def.rot ?? 0)); p.size = (def.s ?? 1) * S * kit.scale
    const grand = this.works.def.id === 'four-guardians' ? GUARDIANS[def.m] : undefined; if (grand) { p.size *= grand; p.y = SEAT * S }
  }
  private draw(site: Site, p: Prop) {
    const { w, m } = this, { dt, fx } = w, { def, kit, body } = p, shown = this.shows(site, p), first = p.grown < 0, had = p.grown
    p.grown = first ? Number(shown) : toward(p.grown, Number(shown), dt * (shown ? COMES[def.m] ?? 2.6 : 14)); if (p.grown <= 0) return
    if (!first && shown && had <= 0 && def.on === 'lit') { fx.ring(p.x, p.z, .2, 1.6, hue(this.works.def), .5, .7); fx.rise(p.x, p.z, .8, hue(this.works.def), 12) }
    m.prop = p; m.near = w.near(p.x, p.y + 1, p.z, 2.5); body.clear(); for (const l of p.limbs.values()) l.clear(); this.dress(p); MOVES[def.m]?.(m)
    let size = p.size; if (p.grown < 1) { const arrive = shown && ARRIVE[def.m]; if (arrive) arrive(m, 1 - ease(p.grown)); else size *= ease(p.grown) }
    // Whatever has just been done here goes through the first piece like a jolt.
    if (site.since < .35 && p.k === 0 && p === site.props[0]) body.high *= 1 - .07 * sin(site.since / .35 * PI)
    // An offset of the whole goes with its own axes; its parts go with it.
    const own = body.face === null ? times(turn(p.yaw), turn(body.yaw, p.tilt)) : turn(body.face, p.tilt), q = times(times(own, turn(0, body.pitch)), turn(0, 0, body.roll)), [ox, oy, oz] = turned(own, body.x * size, body.y * size, body.z * size), [sx, sy, sz] = body.shift ?? STAYS, x = p.x + ox + sx, y = p.y + oy + sy, z = p.z + oz + sz; size *= body.size
    this.here[0] = x; this.here[1] = y; this.here[2] = z; if (p.actor && !body.hide) { lay(w, p.actor, x, y, z, q, size, { ...body.coat, clip: body.coat.clip ?? 'idle', when: body.coat.when ?? 0, high: body.high }); if (w.roster.kin.things[def.m]) breathe(w, p.actor, { size: .9 * size, tone: p.tone ?? 0xffb060, much: p.grown }); if (p.y < .35 && !p.over) fx.marks.shade(x, z, kit.wide * p.size * .82, .32 * p.grown) }
    for (const j in kit.parts) this.part(p, j, x, y, z, q, size)
  }
  private part(p: Prop, j: string, x: number, y: number, z: number, q: Quat, size: number) {
    const at = p.at[j], l = p.limbs.get(j)!; if (l.hide) return; const high = p.body.high
    const [a, b, c] = turned(q, (at[0] + l.x) * size, (at[1] + l.y) * size * high, (at[2] + l.z) * size), own = l.face === null ? times(q, spin(l.yaw, l.pitch, l.roll)) : spin(l.face, l.pitch, l.roll)
    lay(this.w, p.loose.get(j)!, x + a, y + b, z + c, own, size * l.size, { ...p.body.coat, ...l.coat, high: l.high * high, clip: 'idle', when: l.coat.when ?? 0 })
  }
  /** The colour the rules give to a piece. */
  private dress(p: Prop) {
    const { tone: c } = p, { coat } = p.body; if (c === undefined || p.def.m === 'brazier') return
    const much = PAINTED[p.def.m]; if (much) { coat.tint = c; coat.much = much; for (const l of p.limbs.values()) { l.coat.tint = c; l.coat.much = much } } else { const [r, g, b] = ink(c).l, h = max(r, g, b); coat.wash = [.35 + .65 * r / h, .35 + .65 * g / h, .35 + .65 * b / h] }
  }
  /** Where the middle of a piece is, for whatever starts from it. */
  spot(site: Site, name: string): Prop | null { return site.props.find(p => p.def.m === name) ?? null }
  /** What may be needed, one small piece of work after the other, for near and for far. */
  soon(): (() => void)[] {
    const { stock, sites, w, works } = this, { id, play } = works.def, kits = new Set(sites.flatMap(s => [...s.props, ...s.over].map(p => p.kit))); if (id === 'phoenix-egg' || id === 'four-guardians') kits.add(stock.kit('phoenix'))
    const signs = play.kind === 'order' ? [...new Set(sites.flatMap(s => s.spot.mark ? [s.spot.mark] : []))] : []
    return ([1, 0] as const).flatMap(far => [...[...kits].map(kit => () => stock.warm(kit, far)), ...signs.flatMap(mark => [false, true].map(on => () => w.crowd.warm([plate(mark, on)], far)))])
  }
}
const spin = (yaw: number, pitch: number, roll: number) => times(turn(yaw, pitch), turn(0, 0, roll))
/** The four guardians of the last battle are far larger than the statues the rules speak of, and sit on their stones. */
const GUARDIANS: Readonly<Record<string, number>> = { dragon: 2.3, whitetiger: 1.55, phoenix: 2.1, tortoise: 1.5 }, SEAT = .3
/** Pieces that are brought back one by one, and how long each of them takes to arrive. */
const BACK = new Set(['log', 'bale', 'boulder', 'penguin', 'kegs', 'minecart']), COMES: Readonly<Record<string, number>> = { log: 1.5, bale: 1.4, boulder: .45, penguin: .8, kegs: 1.2, minecart: .7, dragon: .6, phoenix: .6, whitetiger: .9, hoodoo: .5, deer: 1.2 }
/** How something comes back: `k` goes from 1, when it sets out, to 0. */
const ARRIVE: Readonly<Record<string, (m: Mover, k: number) => void>> = {
  // Rolled in from behind and let down where it belongs.
  log: (m, k) => { m.body.y += k * 1.1; m.body.x -= k * .9 }, bale: (m, k) => { m.body.y += k * 1.2; m.body.x -= k * 1.4; m.body.pitch -= k * 2.4 },
  boulder: (m, k) => { m.body.x -= k * 1.9; m.body.y -= k * k * 2.2; m.body.pitch += k * 4.2; if (m.often(9)) m.mote(DUST, m.out(-1.2 * k, -.4 - k, 0), .6, .4, .8, .16, .5, 0xb8a588, { power: .45 }) },
  penguin: (m, k) => { m.body.x -= k * 3.2; m.body.y += abs(sin(k * 19)) * .2; m.body.roll += sin(k * 19) * .2 }, kegs: (m, k) => { m.body.x -= k * 1.5; m.body.y += abs(sin(k * 9)) * .12 }, minecart: (m, k) => { m.body.x -= k * 4; m.body.y += abs(sin(k * 23)) * .02 },
  // Out of the ground comes a new one, with stones running off it.
  hoodoo: (m, k) => { m.body.y -= k * 3.4; m.body.z += sin(m.now * 41) * .02; if (m.often(26)) m.mote(CHIP, m.out(some(1.2), .1, some(1.2)), .2, 1.8, .9, .1, .07, 0xb09878, { gravity: 9, wild: 1.6 }); if (m.often(10)) m.mote(DUST, m.out(some(1.4), .1, some(1.4)), .2, .5, 1, .2, .7, 0xc8b28e, { power: .5 }) },
  dragon: (m, k) => { m.body.y += k * k * 16; m.body.x -= k * 13; m.body.pitch -= k * .4; m.body.coat.clip = 'air'; m.body.coat.when = m.now * 1.3 }, phoenix: (m, k) => { m.body.y += k * k * 11; m.body.x -= k * 9; m.body.coat.clip = 'run'; m.body.coat.when = m.now * 1.5 % 1 }, whitetiger: (m, k) => { m.body.x -= k * 3; m.body.coat.clip = 'walk'; m.body.coat.when = k * 2 },
}
