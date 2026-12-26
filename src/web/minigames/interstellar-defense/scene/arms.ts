// What the fighting looks like. Every event of the rules becomes light, fire, dust and splinters here, and whatever goes on for a
// while (shots under way, burning ground, waves, holes, domes) is drawn anew in every frame. How things blow up stands in `blasts.ts`.
import { ARMS, HEIGHT, IS_WHEELED, MAIN_ARM, MASS, RADIUS, UNITS } from '../content'
import { BARED, BLAST, CAPACITY, CLOAKED, CRASH, DEATH, DEFLECTED, DIG, DIVED, DOME_BREAK, DOME_HIT, EVENT_FIELDS, EVENTS, FIZZLE, FLESH, FLY, GRABBED, GROUND, GUARD_BREAK, HACKED, HALO, HALO_BREAK, HEAL, HIT, HOOKED, HURLED, KEEN, LAUNCHED, LEAPT, LIVING, MENDED, MUZZLE, OVER_BRINK, PILLAR, PRICKED, PULSE, QUAKE, REBOUND, REVEALED, REVIVED, RICOCHET, RUSH, RUSHED, SET_UP, SHIELD, SLAM, SPAWNED, SPLIT, STASIS, STUN, SURFACED, SWUNG, THUD, VORTEX, WALL, WAVE, WITHERED } from '../crowd'
import { ARC, BEAM, BREATH } from '../shots'
import type { Battle, Fx, Struct } from '../engine'
import type { RaceId, Side } from '../types'
import { hyp, hyp3 } from '../vec'
import { Blasts, CRATER, GOUGE, rnd, SCALD, SLIME, SOOT, swing, TAU, WHITE } from './blasts'
import type { Bodies, Body } from './bodies'
import type { Light } from './shade'
import { stand, type Solids } from './solid'
import { BUBBLE, CASING, CHIP, CRACKLE, DROP, DUST, EMBER, FIRE, FLAME, GLOW, HOOP, pack, PETAL, PLUS, SHARD, SMOKE, SPARK, SPLINT, STAR, WISP, type Rgb, type Sparks } from './sparks'
import { OF_RACE, SKIN, STUFF, styleOf, type Stuff, type Style } from './stuff'
import { ACID, ARC_, ARCHES, AURA, BLAZE, BRIDGE, CALL, CLAWED, CLOUD, COMET, CRACKS, DRAG, FACETS, FAN, FEVER, FISSURE, FURROW, GLOB, HEAT, IRIS, LANCE, LASER, MEMBRANE, MEND, ORB, PANES, PRISM, PUDDLE, RAIL, RIPPLES, ROPE, ROSETTE, RUNE, SHADE, SHOCK, SHUTTERS, STASIS as STILL, STREAM, SUNBEAM, SWEEP, TARGET, VEINS, VORTEX as WHIRL, WARN, type Traces } from './traces'
import type { Troops } from './troops'
import type { Works } from './works'

export { CRATER, GOUGE, SCALD, SLIME, SOOT } from './blasts'
export interface Stage {
  light: Light; sparks: Sparks; traces: Traces; bodies: Bodies; troops: Troops; works: Works; solids: Solids
  scar(kind: number, x: number, y: number, r: number, strength: number, turn?: number, narrow?: number): void
  /** Shakes the camera, more the closer it is. */
  jolt(force: number, x: number, y: number): void
  /** From 0 far out of sight to 1 right in front of the camera. */
  near(x: number, y: number): number
  /** Seconds of slow motion for something that happens once in a battle. */
  linger(seconds: number): void
  /** The own radar begins its round in a way the player has earned. False if it is the ordinary one. */
  sweep?(side: number, x: number, y: number): boolean
}
const MINT = pack([.56, .87, .68]), BLUE = pack([.66, .84, 1]), VIOLET = pack([.74, .63, .9]), GOLD = pack([1, .84, .46]), STEEL = pack([.55, .58, .64])
const HEALING: Rgb = [.55, 1.15, .78], HACK: Rgb = [1, .74, 1.4], COLD: Rgb = [.86, .8, 1.45], AMBER: Rgb = [1.6, 1.15, .45]
/** What an old order goes out in, and who drives or hovers and therefore breaks down. */
const PALE: Rgb = [.75, .85, .95], PALE_DOT = pack([.82, .9, 1]), WHEELED: ReadonlySet<string> = new Set(['shuttle', 'ferry'])
/** What the domes of each people are woven of, and how it marks the place where something is about to come down. */
const WEAVE: Record<RaceId, number> = { human: PANES, swarm: MEMBRANE, meteor: FACETS, radiant: ARCHES, dark: SHUTTERS }, OMEN: Record<RaceId, number> = { human: TARGET, swarm: VEINS, meteor: FISSURE, radiant: ROSETTE, dark: IRIS }
/** What breaks off the rocks of each land. */
const LAND: Readonly<Record<string, number>> = { rift: pack([.43, .43, .48]), reef: pack([.62, .5, .48]), dune: pack([.66, .52, .36]), ice: pack([.78, .88, .95]), grove: pack([.42, .34, .24]), port: pack([.52, .52, .53]) }
/** How much each kind of event matters when there is more to be seen than the eye can take in. Whatever is not named here matters little. */
const WEIGHT: Readonly<Record<number, number>> = { [HIT]: .15, [MUZZLE]: .2, [HEAL]: .25, [SPAWNED]: .1, [LAUNCHED]: .2, [THUD]: .2, [DEATH]: .35, [BLAST]: .5, [SWUNG]: .25, [BREATH]: .4, [QUAKE]: .7, [SURFACED]: .7, [CRASH]: .6, [VORTEX]: 1, [DOME_BREAK]: 1, [GUARD_BREAK]: .7, [HALO_BREAK]: .55, [WAVE]: .7, [STASIS]: .8, [HACKED]: .6, [MENDED]: .5, [REVIVED]: .7, [SPLIT]: .5, [PILLAR]: .5, [PULSE]: .6 }
/** This many steps may pass between two pictures before it counts as a jump ahead. */
const BLIND = 12
/** Seconds the panes of a broken dome fall, and metres a second a call runs over the field. */
const EMBERS = pack([1, .72, .36]), EXHAUST = pack([.74, .72, .7]), FALLING = .8, CALLING = 62, CALLED = 110
const at = [0, 0, 0], dim = ([r, g, b]: Rgb, by: number): Rgb => [r * by, g * by, b * by]

export class Arms extends Blasts {
  private read = 0
  /** Where each dome was struck last. */
  private readonly hits = new Map<number, { x: number; y: number; z: number; at: number }>()
  /** Colours of the light of every side. */
  private readonly tones: Rgb[]; private readonly packed: number[]; private readonly races: (RaceId | null)[]
  /** The side that is only a picture of old orders: whoever falls there goes out like one. */
  projected = -1
  /** Steps of the rules since the last picture. */
  private unshown = 0
  /** Domes that have just come down, for the moment in which their panes fall. */
  private readonly ruins: { x: number; y: number; r: number; side: number; at: number; hit: readonly [number, number, number] }[] = []
  /** Capsules, slugs and blocks that stay for a while where they have come down, and then sink into the ground. */
  private readonly stuck: { body: Body; x: number; y: number; z: number; size: number; wx: number; wy: number; wz: number; turn: number; side: number; at: number; until: number }[] = []
  /** Chains on which somebody hangs. They get shorter with him as he is pulled in. */
  private readonly ropes: { x: number; y: number; z: number; by: number; prey: number; gen: number; side: number; at: number }[] = []
  /** Orders that everybody follows run over the field from the core: whoever they reach shows it. */
  private readonly calls: { id: string; side: number; x: number; y: number; at: number }[] = []
  /** Rain that falls over a place for as long as the blows do. */
  private readonly rains: { x: number; y: number; r: number; from: number; until: number }[] = []
  /** When each building has fired last, as far as the picture knows, and whose shield is gone at the moment. */
  private readonly fired = new Map<number, number>(); private readonly bare = new Set<number>()
  /** When each body came down last, and which of all those who have had this number it was. */
  private readonly cameDown = new Float32Array(CAPACITY).fill(-9); private readonly whoseFall = new Uint16Array(CAPACITY)
  /** How far the thread of smoke behind each shot has got, and to which shot it belongs. */
  private readonly thread: Float32Array
  private readonly bits: number; private readonly icy: boolean
  constructor(private readonly battle: Battle, s: Stage, tones: readonly Rgb[]) {
    super(s); this.thread = new Float32Array(battle.shots.alive.length * 4).fill(-1); this.tones = [...tones]; this.packed = tones.map(([r, g, b]) => { const m = Math.max(r, g, b); return pack([(r / m) ** (1 / 2.2), (g / m) ** (1 / 2.2), (b / m) ** (1 / 2.2)]) }); this.races = [battle.sides[0].race.id, battle.sides[1].race.id, null]; this.read = battle.crowd.events
    const { theme } = battle.field; this.bits = LAND[theme] ?? LAND.rift; this.icy = theme === 'ice'
  }
  /** Light of its own colour with a share of the colour of its side. Orange takes only little of blue, together they are pink. */
  private hue(side: number, own: Rgb, tint: number, power = 1): Rgb { const t = this.tones[side] ?? this.tones[2]; if (own[0] > own[2] * 2 && t[2] > t[0]) tint *= .25; return [(own[0] + (t[0] * 1.5 - own[0]) * tint) * power, (own[1] + (t[1] * 1.5 - own[1]) * tint) * power, (own[2] + (t[2] * 1.5 - own[2]) * tint) * power] }
  private stuffOf(side: number): Stuff { const race = this.races[side]; return race ? OF_RACE[race] : STUFF.stone }
  /** What stands there: a building of one of the two, or whatever this land is made of. */
  private wallAt(x: number, y: number): Stuff | null {
    for (const o of this.battle.structsNear(x, y)) if (hyp(o.x - x, o.y - y) - o.r < 1.4) { const race = this.races[o.side]; return race ? SKIN[race] : STUFF.steel }
    return null
  }

  // ---- after every step of the rules ----------------------------------------------------------------------
  stepped() {
    // While somebody jumps ahead the clock of the picture stands still: whatever happens on the way would burn all at once.
    const { battle, battle: { crowd, fx }, s } = this, { log } = crowd, { sparks } = s, blind = ++this.unshown > BLIND
    if (crowd.events - this.read > EVENTS) this.read = crowd.events - EVENTS
    for (; this.read < crowd.events; this.read++) {
      const k = this.read % EVENTS * EVENT_FIELDS, kind = log[k], x = log[k + 1], y = log[k + 2], w = s.near(x, y)
      // The blow of a tactic or of the sky is told twice, once as a blast and once with its name. The name says more.
      if (kind === BLAST && log[k + 8] < -2 && fx.some(e => (e.k === 'strike' || e.k === 'omen') && Math.abs(e.x - x) + Math.abs(e.y - y) < .01)) continue
      if ((kind === CRASH || kind === LAUNCHED) && this.again(kind, log[k + 11])) continue
      sparks.weight = WEIGHT[kind] ?? .3
      if ((w > 0 || kind === DOME_HIT) && !blind) this.event(kind, x, y, log[k + 3], log[k + 4], log[k + 5], log[k + 6], log[k + 7], log[k + 8], log[k + 9], log[k + 10], log[k + 11], w)
      else this.unseen(kind, x, y, log[k + 6], log[k + 7], log[k + 8])
    }
    sparks.weight = 1
    for (const e of fx) if (!blind) this.act(e); else if (e.k === 'raze' || e.k === 'strike') s.scar(CRATER, e.x, e.y, Math.max(1.4, e.a) * 1.2, 1)
    sparks.weight = .3; fx.length = 0
    // Towers, turrets and cores say nothing when they fire, but they remember when they did.
    for (const o of battle.structs) if (o.gun >= 0 && this.fired.get(o.id) !== o.firedAt) { this.fired.set(o.id, o.firedAt); if (!blind && battle.time - o.firedAt < .1) this.salvo(o) }
  }
  /** The blast of its own crash throws a dead flier up once more, so that it comes down again and again as long as it lies there. It bursts only once, and the rest passes in silence. */
  private again(kind: number, id: number) {
    const { cameDown, whoseFall, battle: { time, crowd: { gen } } } = this, same = whoseFall[id] === gen[id] && time - cameDown[id] < 1.5
    if (kind === CRASH) { cameDown[id] = time; whoseFall[id] = gen[id] }
    return same
  }
  /** Whatever happens out of sight still leaves its marks on the ground. */
  private unseen(kind: number, x: number, y: number, size: number, side: number, arm: number) {
    const { s } = this
    if (kind === BLAST && size > .7) { const { way } = arm >= 0 ? styleOf(arm).stuff : this.stuffOf(side); s.scar(way === 'acid' ? SLIME : size > 1.6 ? CRATER : SOOT, x, y, size, .75) }
    else if (kind === QUAKE) s.scar(CRATER, x, y, size * .6, .6)
    else if (kind === SURFACED) s.scar(CRATER, x, y, 1.4 + size * .5, 1)
    else if (kind === CRASH) s.scar(SOOT, x, y, 1 + size, .8)
  }
  private event(kind: number, x: number, y: number, z: number, dx: number, dy: number, size: number, side: number, arm: number, type: number, a: number, id: number, w: number) {
    const { s } = this, { traces } = s, style = arm >= 0 ? styleOf(arm) : null
    switch (kind) {
      case HIT: this.struck(x, y, z, dx, dy, size, type, a, style?.stuff ?? STUFF.steel, w); return
      case BLAST: this.burst(x, y, z, size, style?.stuff ?? this.stuffOf(side), w); return
      case THUD: this.dust(x, y, .4 + size * .5, 1.5 + size * 2.4, w); if (size > 1) { this.chips(x, y, .2, size * 2, 3, .09, this.dirt, w); s.jolt(size * .05, x, y) } if (size > 1.8) traces.mark(CRACKS, x, y, size * .8, [.3, .26, .22], 3, .6); return
      // Somebody is thrown against a wall or a rock: he hits it hard, and pieces of it come off.
      case SLAM: { const d = hyp(dx, dy) || 1, wall = this.wallAt(x, y); this.ripple(x, y, z, -dx / d, -dy / d, .1, .5 + size * .3, WHITE, .9); this.dust(x, y, .5 + size * .4, 2 + size * 2.4, w); if (this.icy && !wall) this.splints(x, y, z, 2 + size * 2.4, 4, .16, this.bits, w, -dx / d * .4, -dy / d * .4); else this.chips(x, y, z, 2 + size * 2.4, 4.2, .1, wall?.bits ?? this.bits, w); s.jolt(size * .09, x, y); return }
      case LAUNCHED: { const n = Math.min(4, 1 + size * .3); this.dust(x, y, .5 + n * .1, n + .5, w); for (let k = this.many(n, w); k > 0; k--) this.p(SPARK, x + swing(-.4, .4), y + swing(-.4, .4), swing(.1, .8), dx * size * .7, dy * size * .7, a * swing(.5, .9), .28, .026, .014, 5, 1, WHITE, .5, 5); return }
      case DEATH: this.leave(x, y, z, dx, dy, size, side, type, w); return
      case MUZZLE: if (style) this.muzzle(style, arm, x, y, z, dx, dy, size, a, id, w); return
      case HALO_BREAK: this.unveil(x, y, z, dx, dy, size, side, w); return
      case PULSE: this.pulse(x, y, size, side, type, a, w); return
      case QUAKE: this.quake(x, y, size, side, type, w); return
      case LEAPT: this.leapt(x, y, dx, dy, size, side, type, w); return
      case RUSHED: { const d = hyp(dx, dy) || 1; traces.mark(FAN, x, y, 2 + size * 1.8, this.hue(side, [1, .95, .85], .4), .4, .7, .7, dx / d, dy / d); for (let k = this.many(7, w); k > 0; k--) this.p(DUST, x, y, .15, -dx / d * swing(2, 6) + swing(-2, 2), -dy / d * swing(2, 6) + swing(-2, 2), swing(.3, 1.2), swing(.5, 1), .2, .75, 0, 2.6, this.pale, .5); this.chips(x, y, .15, 3, 3, .08, this.dirt, w); return }
      case GRABBED: this.p(HOOP, x, y, z, 0, 0, 0, .22, .7, .3, 0, 0, this.packed[side] ?? WHITE, 1.1); this.sparks(x, y, z, 4, 5, WHITE, w); return
      case HURLED: { const d = hyp(dx, dy) || 1; dx /= d; dy /= d; traces.mark(FAN, x, y, 2.8, this.hue(side, [1, .95, .85], .4), .35, .7, .5, dx, dy); this.dust(x, y, .7, 4, w); for (let k = this.many(6, w); k > 0; k--) this.p(SPARK, x, y, z + swing(-.4, .4), dx * swing(9, 15), dy * swing(9, 15), swing(3, 7), .28, .036, .016, 6, 1, this.packed[side], 1.2, 6); return }
      case DEFLECTED: this.ripple(x, y, z, dx, dy, .1, .6, this.packed[side] ?? WHITE, 1.4); this.shards(x, y, z, 3, 4, .09, STUFF.light.mid, w, dx * .5, dy * .5); this.sparks(x, y, z, 5, 9, WHITE, w, dx, dy, .4); return
      case WAVE: if (arm < 0) { const c = this.stuffOf(side).light; traces.mark(FAN, x, y, size, this.hue(side, c, .3, .8), .5, 1, 1, dx, dy); traces.mark(FAN, x, y, size * .7, this.hue(side, c, .3, .6), .4, .8, .8, dx, dy, .1); this.ripple(x + dx * .5, y + dy * .5, 1, dx, dy, 0, 1.1, STUFF.light.mid, 1); s.jolt(.08, x, y) } return
      case HOOKED: this.hooked(x, y, z, dx, dy, side, a, type, id, w); return
      case VORTEX: { const v = this.stuffOf(side); this.p(HOOP, x, y, 1.4, 0, 0, 0, .3, size * 1.1, size * .1, 0, 0, v.mid, 1.4); traces.mark(SHOCK, x, y, size * 1.6, dim(v.light, .55), .55, 1); if (size > 5) traces.mark(SHOCK, x, y, size * 2.1, dim(v.light, .4), .8, .7, 1, 0, 0, .1); this.shards(x, y, 1, 12, 7, .14, v.mid, w); this.dust(x, y, size, 10, w); s.light.flare(s.light.time, x, 2, y, size * 2.4, .3, dim(v.light, .7)); s.jolt(.4, x, y); return }
      case RICOCHET: { const stuff = style?.stuff ?? STUFF.stone; if (stuff.way === 'light') { this.ripple(x, y, z, 0, 0, 1, .45, stuff.mid); this.sparks(x, y, z, 3, 7, stuff.hot, w) } else { this.chips(x, y, z, 4, 4, .08, stuff.bits, w); this.sparks(x, y, z, 2, 7, stuff.hot, w); this.p(DUST, x, y, z, 0, 0, .8, .5, .1, .4, 0, 2, this.pale, .45) } return }
      case SWUNG: this.sweep(x, y, z, dx, dy, size, side, arm, type, a, w); return
      case DOME_HIT: {
        const dome = this.battle.fields.domes.find(d => d.id === a); if (!dome) return
        this.hits.set(a, { x: x - dome.x, y: y - dome.y, z, at: s.light.time }); if (!w) return
        const l = hyp3(x - dome.x, y - dome.y, z) || 1; this.ripple(x, y, z, (x - dome.x) / l, (y - dome.y) / l, z / l, .5 + size * .5, this.packed[dome.side] ?? BLUE, 1.1, .4); this.sparks(x, y, z, 1 + size * 2, 6, WHITE, w, (x - dome.x) / l * .6, (y - dome.y) / l * .6); return
      }
      case DOME_BREAK: this.collapsed(x, y, size, side, a, w); return
      case OVER_BRINK: this.dust(x, y, .6, 4, w); this.chips(x, y, .1, 5, 3, .12, this.bits, w); return
      case GUARD_BREAK: this.disarm(x, y, z, dx, dy, side, type, id, w); return
      case HEAL: this.healed(x, y, z, side, w); return
      // A flier that has been shot down.
      case CRASH: {
        const machine = type >= 0 && SKIN[UNITS[type].race].way === 'steel', skin = type >= 0 ? SKIN[UNITS[type].race] : STUFF.steel, turn = Math.atan2(dy, dx), l = hyp(dx, dy) || 1
        this.burst(x, y, .4, .7 + size * .9, machine ? STUFF.fire : skin, w, true, .8, .55); this.splints(x, y, .5, 4 + size * 3, 5, .2, skin.bits, w, dx / l * .5, dy / l * .5); this.dust(x, y, .8 + size * .5, 4, w); s.scar(GOUGE, x, y, 1.4 + size * 1.4, .8, turn, .4); return
      }
      case SPAWNED: if (w > .5 && this.many(.4, 1)) this.p(GLOW, x, y, .8, 0, 0, 0, .3, .4, .15, 0, 0, this.packed[side], .5); return
      case FIZZLE: { const stuff = style?.stuff ?? STUFF.steel; if (a) this.burst(x, y, z, .7, stuff, w, false); else this.p(GLOW, x, y, z, 0, 0, 0, .1, .18, .06, 0, 0, stuff.mid, .7); return }
      case REBOUND: { const d = hyp(dx, dy) || 1; this.ripple(x, y, z, dx / d, dy / d, .1, a ? .75 : .4 + size * .15, a ? this.packed[side] ?? WHITE : WHITE, 1.2); this.sparks(x, y, z, 2 + size * 1.6, 7, WHITE, w, dx * .6, dy * .6); return }
      case DIVED: { for (let k = this.many(10, w); k > 0; k--) { const b = rnd() * TAU, d = size * swing(.2, .8); this.p(CHIP, x + Math.cos(b) * d, y + Math.sin(b) * d, .1, Math.cos(b) * 2, Math.sin(b) * 2, swing(3, 6), swing(.8, 1.5), .13, .1, 15, .3, this.dirt) } this.dust(x, y, size, 6, w); traces.mark(CRACKS, x, y, size * 1.6, [.2, .17, .14], 3, .8); s.scar(CRATER, x, y, size * 1.2, .8); return }
      case SURFACED: this.fountain(x, y, 1.2 + size, w); s.scar(CRATER, x, y, 1.4 + size * .5, 1); return
      case MENDED: this.mended(x, y, z, dx, dy, size, side, a, id, w); return
      case REVIVED: { const v = this.stuffOf(side); traces.beam(SUNBEAM, x, 7, y, x, .1, y, dim(v.light, .8), .5, .7, .8); traces.mark(ROSETTE, x, y, 1.5, v.light, 1.1, .8, .3); this.motes(x, y, .3, 9, 1.4, v.mid, w, 2, 1.1); return }
      case SPLIT: { const skin = SKIN[type >= 0 ? UNITS[type].race : 'neutral']; this.chips(x, y, z, 7, 4.6, .16, skin.bits, w, 1, 1.2); this.splints(x, y, z, 5, 5, .2, skin.hot, w); this.dust(x, y, .8, 4, w, skin.smoke); this.p(GLOW, x, y, z, 0, 0, 0, .2, .6 + size * .3, .2, 0, 0, skin.mid, 1); return }
      case HACKED: for (let k = 0; k < 3; k++) this.p(CRACKLE, x + swing(-.25, .25), y + swing(-.25, .25), z + swing(-.4, .5), 0, 0, .3, .34, .3 + size * .3, .45 + size * .3, 0, 0, VIOLET, 1.3, 0, k * .12); this.p(HOOP, x, y, z, 0, 0, 0, .5, .3, 1.3, 0, 0, VIOLET, 1.1); traces.mark(IRIS, x, y, .9 + size, HACK, .9, .9, .6); return
      case CLOAKED: for (let k = this.many(6, w); k > 0; k--) this.p(SMOKE, x + swing(-.4, .4), y + swing(-.4, .4), swing(.2, 1.5), 0, 0, .4, swing(.35, .6), .16, .4, 0, 1, STUFF.void.dark, .5); this.shards(x, y, 1, 3, 1.6, .07, this.packed[side], w); return
      case REVEALED: this.p(HOOP, x, y, 1, 0, 0, 0, .24, .95, .4, 0, 0, this.packed[side] ?? WHITE, .6); for (let k = this.many(5, w); k > 0; k--) { const b = rnd() * TAU; this.p(SMOKE, x, y, swing(.3, 1.4), Math.cos(b) * 2.4, Math.sin(b) * 2.4, .3, swing(.3, .5), .16, .42, 0, 3, STUFF.void.dark, .6) } return
      case STASIS: {
        traces.mark(STILL, x, y, size, COLD, a, 1); traces.beam(LASER, dx, 1.8, dy, x, .3, y, COLD, .16, .4, 1.1); traces.mark(SHOCK, x, y, size * 1.2, dim(COLD, .6), .5, .9); s.light.flare(s.light.time, x, 1, y, size * 1.6, .3, dim(COLD, .5))
        for (let k = this.many(size * 4, w); k > 0; k--) { const b = rnd() * TAU, d = Math.sqrt(rnd()) * size; this.p(SHARD, x + Math.cos(b) * d, y + Math.sin(b) * d, swing(.1, 2.2), 0, 0, swing(.02, .16), a * swing(.6, 1), .055, .055, 0, 0, VIOLET, 1) } return
      }
      case PILLAR: this.dust(x, y, 1.1, 6, w); this.chips(x, y, .3, 9, 6, .16, this.bits, w); traces.mark(CRACKS, x, y, 2.2, dim(STUFF.stone.light, .7), 2.6, .8); s.jolt(.1, x, y); return
      case BEAM: this.beam(style!, arm, x, y, z, dx, dy, size, side, a, w); return
      case ARC: { const c = this.hue(side, style!.hue, style!.tint); traces.beam(ARC_, x, z, y, dx, size, dy, c, style!.thick * .9, .28, 1.15, 1); this.sparks(dx, dy, size, 2, 6, style!.stuff.mid, w); this.p(GLOW, dx, dy, size, 0, 0, 0, .12, .28, .1, 0, 0, style!.stuff.hot, 1.1); return }
      case BREATH: this.breathe(style!, x, y, z, dx, dy, size, a, id, w); return
      case WITHERED: this.drops(x, y, .4, 4, 1.8, .06, STUFF.acid.dark, w); this.p(SMOKE, x, y, .4, 0, 0, .6, .8, .14, .5, 0, 1, STUFF.acid.dark, .4); return
      case PRICKED: if (a) { this.splints(x, y, .9, 12, 9, .22, STUFF.stone.hot, w, 0, 0, 1.2); traces.mark(SHOCK, x, y, size, dim(STUFF.stone.light, .5), .35, .8); this.sparks(x, y, .9, 5, 9, STUFF.stone.hot, w) } else { this.splints(x, y, z, 2, 5, .14, STUFF.stone.hot, w, dx * .6, dy * .6); this.sparks(x, y, z, 2, 7, STUFF.stone.hot, w, dx, dy, .4) } return
      case SET_UP: this.dust(x, y, .6 + size * .4, 5, w); this.sparks(x, y, .3, 4, 4, STUFF.steel.mid, w); return
    }
  }

  // ---- somebody is hit --------------------------------------------------------------------------------------
  /** What is seen is what the thing itself is made of, and a little of what has hit it. */
  private struck(x: number, y: number, z: number, dx: number, dy: number, size: number, type: number, a: number, stuff: Stuff, w: number) {
    const { s } = this
    // Somebody has met the kind of soldier he fears: golden sparks, and a ring when the radar has shown where to aim.
    if (a >= KEEN && this.many(.3 + size * .4, 1)) {
      this.p(STAR, x, y, z, 0, 0, 0, .13, .32 + size * .14, .1, 0, 0, GOLD, 1.9); this.sparks(x, y, z, 1.4 + size, 7, GOLD, w, -dx * .4, -dy * .4)
      if (a >= BARED) this.p(HOOP, x, y, z, 0, 0, 0, .24, .2, .6 + size * .25, 0, 0, GOLD, 1.3)
    }
    a &= KEEN - 1
    if (a === FLESH && type >= 0) { this.bleed(SKIN[UNITS[type].race], x, y, z, dx, dy, size, w); if (this.many(.5 + size, 1)) this.p(GLOW, x, y, z, 0, 0, 0, .08 + size * .02, .13 + size * .12, .05, 0, 0, stuff.hot, 1.2); this.taste(stuff, x, y, z, size, w) }
    else if (a === HALO) { this.ripple(x, y, z, -dx, -dy, .15, .26 + size * .16, BLUE, 1.1); this.sparks(x, y, z, 1 + size, 5, BLUE, w, -dx * .5, -dy * .5) }
    else if (a === SHIELD) { const skin = type >= 0 ? SKIN[UNITS[type].race] : STUFF.steel; this.ripple(x, y, z, -dx, -dy, .1, .3 + size * .18, skin.hot, 1.05); if (skin.way === 'steel') this.sparks(x, y, z, 2 + size * 2, 8, stuff.hot, w, -dx, -dy, .6); else this.bleed(skin, x, y, z, -dx, -dy, size * .8, w) }
    else if (a === WALL) {
      const wall = this.wallAt(x, y)
      if (wall) { this.bleed(wall, x, y, z, -dx * .7, -dy * .7, size * 1.3, w); if (wall.way === 'steel') this.splints(x, y, z, size * 1.4, 4, .13, wall.bits, w, -dx * .4, -dy * .4) }
      else if (this.icy) { this.splints(x, y, z, 1 + size * 1.6, 3.6, .13, this.bits, w, -dx * .5, -dy * .5); this.p(DUST, x, y, z, -dx, -dy, .4, .6, .12, .4 + size * .16, 0, 2, this.bits, .4) }
      else { this.chips(x, y, z, 1 + size * 1.6, 3.6, .08 + size * .03, this.bits, w); this.p(DUST, x, y, z, -dx, -dy, .4, .6, .12, .4 + size * .16, 0, 2, this.pale, .4) }
      if (this.many(.4 + size, 1)) this.p(GLOW, x, y, z, 0, 0, 0, .1, .2 + size * .14, .08, 0, 0, stuff.mid, 1.2)
      this.taste(stuff, x, y, z, size, w); if (size > 1.2) this.p(SMOKE, x, y, z, -dx, -dy, .8, .8, .14, .5, 0, 1.5, stuff.smoke, .36)
    } else if (a === GROUND && this.many(.7 + size, w)) {
      this.p(DUST, x, y, .1, dx * 1.5, dy * 1.5, 1, .5, .1, .34, 0, 2.5, this.pale, .42); if (this.icy) this.splints(x, y, .1, .8, 2.6, .08, this.bits, w); else this.chips(x, y, .1, .6 + size, 2.6, .05, this.dirt, w)
      if (stuff.way === 'steel' || stuff.way === 'fire') this.sparks(x, y, .1, .7, 5, stuff.hot, w, dx * .3, dy * .3); if (size > .7 && this.many(.3, 1)) s.scar(SOOT, x, y, .3 + size * .2, .5)
    }
  }
  /** What comes off something that is hit. */
  private bleed({ way, mid, bits, smoke }: Stuff, x: number, y: number, z: number, dx: number, dy: number, size: number, w: number) {
    const n = 1.4 + size * 1.8
    if (way === 'acid') { this.drops(x, y, z, n, 2.4 + size * 1.4, .055 + size * .016, mid, w, dx, dy); if (size > .7) this.splints(x, y, z, size, 3.2, .1, bits, w, dx * .4, dy * .4) }
    else if (way === 'stone') { this.chips(x, y, z, n, 3 + size, .075 + size * .018, bits, w); if (size > .5 && this.many(.7, 1)) this.p(DUST, x, y, z, dx, dy, .3, .5, .08, .24 + size * .1, 0, 2, smoke, .36) }
    else if (way === 'light') this.shards(x, y, z, n, 2.6 + size, .075, mid, w, dx * .5, dy * .5)
    else { this.sparks(x, y, z, n * 1.2, 6 + size * 2, mid, w, dx * .4, dy * .4); if (size > .8) this.splints(x, y, z, size * .8, 3.4, .1, bits, w, dx * .3, dy * .3) }
  }
  /** What the weapon leaves behind: slime smokes, shadow lingers, light goes on glowing. */
  private taste({ way, smoke, mid }: Stuff, x: number, y: number, z: number, size: number, w: number) {
    if (way === 'acid') { if (this.many(.35 + size * .3, w)) this.p(SMOKE, x, y, z, 0, 0, .5, .55, .06, .18 + size * .08, -.2, 1, smoke, .3) }
    else if (way === 'void') { if (this.many(.4 + size * .3, w)) this.p(SMOKE, x, y, z, 0, 0, .1, .34, .09, .2 + size * .08, 0, 1, smoke, .6) }
    else if (way === 'light' && this.many(.4 + size * .4, w)) this.p(PETAL, x, y, z, swing(-1, 1), swing(-1, 1), swing(.4, 1.4), .7, .06, .03, 1.4, 1.6, mid, 1.1)
  }
  /** Somebody's own light goes out: the skin tears where he was hit, and its flakes fly. */
  private unveil(x: number, y: number, z: number, dx: number, dy: number, size: number, side: number, w: number) {
    const tone = this.packed[side] ?? BLUE; this.ripple(x - dx * size, y - dy * size, z, -dx, -dy, .1, .5 + size, tone, 1.4); this.p(HOOP, x, y, z, 0, 0, 0, .28, size * 1.1, size * 2.1, 0, 0, tone, 1.2)
    for (let k = this.many(9, w), a0 = rnd() * TAU; k > 0; k--) { const b = a0 + k * 2.399, up = swing(-.6, 1); this.p(SHARD, x + Math.cos(b) * size, y + Math.sin(b) * size, z + up * size, Math.cos(b) * 2.6 + dx * 3, Math.sin(b) * 2.6 + dy * 3, up * 2 + 1, swing(.4, .85), .12, .05, 8, 1.2, tone, 1.6) }
  }
  /** A shield gives way: its plates fly past the one who has carried it. */
  private disarm(x: number, y: number, z: number, dx: number, dy: number, side: number, type: number, id: number, w: number) {
    const race = type >= 0 ? UNITS[type].race : 'neutral', skin = SKIN[race], tone = this.packed[side] ?? WHITE
    if (id >= 0) this.bare.add(id)
    this.ripple(x, y, z, -dx, -dy, .1, 1, tone, 1.5, .4); this.p(STAR, x, y, z, 0, 0, 0, .1, .6, .2, 0, 0, skin.hot, 1.8)
    this.splints(x, y, z, 7, 4.6, .24, skin.way === 'steel' ? STEEL : skin.way === 'acid' ? skin.bits : skin.mid, w, dx * .5, dy * .5, 1.3); this.shards(x, y, z, 6, 4, .13, tone, w, dx * .5, dy * .5)
    if (skin.way === 'stone') this.dust(x, y, .7, 4, w, skin.smoke); else if (skin.way === 'acid') this.drops(x, y, z, 5, 3.4, .08, skin.mid, w); else this.sparks(x, y, z, 6, 8, skin.hot, w, dx * .5, dy * .5)
  }

  // ---- weapons ---------------------------------------------------------------------------------------------
  /** What leaves a barrel, a sling or a pair of jaws. With a soldier's number it begins where his weapon is, otherwise at the spot that is given. */
  private muzzle({ stuff, trail }: Style, arm: number, x: number, y: number, z: number, dx: number, dy: number, size: number, second: number, id: number, w: number) {
    const { s } = this, { way, hot, mid, light, smoke } = stuff, weapon = ARMS[arm], crowd = this.battle.crowd
    if (id >= 0 && s.troops.muzzle(id, second, at, crowd.turn[id])) { x = at[0]; z = at[1]; y = at[2] }
    const heavy = Math.min(2.6, (weapon.damage / 22) ** .5 * (weapon.splash ? 1.3 : 1)), quick = (weapon.burst ?? 1) > 2, gun = way === 'fire' || way === 'steel'
    if (gun) {
      // A tongue of fire ahead of the barrel, and the case that is thrown out beside it.
      const v = 5 + heavy * 2; this.p(SPARK, x + dx * .1, y + dy * .1, z, dx * v, dy * v, 0, .06 + heavy * .012, .06 + heavy * .055, .03, 0, 0, hot, 2, 4); this.p(GLOW, x + dx * .15, y + dy * .15, z, 0, 0, 0, .08, .13 + heavy * .11, .06, 0, 0, mid, 1.2)
      if (w > .3) { this.sparks(x, y, z, quick ? .7 : 1.4 + heavy, 7 + heavy * 2, hot, w, dx * 1.2, dy * 1.2, .3); if (quick && this.many(.5, w)) this.p(CASING, x - dx * .3, y - dy * .3, z, dy * swing(1.4, 3), -dx * swing(1.4, 3), swing(2, 3.6), swing(1, 1.8), .05, .05, 15, .2, GOLD) }
      if (heavy > 1.1) for (let k = this.many(heavy * 1.3, w); k > 0; k--) this.p(FIRE, x + dx * .2, y + dy * .2, z, dx * swing(1.5, 6) + swing(-.6, .6), dy * swing(1.5, 6) + swing(-.6, .6), swing(-.2, .6), swing(.13, .24), .07 * heavy, swing(.12, .2) * heavy, 0, 3, mid, .95)
    } else if (way === 'acid') { this.drops(x, y, z, 1 + heavy * 1.4, 2 + heavy, .05 + heavy * .012, mid, w, dx, dy); if (heavy > .8 && this.many(1, w)) this.p(SMOKE, x + dx * .2, y + dy * .2, z, dx * 1.4, dy * 1.4, .3, .6, .08, .2 + heavy * .1, 0, 2, smoke, .3) }
    else if (way === 'light' || way === 'relic') { this.ripple(x + dx * .12, y + dy * .12, z, dx, dy, 0, .15 + heavy * .13, mid, 1.2, .2); this.p(GLOW, x, y, z, 0, 0, 0, .1, .14 + heavy * .1, .05, 0, 0, hot, 1.2) }
    else if (way === 'void') { this.ripple(x + dx * .12, y + dy * .12, z, dx, dy, 0, .14 + heavy * .13, mid, 1, .22); if (this.many(.5 + heavy * .6, w)) this.p(SMOKE, x + dx * .2, y + dy * .2, z, dx * 1.5, dy * 1.5, .1, .4, .1, .16 + heavy * .12, 0, 2, smoke, .6) }
    else { if (trail === 'fire' || trail === 'spark') { for (let k = this.many(1 + heavy * 1.5, w); k > 0; k--) this.p(EMBER, x, y, z, dx * swing(1, 4) + swing(-1, 1), dy * swing(1, 4) + swing(-1, 1), swing(.5, 3), swing(.4, .8), .06, .02, 5, 1, hot, 1.5); this.p(GLOW, x, y, z, 0, 0, 0, .12, .14 + heavy * .12, .06, 0, 0, mid, 1.2) } if (this.many(.6 + heavy * .4, w)) this.p(DUST, x, y, z, dx, dy, .1, .4, .08, .2 + heavy * .1, 0, 2, smoke, .4) }
    if (heavy < 1.2) return
    s.light.flare(s.light.time, x, z, y, 2 + heavy * 1.4, .09, dim(light, way === 'acid' || way === 'void' ? .2 : .42))
    if (gun || way === 'stone') for (let k = this.many(heavy * .9, w); k > 0; k--) this.p(SMOKE, x + dx * .3, y + dy * .3, z, dx * swing(1, 4.5) + swing(-.4, .4), dy * swing(1, 4.5) + swing(-.4, .4), swing(.1, .8), swing(.5, 1.1), .1, .22 + heavy * .16, 0, 2.6, smoke, .38, .5)
    if (size > .7 && weapon.splash) this.dust(x - dx * .5, y - dy * .5, .5, 3, w)
  }
  /** Towers, turrets and cores. */
  private salvo(o: Struct) {
    const { s, battle } = this, w = s.near(o.x, o.y), weapon = ARMS[o.gun], dx = o.aimX - o.x, dy = o.aimY - o.y, d = hyp(dx, dy) || 1, style = styleOf(o.gun); if (!w || battle.time < 1) return
    this.weighing(.45, () => {
      if (weapon.kind === 'swing') {
        // The heart of a hive lashes out with its arms.
        const a = Math.atan2(dy, dx), far = Math.min(weapon.range + o.r, d + 1.5), c = this.hue(o.side, style.hue, .2); for (const k of [-1, 1]) s.traces.slash(o.x, 1.2 + k * .4, o.y, a, far, .5, c, .34, k * .16, k, 1, CLAWED)
        s.traces.mark(CRACKS, o.aimX, o.aimY, 1.7, [.24, .22, .16], 2.4, .8); this.dust(o.aimX, o.aimY, 1.1, 6, w); this.chips(o.aimX, o.aimY, .2, 6, 5, .1, this.dirt, w); this.drops(o.aimX, o.aimY, .4, 5, 4, .08, STUFF.acid.mid, w); return
      }
      if (weapon.kind === 'beam') return
      if (!s.works.mouth?.(o.id, at)) { at[0] = o.x + dx / d * o.r * .8; at[1] = 1.6 + o.r * .4; at[2] = o.y + dy / d * o.r * .8 }
      this.muzzle(style, o.gun, at[0], at[2], at[1], dx / d, dy / d, o.r, 0, -1, w)
      if (weapon.kind === 'lob' && weapon.splash! > 5) { s.jolt(.35, o.x, o.y); this.dust(o.x, o.y, o.r * 1.5, 12, w); if (style.stuff.way === 'fire' || style.stuff.way === 'void') this.mist(at[0], at[2], at[1], 1.8, 6, style.stuff.smoke, w, .5, 1.6, 1.4) }
    })
  }
  private sweep(x: number, y: number, z: number, dx: number, dy: number, size: number, side: number, arm: number, type: number, hand: number, w: number) {
    const { traces } = this.s, weapon = ARMS[arm], style = styleOf(arm), { edge, stuff } = style, a = Math.atan2(dy, dx), arc = Math.max(.5, (weapon.arc ?? 1.4) * .62), c = this.hue(side, style.hue, .3), reach = Math.max(.9, size * 1.02), r = type >= 0 ? RADIUS[type] : .4, mass = type >= 0 ? MASS[type] : 1, bx = x - dx * r, by = y - dy * r, power = Math.min(1.4, .8 + mass * .035), life = .2 + Math.min(.12, mass * .006)
    const way = weapon.way ?? 'slash', turn = hand & 1 ? -1 : 1, tx = bx + dx * reach * .86, ty = by + dy * reach * .86
    if (way === 'slash') { traces.slash(bx, z, by, a, reach, arc, c, life, turn * .34, turn, power, edge); if (weapon.look === 'saw') this.sparks(tx, ty, z, 2.4, 8, stuff.hot, w, -dy * turn * .9, dx * turn * .9, .35) }
    else if (way === 'smash') {
      traces.slash(bx, z * .5, by, a, reach * 1.05, 1.15, c, life, Math.PI / 2, -1, power, edge)
      if (mass > 1.5) { const g = Math.min(2.4, .6 + mass * .05); this.dust(tx, ty, g, 2 + g * 3, w); this.chips(tx, ty, .15, 1.5 + g * 2.4, 3 + g, .06 + g * .03, stuff.way === 'stone' ? stuff.bits : this.dirt, w); if (mass > 6) { traces.mark(CRACKS, tx, ty, g * 1.3, [.3, .26, .22], 3, .8); traces.mark(SHOCK, tx, ty, g * 1.6, [.7, .64, .56], .35, .7); this.s.jolt(.1 * g, tx, ty) } }
    } else if (way === 'scoop') { traces.slash(bx, z * .7, by, a, reach, 1.05, c, life, Math.PI / 2 - turn * .3, 1, power, edge); if (mass > 3) { this.dust(tx, ty, .5 + r * .4, 3, w); this.chips(tx, ty, .1, 3, 3.6, .07 + r * .03, this.dirt, w, 1.4) } }
    else if (way === 'thrust') { if (edge === CLAWED) traces.slash(bx, z, by, a, reach, .34, c, .16, 0, turn, power * .8, edge); else { traces.beam(LASER, bx, z, by, bx + dx * reach * 1.15, z, by + dy * reach * 1.15, c, .07 + r * .06, .15, power); this.ripple(tx, ty, z, dx, dy, 0, .3, stuff.mid, .9, .2) } }
    else { traces.mark(FAN, bx, by, reach * 1.25, dim(c, .8), .28, .6, arc * .8, dx, dy); this.ripple(bx + dx * reach * .6, by + dy * reach * .6, z * .8, dx, dy, 0, reach * .5, this.packed[side] ?? WHITE, .7, .24); if (mass > 2.5) this.dust(tx, ty, .4, 2, w) }
  }
  /** What is there at once: rays, lightning, streams, the pull of something heavy. */
  private beam(style: Style, arm: number, x: number, y: number, z: number, ex: number, ey: number, ez: number, side: number, by: number, w: number) {
    const { s, battle } = this, { traces } = s, weapon = ARMS[arm], { stuff, beam } = style, c = this.hue(side, style.hue, style.tint), heavy = Math.min(2.2, (weapon.damage / 22) ** .5)
    if (by >= 0) { if (s.troops.muzzle(by, 0, at, 0)) { x = at[0]; z = at[1]; y = at[2] } }
    else for (const o of battle.structs) if (o.gun === arm && Math.abs(o.x - x) + Math.abs(o.y - y) < o.r + .5) { if (s.works.mouth?.(o.id, at)) { x = at[0]; z = at[1]; y = at[2] } break }
    const life = beam === ARC_ ? .3 : beam === PRISM ? .32 : beam === SUNBEAM ? .26 : beam === STREAM ? .42 : beam === DRAG ? .44 : .14 + heavy * .05, d = hyp3(ex - x, ey - y, ez - z) || 1, dx = (ex - x) / d, dy = (ey - y) / d
    traces.beam(beam, x, z, y, ex, ez, ey, c, style.thick * (.6 + heavy * .4), life, style.power, beam === SUNBEAM ? 0 : 1)
    if (by >= 0 && heavy > .8) this.ripple(x + dx * .1, y + dy * .1, z, dx, dy, 0, .16 + heavy * .1, stuff.mid, 1, .2)
    this.p(GLOW, x, y, z, 0, 0, 0, .12, .14 + heavy * .1, .06, 0, 0, stuff.hot, 1.2); this.p(GLOW, ex, ey, ez, 0, 0, 0, .14, .18 + heavy * .14, .07, 0, 0, stuff.hot, 1.3)
    if (beam === DRAG) { this.shards(ex, ey, ez, 1 + heavy, 2.4, .08, stuff.mid, w, -dx * .8, -dy * .8); if (this.many(.8, w)) this.p(SMOKE, ex, ey, ez, -dx * 2, -dy * 2, .1, .4, .14, .3, 0, 1, stuff.smoke, .6) }
    else if (beam === STREAM) { this.chips(ex, ey, ez, 1 + heavy, 3.4, .08, stuff.bits, w, 1, 1.4); for (let k = this.many(1 + heavy * 1.6, w); k > 0; k--) this.p(EMBER, ex, ey, ez, swing(-2, 2), swing(-2, 2), swing(1, 4), swing(.4, .9), .06, .02, 6, .5, stuff.hot, 1.5); this.p(SMOKE, ex, ey, ez, -dx, -dy, .8, .7, .12, .4, 0, 1, stuff.smoke, .4, .6) }
    else if (beam === SUNBEAM || beam === PRISM) { this.motes(ex, ey, ez, .8 + heavy, 2, stuff.mid, w, 1, .6); if (heavy > 1.2) this.ripple(ex, ey, .06, 0, 0, 1, .4 + heavy * .3, stuff.mid, .9, .4) }
    else this.sparks(ex, ey, ez, 1.4 + heavy * 1.6, 7, stuff.mid, w, -dx * .5, -dy * .5)
    if (heavy > 1.4) s.light.flare(s.light.time, ex, ez, ey, 2.4 + heavy * 1.6, .12, dim(c, .6))
  }
  /** Fire that is breathed over a whole sector: thin and bright where it leaves, torn and dark where it ends. */
  private breathe({ stuff }: Style, x: number, y: number, z: number, dx: number, dy: number, far: number, arc: number, by: number, w: number) {
    const { s } = this; if (by >= 0 && s.troops.muzzle(by, 0, at, 0)) { x = at[0]; z = at[1]; y = at[2] }
    const a0 = Math.atan2(dy, dx), life = .44
    for (let k = this.many(8, w), n = k; k > 0; k--) { const a = a0 + (k / n - .5 + swing(-.12, .12)) * arc * .9, v = far / life * swing(1, 1.7); this.p(FIRE, x, y, z, Math.cos(a) * v, Math.sin(a) * v, swing(-.5, .4), life * swing(.7, 1.1), .08, swing(.34, .68), -1.4, 1.9, stuff.mid, .95, 0, rnd() * .14) }
    for (let k = this.many(2.4, w); k > 0; k--) { const a = a0 + swing(-.5, .5) * arc, v = far * swing(1, 2.4); this.p(EMBER, x, y, z, Math.cos(a) * v, Math.sin(a) * v, swing(.4, 2.4), swing(.5, 1.1), .06, .02, 3, 1, stuff.hot, 1.6) }
    if (this.many(.5, w)) this.p(SMOKE, x + dx * far * .7, y + dy * far * .7, .6, dx * 2, dy * 2, 1, 1.1, .2, .7, -.2, 1.2, stuff.smoke, .3, .5)
    if (this.many(.3, 1)) { s.scar(SCALD, x + dx * far * .6, y + dy * far * .6, far * .28, .35); s.traces.mark(HEAT, x + dx * far * swing(.4, .9), y + dy * far * swing(.4, .9), far * .2, dim(stuff.light, .6), 1.8, .8) } s.light.flare(s.light.time, x + dx * far * .4, z + .4, y + dy * far * .4, far, .2, dim(stuff.light, .35))
  }

  // ---- skills ----------------------------------------------------------------------------------------------
  /** Somebody stamps, lands or falls: the ground bursts, and a wall of dust runs out. */
  private quake(x: number, y: number, r: number, side: number, type: number, w: number) {
    const { s } = this, stuff = this.stuffOf(side), hot = stuff.way === 'stone', c = this.hue(side, stuff.light, .15)
    s.traces.mark(CRACKS, x, y, r * 1.1, hot ? c : dim(c, .22), 4.5, 1); s.traces.mark(SHOCK, x, y, r * 1.2, dim(c, .5), .5, .95); if (hot && r > 2.4) s.traces.mark(HEAT, x, y, r * .7, c, 3, .8)
    this.dust(x, y, r * .8, 5 + r * 2.4, w); this.dust(x, y, r * 1.1, 2 + r * 1.4, w, this.pale, 1.2, .1); this.chips(x, y, .2, 5 + r * 3, 4.6 + r * .8, .12, this.bits, w, 1.2); if (r > 3) this.mist(x, y, .3, r * .7, 5, this.dirt, w, .36, 1.4, .9)
    s.scar(CRATER, x, y, r * .6, .6); s.jolt(.06 * r + (type >= 0 ? MASS[type] * .006 : 0), x, y); s.light.flare(s.light.time, x, 1, y, r * 1.8, .18, dim(c, .4))
  }
  /** Somebody leaves the ground: rockets, muscles or a step of light. */
  private leapt(x: number, y: number, dx: number, dy: number, size: number, side: number, type: number, w: number) {
    const race = type >= 0 ? UNITS[type].race : 'neutral', stuff = race === 'neutral' ? STUFF.steel : OF_RACE[race]; this.dust(x, y, .5 + size * .5, 5, w)
    if (stuff.way === 'fire') { for (let k = this.many(6, w); k > 0; k--) this.p(FIRE, x + swing(-.2, .2), y + swing(-.2, .2), swing(.3, .9), -dx * .6 + swing(-1, 1), -dy * .6 + swing(-1, 1), -swing(2, 5), swing(.2, .4), .12, swing(.24, .42), 0, 2, stuff.mid, .95, 0, rnd() * .12); this.mist(x, y, .2, .9, 4, stuff.smoke, w, .4, 1, .3) }
    else if (stuff.way === 'light') { this.motes(x, y, .4, 7, 1.6, stuff.mid, w, 1.6); this.s.traces.mark(RIPPLES, x, y, 1.6, dim(stuff.light, .7), .6, .9) }
    else if (stuff.way === 'acid') this.drops(x, y, .3, 5, 3, .07, stuff.mid, w); else this.chips(x, y, .2, 5, 4, .1, this.dirt, w)
    for (let k = this.many(4, w); k > 0; k--) this.p(SPARK, x + swing(-.5, .5), y + swing(-.5, .5), .2, dx * 4, dy * 4, swing(4, 8), .3, .03, .015, 9, 1, this.packed[side], .9, 5)
  }
  /** A shield bearer strikes out all around him, or an armour throws back whatever has hit it: each people in its own way. */
  private pulse(x: number, y: number, r: number, side: number, type: number, armour: number, w: number) {
    const { s } = this, { traces } = s, stuff = type >= 0 ? OF_RACE[UNITS[type].race as RaceId] ?? STUFF.steel : this.stuffOf(side), c = this.hue(side, stuff.light, .4, .7)
    traces.mark(SHOCK, x, y, r * 1.1, c, .42, 1); this.dust(x, y, r * .7, 5 + r * 2, w); s.jolt(.08, x, y)
    if (armour) { this.sparks(x, y, .8, 12, 11, STUFF.steel.hot, w, 0, 0, 1, 4); this.splints(x, y, .8, 7, 7, .2, STUFF.steel.bits, w); for (let k = this.many(6, w), a0 = rnd() * TAU; k > 0; k--) { const a = a0 + k * 2.399; this.p(SMOKE, x + Math.cos(a) * .8, y + Math.sin(a) * .8, .6, Math.cos(a) * r * 1.8, Math.sin(a) * r * 1.8, .3, swing(.5, .9), .16, .5, 0, 2.6, STUFF.fire.smoke, .42, .7) } s.light.flare(s.light.time, x, 1, y, r * 2, .12, [1.2, .8, .4]); return }
    if (stuff.way === 'acid') { this.splints(x, y, .7, 12, 8, .26, stuff.bits, w); this.drops(x, y, .6, 6, 5, .07, stuff.mid, w) }
    else if (stuff.way === 'stone') { traces.mark(CRACKS, x, y, r, dim(stuff.light, .6), 2.6, .8); this.chips(x, y, .4, 12, 6, .13, stuff.bits, w) }
    else if (stuff.way === 'light') { traces.mark(RIPPLES, x, y, r * 1.2, c, .7, 1); this.motes(x, y, .6, 9, r * 2, stuff.mid, w) }
    else if (stuff.way === 'void') { this.p(HOOP, x, y, .8, 0, 0, 0, .26, r * .9, r * .15, 0, 0, stuff.mid, 1.2); this.shards(x, y, .7, 9, 7, .1, stuff.mid, w); this.sparks(x, y, .7, 6, 8, STUFF.steel.hot, w) }
    else { this.p(HOOP, x, y, .9, 0, 0, 0, .3, .4, r * .95, 0, 0, this.packed[side] ?? WHITE, 1.3); this.sparks(x, y, .7, 8, 9, WHITE, w) }
  }
  /** A claw on a chain, or a line of data that takes hold of somebody. */
  private hooked(x: number, y: number, z: number, dx: number, dy: number, side: number, a: number, type: number, id: number, w: number) {
    const { s: { traces }, battle: { crowd } } = this
    if (a > 2) { this.sparks(x, y, z, 6, 6, VIOLET, w); this.p(HOOP, x, y, z, 0, 0, 0, .25, .4, .9, 0, 0, VIOLET, 1); return }
    if (a > 1) { traces.beam(ARC_, x, z, y, dx, 1.2, dy, HACK, .2, .22, .7, .5); return }
    if (a) { traces.beam(ARC_, x, z, y, dx, 1.2, dy, HACK, .34, .7, 1.1, .8); traces.beam(LASER, x, z, y, dx, 1.2, dy, HACK, .05, .6, .6) }
    else { let by = crowd.top - 1; while (by >= 0 && (crowd.type[by] !== type || Math.abs(crowd.x[by] - x) + Math.abs(crowd.y[by] - y) > .4)) by--; this.ropes.push({ x, y, z, by, prey: id, gen: crowd.gen[id], side, at: this.s.sparks.now }); this.sparks(dx, dy, 1, 5, 6, STUFF.steel.hot, w); this.p(HOOP, dx, dy, 1, 0, 0, 0, .2, .7, .25, 0, 0, WHITE, 1) }
  }
  private readonly balm = (side: number) => { const race = this.races[side]; return race && race !== 'human' ? OF_RACE[race].mid : MINT }
  /** A little health comes back: a small sign in the matter of his people. */
  private healed(x: number, y: number, z: number, side: number, w: number) { if (!this.many(.8, w)) return; const race = this.races[side], tone = this.balm(side), px = x + swing(-.3, .3), py = y + swing(-.3, .3); if (race === 'swarm') this.p(BUBBLE, px, py, z + .3, 0, 0, swing(.6, 1.2), .9, .04, .11, 0, 0, tone); else if (race === 'radiant' || race === 'meteor') this.p(PETAL, px, py, z + .4, 0, 0, swing(.8, 1.5), .9, .08, .03, 0, .4, tone, 1.2); else this.p(PLUS, px, py, z + .6, 0, 0, swing(1, 1.7), .8, .1, .14, 0, 0, tone, 1.1) }
  private mended(x: number, y: number, z: number, dx: number, dy: number, size: number, side: number, foe: number, id: number, w: number) {
    const { s, battle: { crowd } } = this, { traces } = s, tone = this.balm(side), c: Rgb = this.races[side] === 'radiant' ? [1.3, 1.15, .7] : HEALING
    // Somebody is raised again.
    if (size > 1) { traces.beam(SUNBEAM, dx, 8, dy, dx, .2, dy, c, .5, .9, .9); traces.mark(this.races[side] === 'radiant' ? ROSETTE : RUNE, dx, dy, 1.6, c, 1.4, .8, .3); this.motes(dx, dy, .4, 8, 1, tone, w, 1.8, 1.2); return }
    const ex = foe >= 0 ? crowd.x[foe] : dx, ey = foe >= 0 ? crowd.y[foe] : dy, ez = foe >= 0 ? crowd.z[foe] + HEIGHT[crowd.type[foe]] * .6 : 1
    if (id >= 0 && s.troops.muzzle(id, 0, at)) { x = at[0]; z = at[1]; y = at[2] }
    traces.beam(MEND, x, z, y, ex, ez, ey, c, .1, .5, .95); this.p(HOOP, ex, ey, ez * .4, 0, 0, 0, .45, .3, .7, 0, 0, tone, .8); this.healed(ex, ey, ez, side, w)
  }
  /** The earth is thrown up from below. */
  private fountain(x: number, y: number, r: number, w: number) {
    const { s } = this
    s.traces.mark(CRACKS, x, y, r * 1.3, [.22, .18, .14], 4, 1); s.traces.mark(SHOCK, x, y, r * 1.5, [.6, .5, .4], .45, .8); this.dust(x, y, r, 5 + r * 3, w)
    for (let k = this.many(10 + r * 9, w); k > 0; k--) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * .8, v = swing(.4, 2.2) * (1 + r * .2); this.p(CHIP, x + Math.cos(a) * d, y + Math.sin(a) * d, .2, Math.cos(a) * v, Math.sin(a) * v, swing(5, 11) * (.7 + r * .09), swing(1.4, 2.6), swing(.08, .26) * (.7 + r * .12), .12, 16, .2, k % 3 ? this.dirt : this.bits) }
    // The earth stands up like a wall for a moment.
    if (r > 2) for (let k = 0, n = Math.round(r * 2.2); k < n; k++) { const a = k * 2.399, d = r * swing(.15, .8); this.p(SMOKE, x + Math.cos(a) * d, y + Math.sin(a) * d, .3, Math.cos(a) * 1.2, Math.sin(a) * 1.2, swing(7, 12), swing(.9, 1.5), .4, r * swing(.24, .34), 9, 1, this.pale, .72, 0, d / r * .14) }
    for (let k = this.many(4 + r * 2, w); k > 0; k--) this.p(SMOKE, x + swing(-.5, .5) * r, y + swing(-.5, .5) * r, .2, swing(-.8, .8), swing(-.8, .8), swing(2.6, 6), swing(.7, 1.3), .2, .4 + r * .16, 5, 1.4, this.pale, .5)
    s.jolt(.06 * r, x, y)
  }
  /** A dome comes down: its panes fall from where it was struck last, and dust runs out from under it. */
  private collapsed(x: number, y: number, r: number, side: number, id: number, w: number) {
    const { s } = this, hit = this.hits.get(id), stuff = this.stuffOf(side), tone = this.packed[side] ?? BLUE, l = hit ? hyp3(hit.x, hit.y, hit.z) || 1 : 1
    this.ruins.push({ x, y, r, side, at: s.sparks.now, hit: hit ? [hit.x / l, hit.z / l, hit.y / l] : [0, 1, 0] }); s.traces.mark(SHOCK, x, y, r * 1.45, dim(this.hue(side, [.9, 1, 1.2], .5), .6), .8, 1.1); s.jolt(.3, x, y); this.dust(x, y, r, 14, w)
    for (let k = this.many(70, w), a0 = rnd() * TAU; k > 0; k--) {
      const b = a0 + k * 2.399, up = Math.sqrt(rnd()) * .96, h = Math.sqrt(1 - up * up), nx = Math.cos(b) * h, ny = Math.sin(b) * h, late = hit ? Math.acos(Math.max(-1, Math.min(1, (nx * hit.x + ny * hit.y + up * hit.z) / l))) * .16 : rnd() * .2
      this.p(k % 3 ? SHARD : SPLINT, x + nx * r, y + ny * r, up * r * .82, nx * swing(.4, 2.4), ny * swing(.4, 2.4), swing(-1, 1.4), swing(1, 2), .24, .12, 7, .5, k % 3 ? tone : stuff.mid, k % 3 ? 1.4 : 1.2, 0, late)
    }
  }

  // ---- the end of somebody -----------------------------------------------------------------------------------
  /** How somebody leaves: people are called home by a thread of light, machines blow up, bugs run out, stones crumble, light rises, shadows fall in. */
  private leave(x: number, y: number, z: number, dx: number, dy: number, size: number, side: number, type: number, w: number) {
    const { race, giant, id } = UNITS[type], tone = this.packed[side] ?? WHITE, h = HEIGHT[type], { traces } = this.s, skin = SKIN[race], machine = !!IS_WHEELED[type] || !!giant || race !== 'neutral' && UNITS[type].armor === 'air'
    if (side === this.projected) { this.fadeOut(x, y, z, size, h, w); if (giant) { traces.mark(SHOCK, x, y, 9, dim(PALE, .6), 1, 1); this.after(.4, () => this.fadeOut(x, y, z, size * 1.6, h * 1.2, w)) } return }
    if (WHEELED.has(id)) { this.wreck(x, y, z, size, w); return }
    if (id === 'child') { this.crumble(x, y, z, h, w); return }
    if (giant) {
      this.weighing(1, () => this.burst(x, y, z + h * .4, 2.4, race === 'human' ? STUFF.fire : skin, w, true, 1.1))
      this.after(.35, () => this.burst(x + swing(-1, 1), y + swing(-1, 1), h * .6, 1.4, race === 'human' ? STUFF.fire : skin, w, false)); this.after(.75, () => { this.burst(x, y, .5, 3, race === 'human' ? STUFF.fire : race === 'dark' ? STUFF.void : skin, w, true, 1.1, .9); this.splints(x, y, h * .4, 14, 7, .34, skin.bits, w); this.s.jolt(.4, x, y) }); return
    }
    if (race === 'human' || race === 'neutral' || race === 'dark') {
      if (machine) { this.burst(x, y, z + h * .35, .7 + size * .7, race === 'dark' ? STUFF.void : STUFF.fire, w, z < 1, .85); if (size > 1 && z < 1) this.smoulder(x, y, size, race === 'dark' ? STUFF.steel.smoke : STUFF.fire.smoke, w); this.splints(x, y, z + h * .4, 3 + size * 4, 5, .14 + size * .06, skin.bits, w, dx * .1, dy * .1) }
      if (race === 'dark') { this.sparks(x, y, z + h * .4, 3 + size * 3, 7, skin.mid, w); this.splints(x, y, z + h * .4, 2 + size * 3, 4, .12, STUFF.void.bits, w); this.p(HOOP, x, y, z + h * .5, 0, 0, 0, .22, size * 1.4, size * .2, 0, 0, STUFF.void.mid, .9); this.mist(x, y, z + h * .3, .5 + size * .5, 1.5 + size * 2, STUFF.void.smoke, w, .55, .7, .5) }
      else { traces.beam(LASER, x, .1, y, x, 2.6 + h * 1.1, y, this.tones[side] ?? this.tones[2], .05 + size * .05, .45, .7); for (let k = this.many(2 + size * 2.4, w); k > 0; k--) this.p(GLOW, x + swing(-.6, .6) * size, y + swing(-.6, .6) * size, z + rnd() * h * .6, 0, 0, swing(2, 5), swing(.35, .7), .07, .03, 0, .4, tone, 1.1, 2) }
    } else if (race === 'swarm') {
      this.drops(x, y, z + h * .4, 5 + size * 6, 3 + size * 1.6, .075 + size * .04, skin.mid, w, dx * .1, dy * .1); this.splints(x, y, z + h * .4, 2 + size * 3, 3.6, .1 + size * .06, skin.bits, w)
      if (size > .5) { traces.mark(PUDDLE, x, y, size * 1.5, skin.light, 6, .9); this.s.scar(SLIME, x, y, size * 1.3, .4); for (let k = this.many(size * 3, w); k > 0; k--) this.p(BUBBLE, x + swing(-1, 1) * size, y + swing(-1, 1) * size, .06, 0, 0, swing(.1, .4), swing(.5, 1.1), .04, .08 + size * .07, 0, 0, skin.mid, 1, 0, rnd()) }
    } else if (race === 'meteor') { this.chips(x, y, z + h * .4, 5 + size * 7, 3.4 + size * 1.4, .11 + size * .08, skin.bits, w, 1, 1.15); this.dust(x, y, .5 + size * .6, 2 + size * 2, w, skin.smoke); this.p(GLOW, x, y, z + h * .5, 0, 0, 0, .35, size * .9, size * .3, 0, 0, skin.mid, .9); this.sparks(x, y, z + h * .4, 2 + size * 3, 5, skin.hot, w) }
    else { this.motes(x, y, z + h * .4, 5 + size * 5, 1.1 + size, skin.mid, w, 1.8, 1.2); this.shards(x, y, z + h * .4, 2 + size * 3, 3, .1 + size * .03, skin.hot, w); this.p(GLOW, x, y, z + h * .5, 0, 0, 1.4, .5, size * .8, size * .3, 0, 0, skin.hot, .9); if (size > .8) traces.mark(RIPPLES, x, y, size * 2, dim(skin.light, .6), .8, .9) }
  }
  /** An old order goes out: its lines come apart and rise, and nothing is left on the ground. */
  private fadeOut(x: number, y: number, z: number, size: number, h: number, w: number) {
    for (let k = this.many(5 + size * 7, w); k > 0; k--) this.p(SPARK, x + swing(-1, 1) * size, y + swing(-1, 1) * size, z + rnd() * h, 0, 0, swing(1.2, 4), swing(.35, .8), .04, .016, 0, .4, PALE_DOT, 1.1, 5, rnd() * .2)
    this.p(HOOP, x, y, z + h * .5, 0, 0, 0, .35, size * .5, size * 1.3, 0, 0, PALE_DOT, .8)
  }
  /** A bus or a ship breaks down: the engine goes, parts fly, and it smokes for a while where it stopped. */
  private wreck(x: number, y: number, z: number, size: number, w: number) {
    const { s } = this
    this.weighing(1, () => { this.burst(x, y, z + .8, 1.5 + size * .3, STUFF.fire, w, true, .9) }); this.smoulder(x, y, 2, STUFF.fire.smoke, w); s.jolt(.35, x, y); s.scar(SOOT, x, y, 2 + size * .5, .9)
    this.splints(x, y, z + .8, 12 + size * 5, 6, .22, STEEL, w); this.chips(x, y, z + .8, 7, 5, .13, this.packed[2] ?? GOLD, w); this.after(.32, () => this.burst(x + swing(-.8, .8), y + swing(-.8, .8), z + 1, 1.1, STUFF.fire, w, false, .7))
  }
  /** What has burnt out goes on smoking for some seconds, with a flame here and there. */
  private smoulder(x: number, y: number, size: number, tone: number, w: number) {
    this.weighing(.75, () => { if (this.many(1.4, w)) this.column(x, y, 1.1 + size * .5, tone, 4.2, 1); for (let k = this.many(5 + size * 3, w); k > 0; k--) this.p(FLAME, x + swing(-.7, .7) * size, y + swing(-.5, .5) * size, .1, 0, 0, .3, swing(.5, .8), .16, .3 + size * .12, 0, 0, STUFF.fire.mid, .9, 0, .3 + rnd() * 2.4) })
  }
  /** Somebody made of pebbles comes apart: they roll away, dust settles, and the warm light in them goes out last. */
  private crumble(x: number, y: number, z: number, h: number, w: number) {
    for (let k = this.many(16, w); k > 0; k--) { const a = rnd() * TAU, v = swing(.8, 3.2); this.p(CHIP, x, y, z + rnd() * h, Math.cos(a) * v, Math.sin(a) * v, swing(1, 3.4), swing(1.6, 3), swing(.12, .24), .14, 15, .6, STUFF.stone.bits, .8) }
    this.dust(x, y, 1, 9, w); this.p(GLOW, x, y, z + h * .6, 0, 0, .5, 1.3, .6, .12, 0, 0, STUFF.stone.mid, .8)
  }
  /** The arm of a quarry machine has come down on the rock. */
  bite(x: number, y: number) {
    const { s } = this, w = s.near(x, y); if (!w) return
    this.chips(x, y, 1.1, 18, 6.5, .17, this.bits, w, 1.3); this.splints(x, y, 1, 8, 5, .2, this.bits, w); this.dust(x, y, 1.9, 11, w); this.sparks(x, y, 1.2, 6, 7, STUFF.steel.hot, w); s.traces.mark(SHOCK, x, y, 3.2, [.42, .34, .26], .4, .8); s.jolt(.3, x, y)
  }

  // ---- what the whole battle hears about -----------------------------------------------------------------------
  private act(e: Fx) {
    const { s } = this, { traces, works } = s, { x, y, side, a, b, id, n } = e, w = Math.max(.35, s.near(x, y)), tone = this.tones[side] ?? this.tones[2], packed = this.packed[side] ?? WHITE, stuff = side < 2 ? this.stuffOf(side) : STUFF.steel
    const column = (seconds: number, wide: number, c: Rgb = tone) => traces.beam(SUNBEAM, x, 22, y, x, .1, y, c, wide * .8, seconds, 1)
    switch (e.k) {
      case 'raze': this.razed(x, y, a, side, id === 'core', stuff, tone); return
      case 'build': case 'upgrade': { const r = e.k === 'build' ? a : b; traces.mark(RUNE, x, y, r * 1.5 + 1, tone, 1.7, 1); traces.mark(SHOCK, x, y, r * 2, dim(tone, .6), .7, .8); column(1.2, r * .5); this.dust(x, y, r, 12, w); for (let k = 0; k < (e.k === 'upgrade' ? 22 : 12); k++) { const c = rnd() * TAU; this.p(k % 3 ? SPARK : PLUS, x + Math.cos(c) * r, y + Math.sin(c) * r, rnd() * 1.4, 0, 0, swing(3, 8), swing(.5, 1.3), k % 3 ? .05 : .09, .03, 0, .6, packed, 1.4, k % 3 ? 3 : 0, rnd() * .9) } return }
      case 'sell': this.dust(x, y, a, 12, w); traces.mark(SHOCK, x, y, a * 2, dim(AMBER, .6), .5); return
      case 'learn': column(1.8, 1.3, AMBER); traces.mark(AURA, x, y, 9, AMBER, 1.6, .9, 2.02); return
      case 'squad': works.kick(n); this.dust(x, y, 1.6, 4, w); this.p(GLOW, x, y, 1.6, 0, 0, 0, .5, 1.1, .5, 0, 0, packed, .7); return
      case 'gold': if (side === 0) for (let k = this.many(Math.min(8, 2 + a * .06), w); k > 0; k--) this.p(SHARD, x + swing(-1, 1), y + swing(-1, 1), 1, swing(-2, 2), swing(-2, 2), swing(4, 7), 1.1, .11, .08, 11, .3, GOLD, 1.8); return
      case 'cast': this.announce(x, y, a, b, side, id, w); return
      case 'volley': this.call(x, y, tone, 0, packed); this.calls.push({ id: 'volley', side, x, y, at: s.sparks.now }); return
      case 'hatch': this.burst(x, y, .6, 1.8, STUFF.acid, w, true, .7); return
      case 'chest': for (let k = 0; k < 50; k++) this.p(SHARD, x, y, 5, swing(-6, 6), swing(-6, 6), swing(6, 14), 1.8, .14, .1, 12, .3, GOLD, 1.9, 0, rnd() * .5); return
      case 'strike': this.land(x, y, a, side, id, w); return
      case 'retool': traces.mark(RUNE, x, y, a * 1.4 + .8, AMBER, 7, .7); this.sparks(x, y, 1.4, 12, 6, GOLD, w); return
      case 'sweep': if (!s.sweep?.(side, x, y)) { traces.mark(SWEEP, x, y, 58, tone, 2.6, .8); traces.mark(SWEEP, x, y, 30, tone, 1.6, .6) } traces.beam(LASER, x, 4, y, x, 40, y, tone, .3, .8, 1); return
      case 'march': case 'gate': traces.mark(AURA, x, y, 6, tone, .9, 1, 1.02); if (e.k === 'gate') { works.kickPlace(n); this.p(GLOW, x, y, 2, 0, 0, 0, .5, 1.6, .7, 0, 0, packed, .9) } return
      case 'capture': column(2.2, 2); traces.mark(SHOCK, x, y, 13, dim(tone, .6), .9, 1.2); traces.mark(RUNE, x, y, 7.4, tone, 2, 1.1); works.kickPlace(n); for (let k = 0; k < 30; k++) { const c = rnd() * TAU; this.p(SPARK, x + Math.cos(c) * 5, y + Math.sin(c) * 5, .3, 0, 0, swing(4, 11), swing(.6, 1.4), .055, .025, 0, .6, packed, 1.6, 4, rnd() * .5) } return
      case 'siteup': column(1.6, 1.5, AMBER); traces.mark(RUNE, x, y, 7, AMBER, 1.8, 1); works.kickPlace(n); return
      case 'sally': traces.mark(AURA, x, y, 9, tone, .8, 1, 1.02); return
      case 'gift':
        works.kickPlace(n)
        if (id === 'pulsar') { column(1.4, 1, [.7, 1.2, 1.7]); for (let k = 0; k < 3; k++) traces.mark(SHOCK, x, y, 26 + k * 12, [.35, .6, .95], 1.4, .8, 1, 0, 0, k * .22) }
        else if (id === 'nano') { for (let k = 0; k < 36; k++) this.p(GLOW, x, y, 4, swing(-9, 9), swing(-9, 9), swing(-1, 2), swing(1, 2.2), .2, .07, 0, .5, MINT, 1.1); traces.mark(AURA, x, y, 30, HEALING, 1.6, .8, 1.02) }
        else if (id === 'skygun' && works.barrel(n, at)) { this.weighing(1, () => { this.flash(at[0], at[2], at[1], 2.4, STUFF.fire, 1, 1.2); this.mist(at[0], at[2], at[1], 2.4, 9, STUFF.fire.smoke, 1, .5, 1.6, 1.6); this.sparks(at[0], at[2], at[1], 10, 12, STUFF.fire.hot, 1) }); this.dust(x, y, 4, 10, w); s.jolt(.5, x, y) }
        return
      case 'omen': this.omen(e, w); return
      case 'lit': {
        // The gate opens: a pillar of light that reaches out of the picture, and rings that run over the whole field.
        const c: Rgb = [1.1, 1.5, 2.2]
        s.linger(2.2); s.jolt(1.1, x, y); traces.beam(SUNBEAM, x, 130, y, x, 0, y, c, 7.5, 3.4, 1.4); traces.beam(SUNBEAM, x, 130, y, x, 0, y, [2, 2, 2], 2.4, 3.2, 1.4)
        for (let k = 0; k < 5; k++) traces.mark(SHOCK, x, y, 26 + k * 17, dim(c, .7), 1.8, 1.3, 1, 0, 0, k * .3)
        for (let k = this.many(80, 1); k > 0; k--) { const b = rnd() * TAU, d = swing(1, 9); this.p(k % 3 ? GLOW : PLUS, x + Math.cos(b) * d, y + Math.sin(b) * d, .3, 0, 0, swing(5, 15), swing(1.2, 2.8), .14, .05, 0, .2, WHITE, 1.6, 0, rnd() * 1.4) }
        return
      }
      case 'crate': this.burst(x, y, 1, 1.4, STUFF.light, w, false, .8); for (let k = 0; k < 20; k++) this.p(SHARD, x, y, 1.4, swing(-5, 5), swing(-5, 5), swing(5, 11), 1.5, .13, .09, 12, .3, GOLD, 1.8); return
      case 'beaten': case 'raid': case 'hunt': case 'tower': return
    }
  }
  /** A building comes down: it blows up from the inside, floor by floor, and smokes for a while. For a core the whole field holds its breath. */
  private razed(x: number, y: number, a: number, side: number, core: boolean, stuff: Stuff, tone: Rgb) {
    const { s } = this, r = Math.max(1.4, a), bits = side < 2 && this.races[side] ? SKIN[this.races[side]!].bits : STEEL, main = stuff.way === 'steel' ? STUFF.fire : stuff
    this.burst(x, y, 1, r * 1.35, main, 1, true, 1.15); s.jolt(core ? 2.4 : .55, x, y); this.splints(x, y, r * .6, 8 + r * 5, 5 + r, .3, bits, 1); this.dust(x, y, r * 1.8, 8 + r * 4, 1, this.pale, 1.7); this.column(x, y, r * (core ? 1.6 : 1.2), stuff.way === 'light' ? STUFF.steel.smoke : stuff.smoke, core ? 5 : 2.4, 1, .7)
    for (let k = 1; k < (core ? 12 : 4); k++) this.after(k * (core ? .19 : .24) + rnd() * .1, () => { const d = rnd() * r, c = rnd() * TAU; this.burst(x + Math.cos(c) * d, y + Math.sin(c) * d, swing(.4, core ? 5 : 2.4), r * swing(.4, .7), k % 2 ? STUFF.fire : stuff, 1, false, .9, .8); if (core) s.jolt(.5, x, y) })
    s.traces.mark(SHOCK, x, y, r * (core ? 8 : 3.4), dim(stuff.light, .5), core ? 1.4 : .7, 1.2); s.scar(CRATER, x, y, r * 1.5, 1)
    if (core) { s.linger(1.6); for (let k = 0; k < 4; k++) this.after(k * .4, () => s.traces.mark(SHOCK, x, y, 14 + k * 9, dim(tone, .7), 1.2, 1.3)); this.after(1.5, () => { this.burst(x, y, 2, r * 2.6, main, 1, true, 1.3, 1); s.traces.beam(SUNBEAM, x, 90, y, x, 0, y, tone, 3, 2.4, 1.5) }) }
  }

  // ---- tactics ---------------------------------------------------------------------------------------------------
  /** Something is about to happen here: every people marks the place in its own hand. */
  private announce(x: number, y: number, r: number, seconds: number, side: number, id: string, w: number) {
    const { s, battle } = this, { traces } = s, race = this.races[side]; if (!race) return
    const stuff = OF_RACE[race], c = dim(stuff.light, .85), tone = this.packed[side], kind = OMEN[race], blows = battle.falling.filter(f => f.id === id && f.side === side && hyp(f.x - x, f.y - y) < r * 1.2)
    if (blows.length) {
      const first = Math.min(...blows.map(f => f.at)) - battle.time, last = Math.max(...blows.map(f => f.at)) - battle.time, whole = last + .7
      traces.mark(kind, x, y, r * (blows.length > 1 ? 1.12 : 1.05), c, whole, 1, Math.max(.1, first / whole), 0, 0, 0, tone)
      if (id === 'acidrain') this.rains.push({ x, y, r, from: battle.time + .15, until: battle.time + last + .3 })
      else if (id === 'orbital') { traces.beam(LASER, x, 34, y, x, .1, y, c, .05, first, .9); this.sparks(x, y, .1, 5, 4, stuff.hot, w) }
      else if (id === 'shadowdrop') traces.mark(SHADE, x, y, r * .92, c, whole, 1, first / whole)
      else if (id === 'lightbridge') { const { core } = battle.sides[side as Side], d = hyp(x - core.x, y - core.y) || 1, far = Math.min(26, d); traces.beam(BRIDGE, x - (x - core.x) / d * far, 13, y - (y - core.y) / d * far, x, .15, y, stuff.light, 1.7, 3, .85) }
    } else if (seconds && r) {
      // A dome, or a hole in space; both speak for themselves a moment later.
      traces.mark(kind, x, y, r * 1.04, c, 1.5, .9, .35, 0, 0, 0, tone); if (battle.fields.domes.some(d => hyp(d.x - x, d.y - y) < .5)) { for (let k = this.many(30, w), a0 = rnd() * TAU; k > 0; k--) { const b = a0 + k * 2.399; this.p(SPARK, x + Math.cos(b) * r, y + Math.sin(b) * r, .1, 0, 0, swing(2, 7), swing(.4, .9), .05, .02, 0, .5, stuff.hot, 1.5, 4, rnd() * .3) } this.dust(x, y, r, 14, w) }
    } else { this.calls.push({ id, side, x, y, at: s.sparks.now }); this.call(x, y, c, WEAVE[race], tone); traces.mark(kind, x, y, 7, c, 1.5, .9, .4, 0, 0, 0, tone) }
  }
  /** An order goes out from the core. It runs over the field as fast as it reaches the soldiers, and each people writes it on the ground in its own way. */
  private call(x: number, y: number, c: Rgb, weave: number, tone: number) { this.s.traces.mark(CALL, x, y, CALLED, c, CALLED / CALLING, .9, weave, 0, 0, 0, tone) }
  /** What comes down when a tactic strikes. */
  private land(x: number, y: number, r: number, side: number, id: string, w: number) {
    const { s } = this, { traces } = s, race = this.races[side], stuff = race ? OF_RACE[race] : STUFF.stone, c = stuff.light
    s.jolt(.16 + r * .05, x, y)
    switch (id) {
      case 'orbital': this.burst(x, y, .5, r * .8, STUFF.fire, w, true, 1, .85); traces.beam(LASER, x + 6, 26, y + 3, x, .2, y, [1.8, 1.2, .6], .07, .2, .8); return
      case 'acidrain': this.burst(x, y, .3, r * .72, STUFF.acid, w, true, 1, .85); return
      case 'meteorrain': this.burst(x, y, .5, r * .78, STUFF.stone, w, true, 1, .85); this.chips(x, y, .4, 4, 5, .34, STUFF.stone.bits, w, 1.1, 1.3); return
      // Pillars of sunlight: they stand for a moment, and the ground glows where they stood.
      case 'sunstorm': traces.beam(SUNBEAM, x, 36, y, x, 0, y, stuff.light, r * .2, .5, 1.15); this.burst(x, y, .4, r * .62, STUFF.light, w, true, .9, .8); traces.mark(ROSETTE, x, y, r * .8, dim(stuff.light, .7), 1.4, .8, .15); return
      // Slugs of iron without a flame. They stay where they have struck.
      case 'railstorm':
        traces.beam(RAIL, x + 5, 38, y + 2.4, x, .1, y, [1.05, .95, 1.4], .1, .3, 1); this.burst(x, y, .3, r * .5, STUFF.void, w, true, .9, .8); this.splints(x, y, .3, 8, 7, .2, STUFF.steel.bits, w); this.sparks(x, y, .3, 7, 11, STUFF.steel.hot, w, 0, 0, 1, 4); traces.mark(CRACKS, x, y, r * .7, [.3, .26, .36], 4, 1)
        this.stuck.push({ body: 'spike', x, y, z: .9, size: 1.15, wx: -.13, wy: -.06, wz: -.99, turn: 0, side, at: s.sparks.now, until: s.sparks.now + 5 }); return
      case 'erupt': this.fountain(x, y, r, w); this.burst(x, y, .2, r * .5, STUFF.acid, w, true, .7, .7); s.scar(CRATER, x, y, r * .8, 1); return
      case 'droppods': this.dust(x, y, r, 18, w); traces.mark(SHOCK, x, y, r * 1.5, dim(c, .4), .6, 1); for (const o of this.places(5, r)) { this.dust(x + o[0], y + o[1], 1.2, 5, w); this.sparks(x + o[0], y + o[1], .3, 4, 6, stuff.hot, w); traces.mark(CRACKS, x + o[0], y + o[1], 1.4, [.24, .22, .2], 4, .9); traces.mark(HEAT, x + o[0], y + o[1], 1, stuff.light, 2.4, .7); s.scar(SOOT, x + o[0], y + o[1], 1.5, .7); this.splints(x + o[0], y + o[1], 1.6, 5, 4.6, .3, STUFF.steel.bits, w); this.stay('pod', x + o[0], y + o[1], 1.02, 1.1, side, 1.4) } s.scar(CRATER, x, y, r * .5, .5); return
      case 'shootingstars': this.burst(x, y, .6, r * .85, STUFF.stone, w, true, 1.1, 1); traces.mark(CRACKS, x, y, r * 1.5, stuff.light, 6, 1); this.stay('boulder', x, y, .5, 2.6, side, 2.6); return
      case 'lightbridge': this.burst(x, y, .4, r * .5, STUFF.light, w, true, .8, .7); traces.mark(RIPPLES, x, y, r * 1.3, stuff.light, 1.1, 1); this.motes(x, y, .3, 16, r, stuff.mid, w, 2, 1.4); return
      case 'shadowdrop': this.burst(x, y, .4, r * .6, STUFF.void, w, true, .9, .9); traces.mark(SHOCK, x, y, r * 1.6, dim(c, .5), .7, 1); this.dust(x, y, r, 14, w); for (const o of this.places(4, r)) { traces.mark(CRACKS, x + o[0], y + o[1], 1.5, [.26, .22, .32], 4, .9); this.stay('slab', x + o[0], y + o[1], 1.25, 1.05, side, 1.5) } return
      case 'skygun': this.burst(x, y, .6, r * .75, STUFF.fire, w, true, 1.15, 1); return
      default: this.burst(x, y, .5, r * .75, id === 'belt' ? STUFF.stone : stuff, w, true, 1, .9); if (id === 'belt') this.stay('boulder', x, y, .3, 2.1, 2, 2.6)
    }
  }
  /** Spots spread over a circle, always the same ones: what is seen falling there has to land there. */
  private places(n: number, r: number) { return Array.from({ length: n }, (_, k): [number, number] => { const a = k * 2.399 + .7, d = r * .72 * Math.sqrt((k + .35) / n); return [Math.cos(a) * d, Math.sin(a) * d] }) }
  /** Stands there upright for some seconds, and then sinks away. */
  private stay(body: Body, x: number, y: number, z: number, size: number, side: number, seconds: number) { const { now } = this.s.sparks; this.stuck.push({ body, x, y, z, size, wx: 0, wy: 0, wz: -1, turn: x * 7 % TAU, side, at: now, until: now + seconds + rnd() }) }
  private omen({ x, y, a, b, id }: Fx, w: number) {
    const { s } = this
    if (id === 'belt') s.traces.mark(WARN, x, y, a, [1.6, .9, .4], b, 1)
    else if (id === 'bolt') {
      // Lightning out of a clear sky: one great stroke, a second one that forks, and a glow on everything below it.
      s.traces.beam(ARC_, x + swing(-5, 5), 42, y + swing(-5, 5), x, 1, y, [1.1, 1.2, 1.9], 1.1, .34, 1.4, 1); s.traces.beam(ARC_, x + swing(-7, 7), 26, y + swing(-7, 7), x, 1, y, [.9, 1, 1.7], .7, .26, 1, 1)
      this.burst(x, y, 2.6, 1.6, STUFF.steel, w, false, 1, .8); s.light.flare(s.light.time, x, 6, y, 17, .2, this.calm ? [.4, .46, .7] : [.8, .95, 1.4])
    }
  }

  // ---- every frame ------------------------------------------------------------------------------------------------
  /** `share` runs from 0 to 1 between the last two steps, `dt` is the time that has passed on the field. */
  frame(dt: number, share: number) {
    this.unshown = 0
    const { battle, battle: { fields }, s, later, stuck } = this, { sparks, traces, bodies, solids } = s, { now } = sparks, time = battle.time - (1 - share) / 30
    for (let k = later.length - 1; k >= 0; k--) if (later[k].at <= now) later.splice(k, 1)[0].run()
    this.shots(dt, share); sparks.weight = .9; this.fall(dt, time); this.rain(dt, time); this.ground(dt, time)
    this.holes(dt, time); this.fronts(dt, share)
    // ---- pillars of rock
    for (const { x, y, r, h, born, until, id } of fields.pillars) {
      const up = Math.min(1, (time - born) * 5), down = Math.min(1, Math.max(0, until - time) * 2.5), k = up * (2 - up) * down
      for (let i = 0; i < 3; i++) { const a = id * 2.4 + i * 2.1, d = i ? r * .55 : 0; solids.put('ridge', 9, stand({ x: x + Math.cos(a) * d, z: y + Math.sin(a) * d, y: (k - 1) * h * 1.25, size: r * (i ? .75 : 1.05), turn: a, side: 2 })) }
    }
    // ---- domes, and what is left of those that have just come down
    for (const d of fields.domes) {
      if (d.hp <= 0) continue
      const hit = this.hits.get(d.id), [r, g, b] = this.tones[d.side] ?? this.tones[2], race = this.races[d.side] ?? 'human'
      traces.domes.push(d.x, 0, d.y, d.r, r, g, b, Math.max(.001, d.hp / d.max), hit?.x ?? 0, hit?.z ?? 1, hit?.y ?? 0, hit ? s.light.time - hit.at : 9, time - d.born, WEAVE[race] * 2, 1, .82)
    }
    for (let k = this.ruins.length - 1; k >= 0; k--) {
      const o = this.ruins[k], age = (now - o.at) / FALLING, [r, g, b] = this.tones[o.side] ?? this.tones[2]; if (age >= 1) { this.ruins.splice(k, 1); continue }
      traces.domes.push(o.x, 0, o.y, o.r, r, g, b, -Math.max(.001, age), ...o.hit, 9, 9, WEAVE[this.races[o.side] ?? 'human'] * 2, 1, .82)
    }
    if (this.hits.size > 60) for (const id of this.hits.keys()) if (!fields.domes.some(d => d.id === id)) this.hits.delete(id)
    for (let k = this.ropes.length - 1; k >= 0; k--) {
      let { x, y, z } = this.ropes[k]; const { by, prey: j, gen, side, at: since } = this.ropes[k], age = now - since, { crowd } = battle; if (age > 1.4 || crowd.gen[j] !== gen || age > .3 && crowd.act[j] !== FLY) { this.ropes.splice(k, 1); continue }
      const out = Math.min(1, age / .06), ex = crowd.px[j] + (crowd.x[j] - crowd.px[j]) * share, ey = crowd.py[j] + (crowd.y[j] - crowd.py[j]) * share, ez = crowd.pz[j] + (crowd.z[j] - crowd.pz[j]) * share + HEIGHT[crowd.type[j]] * .5
      if (by >= 0 && s.troops.muzzle(by, 0, at)) { x = at[0]; z = at[1]; y = at[2] }
      traces.beam(ROPE, x, z, y, x + (ex - x) * out, z + (ez - z) * out, y + (ey - y) * out, this.tones[side] ?? this.tones[2], .13, dt + .002)
    }
    // ---- what has come down and stays for a while
    for (let k = stuck.length - 1; k >= 0; k--) { const o = stuck[k], left = o.until - now; if (left <= 0) { stuck.splice(k, 1); continue } bodies.put(o.body, o.x, o.z - (left < 1.2 ? (1 - left / 1.2) ** 2 * o.size * 2.4 : 0), o.y, o.size, o.wx, o.wz, o.wy, o.turn, o.side, 0, k % 64) }
    sparks.weight = .2; this.people(dt, time, share); sparks.weight = .3
  }
  /** Ground that burns or bubbles, and clouds that stay. */
  private ground(dt: number, time: number) {
    const { s, battle: { fields } } = this
    for (const { x, y, r, look, born, until } of fields.pools) {
      const age = time - born, left = until - time, grow = Math.min(1, age * 4), power = Math.min(1, Math.max(0, left) * 1.4), w = s.near(x, y); if (!w) continue
      const c: Rgb = look === 'fire' ? STUFF.fire.light : [.5, 1.5, .16]; s.traces.ring(look === 'acid' ? ACID : look === 'fire' ? BLAZE : CLOUD, x, y, r * grow * 1.08, look === 'cloud' ? [.42, .46, .26] : c, power, 0, 0, born % 1)
      const spot = (wide: number): [number, number] => { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * wide; return [x + Math.cos(a) * d, y + Math.sin(a) * d] }
      s.sparks.weight = .35
      if (look === 'fire') {
        for (let k = this.many(dt * r * 4.4 * power, w); k > 0; k--) { const [px, py] = spot(.8); this.p(FLAME, px, py, 0, 0, 0, .1, swing(.5, .95), swing(.18, .34), swing(.34, .62), 0, 0, STUFF.fire.mid, .9) }
        for (let k = this.many(dt * r * 1.2, w); k > 0; k--) { const [px, py] = spot(.7); this.p(EMBER, px, py, .2, swing(-.4, .4), swing(-.4, .4), swing(1, 2.6), 1.3, .05, .02, 0, .3, STUFF.fire.hot, 1.4) }
        for (let k = this.many(dt * r * .5, w); k > 0; k--) { const [px, py] = spot(.5); this.p(SMOKE, px, py, .6, 0, 0, swing(1, 1.8), swing(1.2, 2), .14, swing(.5, .8), -.1, .5, STUFF.fire.smoke, .28, .4) }
      } else if (look === 'acid') { for (let k = this.many(dt * r * 2, w); k > 0; k--) { const [px, py] = spot(.8); this.p(BUBBLE, px, py, .05, 0, 0, swing(.05, .3), swing(.4, 1), .03, swing(.07, .16), 0, 0, STUFF.acid.mid) } for (let k = this.many(dt * r * .5, w); k > 0; k--) { const [px, py] = spot(.6); this.p(SMOKE, px, py, .1, 0, 0, .5, 1.2, .1, .5, 0, .8, STUFF.acid.smoke, .16) } }
      else for (let k = this.many(dt * r * 2, w); k > 0; k--) { const [px, py] = spot(.7); this.p(SMOKE, px, py, .4, swing(-.2, .2), swing(-.2, .2), .2, 1.7, .35, 1, 0, .5, STUFF.acid.smoke, .26) }
    }
    s.sparks.weight = .9
  }
  /** Holes in space: a black heart with a pale rim for one people, a storm of stones for the other. */
  private holes(dt: number, time: number) {
    const { s, battle: { fields } } = this, { now } = s.sparks
    for (const { x, y, r, side, born, until } of fields.holes) {
      const age = time - born, grow = Math.min(1, age * 3) * Math.min(1, Math.max(0, until - time) * 4), v = this.stuffOf(side), stony = v.way === 'stone', w = Math.max(.4, s.near(x, y))
      s.traces.ring(WHIRL, x, y, r * 1.12 * grow, v.light, grow, 0, 0, .5)
      if (stony) {
        s.bodies.put('magma', x, 1.5, y, r * .17 * grow, 1, 0, 0, now * 3, side, 1, 1)
        for (let k = 0; k < 12; k++) { const a = now * (3.4 - k * .12) + k * 2.399, d = r * (.24 + k * .055) * grow, up = 1.2 + Math.sin(k * 1.9 + now * 2) * .8; s.bodies.put('stone', x + Math.cos(a) * d, up, y + Math.sin(a) * d, (.5 + k * 7 % 5 * .16) * grow, -Math.sin(a), 0, Math.cos(a), now * 4 + k, 2, 1, k) }
      } else { s.bodies.put('void', x, 1.6, y, r * .2 * grow * (1 + .03 * Math.sin(now * 7)), .9, .3, .2, now * 1.6, side, 0, 1); s.traces.bolts.push(x, 1.6, y, 0, 0, 1, 0, r * .3 * grow, ...v.light, ORB, 0, .3, 1, .16) }
      for (let k = this.many(dt * 80 * grow, w); k > 0; k--) { const a = rnd() * TAU, d = r * swing(.6, 1.2), f = swing(1.7, 2.6), dark = k % 3 > 0; this.p(dark ? SPARK : CHIP, x + Math.cos(a) * d, y + Math.sin(a) * d, swing(.1, 2.2), -Math.cos(a) * d * f - Math.sin(a) * d * 1.3, -Math.sin(a) * d * f + Math.cos(a) * d * 1.3, swing(-.3, .8), .42, dark ? .04 : .08, .02, 0, 0, dark ? v.mid : this.dirt, dark ? 1.3 : 1, dark ? 3 : 0) }
      for (let k = this.many(dt * 9 * grow, w); k > 0; k--) { const a = rnd() * TAU, d = r * swing(.7, 1.05); this.p(DUST, x + Math.cos(a) * d, y + Math.sin(a) * d, .2, -Math.cos(a) * d * 1.8 - Math.sin(a) * d, -Math.sin(a) * d * 1.8 + Math.cos(a) * d, .1, .5, .5, .16, 0, 0, stony ? this.pale : v.smoke, .5) }
    }
  }
  /** Fronts that roll over the field. */
  private fronts(dt: number, share: number) {
    // A ray that stays is made of short ones that follow each other, so many a second whatever the pace of the pictures.
    const { s, battle: { fields, crowd } } = this, { traces } = s, { now } = s.sparks, beat = dt > 0 && Math.floor(now * 16) !== Math.floor((now - dt) * 16)
    for (const f of fields.waves) {
      const x = f.x - f.dx * f.speed * (1 - share) / 30, y = f.y - f.dy * f.speed * (1 - share) / 30, fade = Math.min(1, f.left * 1.4) * Math.min(1, (f.far - f.left) * 1.5 + .25), sun = f.look === 'sun', v = this.stuffOf(f.side), w = s.near(x, y), hot = v.way === 'stone'
      if (f.look === 'quake') {
        traces.fronts.push(x, y, 0, 1.35, f.dx, f.dy, f.half, 0, ...this.earth, fade, 0, 0, 0, 0)
        for (let k = this.many(dt * f.half * 24, w); k > 0; k--) { const o = swing(-1, 1) * f.half, px = x - f.dy * o, py = y + f.dx * o; this.p(CHIP, px, py, .1, f.dx * swing(1, 5), f.dy * swing(1, 5), swing(3, 7), swing(.6, 1.3), swing(.08, .22), .09, 16, .2, k % 3 ? this.dirt : this.bits) }
        for (let k = this.many(dt * f.half * 5, w); k > 0; k--) { const o = swing(-1, 1) * f.half; this.p(DUST, x - f.dy * o, y + f.dx * o, .3, f.dx * 2, f.dy * 2, swing(.5, 1.6), swing(.6, 1.1), .25, .8, 0, 2, this.pale, .5) }
        for (let k = this.many(dt * 8, 1); k > 0; k--) { const o = swing(-.8, .8) * f.half; traces.mark(CRACKS, x - f.dy * o, y + f.dx * o, swing(1, 2), hot ? dim(v.light, .8) : [.26, .22, .18], 2.6, .9) } s.jolt(.03, x, y); continue
      }
      const c: Rgb = sun ? [2, 1.55, .75] : this.hue(f.side, v.light, .15, .8); traces.fronts.push(x, y, 0, sun ? 3.4 : 1.9, f.dx, f.dy, f.half, sun ? 2 : 1, c[0], c[1], c[2], fade, 0, 0, 0, 0)
      if (sun) {
        // The light comes out of the ship that sends it; when the ship is gone, out of the sky above.
        const ship = f.by >= 0 && crowd.hp[f.by] > 0 && crowd.side[f.by] === f.side && s.troops.muzzle(f.by, 0, at), ox = ship ? at[0] : x - f.dx * 6, oz = ship ? at[1] : 14, oy = ship ? at[2] : y - f.dy * 6
        if (beat) for (let k = -1; k <= 1; k++) traces.beam(SUNBEAM, ox, oz, oy, x - f.dy * k * f.half * .62, .1, y + f.dx * k * f.half * .62, c, k ? .16 : .34, .13, k ? .35 : .62, ship ? 0 : 1)
        for (let k = this.many(dt * 15, 1); k > 0; k--) { traces.mark(FURROW, x, y, f.half * 1.1, c, 3.4, 1, .55, -f.dy, f.dx); s.scar(SCALD, x, y, f.half * .9, .7) } this.sparks(x + swing(-1, 1) * f.half, y + swing(-1, 1) * f.half, .2, dt * 60, 8, v.hot, w); this.chips(x, y, .1, dt * 14, 5, .08, this.dirt, w, 1, 1.5); s.light.flare(s.light.time, x, 2, y, 8, .1, dim(c, .4)); s.jolt(.05, x, y)
      }
      for (let k = this.many(dt * f.half * 10, w); k > 0; k--) { const o = swing(-1, 1) * f.half; this.p(PETAL, x - f.dy * o, y + f.dx * o, swing(.2, 1.5), f.dx * 4, f.dy * 4, swing(.5, 2), .8, .1, .04, 1, 1, v.mid, 1.3) }
    }
  }
  private get earth(): [number, number, number] { const v = this.dirt; return [((v >> 16) / 255) ** 2.2, ((v >> 8 & 255) / 255) ** 2.2, ((v & 255) / 255) ** 2.2] }

  /** Everything that is in the air. */
  private shots(dt: number, share: number) {
    const { battle: { shots, time }, s: { traces: { bolts }, bodies, near } } = this
    for (let n = 0; n < shots.top; n++) {
      if (!shots.alive[n]) continue
      let x = shots.px[n] + (shots.x[n] - shots.px[n]) * share, y = shots.py[n] + (shots.y[n] - shots.py[n]) * share, z = shots.pz[n] + (shots.z[n] - shots.pz[n]) * share
      const w = near(x, y); if (!w) continue
      const st = styleOf(shots.arm[n]), vx = shots.vx[n], vy = shots.vy[n], vz = shots.vz[n], v = hyp3(vx, vy, vz) || 1, wx = vx / v, wy = vy / v, wz = vz / v, side = shots.side[n], age = Math.max(0, time - (1 - share) / 30 - shots.born[n]), grade = 1 + shots.grade[n] * .12, t = this.tones[side] ?? this.tones[2], c = st.hue, k = st.tint
      // Rockets never fly quite straight.
      if (st.sway) { const off = st.sway * Math.min(1, age * 3), a = age * 9 + n * 1.7; x -= wy * Math.sin(a) * off; y += wx * Math.sin(a) * off; z += Math.cos(a * .83) * off * .7 }
      const long = Math.min(st.long * grade, v * Math.max(.02, age)), back = st.tail * grade
      bolts.push(x - wx * back, z - wz * back, y - wy * back, long, wx, wz, wy, st.wide * grade, c[0] + (t[0] * 1.5 - c[0]) * k, c[1] + (t[1] * 1.5 - c[1]) * k, c[2] + (t[2] * 1.5 - c[2]) * k, st.streak, st.core, n * .137 % 1, this.packed[side] ?? 0, st.power)
      if (st.body) bodies.put(st.body, x, z, y, st.size * grade, wx, wz, wy, age * st.spin + n, side, st.mode, n % 64)
      if (st.trail && dt) this.trail(st, n, x - wx * back, y - wy * back, z - wz * back, vx, vy, vz, dt, w)
    }
  }
  /** What a shot leaves in the air behind it: thin, and soon gone. */
  private trail({ trail, stuff }: Style, n: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, dt: number, w: number) {
    this.s.sparks.weight = .2
    if (trail === 'smoke' || trail === 'dust' || trail === 'void') {
      // A thread of smoke that follows every bend, laid down piece after piece: short ones close by, long ones far away.
      const { thread: q, battle: { shots } } = this, k = n * 4, born = Math.fround(shots.born[n]), dx = x - q[k], dy = y - q[k + 1], dz = z - q[k + 2], far = hyp3(dx, dy, dz), fresh = q[k + 3] !== born || far > 9
      if (!fresh && far * w < 1) return
      if (!fresh && !this.many(1, 1)) return
      q[k] = x; q[k + 1] = y; q[k + 2] = z; q[k + 3] = born; if (fresh) return
      const [life, from, to, tone, power, heat] = trail === 'smoke' ? [swing(.9, 1.3), .07, .34, EXHAUST, .9, .9] : trail === 'dust' ? [.5, .08, .2, stuff.smoke, .5, 0] : [.45, .1, .2, stuff.dark, .85, 0]
      this.p(WISP, x - dx / 2, y - dy / 2, z - dz / 2, dx / 2, dy / 2, dz / 2, life, from, to, 0, 0, tone, power, heat)
      if (trail === 'smoke' && this.many(.5, w)) this.p(EMBER, x, y, z, swing(-.6, .6), swing(-.6, .6), swing(-.3, .3), .25, .06, .02, 0, 1, stuff.mid, 1.3)
      return
    }
    const back = () => { const t = rnd() * dt; return [x - vx * t, y - vy * t, z - vz * t] as const }
    if (trail === 'fire') { for (let k = this.many(dt * 26, w); k > 0; k--) { const [a, b, c] = back(); this.p(FIRE, a, b, c, swing(-.3, .3), swing(-.3, .3), swing(0, .6), swing(.18, .36), .1, swing(.16, .26), -1, 1, stuff.mid, .85) } for (let k = this.many(dt * 14, w); k > 0; k--) { const [a, b, c] = back(); this.p(EMBER, a, b, c, swing(-1, 1), swing(-1, 1), swing(0, 1), .6, .05, .016, 4, .5, stuff.hot, 1.4) } }
    else if (trail === 'acid') for (let k = this.many(dt * 18, w); k > 0; k--) { const [a, b, c] = back(); this.p(DROP, a, b, c, vx * .12 + swing(-.4, .4), vy * .12 + swing(-.4, .4), 0, swing(.3, .45), swing(.03, .07), .025, 9, .3, stuff.mid, 1, .6) }
    else if (trail === 'light') for (let k = this.many(dt * 20, w); k > 0; k--) { const [a, b, c] = back(); this.p(PETAL, a, b, c, swing(-.4, .4), swing(-.4, .4), swing(-.2, .4), swing(.25, .6), .05, .02, 1, .5, stuff.mid, 1.1) }
    else for (let k = this.many(dt * 34, w); k > 0; k--) { const [a, b, c] = back(); this.p(EMBER, a, b, c, swing(-.7, .7), swing(-.7, .7), swing(-.4, .7), swing(.3, .7), .06, .016, 1, .6, stuff.hot, 1.5) }
  }
  /** What comes down can be seen coming, each thing in its own way. */
  private fall(dt: number, time: number) {
    const { s, battle } = this, { bolts } = s.traces, { now } = s.sparks, beat = dt > 0 && Math.floor(now * 30) !== Math.floor((now - dt) * 30), span = Math.max(dt, 1 / 30) * 1.2
    for (const f of battle.falling) {
      const left = f.at - time, w = s.near(f.x, f.y); if (left > 1.4 || left < 0 || !w) continue
      const stuff = this.stuffOf(f.side), c = stuff.light, tone = this.packed[f.side] ?? 0, seed = f.at * 7.3 % 1
      // A thin ring where each of them is about to strike. Those that bring soldiers have announced the whole place already.
      if (f.id !== 'belt' && !f.troops && left < .95) s.traces.ring(WARN, f.x, f.y, f.r, dim(this.tones[f.side] ?? this.tones[2], .6), Math.min(1, (.95 - left) * 5), 0, 0, .5)
      /** On its way so many metres above the ground, leaning so far for each of them. */
      const come = (high: number, sx: number, sy: number) => { const l = hyp3(sx, sy, 1); return { x: f.x + high * sx, y: f.y + high * sy, z: high, wx: -sx / l, wy: -sy / l, wz: -1 / l } }
      const rock = (o: ReturnType<typeof come>, size: number, long: number, v = 48) => {
        s.bodies.put('boulder', o.x, o.z + size * .4, o.y, size, o.wx, o.wz, o.wy, time * 5 + seed * 9, f.side, 1, Math.floor(seed * 64)); bolts.push(o.x, o.z + size * .4, o.y, long, o.wx, o.wz, o.wy, size * .46, c[0], c[1], c[2], COMET, .8, seed, tone, .95)
        if (beat) this.wisp(o.x - o.wx * size * .6, o.y - o.wy * size * .6, o.z + size * .4 - o.wz * size * .6, o.wx * v, o.wy * v, o.wz * v, span, swing(.9, 1.3), size * .22, size * .5, stuff.smoke, .7, .9)
        for (let k = this.many(dt * 26, w); k > 0; k--) this.p(EMBER, o.x + swing(-.3, .3) * size, o.y + swing(-.3, .3) * size, o.z + size, swing(-1.4, 1.4), swing(-1.4, 1.4), swing(-9, -2), swing(.4, .9), .06, .02, 2, .6, stuff.hot, 1.5)
      }
      switch (f.id) {
        case 'acidrain': {
          // Lumps of slime: the wind draws them out, and small drops tear off behind them.
          if (left > .9) break
          const o = come(left * 26 + left * left * 16, -.13, -.08); bolts.push(o.x, o.z + .4, o.y, 1.9, o.wx, o.wz, o.wy, .56 + seed * .22, .36, .9, .11, GLOB, .8, seed, 1, 1)
          for (let k = this.many(dt * 26, w); k > 0; k--) this.p(DROP, o.x + swing(-.24, .24), o.y + swing(-.24, .24), o.z + swing(.7, 1.5), swing(-.8, .8), swing(-.8, .8), swing(-20, -10), swing(.22, .42), swing(.04, .1), .03, 4, .8, stuff.mid, 1, 1)
          break
        }
        case 'orbital': case 'skygun': {
          const big = f.id === 'skygun' ? 1.6 : 1; if (left > .55) break
          const o = come(left * 74, .23, .115); s.bodies.put('shell', o.x, o.z + .4, o.y, .85 * big, o.wx, o.wz, o.wy, time * 7, f.side, 0, 3); bolts.push(o.x - o.wx * .3, o.z + .4 - o.wz * .3, o.y - o.wy * .3, 3.6 * big, o.wx, o.wz, o.wy, .3 * big, c[0], c[1], c[2], COMET, .9, seed, tone, 1.2)
          if (beat) this.wisp(o.x - o.wx * .7, o.y - o.wy * .7, o.z + .4 - o.wz * .7, o.wx * 76, o.wy * 76, o.wz * 76, span, swing(.8, 1.1), .1 * big, .34 * big, EXHAUST, .6, .8)
          break
        }
        case 'meteorrain': if (left < .85) rock(come(left * 46, -.42, -.24), 1.25 + seed * .5, 4.4); break
        case 'shootingstars': rock(come(left * 48, -.5, -.28), 2.7, 9); break
        case 'belt': rock(come(left * 40, -.28, -.15), 2.2, 6.5); break
        // Before the sun strikes, a thread of light stands where it will.
        case 'sunstorm': if (left < .5) { const k = 1 - left / .5; bolts.push(f.x, .1, f.y, 30, 0, -1, 0, .03 + k * .09, c[0], c[1], c[2], LANCE, 1, seed, 1, .2 + k * .8); for (let j = this.many(dt * 20 * k, w); j > 0; j--) { const a = rnd() * TAU, d = f.r * swing(.4, .9); this.p(SPARK, f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, .1, -Math.cos(a) * d * 3, -Math.sin(a) * d * 3, .5, .3, .035, .02, 0, 0, stuff.mid, 1.3, 3) } } break
        case 'railstorm': if (left < .3) { const o = come(left * 150, .13, .063); s.bodies.put('spike', o.x, o.z + .9, o.y, 1.15, o.wx, o.wz, o.wy, 0, f.side, 0, 1); bolts.push(o.x, o.z + 1, o.y, 8, o.wx, o.wz, o.wy, .08, 1.1, 1, 1.45, LANCE, 1, seed, 1, .9) } break
        // Capsules brake with all they have.
        case 'droppods': for (const [n, [ox, oy]] of this.places(5, f.r).entries()) {
          const u = Math.min(1, (left + n * .05) / 1.3), high = 32 * u ** 1.6 * Math.min(1, left * 12), x = f.x + ox, y = f.y + oy; s.bodies.put('pod', x, high + 1.02, y, 1.1, 0, -1, 0, x * 7 % TAU, f.side, 0, n)
          // The jet stands under it, so it falls with it; where it meets the ground dust is blown aside.
          bolts.push(x, high + .1, y, Math.min(high + .5, 1.6 + 1.4 * (1 - u)), 0, 1, 0, .34 + .14 * (1 - u), c[0], c[1], c[2], COMET, 1, n * .19, tone, 1.1)
          if (high < 5) for (let k = this.many(dt * 26, w); k > 0; k--) { const a = rnd() * TAU, v = swing(4, 8); this.p(DUST, x, y, .15, Math.cos(a) * v, Math.sin(a) * v, swing(.1, .6), swing(.5, .9), .2, swing(.5, .8), 0, 3, this.pale, .5) }
          if (beat && high > 1) this.wisp(x, y, high + 2.2, 0, 0, -39 * u ** .6, span, swing(.9, 1.3), .2, .55, EXHAUST, .5)
        } break
        case 'shadowdrop': if (left < .6) for (const [n, [ox, oy]] of this.places(4, f.r).entries()) { const high = (left * 9 + left * left * 90) * (1 + n * .06); s.bodies.put('slab', f.x + ox, high + 1.25, f.y + oy, 1.05, 0, -1, 0, (f.x + ox) * 7 % TAU, f.side, 0, n); if (beat) this.wisp(f.x + ox, f.y + oy, high + 2.3, 0, 0, -9 - left * 180, span, swing(.4, .6), .4, .6, stuff.dark, .8) } break
        // From below: the ground trembles, more and more.
        case 'erupt': { const k = Math.max(0, 1 - left / .9); for (let j = this.many(dt * 90 * k, w); j > 0; j--) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * f.r * .8; this.p(j % 3 ? CHIP : DUST, f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, .08, swing(-.6, .6), swing(-.6, .6), swing(1.4, 3.4) * (.4 + k), swing(.5, .9), j % 3 ? .08 : .14, j % 3 ? .07 : .5, j % 3 ? 14 : 0, .5, this.dirt, j % 3 ? 1 : .5) } break }
        case 'lightbridge': break
        default: { const o = come(left * 46, -.28, -.15); if (left > .9) break; if (stuff.way === 'stone') rock(o, 1.6, 5); else { bolts.push(o.x, o.z + .4, o.y, 4, o.wx, o.wz, o.wy, .4, c[0], c[1], c[2], COMET, .8, seed, tone, 1); if (stuff.way !== 'light') s.bodies.put(stuff.way === 'void' ? 'ingot' : 'shell', o.x, o.z + .4, o.y, 1.1, o.wx, o.wz, o.wy, now * 5, f.side, 0, 2) } }
      }
    }
  }
  /** Fine rain between the great drops. */
  private rain(dt: number, time: number) {
    const { rains, s } = this
    for (let k = rains.length - 1; k >= 0; k--) {
      const o = rains[k]; if (time > o.until) { rains.splice(k, 1); continue } if (time < o.from) continue
      const w = s.near(o.x, o.y); for (let n = w ? this.many(dt * 100, w) : 0; n > 0; n--) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * o.r, x = o.x + Math.cos(a) * d, y = o.y + Math.sin(a) * d, high = swing(7, 12), life = high / 21; this.p(DROP, x - 1.4 * life, y - .8 * life, high, 1.4, .8, -21, life, .035, .035, 0, 0, STUFF.acid.mid, 1, 3); if (n % 2) this.ripple(x, y, .05, 0, 0, 1, .22, STUFF.acid.mid, .7, .3) }
    }
  }
  /** What goes on around soldiers: flames, venom, frozen time, dizzy stars, trails of those who rush, light that gathers at a weapon. */
  private people(dt: number, time: number, share: number) {
    const { battle: { crowd, sides }, s, bare, calls } = this, { skins } = s.traces, { now } = s.sparks, wild = sides.map(o => time < o.frenzyUntil || time < o.pulseUntil)
    for (let k = calls.length - 1; k >= 0; k--) if (now - calls[k].at > 4) calls.splice(k, 1)
    for (let i = 0; i < crowd.top; i++) {
      if (crowd.alive[i] !== LIVING) { if (bare.size) bare.delete(i); continue }
      const x = crowd.px[i] + (crowd.x[i] - crowd.px[i]) * share, y = crowd.py[i] + (crowd.y[i] - crowd.py[i]) * share, w = s.near(x, y); if (!w) continue
      const type = crowd.type[i], z = crowd.pz[i] + (crowd.z[i] - crowd.pz[i]) * share, h = HEIGHT[type], r = RADIUS[type], side = crowd.side[i], act = crowd.act[i], t = this.tones[side], race = this.races[side]
      // The skin of light shows where it has been struck.
      const hit = time - crowd.haloAt[i]; if (crowd.haloMax[i] && hit < .5 && crowd.halo[i] > 0) skins.push(x, z + h * .5, y, Math.max(r * 1.35, h * .62), t[0], t[1], t[2], Math.max(.01, crowd.halo[i] / crowd.haloMax[i]), -crowd.joltX[i], .25, -crowd.joltY[i], Math.max(0, hit), 9, 1 + 2 * (race ? WEAVE[race] : 0), .9, 1)
      if (crowd.frozen[i] > time) skins.push(x, z + h * .5, y, Math.max(r * 1.5, h * .7), .8, .76, 1.4, 1, 0, 1, 0, .3, 9, 1 + 2 * FACETS, .75, 1)
      // His shield is back: it comes together before him.
      if (bare.size && crowd.guard[i] > 0 && bare.delete(i)) { const a = crowd.face[i], dx = Math.cos(a), dy = Math.sin(a); this.ripple(x + dx * (r + .3), y + dy * (r + .3), z + h * .5, dx, dy, .05, .8, this.packed[side], 1.3, .5); this.p(HOOP, x + dx * r, y + dy * r, z + h * .5, 0, 0, 0, .4, .9, .4, 0, 0, this.packed[side], 1) }
      if (crowd.swing[i] === 1) this.gather(i, type, side, time)
      if (!dt) continue
      if (crowd.burnUntil[i] > time) { for (let k = this.many(dt * 7, w); k > 0; k--) this.p(FLAME, x + swing(-r, r) * .7, y + swing(-r, r) * .7, z + rnd() * h * .6, 0, 0, .3, swing(.35, .6), .14 + r * .12, .2 + r * .24, 0, 0, STUFF.fire.mid, .9); for (let k = this.many(dt * 2, w); k > 0; k--) this.p(SMOKE, x, y, z + h, 0, 0, 1.4, .9, .1, .36, 0, .6, STUFF.fire.smoke, .3, .5) }
      if (crowd.venom[i]) for (let k = this.many(dt * 3, w); k > 0; k--) this.p(k % 2 ? BUBBLE : DROP, x + swing(-r, r), y + swing(-r, r), z + rnd() * h, 0, 0, k % 2 ? swing(.3, .8) : 0, swing(.4, .8), .03, k % 2 ? .08 : .03, k % 2 ? 0 : 8, 0, STUFF.acid.mid)
      if (act === STUN) { const a = now * 4 + i; for (let k = 0; k < 2; k++) if (this.many(dt * 9, w)) this.p(STAR, x + Math.cos(a + k * Math.PI) * (r + .12), y + Math.sin(a + k * Math.PI) * (r + .12), z + h + .18, 0, 0, 0, .24, .12, .05, 0, 0, GOLD, 1.5) }
      else if (act === RUSH) for (let k = this.many(dt * 22, w); k > 0; k--) { this.p(DUST, x, y, .1, -crowd.vx[i] * .2, -crowd.vy[i] * .2, swing(.2, .8), swing(.4, .8), .15 + r * .16, .45 + r * .4, 0, 2, this.pale, .48); if (k % 2) this.p(SPARK, x + swing(-r, r), y + swing(-r, r), swing(.2, h), -crowd.vx[i] * .6, -crowd.vy[i] * .6, 0, .2, .03, .014, 0, 0, this.packed[side], .8, 6) }
      else if (act === FLY && hyp(crowd.kx[i], crowd.ky[i]) > 5) for (let k = this.many(dt * 13, w); k > 0; k--) this.p(SMOKE, x, y, z + h * .4, 0, 0, 0, swing(.3, .5), .1, .26, 0, 0, this.pale, .28)
      else if (act === DIG) for (let k = this.many(dt * 44, w); k > 0; k--) k % 5 < 3 ? this.p(CHIP, x + swing(-r, r), y + swing(-r, r), .1, swing(-1, 1), swing(-1, 1), swing(1.6, 4), .8, .1, .09, 14, .2, this.dirt) : this.p(DUST, x, y, .1, 0, 0, .4, .7, .25, .7, 0, 1, this.pale, .5)
      if (side < 2 && wild[side]) { if (race) s.traces.ring(FEVER, x, y, r * 1.5 + .4, OF_RACE[race].light, w < .4 ? .85 : .65, WEAVE[race], 0, i * .137 % 1); this.rage(race, x, y, z, crowd.vx[i], crowd.vy[i], r, h, dt, w) }
      if (crowd.slowUntil[i] > time) for (let k = this.many(dt * 2, w); k > 0; k--) this.p(GLOW, x + swing(-r, r), y + swing(-r, r), swing(0, h), 0, 0, -.3, .7, .07, .03, 0, 0, BLUE, .9)
      if (crowd.turnedUntil[i] > time) for (let k = this.many(dt * 3, w); k > 0; k--) this.p(CRACKLE, x + swing(-r, r) * .7, y + swing(-r, r) * .7, z + rnd() * h, 0, 0, 0, .3, .2, .26, 0, 0, VIOLET, 1.1)
      for (const o of calls) if (o.side === side) { const d = hyp(x - o.x, y - o.y), far = (now - o.at) * CALLING; if (d <= far && d > far - dt * CALLING) this.answer(o.id, x, y, z, r, h, side, w) }
    }
  }
  /** Whoever aims or gathers his strength can be seen doing it: light grows at his weapon, and the line of a sharpshooter lies over the field. */
  private gather(i: number, type: number, side: number, time: number) {
    const { s, battle: { crowd } } = this, wait = crowd.strikeAt[i] - crowd.swingAt[i], arm = MAIN_ARM[type][0], weapon = ARMS[arm]; if (wait < .16 || weapon.kind === 'swing' || !s.troops.muzzle(i, 0, at, crowd.turn[i])) return
    const { bolts } = s.traces, style = styleOf(arm), k = Math.max(0, Math.min(1, (time - crowd.swingAt[i]) / wait)), heavy = Math.min(2.2, (weapon.damage / 22) ** .5), [cr, cg, cb] = this.hue(side, style.hue, style.tint), [x, up, y] = at, { way } = style.stuff
    if (weapon.look === 'rail') { const dx = crowd.aimX[i] - x, dy = crowd.aimY[i] - y, dz = crowd.aimZ[i] - up, d = hyp3(dx, dy, dz) || 1; bolts.push(crowd.aimX[i], crowd.aimZ[i], crowd.aimY[i], d, dx / d, dz / d, dy / d, .014, cr, cg, cb, LANCE, .3, .5, 1, .08 + k * k * .5); if (k > .7) bolts.push(x, up, y, 0, 0, 1, 0, .1, cr, cg, cb, ORB, 1, .5, 0, (k - .7) * 2.4); return }
    if (way === 'acid') bolts.push(x, up, y, 0, 0, 1, 0, (.06 + .12 * k) * heavy, style.hue[0], style.hue[1], style.hue[2], GLOB, .8, i * .137 % 1, 1, 1)
    else if (way === 'void' && weapon.splash) s.bodies.put('void', x, up, y, (.12 + .24 * k) * heavy, 1, 0, 0, s.sparks.now * 5, side, 0, i % 64)
    else bolts.push(x, up, y, 0, 0, 1, 0, (.07 + .13 * k) * heavy, cr, cg, cb, ORB, .8, i * .137 % 1, 0, .2 + .75 * k * k)
  }
  /** Soldiers beside themselves with rage, each people in its own way. */
  private rage(race: RaceId | null, x: number, y: number, z: number, vx: number, vy: number, r: number, h: number, dt: number, w: number) {
    for (let k = this.many(dt * 3.4, w); k > 0; k--) {
      const px = x + swing(-r, r), py = y + swing(-r, r), pz = z + rnd() * h, turn = rnd()
      // Foam at the mouth, flames that he carries along, arcs that jump over his plates; a man under the drug steams and leaves streaks of heat behind him.
      if (race === 'swarm') turn < .7 ? this.p(DROP, px, py, z + h * .85, vx * .6 + swing(-1.4, 1.4), vy * .6 + swing(-1.4, 1.4), swing(1, 2.6), .55, .055, .035, 9, 0, STUFF.acid.mid, 1, .4) : this.p(SMOKE, px, py, z + h * .8, vx * .4, vy * .4, .9, .6, .08, .3, 0, 1, STUFF.acid.smoke, .36)
      else if (race === 'meteor') turn < .65 ? this.p(FLAME, px, py, z + h * swing(.2, .7), vx, vy, .3, swing(.45, .75), .2 + r * .16, .32 + r * .3, 0, 0, STUFF.stone.mid, .95) : this.p(EMBER, px, py, pz, vx * .4, vy * .4, swing(1, 2.6), .8, .055, .018, 0, .3, STUFF.stone.hot, 1.5)
      else if (race === 'dark') turn < .45 ? this.p(CRACKLE, px, py, pz, vx, vy, 0, .28, .22 + r * .1, .28 + r * .1, 0, 0, STUFF.void.hot, 1.2) : this.p(SPARK, px, py, pz, swing(-3, 3), swing(-3, 3), swing(1, 4), .3, .035, .015, 12, 0, STUFF.steel.hot, 1.8, 3)
      else if (turn < .35) this.p(SMOKE, x, y, z + h * .85, vx * .3 + swing(-.5, .5), vy * .3 + swing(-.5, .5), 1.4, .55, .05, .22, 0, 1.4, WHITE, .42)
      else this.p(SPARK, px, py, pz, -vx * .35, -vy * .35, swing(.4, 1.4), .32, .04, .015, 0, 0, OF_RACE[race ?? 'human'].mid, 1.4, 5)
    }
  }
  /** An order from the core has reached somebody. */
  private answer(id: string, x: number, y: number, z: number, r: number, h: number, side: number, w: number) {
    const { s } = this, top = z + h, tone = this.packed[side], ring = (c: number) => this.ripple(x, y, .07, 0, 0, 1, r * 1.6 + .8, c, 1.3, .8)
    s.sparks.weight = .6
    if (id === 'stims') { ring(EMBERS); for (const k of [-1, 1]) this.wisp(x + k * (r + .5), y, top + .25, k * 1.1, 0, 1, .6, .8, .05, .26, WHITE, .7); this.p(GLOW, x, y, top - .1, 0, 0, 0, .4, .34, .1, 0, 0, STUFF.fire.mid, .9); this.sparks(x, y, top - .2, 3, 4, STUFF.fire.mid, w) }
    else if (id === 'frenzy') { ring(STUFF.acid.mid); this.drops(x, y, top - .1, 6, 3.4, .07, STUFF.acid.mid, w); this.p(SMOKE, x, y, top, 0, 0, 1.4, .8, .12, .4 + r * .2, 0, 1, STUFF.acid.smoke, .45) }
    else if (id === 'blazeup') { ring(STUFF.stone.mid); for (let k = this.many(5, w); k > 0; k--) this.p(FLAME, x + swing(-r, r) * .8, y + swing(-r, r) * .8, z + rnd() * h * .4, 0, 0, .4, swing(.6, 1), .24 + r * .24, .5 + r * .55, 0, 0, STUFF.stone.mid, .95); for (let k = this.many(4, w); k > 0; k--) this.p(EMBER, x, y, z + h * .5, swing(-1, 1), swing(-1, 1), swing(1.4, 3.4), swing(.5, 1), .05, .015, 0, .5, STUFF.stone.hot, 1.5) }
    else if (id === 'overclock') { ring(STUFF.void.mid); for (const k of [.25, .7]) this.p(CRACKLE, x, y, z + h * k, 0, 0, 0, .4, .36 + r * .5, .42 + r * .5, 0, 0, STUFF.void.hot, 1.3, 0, k * .2); this.sparks(x, y, z + h * .6, 4, 6, STUFF.steel.mid, w) }
    else if (id === 'regrow') { ring(STUFF.acid.hot); for (let k = this.many(7, w); k > 0; k--) this.p(BUBBLE, x + swing(-r, r), y + swing(-r, r), z + rnd() * h * .5, 0, 0, swing(.7, 1.7), swing(.8, 1.3), .05, swing(.1, .2), 0, 0, STUFF.acid.hot, 1, 0, rnd() * .6); this.motes(x, y, z + h * .4, 4, .9, STUFF.acid.mid, w, 1.6) }
    else if (id === 'morningdew') { this.p(DROP, x, y, top + 2.6, 0, 0, 0, .55, .12, .12, 2 * 2.6 / .3, 0, STUFF.light.hot, 1.7, 1); this.after(.55, () => { ring(STUFF.light.mid); this.p(HOOP, x, y, top, 0, 0, 0, .35, .1, .5 + r * .4, 0, 0, STUFF.light.hot, 1); this.motes(x, y, z + h * .5, 5, 1.4, STUFF.light.mid, w, 1.8) }) }
    else if (id === 'volley') { ring(tone); this.p(HOOP, x, y, z + h * .7, 0, 0, 0, .3, .5, .16, 0, 0, tone, 1.1) }
    s.sparks.weight = .2
  }
  /** Smoke and flames from buildings that are about to fall. */
  ail(dt: number) {
    const { sparks } = this.s; sparks.weight = .45
    for (const [o, { stand: { wear, gone }, tall }] of this.s.works.ailing()) {
      const w = this.s.near(o.x, o.y), hot = gone > 0 ? Math.max(0, 1 - gone / 9) : (wear - .3) / .7, stuff = o.side < 2 ? this.stuffOf(o.side) : STUFF.fire; if (!w) continue
      for (let k = this.many(dt * (1 + hot * 4), w); k > 0; k--) this.p(SMOKE, o.x + swing(-1, 1) * o.r * .6, o.y + swing(-1, 1) * o.r * .6, gone > 0 ? .4 : tall * swing(.3, .8), .3, .2, swing(1.2, 2.4), swing(1.4, 2.6), .2, swing(.7, 1.3), -.3, .5, stuff.way === 'light' ? STUFF.fire.smoke : stuff.smoke, .42, hot * .6)
      if (hot > .3) for (let k = this.many(dt * hot * 7, w); k > 0; k--) this.p(FLAME, o.x + swing(-1, 1) * o.r * .7, o.y + swing(-1, 1) * o.r * .7, gone > 0 ? 0 : tall * swing(.05, .5), 0, 0, .3, swing(.5, .9), .3, swing(.5, .9), 0, 0, STUFF.fire.mid, .95)
      if (hot > .5) for (let k = this.many(dt * 4, w); k > 0; k--) this.p(EMBER, o.x + swing(-1, 1) * o.r, o.y + swing(-1, 1) * o.r, swing(.3, tall * .8), swing(-.6, .6), swing(-.6, .6), swing(1.4, 3.4), swing(1, 2), .06, .02, 0, .2, STUFF.fire.hot, 1.5)
    }
    sparks.weight = .3
  }
}
export type { Side }
