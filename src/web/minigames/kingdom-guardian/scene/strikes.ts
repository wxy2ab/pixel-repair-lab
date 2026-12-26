// Everything a battle throws at the eye: sparks where steel meets steel, the light of a blade, blows that send people flying, shots
// under way and what they do when they land, the giants' rage, and the great moments when a block is split or shut in. It reads the
// events the battle leaves behind and, in every frame, whatever is going on right now.
import { CHIP, CRACKLE, DROP, DUST, EMBER, FIRE, GLOW, HOOP, PETAL, PLUS, SHARD, SMOKE, SPARK, STAR, type Rgb, type Sparks } from '../../interstellar-defense/scene/sparks'
import { ARC_, BLAZE, CLOUD, COMET, FURROW, ORB, RUNE, SHOCK, SUNBEAM, TRACER, WARN, type Traces } from '../../interstellar-defense/scene/traces'
import type { Light } from '../../interstellar-defense/scene/shade'
import { CAP, STRIKE } from '../crowd'
import { DT, type Battle, type Fx } from '../engine'
import { MODELS } from '../art/models'
import type { UnitKind } from '../types'
import { UNITS } from '../units'
import type { BuildKind } from '../tech'
import type { Omen } from '../wrath'
import { CRATER, FROST, FURROW as RUT, SOOT, type Land } from './land'
import type { Loot } from './loot'
import type { Ropes } from './ropes'
import { stand, type Stand, type Things } from './things'
import { BLOOM, BLUE, BONE_, EMBER_, FIRE_, FROST_, GOLD, HOLY, L_ALARM, L_BLUE, L_CREAM, L_EARTH, L_FIRE, L_FROST, L_GOLD, L_HOLY, L_HORDE, L_STEEL, L_STORM, L_VIOLET, L_WHITE, LEAF_, RAG, rgb, ROCK_, ROYAL, SMOKE_, STEAM, STEEL, STORM, STRAW, TIMBER, tone, VIOLET, wallTone, WHITE } from './tones'
import type { FlipName } from '../fx/flips'
import { BRANCHED, BROKEN, type Decals, RIME } from './decals'
import type { Flips } from './flip'
import type { Trails } from './trails'
import type { Troops } from './troops'
import type { Works } from './works'

export interface Crew {
  light: Light; sparks: Sparks; traces: Traces; trails: Trails; decals: Decals; flips: Flips; troops: Troops; works: Works; loot: Loot; land: Land; things: Things; ropes: Ropes
  /** Shakes the picture, the more the closer it is. */
  jolt(force: number, x: number, z: number): void
  /** How much of an event is to be shown there: 0 outside the picture. */
  near(x: number, z: number): number
  /** Holds the time back for so many seconds. */
  linger(seconds: number, tempo: number): void
}
const CHIPS = { steel: STEEL, cloth: STRAW, bone: BONE_, stone: ROCK_, wood: TIMBER, light: HOLY, ember: EMBER_ }
/** Who throws what when he falls: the horde's things are level 2. */
const HEAVY = new Set(['ogre', 'golem', 'titan', 'overlord', 'mech', 'drake', 'airship', 'ram', 'wagon', 'catapult']), TWO = Math.PI * 2
const rand = (a = 1) => (Math.random() - .5) * 2 * a
/** Paints of the trails: the kingdom's steel, the horde's, gold, violet, fire, holy light. */
export const PAINTS: readonly Rgb[] = [rgb('#dbe9ff', 1.2), rgb('#ffb380', 1.15), rgb('#ffd27a', 1.6), rgb('#b08ae8', 1.5), rgb('#ff9040', 1.6), rgb('#ffefc4', 1.5)]
const LIGHTS: Partial<Record<UnitKind, number>> = { hero: 2, spellblade: 3, arcknight: 5, overlord: 4 }

export class Strikes {
  private readonly dirt: number; private readonly haze: number; private readonly seen = new WeakSet<Omen>(); private frame_ = 0
  /** The two ends of up to two edges of every body in the last picture, and which picture that was. */
  private readonly blades = new Float32Array(CAP * 12); private readonly drawn = new Int32Array(CAP).fill(-9)
  private readonly shot: Stand = stand({ x: 0, z: 0 }); private lastStop = -9; private now = 0
  /** The filmed blasts of the last moments. */
  private readonly rolling: { x: number; z: number; r: number; at: number }[] = []
  constructor(private readonly battle: Battle, private readonly crew: Crew) {
    this.dirt = tone(crew.land.palette.dirt); this.haze = tone(crew.land.palette.dust)
    crew.troops.onLand = (x, z, mass, hard) => this.thud(x, z, mass, hard); crew.troops.onSplash = (x, z, mass) => this.splash(x, z, Math.min(2.4, .55 + mass * .3)); crew.loot.onSplash = (x, z, r) => this.splash(x, z, Math.min(.7, r)); crew.loot.onLand = (x, z, r) => this.dust(x, z, 2, .3, 1.2, .35 + r * .3); crew.works.onCrash = (x, z) => { crew.jolt(.12, x, z) }
    crew.ropes.onCatch = (x, y, z) => { if (crew.near(x, z) > .2) { this.star(x, y, z, .3, STEEL, .1); this.scraps(x, y, z, 0, Math.PI, 1.5, 1.6, STRAW, .05, 1.6) } }; crew.ropes.onBrace = (x, z) => { const k = crew.near(x, z); if (k > .2) this.dust(x, z, k, .22, .7, .26); if (Math.random() < .2) crew.land.trod.add(0, x, z, .8, .12) }
    crew.works.glow = (x, y, z, size, seconds, [r, g, b]) => crew.light.flare(this.now, x, y, z, size, seconds, [r, g, b])
    crew.loot.onTrail = (kind, x, y, z) => { if (Math.random() < .5) crew.sparks.add(kind === 2 ? FIRE : SMOKE, x, y, z, 0, .4, 0, kind === 2 ? .4 : .8, .16, kind === 2 ? .05 : .5, -.3, .5, kind === 2 ? FIRE_ : SMOKE_, kind === 2 ? 1.2 : .5) }
  }

  // ---- small things of which everything else is made ----------------------------------------------------------------
  private flash(x: number, y: number, z: number, size: number, c: number, power = 1.6, life = .13) { this.crew.sparks.add(GLOW, x, y, z, 0, 0, 0, life, size * .7, size, 0, 0, c, power) }
  private star(x: number, y: number, z: number, size: number, c: number, life = .16, power = 1.6) { this.crew.sparks.add(STAR, x, y, z, 0, 0, 0, life, size * .5, size, 0, 0, c, power) }
  /** Sparks that fly off along a direction. */
  private spray(x: number, y: number, z: number, a: number, wide: number, many: number, v: number, c: number, { life = .38, size = .05, up = 2.2, g = 11, stretch = 2.5, power = 1.5 }: { life?: number; size?: number; up?: number; g?: number; stretch?: number; power?: number } = {}) {
    const { sparks } = this.crew; for (let n = sparks.some(many); n > 0; n--) { const b = a + rand(wide), s = v * (.35 + Math.random() * .8); sparks.add(SPARK, x, y, z, Math.sin(b) * s, up * (Math.random() * 1.4 - .15), Math.cos(b) * s, life * (.6 + Math.random() * .7), size * (.7 + Math.random() * .7), size * .3, g, .8, c, power, stretch) }
  }
  private scraps(x: number, y: number, z: number, a: number, wide: number, many: number, v: number, c: number, size = .07, up = 3) {
    const { sparks } = this.crew; for (let n = sparks.some(many); n > 0; n--) { const b = a + rand(wide), s = v * (.3 + Math.random() * .9); sparks.add(CHIP, x, y, z, Math.sin(b) * s, up * (.3 + Math.random()), Math.cos(b) * s, .7 + Math.random() * .7, size * (.6 + Math.random() * .8), size * .7, 13, .3, c, 1) }
  }
  private dust(x: number, z: number, many: number, size: number, v: number, power = .2, c = this.haze) {
    const { sparks } = this.crew; for (let n = sparks.some(many); n > 0; n--) { const a = Math.random() * TWO, s = v * (.3 + Math.random() * .8); sparks.add(DUST, x + Math.cos(a) * size * .5, .12, z + Math.sin(a) * size * .5, Math.cos(a) * s, .35 + Math.random() * .7, Math.sin(a) * s, .7 + Math.random() * .7, size * .6, size * (1.5 + Math.random()), -.12, 2.2, c, power) }
  }
  private puffs(x: number, y: number, z: number, many: number, size: number, life: number, c = SMOKE_, power = .6, rise = 1.2, wide = .6) {
    const { sparks } = this.crew; for (let n = sparks.some(many); n > 0; n--) sparks.add(SMOKE, x + rand(wide), y + rand(wide) * .5, z + rand(wide), rand(.6), rise * (.5 + Math.random()), rand(.6), life * (.7 + Math.random() * .6), size * .5, size * (1.2 + Math.random() * .8), -.2, .7, c, power)
  }
  private motes(x: number, z: number, r: number, many: number, c: number, { shape = GLOW, y = .3, v = 1.2, life = 1.2, size = .07 }: { shape?: number; y?: number; v?: number; life?: number; size?: number } = {}) {
    const { sparks } = this.crew; for (let n = sparks.some(many); n > 0; n--) { const a = Math.random() * TWO, d = Math.sqrt(Math.random()) * r; sparks.add(shape, x + Math.cos(a) * d, y + Math.random() * .8, z + Math.sin(a) * d, rand(.4), v * (.5 + Math.random()), rand(.4), life * (.6 + Math.random() * .7), size, size * .4, 0, .4, c, 1.2, 0, Math.random() * .25) }
  }
  /** A powder blast: a flash, a ball of fire that turns into smoke, clods of earth, and a wave over the ground. */
  private explode(x: number, y: number, z: number, r: number, { hot = FIRE_, glow = L_FIRE, soot = 1, shake = 1, pit = true, film = hot === FIRE_ ? 'blast' : undefined }: { hot?: number; glow?: Rgb; soot?: number; shake?: number; pit?: boolean; film?: FlipName } = {}) {
    const { sparks, traces, land, light, jolt, loot } = this.crew, k = this.crew.near(x, z), low = y < 1.6; jolt(Math.min(.55, .07 * r) * shake, x, z); if (low && soot) { land.scars.add(SOOT, x, z, r * .85, .75 * soot); if (pit && r > 1.7) land.scars.add(CRATER, x, z, r * .5, .8) }
    if (!k) return
    // Where the filmed fire rolls, loose flames and smoke only have to fray its edges.
    // A whole row of kegs goes up as a few balls of fire and many sparks: one on top of the other they would hide everybody.
    while (this.rolling.length && this.now - this.rolling[0].at > .7) this.rolling.shift()
    const amid = this.rolling.some(o => Math.hypot(o.x - x, o.z - z) < (o.r + r) * .62)
    if (film && !amid) this.rolling.push({ x, z, r, at: this.now })
    const loose = film && (amid || this.crew.flips.play(film, x, Math.max(0, y - .2), z, r / 2.55, { speed: 1.15 + 1 / (r + 1), flip: Math.random() < .5 })) ? amid ? .25 : .4 : 1
    this.flash(x, y + .6, z, r * (amid ? 1 : 1.7), BLOOM, amid ? 1.4 : 2.4, .12); if (!amid) this.star(x, y + .7, z, r * 1.5, WHITE, .14, 1.4); if (!amid) light.flare(this.now, x, y + 1.6, z, r * 3.4, .5, [glow[0] * 2, glow[1] * 2, glow[2] * 2])
    for (let n = sparks.some((7 + r * 5) * k * loose); n > 0; n--) { const a = Math.random() * TWO, up = Math.random(), s = r * (1 + Math.random() * 1.5); sparks.add(FIRE, x, y + .4, z, Math.cos(a) * s * (1 - up * .6), up * r * 1.9, Math.sin(a) * s * (1 - up * .6), .38 + Math.random() * .34, r * .2, r * (.38 + Math.random() * .2), -1, 2.6, hot, 1.5) }
    for (let n = sparks.some((4 + r * 2.4) * k * loose); n > 0; n--) { const a = Math.random() * TWO, s = r * (.3 + Math.random() * .6); sparks.add(SMOKE, x + Math.cos(a) * r * .3, y + .7, z + Math.sin(a) * r * .3, Math.cos(a) * s, 1.4 + Math.random() * 1.5, Math.sin(a) * s, 1.5 + Math.random() * 1.1, r * .26, r * (.62 + Math.random() * .3), -.3, 1.1, SMOKE_, .7, 0, .08 + Math.random() * .16) }
    this.spray(x, y + .4, z, 0, Math.PI, (9 + r * 5) * k, 5 + r * 2.4, hot, { life: .55, size: .06, up: 5 + r, g: 10, stretch: 3 }); this.spray(x, y + .4, z, 0, Math.PI, 5 * k, 3 + r, EMBER_, { life: 1.1, size: .045, up: 6, g: 6, stretch: 0 })
    if (low) { traces.mark(SHOCK, x, z, r * 1.5, L_CREAM, .42, .8); this.scraps(x, .2, z, 0, Math.PI, (6 + r * 4) * k, 2 + r * 1.5, this.dirt, .1, 4 + r); this.ringDust(x, z, r, 7 + r * 3); if (r > 1.9) for (let n = 0; n < 2 + r * .6; n++) { const a = Math.random() * TWO, v = 2 + Math.random() * 3.5; loot.toss('stone', 1, x, .3, z, Math.cos(a) * v, 4 + Math.random() * 4, Math.sin(a) * v, { lies: 7, size: .7 + Math.random() * .7 }) } }
  }
  /** Dust that runs out along the ground in all directions. */
  private ringDust(x: number, z: number, r: number, many: number, c = this.haze, power = .26) { const { sparks } = this.crew, n = sparks.some(many * this.crew.near(x, z)); for (let k = 0; k < n; k++) { const a = (k + Math.random()) / n * TWO, v = r * (2.4 + Math.random()); sparks.add(DUST, x + Math.cos(a) * r * .25, .15, z + Math.sin(a) * r * .25, Math.cos(a) * v, .4 + Math.random() * .5, Math.sin(a) * v, .75 + Math.random() * .5, r * .13, r * .36, -.1, 3.4, c, power) } }
  /** Into the lake, or into the lava. */
  private splash(x: number, z: number, size: number) {
    const k = this.crew.near(x, z), { sparks, land: { palette } } = this.crew; if (!k || palette.ice) return; const c = palette.lava ? EMBER_ : 0xdff0f4
    sparks.add(HOOP, x, -.3, z, 0, 0, 0, .5, size * .3, size * 1.3, 0, 0, c, .8); for (let n = sparks.some((5 + size * 9) * k); n > 0; n--) { const a = Math.random() * TWO, v = size * (.4 + Math.random() * 1.2); sparks.add(palette.lava ? EMBER : DROP, x + Math.cos(a) * size * .25, -.3, z + Math.sin(a) * size * .25, Math.cos(a) * v, 1.6 + Math.random() * 2 * Math.sqrt(size), Math.sin(a) * v, .42 + Math.random() * .2, .035 + size * .018, .015, 10, .3, c, .8, 1.6) }
    for (let n = sparks.some(3 * size * k); n > 0; n--) sparks.add(palette.lava ? FIRE : SMOKE, x + rand(size * .3), -.1, z + rand(size * .3), rand(.5), 1.6 * Math.sqrt(size), rand(.5), .6, size * .3, size * .8, 1, 1.2, c, .4)
  }
  /** Time holds its breath at the best moments, but never twice in a row. */
  private stop(seconds: number, tempo: number, x: number, z: number, rest = 1.4) { if (this.now - this.lastStop < rest || this.crew.near(x, z) < .3) return; this.lastStop = this.now; this.crew.linger(seconds, tempo) }
  private thud(x: number, z: number, mass: number, v: number) { const k = this.crew.near(x, z); if (!k) return; const big = Math.min(3, .5 + mass * .35); this.dust(x, z, (2 + big * 2.2) * k, .22 + big * .2, .8 + v * .16); if (mass > 6) { this.crew.traces.mark(SHOCK, x, z, 1.4 + big, L_EARTH, .4, .6); this.crew.jolt(.1 * big, x, z); this.crew.land.scars.add(CRATER, x, z, .5 + big * .4, .5) } }

  // ---- what the battle tells ------------------------------------------------------------------------------------------
  handle(e: Fx) {
    const { crew } = this, { traces, sparks, troops, works, loot, land, light, decals, flips, jolt } = crew, { x, z } = e, y = e.y ?? 0, a = e.a ?? 0, n = e.n ?? 1, r = e.r ?? 1, k = crew.near(x, z)
    switch (e.k) {
      // ---- hand to hand
      case 'clang': {
        if (!k) return
        if (e.kind === 'ward') { sparks.add(HOOP, x, y, z, 0, 0, 0, .3, .1, .55, 0, 0, VIOLET, 1.3); this.spray(x, y, z, a, .8, 4 * k, 3, VIOLET, { g: 2 }); return }
        this.star(x, y, z, .24 + n * .11, STEEL, .11); this.spray(x, y, z, a + Math.PI, .9, (2.5 + n * 2.6) * k, 3.4 + n, STEEL)
        if (e.kind === 'axe') { loot.toss('axe', 2, x, y, z, rand(2), 3, rand(2), { size: .7, lies: 5 }); return }
        break
      }
      case 'parry': if (!k) return; this.star(x, y, z, .42, WHITE, .13); sparks.add(HOOP, x, y, z, 0, 0, 0, .22, .08, .42, 0, 0, BLUE, 1.2); this.spray(x, y, z, a, 1.4, 6 * k, 4, STEEL); break
      case 'hit': {
        if (!k) return
        const own = e.side === 1, hard = Math.min(3, n * .5); this.scraps(x, y, z, a, .7, (1.6 + hard * 1.3) * k, 2.2 + hard, own ? RAG : ROYAL, .055, 2.4)
        if (hard > .9) { this.star(x, y, z, .22 + hard * .1, own ? WHITE : FIRE_, .1); this.spray(x, y, z, a, .6, (1 + hard * 1.6) * k, 3 + hard, STEEL) }
        break
      }
      case 'crit': {
        if (!k) return
        const own = e.side === 1, c = own ? n > 1.8 ? VIOLET : GOLD : FIRE_, glow = own ? n > 1.8 ? L_VIOLET : L_GOLD : L_HORDE, big = .7 + n * .32
        this.star(x, y, z, 1.05 * big, c, .2, 2); this.flash(x, y, z, .9 * big, WHITE, 1.8, .1); traces.slash(x, y, z, Math.PI / 2 - a, 1.1 * big, 1.25, glow, .2, .55, 1, 1.3); traces.slash(x, y, z, Math.PI / 2 - a, .95 * big, 1.1, glow, .2, -.6, -1, 1.1)
        this.spray(x, y, z, a, .55, 11 * big * k, 6.5, c, { life: .42, size: .06, stretch: 3 }); this.scraps(x, y, z, a, .8, 5 * big * k, 3.6, own ? RAG : ROYAL, .07, 3.6); sparks.add(HOOP, x, y, z, 0, 0, 0, .24, .15, .8 * big, 0, 0, c, 1.3)
        if (n > 1.4) flips.play(own ? 'gilded' : 'slash', x, y - .2, z, .34 + n * .1, { roll: rand(1.4), flip: Math.random() < .5, speed: 2.1, tint: own ? [1, 1, 1] : [1.1, .62, .5] })
        if (n > 1.4 && n < 1.8) { jolt(.16, x, z); light.flare(this.now, x, y + .5, z, 4, .25, [2.6, 1.9, .8]); this.stop(.07, .1, x, z, 1.1) }
        break
      }
      case 'crash': {
        if (!k) return
        if (e.kind === 'pike') { this.scraps(x, y, z, a + Math.PI, .7, 6 * k, 4, TIMBER, .09, 3.4); this.star(x, y, z, .5, STEEL, .12); this.dust(x, z, 3 * k, .35, 1.4); return }
        const big = Math.min(1.6, .5 + n * .22); this.star(x, y, z, .7 * big, WHITE, .14); this.dust(x, z, (3 + n) * k, .34 * big + .15, 1.6 + n * .3); this.spray(x, y, z, a, .9, 5 * big * k, 5, STEEL); this.scraps(x, y * .6, z, a, .8, 4 * big * k, 3.6, this.dirt, .08, 3)
        if (n > 2) { traces.mark(SHOCK, x, z, 1.1 + n * .22, L_CREAM, .3, .7); jolt(.03 * n, x, z) }
        break
      }
      case 'thud': this.thud(x, z, n, r); break
      case 'die': this.die(e, k); break
      case 'burst': this.explode(x, y, z, r * 1.05, { hot: e.kind === 'bomber' ? FIRE_ : BLUE, glow: e.kind === 'bomber' ? L_FIRE : L_BLUE }); for (let i = 0; i < 4; i++) loot.toss('plank', 1, x, .8, z, rand(4), 4 + Math.random() * 3, rand(4), { size: .5, trail: 1, lies: 6 }); break
      case 'shieldhit': if (k) { this.star(x, y, z, .34, STEEL, .11); this.spray(x, y, z, Math.random() * TWO, 1.2, 4 * k, 3, STEEL) } break
      case 'wardhit': if (k) sparks.add(HOOP, x, y, z, 0, 0, 0, .3, .1, .7, 0, 0, VIOLET, 1.2); break
      case 'shieldbreak': this.ringDust(x, z, r, 9); this.scraps(x, 1, z, 0, Math.PI, 26 * k, 5, TIMBER, .11, 5); for (let i = 0; i < 6 + r; i++) loot.toss(i % 2 ? 'tower' : 'round', 2, x + rand(r), 1, z + rand(r), rand(4), 3 + Math.random() * 4, rand(4), { lies: 11 }); jolt(.2, x, z); break
      case 'wardbreak': { traces.mark(SHOCK, x, z, r * 1.4, L_VIOLET, .5, 1.3); for (let i = sparks.some(34 * k); i > 0; i--) { const b = Math.random() * TWO, v = 2 + Math.random() * 5; sparks.add(SHARD, x + Math.cos(b) * r * .8, .6 + Math.random() * 1.8, z + Math.sin(b) * r * .8, Math.cos(b) * v, 1 + Math.random() * 3, Math.sin(b) * v, .9, .13, .06, 8, .5, VIOLET, 1.4) } this.flash(x, 1.4, z, r * 1.6, VIOLET, 1.4, .2); break }
      case 'wreck': jolt(.35, x, z); this.explode(x, .6, z, 1.9, { soot: .6 }); for (let i = 0; i < 9; i++) loot.toss(i % 3 ? 'plank' : 'wheel', 2, x + rand(1), 1.2, z + rand(1), rand(5), 4 + Math.random() * 4.5, rand(5), { lies: 10 }); break
      // ---- shots
      case 'shoot': this.muzzle(e, k); break
      case 'grape': {
        works.kick(x, z, 1.4); if (!k) return; const [mx, my, mz] = works.muzzle(x, z, y, a, 1.25); this.flash(mx, my, mz, 1.5, BLOOM, 2.4, .1); this.star(mx, my, mz, 1.3, GOLD, .13, 2); light.flare(this.now, mx, my, mz, 6, .2, [3, 1.9, .8])
        for (let i = sparks.some(26 * k); i > 0; i--) { const b = a + rand(n), v = r * (3.2 + Math.random() * 1.6); sparks.add(SPARK, mx, my, mz, Math.sin(b) * v, (.4 - my) * 3.2 * Math.random(), Math.cos(b) * v, .22 + Math.random() * .1, .07, .04, 0, .4, GOLD, 1.8, 6) } this.puffs(mx, my, mz, 6 * k, .9, 1.2, STEAM, .55, .5, .3)
        for (let i = sparks.some(8 * k); i > 0; i--) { const b = a + rand(n), d = r * (.35 + Math.random() * .6); this.dust(x + Math.sin(b) * d, z + Math.cos(b) * d, 1, .24, .8) } jolt(.12, x, z); break
      }
      case 'jet': if (Math.random() < .5) land.scars.add(SOOT, e.x2 ?? x, e.z2 ?? z, .8, .25); if (k) { this.flash(e.x2 ?? x, e.y2 ?? 1, e.z2 ?? z, .8, FIRE_, 1.2, .15); sparks.add(FIRE, e.x2 ?? x, e.y2 ?? 1, e.z2 ?? z, rand(), 1.6, rand(), .5, .4, .7, -.5, .6, FIRE_, 1.2) } break
      case 'bolt': this.lightning(e); break
      case 'beam': {
        const tx = e.x2 ?? x, tz = e.z2 ?? z, ty = e.y2 ?? 1, dark = e.kind === 'dark'; traces.beam(SUNBEAM, x, y, z, tx, ty, tz, dark ? L_VIOLET : L_HOLY, .24 + (e.level ?? 1) * .05, .34, 1.1); this.flash(x, y, z, .9, HOLY, 1.5, .2)
        if (crew.near(tx, tz)) { this.star(tx, ty, tz, .8, WHITE, .2, 1.8); this.flash(tx, ty, tz, 1.1, HOLY, 1.4, .2); this.motes(tx, tz, .5, 5, HOLY, { y: ty * .5, v: 1.6, life: .8 }); light.flare(this.now, tx, ty + .5, tz, 3.4, .25, [2.4, 2.1, 1.3]) } break
      }
      case 'nova': {
        const frost = e.kind === 'frost'; traces.mark(SHOCK, x, z, r, frost ? L_FROST : L_HOLY, .7, 1.2); this.flash(x, 2, z, r * .5, frost ? FROST_ : HOLY, 1.2, .25); light.flare(this.now, x, 2.4, z, r, .5, frost ? [.9, 1.5, 2] : [2.4, 2, 1.2])
        for (let i = sparks.some((frost ? 46 : 34) * k); i > 0; i--) { const b = Math.random() * TWO, v = r * (1.6 + Math.random() * .7); sparks.add(frost ? i % 3 ? SMOKE : SHARD : GLOW, x + Math.cos(b), .4 + Math.random() * .5, z + Math.sin(b), Math.cos(b) * v, frost ? .3 : 1, Math.sin(b) * v, .8, frost ? .2 : .1, frost ? i % 3 ? .9 : .1 : .06, 0, 1.6, frost ? FROST_ : HOLY, frost ? .55 : 1.2) }
        if (frost) { land.scars.add(FROST, x, z, r * .92, .55); decals.add(RIME, x, z, r, L_FROST, 4); flips.play('nova', x, .4, z, r / 5.6, { power: .75, speed: 1.4 }) } else traces.mark(RUNE, x, z, r * .8, L_HOLY, 1, .8); break
      }
      case 'pin': {
        if (!k) return
        if (e.kind === 'fire') { this.flash(x, y, z, .7, FIRE_, 1.5); sparks.add(FIRE, x, y, z, 0, 1, 0, .4, .25, .5, -.4, .5, FIRE_, 1.2); this.spray(x, y, z, a, 1, 4 * k, 3, EMBER_) }
        else if (e.kind === 'heavy') { this.star(x, y, z, .8, WHITE, .14, 2); this.spray(x, y, z, a, .4, 10 * k, 7, STEEL, { stretch: 3 }); this.scraps(x, y, z, a, .5, 6 * k, 5, RAG, .08); jolt(.05, x, z) }
        else if (e.kind === 'ball') this.hex(x, y, z, .8, k)
        else { this.scraps(x, y, z, a, .7, 2 * k, 2, STRAW, .05, 2); this.spray(x, y, z, a, .7, 2 * k, 3, STEEL); if (y < 2.4 && Math.random() < .3) loot.stick('dart', 1, x + Math.sin(a) * .5 + rand(.3), .02, z + Math.cos(a) * .5 + rand(.3), Math.PI / 2 - a, .9 + rand(.3), 6) }
        break
      }
      case 'stick': loot.stick('dart', 1, x, .02, z, Math.PI / 2 - a, .75 + Math.random() * .5, 9); if (k > .4) this.dust(x, z, 1, .14, .5, .25); break
      case 'spark': if (k) this.hex(x, y, z, .7, k); break
      case 'boom': this.boom(e, k); break
      case 'strike': flips.play('thunder', x, 0, z, .62, { flip: Math.random() < .5, speed: 1.3 }); this.bolt(x, 15, z, x, .1, z, L_STORM, 1.6); this.ground(x, z, 1.1, k); break
      case 'mend': if (k) this.motes(x, z, .8, 4, BLUE, { shape: PLUS, y: 1, size: .13 }); break
      // ---- walls, buildings, the heart
      case 'slam': case 'smite': {
        if (!k) return; const c = wallTone(n), s = e.side ?? 1, px = Math.cos(a), pz = Math.sin(a), hard = e.k === 'smite'; this.scraps(x, .9, z, Math.atan2(pz * -s, px * s) + Math.PI / 2, 1, (hard ? 9 : 4) * k, hard ? 5 : 3, c, hard ? .11 : .07, 3); if (n > 1) this.spray(x, .9, z, a, 2, 6 * k, 4, STEEL); this.dust(x, z, hard ? 3 : 1, .4, 1.2, .2); if (hard) jolt(.08, x, z); break
      }
      case 'wallfall': works.topple(x, z, a, n, e.side ?? 1); this.scraps(x, .8, z, 0, Math.PI, 16 * k, 4, wallTone(n), .11, 4.5); this.dust(x, z, 8 * k, .55, 2); break
      case 'crack': if (k) { this.scraps(x, 1.6, z, 0, Math.PI, 12 * k, 4.5, ROCK_, .12, 4); this.dust(x, z, 5 * k, .5, 1.6); jolt(.1, x, z) } break
      case 'ruin': { const kind = e.kind as BuildKind; works.ruin(x, z, kind, e.id ? works.views.get(e.id) : [...works.views.values()].find(v => Math.abs(v.stand.x - x) < .1 && Math.abs(v.stand.z - z) < .1), this.levelAt(x, z), this.callingAt(x, z)); this.explode(x, .8, z, r * 1.5, { soot: .8, shake: 1.4 }); this.ringDust(x, z, r * 2, 26); this.puffs(x, 1.5, z, 14 * k, 1.6, 2.6, this.haze, .5, .7, r); jolt(.5, x, z); break }
      case 'corehit': this.flash(x, y + 1, z, 2, BLUE, 1.7, .2); traces.mark(SHOCK, this.battle.map.core.x, this.battle.map.core.z, 5, L_BLUE, .5, 1); this.spray(this.battle.map.core.x, 2.6, this.battle.map.core.z, 0, Math.PI, 16, 6, BLUE, { up: 5 }); jolt(Math.min(.6, .12 + r * .16), x, z); break
      case 'rift': traces.mark(SHOCK, x, z, r, L_BLUE, .9, 1.6); traces.mark(SHOCK, x, z, r * .7, L_WHITE, .6, 1.2); decals.add(BROKEN, x, z, 8, L_BLUE, 7); this.flash(x, 2.6, z, 9, WHITE, 2.4, .35); light.flare(this.now, x, 3, z, 22, 1, [2, 3, 4]); this.spray(x, 2.8, z, 0, Math.PI, 60, 12, BLUE, { up: 9, life: .9, size: .09 }); for (let i = 0; i < 5; i++) { const b = i / 5 * TWO; this.bolt(x, 3, z, x + Math.cos(b) * r * .9, .2, z + Math.sin(b) * r * .9, L_BLUE, 1) } jolt(1, x, z); crew.linger(.6, .25); break
      case 'lost': flips.play('nova', x, 1, z, 2.3, { speed: .8 }); this.explode(x, 2, z, 7, { hot: BLUE, glow: L_BLUE }); for (let i = 0; i < 40; i++) { const b = Math.random() * TWO, v = 3 + Math.random() * 8; sparks.add(SHARD, x, 2.4, z, Math.cos(b) * v, 3 + Math.random() * 7, Math.sin(b) * v, 2.6, .22, .16, 9, .1, BLUE, 1.6) } jolt(1.4, x, z); crew.linger(1.4, .25); break
      case 'build': this.ringDust(x, z, 2.2, 12); break
      case 'ready': works.cheer(x, z, 2.4); traces.mark(SHOCK, x, z, 3, L_CREAM, .5, .9); this.ringDust(x, z, 1.8, 8); break
      case 'upgrade': { const top = n === 5; works.cheer(x, z, top ? 5 : 3); traces.mark(SHOCK, x, z, top ? 5 : 3.4, L_GOLD, .7, 1.2); if (!flips.play('smite', x, 0, z, top ? 1.6 : 1, { speed: top ? .9 : 1.3, power: top ? 1 : .8 })) traces.beam(SUNBEAM, x, 9, z, x, .1, z, L_HOLY, top ? .5 : .32, top ? 1.1 : .7, .8); if (top) { traces.mark(RUNE, x, z, 4, L_GOLD, 1.6, 1.1); light.flare(this.now, x, 3, z, 12, 1.2, [3, 2.4, 1.2]) } this.motes(x, z, 2, top ? 34 : 18, GOLD, { v: 3, life: 1.3 }); break }
      case 'sell': this.puffs(x, .8, z, 12, 1.1, 1.3, this.haze, .5, .8, 1.4); this.motes(x, z, 1.4, 14, GOLD, { v: 2.4 }); break
      case 'study': this.motes(x, z, 1.6, 12, VIOLET, { v: 1.8 }); break
      case 'learnt': this.motes(x, z, 3, 26, BLUE, { v: 2.6 }); traces.mark(RUNE, x, z, 4.4, L_BLUE, 1.6, 1); break
      case 'wall': this.dust(x, z, 5, .4, 1.4); break
      case 'mine': this.dust(x, z, 4, .3, 1); break
      case 'purse': case 'windfall': this.motes(x, z, 3, 30, GOLD, { v: 3.4, size: .13 }); break
      // ---- the hero
      case 'herofall': traces.mark(SHOCK, x, z, 5, L_BLUE, .8, 1.3); this.flash(x, 1, z, 4, WHITE, 2, .25); this.motes(x, z, .8, 30, HOLY, { v: 3, life: 1.8 }); jolt(.4, x, z); this.stop(.5, .25, x, z, .1); break
      case 'heroback': if (!flips.play('smite', x, 0, z, 1.25)) traces.beam(SUNBEAM, x, 16, z, x, .1, z, L_HOLY, .5, 1.1, 1); traces.mark(RUNE, x, z, 3, L_GOLD, 1.4, 1.2); this.motes(x, z, 1.4, 26, GOLD, { v: 2.6 }); this.ringDust(x, z, 2, 10); break
      // ---- formations and commands
      case 'charge': {
        if (!k) return; const dx = Math.sin(a), dz = Math.cos(a), own = e.side === 1; for (const s of [-1, 1]) traces.mark(FURROW, x + dx * 2 - dz * s * r * .5, z + dz * 2 + dx * s * r * .5, 5, own ? L_STEEL : L_HORDE, .7, .7, .06, dx * .95 - dz * s * .3, dz * .95 + dx * s * .3)
        for (let i = sparks.some((10 + n * .4) * k); i > 0; i--) { const u = rand(r), b = -Math.random() * 3; sparks.add(DUST, x + dx * b - dz * u, .15, z + dz * b + dx * u, -dx * 1.4 + rand(.6), .6 + Math.random() * .6, -dz * 1.4 + rand(.6), 1.1, .35, 1.2, -.1, 1.4, this.haze, .32) } break
      }
      case 'split': {
        const dx = Math.sin(a), dz = Math.cos(a); traces.mark(FURROW, x, z, r * 1.25, L_CREAM, .8, 1, .05, dx, dz); traces.mark(SHOCK, x, z, r * 1.2, L_WHITE, .55, 1.1); land.scars.add(RUT, x, z, r, .55, Math.atan2(dz, dx), .12)
        for (let i = sparks.some(44 * k); i > 0; i--) { const s = i & 1 ? 1 : -1, u = rand(r), v = 3 + Math.random() * 4.5; sparks.add(i % 3 ? DUST : SPARK, x + dx * u, .3, z + dz * u, -dz * s * v, .7 + Math.random() * 2, dx * s * v, .9, i % 3 ? .4 : .07, i % 3 ? 1.3 : .03, i % 3 ? -.1 : 6, 2.4, i % 3 ? this.haze : GOLD, i % 3 ? .34 : 1.6, i % 3 ? 0 : 3) }
        light.flare(this.now, x, 2, z, r * 1.6, .5, [2.6, 2, 1]); jolt(.4, x, z); this.stop(.4, .28, x, z, 2.5); break
      }
      case 'coil': traces.mark(SHOCK, x, z, r, L_CREAM, .8, .7); break
      case 'ring': case 'shut': {
        const c = e.kind === 'moon' ? L_BLUE : L_GOLD, many = 20 + r * 4; traces.mark(SHOCK, x, z, r * 1.15, c, .7, 1.1); traces.mark(AIMED, x, z, r * 1.05, c, 1.6, 1)
        for (let i = 0; i < many; i++) { const b = i / many * TWO; sparks.add(GLOW, x + Math.cos(b) * r, .25, z + Math.sin(b) * r, -Math.cos(b) * .8, 1.8, -Math.sin(b) * .8, 1, .16, .05, 0, .4, e.kind === 'moon' ? BLUE : GOLD, 1.4, 0, i / many * .45) }
        if (e.k === 'shut') { jolt(.3, x, z); this.stop(.35, .3, x, z, 2.5); light.flare(this.now, x, 3, z, r * 1.6, .7, [2.6, 2, .9]) } break
      }
      case 'wings': for (const s of [-1, 1]) traces.mark(FURROW, x - Math.cos(a) * s * 4 - Math.sin(a) * 2, z + Math.sin(a) * s * 4 - Math.cos(a) * 2, 7, L_BLUE, 1, 1, .09, Math.sin(a + s * .8), Math.cos(a + s * .8)); break
      case 'chain': traces.mark(SHOCK, x, z, 4 + n, L_GOLD, .6, 1.2); this.motes(x, z, 3, 12 + n * 4, GOLD, { v: 2.6 }); break
      case 'fervour': { const c = this.battle.crowd; for (let i = 0; i < c.n; i++) if (c.alive[i] && c.layer[i] & 1 && Math.random() < .5) sparks.add(EMBER, c.x[i] + rand(.2), .3, c.z[i] + rand(.2), 0, 2.2, 0, .9, .055, .02, 0, .3, GOLD, 1.5, 0, Math.random() * .4) } break
      case 'order': { traces.mark(SHOCK, x, z, r, L_GOLD, .6, 1); traces.beam(SUNBEAM, x, 11, z, x, .1, z, L_CREAM, .3, .5, .6); break }
      case 'flag': this.ringDust(x, z, 1.2, 6); traces.mark(SHOCK, x, z, 2, L_CREAM, .45, .8); break
      case 'horn': case 'wave': case 'raid': break
      case 'loose': if (k) { const dx = Math.sin(a), dz = Math.cos(a); for (let i = sparks.some(Math.min(9, n * .4) * k); i > 0; i--) sparks.add(DUST, x + rand(2), .9, z + rand(2), dx * .6, .4, dz * .6, .5, .12, .35, 0, 1.4, STEAM, .25) } break
      case 'spring': case 'ambush': this.motes(x, z, r, 14, LEAF_, { shape: PETAL, v: 3, size: .12 }); this.ringDust(x, z, r, 8); if (e.k === 'ambush') { traces.mark(SHOCK, x, z, r * 1.5, L_GOLD, .5, 1); this.stop(.18, .3, x, z) } break
      case 'disband': this.motes(x, z, r, Math.min(24, n * 2), HOLY, { v: 1.8 }); break
      // Hands enough on the ropes: they jerk taut. Then the giant falls like a tree, and the whole field feels it.
      case 'heave': traces.mark(SHOCK, x, z, r * .7, L_CREAM, .5, .6); this.ringDust(x, z, r * .5, 10); jolt(.08, x, z); break
      case 'topple': { this.puffs(x, r * .75, z, 5 * k, r * .16, .8, STEAM, .5, .8, r * .2); this.scraps(x, r * .7, z, a, 1.4, 14 * k, 4, STRAW, .08, 3); this.ringDust(x, z, r * .3, 12); jolt(.12, x, z); this.stop(.42, .34, x, z, 1); break }
      case 'felled': {
        const own = CHIPS[MODELS[e.kind as UnitKind]?.chips ?? 'cloth']; decals.add(BROKEN, x, z, r * 1.75, L_EARTH, 7); land.scars.add(CRATER, x, z, r * .8, .8); land.scars.add(RUT, x, z, r * 1.2, .5, Math.PI / 2 - a, .3)
        traces.mark(SHOCK, x, z, r * 2, L_WHITE, .55, 1.3); traces.mark(SHOCK, x, z, r * 1.2, L_CREAM, .8, .8); this.ringDust(x, z, r * 1.2, 34, this.haze, .34); this.dust(x, z, 14 * k, r * .42, 2.2, .3)
        this.scraps(x, .3, z, 0, Math.PI, (18 + r * 8) * k, 4 + r, this.dirt, .13, 6 + r); this.scraps(x, .6, z, a, 1, 10 * k, 4, own, .1, 4); this.flash(x, .8, z, r * 1.5, BLOOM, .9, .12)
        for (let i = 0; i < 4 + r * 2; i++) { const b = Math.random() * TWO, v = 2 + Math.random() * 4; loot.toss('stone', 1, x + Math.cos(b) * r * .4, .3, z + Math.sin(b) * r * .4, Math.cos(b) * v, 4 + Math.random() * 4, Math.sin(b) * v, { lies: 8, size: .7 + Math.random() * .6 }) }
        jolt(Math.min(1.1, .4 + n * .005), x, z); this.stop(.16, .08, x, z, .1); break
      }
      // ---- courage
      case 'rout': traces.mark(SHOCK, x, z, r * 1.5, L_WHITE, .6, .8); this.dust(x, z, 10 * k, .5, 2.4); for (let i = 0; i < Math.min(6, n * .2); i++) loot.toss(i % 2 ? 'round' : 'cleaver', 2, x + rand(r), .9, z + rand(r), rand(2), 3, rand(2), { lies: 10 }); break
      case 'jolt': traces.mark(SHOCK, x, z, r, L_WHITE, .4, .4); break
      case 'breakout': traces.mark(SHOCK, x, z, r * 1.3, L_ALARM, .6, 1); this.dust(x, z, 16 * k, .6, 2.6); jolt(.35, x, z); break
      case 'yield': { traces.mark(SHOCK, x, z, r * 1.4, L_WHITE, .9, 1); const own = MODELS[e.kind as UnitKind]?.loot ?? ['cleaver']; for (let i = 0; i < Math.min(26, n * 1.4); i++) loot.toss(own[i % own.length], 2, x + rand(r), 1, z + rand(r), rand(1.4), 2 + Math.random() * 1.6, rand(1.4), { lies: 15 }); this.motes(x, z, r, 20, WHITE, { v: 1.4, life: 1.8 }); break }
      case 'rally': traces.mark(SHOCK, x, z, 2.6, L_HORDE, .5, .7); break
      // ---- the giants
      case 'windup': troops.windup(e.i ?? -1, e.kind ?? ''); if (k) this.dust(x, z, 3 * k, .4, 1); break
      case 'hurl': if (k) { this.flash(x, y, z, 1.2, e.kind === 'meteor' || e.kind === 'pot' ? FIRE_ : this.dirt, 1.3, .14); this.puffs(x, y, z, 4, .7, .8, SMOKE_, .4) } break
      case 'blow': this.wrath(e, k); break
      case 'drum': traces.mark(SHOCK, x, z, r, L_ALARM, .6, .7); if (k) sparks.add(HOOP, x, 1.6, z, 0, 0, 0, .4, .3, 1.3, 0, 0, FIRE_, 1); break
      case 'exhume': flips.play('dark', x, .6, z, r / 2.6, { power: 1.1 }); traces.mark(RUNE, x, z, r * 1.6, L_VIOLET, 1.5, 1); this.scraps(x, .1, z, 0, Math.PI, 18 * k, 2, this.dirt, .1, 5); this.motes(x, z, r, 20, VIOLET, { v: 2, life: 1.2 }); break
    }
  }
  private levelAt(x: number, z: number) { const v = [...this.crew.works.views.values()].find(o => Math.abs(o.stand.x - x) < .1 && Math.abs(o.stand.z - z) < .1); return v ? +v.look.split(':')[0] || 1 : 1 }
  private callingAt(x: number, z: number) { const v = [...this.crew.works.views.values()].find(o => Math.abs(o.stand.x - x) < .1 && Math.abs(o.stand.z - z) < .1); return v ? +v.look.split(':')[1] || 0 : 0 }

  /** Somebody falls: his arms fly out of his hands, his armour throws sparks, and whoever was a giant shakes the ground. */
  private die(e: Fx, k: number) {
    const { crew } = this, { troops, loot, jolt } = crew, kind = e.kind as UnitKind, def = UNITS[kind], model = MODELS[kind], { x, z } = e, y = (e.y ?? 0) + def.height * .55, vx = e.vx ?? 0, vz = e.vz ?? 0, a = Math.atan2(vx, vz), hard = Math.min(5, e.r ?? 1), level = e.side === 1 ? 1 : 2, chip = CHIPS[model.chips ?? 'cloth'], heavy = HEAVY.has(kind), yields = e.n === 5
    troops.fall(e)
    if (yields) return
    if (k || heavy) {
      const many = heavy ? 22 : 2.4 + hard * 1.4; this.scraps(x, y, z, a, heavy ? Math.PI : .8, many * (k || .5), 2.6 + hard, chip, heavy ? .15 : .065, heavy ? 6 : 3)
      if (e.n === 2) { this.motes(x, z, def.r, 5 * k, EMBER_, { shape: EMBER, v: 2, life: 1.2, size: .06 }); if (Math.random() < .3) crew.sparks.add(SMOKE, x, y, z, 0, 1.2, 0, 1.2, .3, .9, -.2, .5, SMOKE_, .5) }
      else if (hard > 1.6) this.spray(x, y, z, a, .7, 4 * k, 5, STEEL)
    }
    const drops = model.loot, share = heavy ? 1 : hard > 2.2 || e.n === 1 ? .95 : .5
    if (drops && (k > .1 || heavy)) for (const item of drops) if (Math.random() < share * (drops.length > 2 && !heavy ? .8 : 1)) { const out = heavy ? 5 : 1.4; loot.toss(item, level, x + rand(def.r), y + rand(.2), z + rand(def.r), vx * (.35 + Math.random() * .4) + rand(out), 2.4 + hard * .7 + Math.random() * (heavy ? 6 : 2.6), vz * (.35 + Math.random() * .4) + rand(out), { size: heavy ? 1.5 : 1, lies: heavy ? 11 : 7, trail: item === 'ember' ? 2 : 0 }) }
    if (heavy) { const big = Math.min(3, def.r * 1.5); jolt(.2 + big * .16, x, z); if (model.breaks || kind === 'airship') this.explode(x, Math.max(.6, (e.y ?? 0) - 1), z, 1.3 + big * .8, { soot: .7 }); this.ringDust(x, z, 1.4 + big, 16); if (def.big && big > 1.8) { this.stop(.8, .28, x, z, .2); this.crew.light.flare(this.now, x, 3, z, 14, 1, [3, 2, 1]) } }
  }
  /** What leaves the mouth of a tower. */
  private muzzle(e: Fx, k: number) {
    const { crew: { works, sparks, light, jolt } } = this, { x, z } = e, y = e.y ?? 1, a = e.a ?? 0, [mx, my, mz] = e.tower ? works.muzzle(x, z, y, a, 1) : [x, y, z] as [number, number, number]; if (e.tower) works.kick(x, z, e.kind === 'bomb' || e.kind === 'pot' || e.kind === 'heavy' ? 1.2 : .8)
    if (!k) return
    switch (e.kind) {
      case 'heavy': sparks.add(HOOP, mx, my, mz, 0, 0, 0, .2, .1, .6, 0, 0, STEEL, 1); this.spray(mx, my, mz, a, .3, 5 * k, 6, STEEL); jolt(.04, x, z); break
      case 'arrow': this.spray(mx, my, mz, a, .3, 1.5 * k, 4, WHITE, { life: .2, power: .8 }); break
      case 'ball': this.flash(mx, my, mz, .8, VIOLET, 1.5); this.star(mx, my, mz, .5, VIOLET, .16); light.flare(this.now, mx, my, mz, 3, .16, [1.4, .9, 2.4]); break
      case 'spark': this.flash(x, y, z, .7, BLUE, 1.5); break
      default: this.flash(mx, my, mz, 1.1, BLOOM, 2.2, .1); this.star(mx, my, mz, .9, GOLD, .12, 1.8); this.puffs(mx, my, mz, 5 * k, .75, 1.3, STEAM, .55, .7, .25); this.spray(mx, my, mz, a, .4, 6 * k, 6, FIRE_, { up: 4 }); light.flare(this.now, mx, my, mz, 5, .18, [3, 1.9, .8]); jolt(.07, x, z)
    }
  }
  /** Violet magic that bursts. */
  private hex(x: number, y: number, z: number, r: number, k: number) { const { sparks } = this.crew; this.flash(x, y, z, r * 1.3, VIOLET, 1.7, .16); sparks.add(HOOP, x, y, z, 0, 0, 0, .28, r * .2, r, 0, 0, VIOLET, 1.4); this.spray(x, y, z, 0, Math.PI, 8 * r * k, 4, VIOLET, { g: 2, life: .5 }); for (let n = sparks.some(4 * k); n > 0; n--) sparks.add(SHARD, x, y, z, rand(3), 1 + Math.random() * 3, rand(3), .7, .09, .04, 6, .6, 0xc9aef2, 1.3) }
  /** One stroke of lightning with its branches. */
  private bolt(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: Rgb, power: number) {
    const { traces, light } = this.crew; traces.beam(ARC_, x0, y0, z0, x1, y1, z1, c, .16 * power, .22, 1.6, .55); traces.beam(ARC_, x0, y0, z0, x1, y1, z1, c, .07 * power, .3, 1.1, 1.1)
    if (power > .9) for (let i = 0; i < 2; i++) { const u = .3 + Math.random() * .5, mx = x0 + (x1 - x0) * u, my = y0 + (y1 - y0) * u, mz = z0 + (z1 - z0) * u; traces.beam(ARC_, mx, my, mz, mx + rand(2.4), Math.max(.2, my - 1 - Math.random() * 2), mz + rand(2.4), c, .045, .18, .9, .9) } light.flare(this.now, x1, y1 + 1.2, z1, 5 * power, .22, [c[0] * 1.6, c[1] * 1.6, c[2] * 1.6])
  }
  private ground(x: number, z: number, r: number, k: number) { const { decals, land, sparks } = this.crew; land.scars.add(SOOT, x, z, r * .8, .6); decals.add(BRANCHED, x, z, r * 1.5, L_STORM, 3.4); if (k) { this.flash(x, .4, z, r * 1.6, STORM, 2, .14); this.spray(x, .3, z, 0, Math.PI, 10 * k, 6, STORM, { up: 4 }); this.scraps(x, .2, z, 0, Math.PI, 5 * k, 2.6, this.dirt, .08, 3.4); sparks.add(CRACKLE, x, .3, z, 0, 0, 0, .35, r, r * .8, 0, 0, STORM, 1.3) } }
  private lightning(e: Fx) {
    const { pts = [] } = e, core = e.kind === 'core', c = core ? L_BLUE : (e.level ?? 1) > 3 ? L_STORM : L_VIOLET, tone_ = core ? BLUE : VIOLET, { sparks } = this.crew
    if (!core) this.crew.works.kick(e.x, e.z, .6)
    for (let i = 3; i < pts.length; i += 3) { const [x0, y0, z0, x1, y1, z1] = [pts[i - 3], pts[i - 2], pts[i - 1], pts[i], pts[i + 1], pts[i + 2]]; this.bolt(x0, y0, z0, x1, y1, z1, c, core ? 1 : 1.1 - i / pts.length * .5); if (core && i + 3 < pts.length) continue; const k = this.crew.near(x1, z1); if (k) { this.star(x1, y1, z1, .7, WHITE, .16, 1.8); this.spray(x1, y1, z1, 0, Math.PI, 6 * k, 4, tone_, { life: .3 }); sparks.add(CRACKLE, x1, y1, z1, 0, 0, 0, .4, .6, .5, 0, 0, tone_, 1.3) } }
  }
  /** A shot has landed. */
  private boom(e: Fx, k: number) {
    const { x, z } = e, y = e.y ?? 0, r = e.r ?? 2, { traces, land, sparks, loot, light, decals, flips, jolt } = this.crew
    switch (e.kind) {
      case 'quake': { this.explode(x, y, z, r * 1.05, { shake: 1.5, film: 'inferno' }); decals.add(BROKEN, x, z, r * 1.5, L_FIRE, 6); for (let i = sparks.some(18 * k); i > 0; i--) { const b = Math.random() * TWO, d = Math.random() * r * .6; sparks.add(CHIP, x + Math.cos(b) * d, .1, z + Math.sin(b) * d, Math.cos(b) * 1.6, 6 + Math.random() * 6, Math.sin(b) * 1.6, 1.6, .2, .16, 13, .2, this.dirt, 1) } for (let i = 0; i < 5; i++) loot.toss('brick', 1, x, .3, z, rand(4), 5 + Math.random() * 4, rand(4), { lies: 7, size: .8 }); break }
      case 'pot': this.explode(x, y, z, r * .8, { pit: false, shake: .6, film: 'burst' }); for (let i = sparks.some(16 * k); i > 0; i--) { const b = Math.random() * TWO, v = r * (.8 + Math.random() * 1.8); sparks.add(FIRE, x, .3, z, Math.cos(b) * v, 1.6 + Math.random() * 2, Math.sin(b) * v, .8, .3, .6, 2, 1.4, FIRE_, 1.3) } this.scraps(x, .3, z, 0, Math.PI, 7 * k, 4, 0x9a5a3c, .08, 3); break
      case 'shard': this.explode(x, y, z, r, { soot: .6, shake: .5, pit: false, film: 'burst' }); break
      case 'mine-frost': land.scars.add(FROST, x, z, r, .85); decals.add(RIME, x, z, r * 1.1, L_FROST, 5); flips.play('nova', x, .3, z, r / 4.6, { power: .85, speed: 1.25 }); traces.mark(SHOCK, x, z, r * 1.2, L_FROST, .6, 1.3); this.flash(x, .6, z, r * 1.5, FROST_, 1.8, .18); light.flare(this.now, x, 1.6, z, r * 2, .5, [1, 1.7, 2.3]); for (let i = sparks.some(34 * k); i > 0; i--) { const b = Math.random() * TWO, v = r * (.8 + Math.random() * 1.7); sparks.add(i % 2 ? SHARD : SMOKE, x, .4, z, Math.cos(b) * v, i % 2 ? 2 + Math.random() * 4 : .6, Math.sin(b) * v, 1.1, i % 2 ? .13 : .3, i % 2 ? .08 : 1.1, i % 2 ? 9 : 0, 1.6, FROST_, i % 2 ? 1.4 : .5) } break
      case 'mine-storm': flips.play('thunder', x, 0, z, r / 3.3, { speed: 1.15 }); this.ground(x, z, r * .8, k); traces.mark(SHOCK, x, z, r * 1.2, L_STORM, .5, 1.3); for (let i = 0; i < 7; i++) { const b = i / 7 * TWO + Math.random(); this.bolt(x, .6, z, x + Math.cos(b) * r, .2 + Math.random(), z + Math.sin(b) * r, L_STORM, .8) } jolt(.2, x, z); break
      case 'shell': this.explode(x, y, z, r, { shake: 1.1 }); break
      case 'ball': this.hex(x, y + .3, z, r * .9, k); traces.mark(SHOCK, x, z, r, L_VIOLET, .4, .8); break
      default: this.explode(x, y, z, r, { shake: e.kind === 'mine-blast' ? 1.5 : 1 }); if ((e.n ?? 0) > 0) for (let i = 0; i < 4; i++) loot.toss('ball', 1, x, .5, z, rand(4), 5 + Math.random() * 3, rand(4), { size: .5, trail: 1, lies: 1 })
    }
  }
  /** The blow of a giant lands. */
  private wrath(e: Fx, k: number) {
    const { x, z } = e, y = e.y ?? 0, r = e.r ?? 2, { traces, jolt, land, sparks, loot, decals, flips } = this.crew
    switch (e.kind) {
      case 'sweep': flips.play('slash', x, .6, z, r / 3.1, { roll: -1.15, flip: Math.random() < .5, speed: 1.9, tint: [1.15, .75, .58] }); traces.mark(SHOCK, x, z, r, L_HORDE, .35, .9); this.ringDust(x, z, r * .8, 10); jolt(.14, x, z); break
      case 'butt': this.star(x, 1, z, 1, WHITE, .15, 1.8); this.scraps(x, 1, z, 0, Math.PI, 12 * k, 4, TIMBER, .1, 3.4); this.dust(x, z, 6 * k, .5, 1.8); jolt(.2, x, z); break
      case 'slam': case 'stomp': { decals.add(BROKEN, x, z, r * 1.4, L_FIRE, 6, e.kind === 'stomp' ? 1 : 0); traces.mark(SHOCK, x, z, r * 1.4, L_CREAM, .55, 1.3); land.scars.add(CRATER, x, z, r * .5, .9); this.ringDust(x, z, r * 1.1, 24); for (let i = sparks.some(30 * k); i > 0; i--) { const b = Math.random() * TWO, d = Math.random() * r * .8; sparks.add(CHIP, x + Math.cos(b) * d, .1, z + Math.sin(b) * d, Math.cos(b) * 2, 3 + Math.random() * 6, Math.sin(b) * 2, 1.5, .17, .13, 13, .2, i % 3 ? this.dirt : ROCK_, 1) } for (let i = 0; i < 5; i++) loot.toss('brick', 1, x + rand(r * .5), .3, z + rand(r * .5), rand(4), 4 + Math.random() * 4, rand(4), { lies: 8 }); jolt(e.kind === 'stomp' ? .75 : .5, x, z); this.stop(.1, .15, x, z, .8); break }
      case 'breath': for (let i = sparks.some(24 * k); i > 0; i--) sparks.add(FIRE, x + rand(r * .7), y + rand(.6), z + rand(r * .7), rand(2), 1, rand(2), .6, .4, 1, -.3, .8, FIRE_, 1.4); this.flash(x, y, z, r * 1.6, FIRE_, 1.7, .2); break
      case 'rock': case 'boulder': case 'stone': this.explode(x, y, z, r * .9, { hot: this.dirt, glow: L_EARTH, soot: .15, shake: 1.5 }); decals.add(BROKEN, x, z, r * 1.25, L_FIRE, 5, 0); for (let i = 0; i < 6; i++) loot.toss('brick', 1, x, .4, z, rand(5), 4 + Math.random() * 4, rand(5), { lies: 9, size: 1.1 }); break
      case 'powder': this.explode(x, y, z, r * .95, { shake: .8 }); if (k && Math.random() < .5) loot.toss('ember', 2, x, .5, z, rand(4), 5 + Math.random() * 3, rand(4), { lies: 3, size: .8 }); break
      case 'meteor': case 'blaze': this.explode(x, y, z, r * 1.1, { shake: 1.4, film: 'inferno' }); decals.add(BROKEN, x, z, r * 1.35, L_FIRE, 5.5); for (let i = 0; i < 4; i++) loot.toss('ember', 2, x, .5, z, rand(5), 5 + Math.random() * 3, rand(5), { trail: 2, lies: 5 }); break
      default: this.explode(x, y, z, r, { pit: e.kind !== 'pot' })
    }
  }

  // ---- what is going on all the time ------------------------------------------------------------------------------------
  /** `share` runs from 0 to 1 between the last two steps of the battle. */
  frame(dt: number, share: number, t: number) {
    this.now = t; this.frame_++; this.crew.trails.now = t
    this.fly(dt, share, t); this.burn(dt, t); this.bodies(dt); this.crew.trails.flush()
  }
  private put(model: string, level: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, spin = 0, reach = .7) { const s = this.shot; s.x = x; s.y = y; s.z = z; s.size = size; s.yaw = Math.atan2(vz, vx); s.pitch = spin || Math.atan2(vy, Math.hypot(vx, vz)); s.roll = spin * .3; this.crew.things.put(model, level, 0, s, reach * size) }
  private fly(dt: number, share: number, t: number) {
    const { battle: b, crew: { sparks, traces, near } } = this, late = (1 - share) * DT
    for (const p of b.shots) {
      const u = Math.max(0, Math.min(1, (p.t - late) / p.dur)), dx = p.x1 - p.x0, dy = p.y1 - p.y0, dz = p.z1 - p.z0, x = p.x0 + dx * u, y = p.y0 + dy * u + p.arc * 4 * u * (1 - u), z = p.z0 + dz * u, vy = dy + p.arc * 4 * (1 - 2 * u), l = Math.hypot(dx, vy, dz) || 1, wx = dx / l, wy = vy / l, wz = dz / l, k = near(x, z); if (!k) continue
      const trail = (c: Rgb, long: number, wide: number, power: number, kind = TRACER) => traces.bolts.push(x, y, z, Math.min(long, u * l), wx, wy, wz, wide, c[0], c[1], c[2], kind, .4, (p.x0 * 7.1) % 1, 0, power)
      switch (p.k) {
        case 'heavy': this.put('bolt', 1, x, y, z, dx, vy, dz, 1.05, 0, 1.2); trail(L_STEEL, 3, .07, .7); break
        case 'bolt': case 'dart': case 'arrow': { const fire = !!p.s?.burn; this.put('dart', 1, x, y, z, dx, vy, dz, p.k === 'bolt' ? 1.2 : 1.05); trail(fire ? L_FIRE : L_WHITE, fire ? 1.6 : 1.3, fire ? .09 : .035, fire ? 1 : .4 * k); if (fire && Math.random() < dt * 26) sparks.add(FIRE, x, y, z, 0, .4, 0, .34, .14, .05, 0, .4, FIRE_, 1.2); break }
        case 'ball': traces.bolts.push(x, y, z, .9, wx, wy, wz, .34, ...L_VIOLET, ORB, .7, (p.x0 * 3.3) % 1, 0, 1.3); if (Math.random() < dt * 50) sparks.add(GLOW, x, y, z, rand(.5), rand(.5), rand(.5), .5, .13, .03, 0, 0, VIOLET, 1.1); break
        case 'spark': traces.bolts.push(x, y, z, .8, wx, wy, wz, .26, ...L_BLUE, ORB, .8, .3, 0, 1.3); break
        case 'axe': this.put('axe', 2, x, y, z, dx, vy, dz, 1.05, -t * 17, .6); trail(L_HORDE, .8, .05, .35); break
        case 'pot': this.put('pot', 1, x, y, z, dx, vy, dz, 1.1, t * 7); if (Math.random() < dt * 40) sparks.add(FIRE, x, y + .2, z, 0, .7, 0, .4, .2, .06, 0, .3, FIRE_, 1.2); break
        default: { const big = p.k === 'quake' ? 1.45 : p.k === 'shard' ? .6 : 1; this.put(p.k === 'shell' || p.k === 'shard' ? 'ball' : 'grenade', 1, x, y, z, dx, vy, dz, big, t * 6); if (Math.random() < dt * 45) sparks.add(SMOKE, x, y, z, 0, .3, 0, .9, .12 * big, .42 * big, -.1, .4, STEAM, .4); if (Math.random() < dt * 30) sparks.add(SPARK, x, y + .3, z, rand(1.4), 1.4, rand(1.4), .3, .04, .02, 5, .3, GOLD, 1.4, 1) }
      }
    }
    // Blows of the giants: a ring closes on the ground while a rock is on its way.
    for (const o of b.omens) {
      if (!this.seen.has(o)) { this.seen.add(o); if (!o.air) traces.mark(WARN, o.x, o.z, o.r, L_ALARM, Math.max(.2, o.left), .9) }
      if (o.by >= 0 || !o.fly || o.left > o.fly) continue
      const u = Math.max(0, Math.min(1, 1 - (o.left + late) / o.fly)), dx = o.x - o.x0, dz = o.z - o.z0, dy = -o.y0, x = o.x0 + dx * u, z = o.z0 + dz * u, y = o.y0 + dy * u + o.arc * 4 * u * (1 - u), vy = dy + o.arc * 4 * (1 - 2 * u), hot = o.k === 'meteor' || o.k === 'pot'
      this.put(o.k === 'meteor' ? 'meteor' : o.k === 'pot' ? 'pot' : o.k === 'bomb' || o.k === 'powder' ? 'grenade' : 'missile', 2, x, y, z, dx, vy, dz, o.k === 'boulder' ? 1.35 : o.k === 'pot' ? 1.3 : 1, t * 5, 1)
      if (hot) { const l = Math.hypot(dx, vy, dz) || 1; traces.bolts.push(x, y, z, 3.4, dx / l, vy / l, dz / l, o.k === 'meteor' ? .8 : .35, ...L_FIRE, COMET, .5, .4, 0, 1.4); if (Math.random() < dt * 40) sparks.add(EMBER, x, y, z, rand(1.4), rand(1), rand(1.4), .8, .07, .03, 2, .4, EMBER_, 1.4) }
      if (Math.random() < dt * 38) sparks.add(hot ? SMOKE : DUST, x, y, z, 0, .2, 0, 1, .3, .9, 0, .4, hot ? SMOKE_ : this.haze, .4)
    }
  }
  /** Ground that is alight, and storms that hang over it. */
  private burn(dt: number, t: number) {
    const { battle: b, crew: { sparks, traces, near, land, light } } = this
    for (const p of b.pools) {
      const k = near(p.x, p.z), left = Math.min(1, p.left * 1.6) * Math.min(1, (p.total - p.left) * 5 + .2); if (Math.random() < dt * 2.4 && p.kind === 'fire') land.scars.add(SOOT, p.x + rand(p.r * .4), p.z + rand(p.r * .4), p.r * .6, .14); if (!k) continue
      if (p.kind === 'fire') { traces.ring(BLAZE, p.x, p.z, p.r * 1.1, p.against ? L_FIRE : L_GOLD, left, 0, 0, (p.x * .37) % 1); for (let n = sparks.some(dt * p.r * p.r * 9 * k * left); n > 0; n--) { const a = Math.random() * TWO, d = Math.sqrt(Math.random()) * p.r * .9; sparks.add(FIRE, p.x + Math.cos(a) * d, .1, p.z + Math.sin(a) * d, rand(.2), 1.3 + Math.random() * 1.2, rand(.2), .5 + Math.random() * .4, .34, .1, -.5, .3, FIRE_, 1.15) } if (Math.random() < dt * 6) sparks.add(EMBER, p.x + rand(p.r), .3, p.z + rand(p.r), rand(.5), 2, rand(.5), 1.3, .05, .02, -.3, .3, EMBER_, 1.4); if (Math.random() < dt * 4) sparks.add(SMOKE, p.x + rand(p.r * .6), .8, p.z + rand(p.r * .6), .3, 1.3, 0, 1.8, .4, 1.3, -.2, .3, SMOKE_, .45); if (Math.random() < dt * 9) light.flare(t, p.x, 1, p.z, p.r * 2, .2, [1.6, .8, .25]) }
      else { traces.ring(CLOUD, p.x, p.z, p.r, L_STORM, left * .8, 0, 0, .3); if (Math.random() < dt * 11) { const a = Math.random() * TWO, d = Math.random() * p.r; this.bolt(p.x + Math.cos(a) * d + rand(.6), 4.4, p.z + Math.sin(a) * d + rand(.6), p.x + Math.cos(a) * d, .1, p.z + Math.sin(a) * d, L_STORM, .7) } for (let n = sparks.some(dt * 14); n > 0; n--) sparks.add(SMOKE, p.x + rand(p.r), 4.2 + rand(.5), p.z + rand(p.r), rand(.4), 0, rand(.4), 1.2, .7, 1.4, 0, .2, 0x5c6078, .6) }
    }
  }
  private readonly pa = [0, 0, 0]; private readonly pb = [0, 0, 0]; private readonly qa = [0, 0, 0]; private readonly qb = [0, 0, 0]
  /** Dust under running feet, tracks in the grass, flames on whoever burns, and the light behind the blades. */
  private bodies(dt: number) {
    const { battle: { crowd: c, hero }, crew: { sparks, land, near, troops, trails } } = this, { quality } = this.crew.light, room = [0, 40, 110, 200][quality]; let swept = 0
    const from = this.frame_ * 97 % Math.max(1, c.n)
    for (let m = 0; m < c.n; m++) {
      const i = (m + from) % c.n; if (!c.alive[i]) continue
      const layer = c.layer[i], ground = layer < 2, x = c.x[i], z = c.z[i], speed = ground ? Math.hypot(c.x[i] - c.px[i], c.z[i] - c.pz[i]) / DT : 0
      if (ground && speed > .4) {
        if (Math.random() < dt * 1.3) land.trod.add(0, x, z, c.r[i] * 1.5 + .25, Math.min(.16, .022 * (1 + c.r[i] * 2)))
        if (speed > 2.6 && Math.random() < dt * (speed - 2) * .9) { const k = near(x, z); if (k > .2) sparks.add(DUST, x, .12, z, rand(.4), .4, rand(.4), .8, .16 + c.r[i] * .3, .5 + c.r[i] * .8, -.1, 1.6, this.haze, .24) }
      }
      if (c.burnT[i] > 0 && Math.random() < dt * 9) { const k = near(x, z); if (k) sparks.add(FIRE, x + rand(.2), (c.def[i].y ?? 0) + c.def[i].height * (.3 + Math.random() * .6), z + rand(.2), 0, 1.4, 0, .45, .2 + c.r[i] * .3, .06, -.4, .3, FIRE_, 1.15) }
      if (c.act[i] !== STRIKE || swept >= room) continue
      const k = c.actD[i] ? c.actT[i] / c.actD[i] : 0; if (k < .2 || k > .78) continue
      const model = MODELS[c.def[i].kind], edges = (troops.modelOf(c.def[i].kind, troops.callingOf(i)) ?? model).edge; if (!edges || near(x, z) < .34) continue
      swept++; const fresh = this.drawn[i] === this.frame_ - 1; this.drawn[i] = this.frame_; const own = layer & 1, paint = LIGHTS[c.def[i].kind] ?? (own ? 0 : 1), power = i === hero.i ? 1.5 : (own ? .85 : .7) * (LIGHTS[c.def[i].kind] !== undefined ? 1.25 : 1)
      for (let j = 0; j < Math.min(2, edges.length); j++) { const [bone, foot, tip] = edges[j], o = i * 12 + j * 6, { pa, pb, qa, qb, blades } = this; if (!troops.spot(i, bone, foot, qa) || !troops.spot(i, bone, tip, qb)) continue; if (fresh) { for (let n = 0; n < 3; n++) { pa[n] = blades[o + n]; pb[n] = blades[o + 3 + n] } const moved = Math.hypot(qb[0] - pb[0], qb[1] - pb[1], qb[2] - pb[2]); if (moved > .04 && moved < 3) trails.add(pa, pb, qa, qb, paint, power * Math.min(1, moved * 3.2)) } for (let n = 0; n < 3; n++) { blades[o + n] = qa[n]; blades[o + 3 + n] = qb[n] } }
    }
  }
}
const AIMED = 8
