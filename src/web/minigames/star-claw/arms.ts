// What the big things do to the picture: shells that burst, warheads, storms from orbit, buildings that burn and fall, places
// that change hands. Reads what the battle reports and stages it with the particles of fx.ts, the kit of vfx.ts and marks
// on the ground that stay.
import { UNITS } from './content'
import { H, W } from './maps'
import type { Battle, Fx, Struct } from './engine'
import type { Effects } from '../dragon-claw/fx'
import type { Ground, Scar } from './ground'
import type { Landing } from './shots'
import { zoneOf } from './placement'
import { SKYGUN } from './sites'
import type { RaceId, ShotLook, Side } from './types'
import type { Element, Spectacle } from './vfx'

type RGB = readonly [number, number, number]
export const TEAM_RGB: readonly RGB[] = [[.2, .55, 1], [1, .28, .2], [1, .7, .25]]
const FIRE: RGB = [1, .55, .16], ION: RGB = [.5, .82, 1], ACID: RGB = [.65, .74, .49], PLASMA: RGB = [.59, .52, .81], RELIC: RGB = [.3, 1, .86], GOLD: RGB = [1, .82, .34], SUN: RGB = [1, .84, .4], RED: RGB = [1, .2, .14], STAR: RGB = [.5, .88, 1], ROSE: RGB = [1, .5, .84]
const DUST: RGB = [.42, .38, .5], DARK: RGB = [.1, .09, .13], STEEL: RGB = [.72, .78, .88], SHELLED: RGB = [.29, .24, .31], BRONZE: RGB = [.62, .48, .28], BONE: RGB = [.92, .86, .7]
const SOOT: RGB = [.035, .03, .05], SLIME: RGB = [.22, .24, .15], OIL: RGB = [.05, .05, .08], METAL: RGB = [.17, .19, .24], CHITIN: RGB = [.14, .11, .15], CLAY: RGB = [.6, .5, .44]
const PORCELAIN: RGB = [.95, .9, .8], GILT: RGB = [.9, .64, .24], GLAZE: RGB = [.24, .15, .06], SLATE: RGB = [.3, .31, .37], PITCH: RGB = [.1, .1, .13], TAR: RGB = [.04, .03, .05], INDIGO: RGB = [.27, .28, .48], SHARD: RGB = [.4, .84, .95], MIDNIGHT: RGB = [.09, .08, .2]
/** The light each kind of blast throws around. */
const LIGHT: Record<Element, RGB> = { fire: FIRE, ion: ION, acid: ACID, plasma: PLASMA, relic: RELIC, gold: GOLD, sun: SUN, dark: RED, star: STAR }
/** What a race and its buildings are made of, and the light it burns with. */
export interface Stuff { bits: readonly RGB[]; hurt: Element; own: Element; tone: RGB; stain: Scar; stainTone: RGB; chips: RGB; heap: string; burn: RGB; mend: RGB }
const STUFF: Record<RaceId | 'neutral', Stuff> = {
  human: { bits: [STEEL, [.5, .56, .66], [.24, .28, .36]], hurt: 'fire', own: 'ion', tone: ION, stain: 'soot', stainTone: SOOT, chips: METAL, heap: 'rubble', burn: [1, .3, .05], mend: [.5, 1, .9] },
  swarm: { bits: [SHELLED, CLAY, BONE], hurt: 'acid', own: 'acid', tone: ACID, stain: 'slime', stainTone: SLIME, chips: CHITIN, heap: 'carcass', burn: [.74, .7, .44], mend: [.84, .88, .68] },
  radiant: { bits: [PORCELAIN, GILT, [.42, .28, .2]], hurt: 'sun', own: 'sun', tone: SUN, stain: 'soot', stainTone: GLAZE, chips: [.6, .54, .42], heap: 'shards', burn: [1, .6, .12], mend: [1, .94, .66] },
  dark: { bits: [SLATE, PITCH, [.62, .3, .18]], hurt: 'fire', own: 'dark', tone: RED, stain: 'oil', stainTone: TAR, chips: [.13, .13, .17], heap: 'scrap', burn: [1, .12, .05], mend: [1, .56, .42] },
  meteor: { bits: [INDIGO, SHARD, [.92, .5, .8]], hurt: 'star', own: 'star', tone: STAR, stain: 'soot', stainTone: MIDNIGHT, chips: [.2, .24, .42], heap: 'embers', burn: [.6, .5, 1], mend: [.7, .96, 1] },
  neutral: { bits: [BRONZE, [.66, .58, .44], [.3, .24, .18]], hurt: 'relic', own: 'relic', tone: RELIC, stain: 'oil', stainTone: OIL, chips: BRONZE, heap: '', burn: [.2, .9, .75], mend: [.5, 1, .9] },
}
/** What the heavy shots of the newer races do where they land. `wide` and `mark` are shares of the reach, `cost` is what the purse is charged. */
interface Blast { el: Element; wide: number; force: number; cost: number; ring?: number; scar?: Scar; mark?: number; deep?: RGB; bits?: number; jolt?: number }
const BLASTS: Partial<Record<ShotLook, Blast>> = {
  sunfall: { el: 'sun', wide: .55, force: .8, cost: 1.8, ring: 1.6, scar: 'soot', mark: .62, deep: GLAZE, bits: 2 },
  corona: { el: 'sun', wide: 1.2, force: .6, cost: 1.4, scar: 'soot', mark: 1, deep: GLAZE },
  sunbomb: { el: 'sun', wide: .7, force: 1, cost: 2, ring: 1.7, scar: 'soot', mark: .8, deep: GLAZE, bits: 2, jolt: .05 },
  daybreak: { el: 'sun', wide: .62, force: 1.1, cost: 2.6, ring: 1.8, scar: 'soot', mark: .8, deep: GLAZE, bits: 5, jolt: .14 },
  petal: { el: 'sun', wide: .7, force: .5, cost: 1.2, scar: 'soot', mark: .5, deep: GLAZE },
  sunlance: { el: 'sun', wide: .8, force: .9, cost: 2.2, ring: 1.8, scar: 'soot', mark: .9, deep: GLAZE },
  solar: { el: 'sun', wide: .72, force: 1.2, cost: 2.6, ring: 1.9, scar: 'soot', mark: .9, deep: GLAZE, bits: 5, jolt: .1 },
  slug: { el: 'fire', wide: .55, force: .75, cost: 1.9, ring: 1.5, scar: 'crater', mark: .5, deep: TAR, bits: 3 },
  annihilate: { el: 'dark', wide: 1.2, force: .7, cost: 1.5, scar: 'soot', mark: 1, deep: TAR },
  mine: { el: 'fire', wide: .6, force: .8, cost: 1.8, ring: 1.6, scar: 'crater', mark: .5, deep: TAR, bits: 2 },
  railbroad: { el: 'dark', wide: 1.3, force: .5, cost: 1, scar: 'soot', mark: .8, deep: TAR },
  quiver: { el: 'fire', wide: .7, force: .6, cost: 1.2, scar: 'soot', mark: .5, deep: TAR },
  voidbeam: { el: 'dark', wide: .8, force: 1, cost: 2.2, ring: 1.8, scar: 'soot', mark: .95, deep: TAR },
  longrail: { el: 'dark', wide: .72, force: 1.1, cost: 2.6, ring: 1.8, scar: 'crater', mark: .8, deep: TAR, bits: 6, jolt: .12 },
  meteor: { el: 'star', wide: .58, force: .8, cost: 1.8, ring: 1.6, scar: 'crater', mark: .55, deep: MIDNIGHT, bits: 4, jolt: .05 },
  hurl: { el: 'star', wide: .6, force: .7, cost: 1.5, scar: 'crater', mark: .5, deep: MIDNIGHT, bits: 4 },
  skyfall: { el: 'star', wide: .66, force: 1, cost: 2, ring: 1.7, scar: 'crater', mark: .55, deep: MIDNIGHT, bits: 4, jolt: .06 },
  supernova: { el: 'star', wide: .75, force: 1.2, cost: 2.6, ring: 2, scar: 'soot', mark: .9, deep: MIDNIGHT, bits: 5, jolt: .14 },
  cometflock: { el: 'star', wide: .7, force: .55, cost: 1.2, scar: 'soot', mark: .5, deep: MIDNIGHT },
  aurora: { el: 'star', wide: .9, force: .5, cost: 1.1, scar: 'soot', mark: .7, deep: MIDNIGHT },
  gravity: { el: 'star', wide: .7, force: 1.2, cost: 2.6, ring: 1.8, scar: 'crater', mark: .7, deep: MIDNIGHT, bits: 8, jolt: .14 },
}
/** The ones that clear the field, and the light they do it with. */
const DOOMS: Partial<Record<ShotLook, Element>> = { nova: 'ion', plague: 'plasma', newsun: 'sun', singularity: 'dark', starfall: 'star' }
/** Seconds a rock out of the belt can be seen coming. */
const PLUMMET = 1.15
/** What arms need from the view. */
export interface Stage {
  battle: Battle; fx: Effects; vfx: Spectacle; ground: Ground
  readonly calm: boolean
  /** Shakes the camera, from 0 to 1. */
  jolt(force: number): void
  /** Lets something drop out of the sky and calls back when it is down. */
  drop(model: string, x: number, y: number, seconds: number, delay: number, done: () => void): void
  /** Where the shots of a building leave it right now. */
  mouth(id: number): readonly [x: number, high: number, y: number] | null
  /** A shot nobody fired, for the picture alone: it left `from` so many seconds `ago`. */
  ray(look: ShotLook, side: number, from: readonly [number, number, number], to: readonly [number, number, number], flight: number, ago: number): void
  /** One of the great projectiles, many times its size, on its way across the field. */
  wonder(look: ShotLook, size: number, side: number, from: readonly [number, number, number], to: readonly [number, number, number], seconds: number, arc: number): void
  /** Leaves a heap where a building of this size has come down. */
  heap(model: string, x: number, y: number, r: number, side: number): void
  /** How high a building reaches. */
  heightOf(id: number): number
  /** The end of the barrel of a place. */
  barrel(site: number): readonly [x: number, high: number, y: number]
}

export class Arms {
  /** Bursts still allowed right now. Fills up steadily, so a hundred shells in one second do not choke a small machine. */
  private purse = 20
  constructor(private readonly stage: Stage) {}
  stuffOf(side: number): Stuff { return side < 2 ? STUFF[this.stage.battle.sides[side as 0 | 1].race.id] : STUFF.neutral }
  private afford(cost: number) { if (this.purse < cost) return false; this.purse -= cost; return true }
  private scar(kind: Scar, x: number, y: number, r: number, tone: RGB, strength: number) { this.stage.ground.scars.add(kind, x, y, r, tone, strength) }

  // ---- every frame -----------------------------------------------------------------------
  update(step: number) {
    const { battle, fx, vfx, calm } = this.stage
    this.purse = Math.min(26, this.purse + step * 70 * fx.richness)
    if (!step) return
    for (const { x, y, r, side, until } of battle.pools) {
      const left = until - battle.time, tone = r > 4 ? PLASMA : this.stuffOf(side).tone
      fx.motes(x, y, r * .9, step * r * 3.2, tone, .5, .9)
      // However many puddles there are, only so much haze hangs over them all together.
      if (!calm && left > .4) vfx.cloud(x, y, r * .8, r > 4 ? 'plasma' : this.stuffOf(side).own, step * (r > 4 ? 11 : Math.min(2.6, 34 / battle.pools.length)), 1.2)
    }
  }
  /** Smoke and flames of a building that has taken damage; `worn` runs from 0 to 1. */
  ail(s: Struct, worn: number, step: number) {
    const { fx, vfx, calm } = this.stage, stuff = this.stuffOf(s.side), a = Math.random() * 6.283, d = s.r * .7 * Math.sqrt(Math.random()), x = s.x + Math.cos(a) * d, z = s.y + Math.sin(a) * d, high = this.stage.heightOf(s.id) * .72
    if (worn > .22 && Math.random() < step * 2.4) { fx.shards(x, high, z, 3, stuff.tone, 3, .2, .4); if (!calm) vfx.sparks(x, high, z, stuff.hurt, 4, .7) }
    if (worn > .45) fx.smoke(x, high, z, step * (5 + worn * 9), DARK, .5, 1.5 + s.r * .4, 1.8)
    if (worn > .7 && !calm) { vfx.flames(x, high * .55, z, stuff.hurt, step * (8 + s.r * 6), .7 + s.r * .16); vfx.fume(x, high, z, step * 6, 1.2) }
  }

  // ---- shots that end with a bang --------------------------------------------------------
  landing({ x, y, high, look, side, r, building }: Landing) {
    const { fx, vfx } = this.stage, stuff = this.stuffOf(side), y0 = Math.max(.5, high * .7)
    const doom = DOOMS[look], blast = BLASTS[look]
    if (doom) { if (r > 5) this.doom(x, y, r, doom, stuff); else { if (this.afford(4)) vfx.burst(x, y, r * .7, 'ion', 1.1, y0); fx.mark('ring', x, y, r * 1.6, ION, .5); fx.mark('flash', x, y, r * 1.5, ION, .35); this.scar('crater', x, y, r * .55, SOOT, .7); this.stage.jolt(.2) } return }
    if (blast) {
      const { el, wide, force, cost, ring, scar, mark = .5, deep = SOOT, bits = 0, jolt = 0 } = blast, big = building ? 1.25 : 1, tone = LIGHT[el]
      fx.mark('flash', x, y, r * 1.35 * big, tone, .26)
      if (this.afford(cost)) { vfx.burst(x, y, Math.max(.7, r * wide) * big, el, force * big, y0); if (ring) fx.mark('ring', x, y, r * ring, tone, .36) } else fx.glow(x, y0, y, 4, tone, 2, 1.4, .3)
      if (bits) fx.chunks(x, .5, y, bits + (building ? 3 : 0), building ? this.stuffOf(1 - side).bits : [DUST, deep, stuff.bits[1]], 5.5 * big, .28, 1.5, .4)
      if (el === 'star') fx.shards(x, y0, y, 4 + bits, Math.random() < .5 ? STAR : ROSE, 5, .26, .6); else if (el === 'dark') fx.smoke(x, y0, y, 1.6, PITCH, r * .4, 1.6, .9)
      if (scar && high < 2) this.scar(scar, x, y, r * mark * (.85 + Math.random() * .3) * big, deep, .8)
      if (building || jolt > .1) this.stage.jolt(jolt || .08)
      return
    }
    if (look === 'quake') {
      fx.chunks(x, .3, y, 4, [DUST, INDIGO, STAR], 4.6, .26, 1.2, 1); fx.mark('ring', x, y, r * 1.5, STAR, .36)
      if (this.afford(1.2)) vfx.puff(x, y, 7, r * .6)
      if (Math.random() < .3) this.scar('crater', x, y, r * .55, MIDNIGHT, .7)
      return
    }
    if (look === 'shell' || look === 'bomb') {
      const big = building ? 1.35 : 1
      fx.mark('flash', x, y, r * 1.3 * big, FIRE, .26); fx.chunks(x, .5, y, building ? 5 : 2, building ? this.stuffOf(1 - side).bits : [DUST, DARK], 5.5 * big, .26, 1.5, .4); fx.smoke(x, .6, y, 2, DUST, r * .5, 2, 1.1)
      if (this.afford(2)) { vfx.burst(x, y, r * .62 * big, 'fire', .72 * big, .8); fx.mark('ring', x, y, r * 1.5, FIRE, .34) }
      this.scar(Math.random() < .5 ? 'crater' : 'soot', x, y, r * (.42 + Math.random() * .16) * big, SOOT, .8)
      if (building) this.stage.jolt(.09)
    } else if (look === 'barrage') {
      if (this.afford(1.3)) vfx.burst(x, y, 1.05, 'fire', .6, y0); else fx.glow(x, y0, y, 4, FIRE, 2, 1.4, .3)
      if (high < 2 && Math.random() < .6) this.scar('soot', x, y, .7 + Math.random() * .5, SOOT, .6)
    } else if (look === 'lance' || look === 'ancient') {
      const el: Element = look === 'lance' ? 'ion' : 'relic', tone = look === 'lance' ? ION : RELIC
      if (this.afford(2.4)) vfx.burst(x, y, r * .8, el, .9, y0)
      fx.mark('ring', x, y, r * 1.8, tone, .36); fx.mark('flash', x, y, r * 1.8, tone, .3); this.scar('soot', x, y, r * .9, SOOT, .75)
    } else if (look === 'spore' || look === 'boil' || look === 'gland') {
      const heavy = look === 'boil'
      fx.shards(x, .7, y, heavy ? 16 : 5, stuff.tone, heavy ? 6.5 : 4, heavy ? .4 : .26, .7); fx.mark('flash', x, y, r * 1.2, ACID, .3)
      if (this.afford(heavy ? 3 : 1.4)) vfx.burst(x, y, r * (heavy ? .8 : .5), 'acid', heavy ? 1 : .6, y0)
      if (high < 2) this.scar('slime', x, y, r * (heavy ? .85 : .5) * (.8 + Math.random() * .4), SLIME, .8)
      if (building) this.stage.jolt(.08)
    } else if (look === 'lash') {
      if (this.afford(1)) vfx.burst(x, y, 1.1, 'plasma', .6, y0)
      fx.mark('flash', x, y, 2.2, PLASMA, .25); this.scar('soot', x, y, .8, SOOT, .5)
    }
  }
  /** The one that clears the field. */
  private doom(x: number, y: number, r: number, element: Element, stuff: Stuff) {
    const { fx, vfx, calm } = this.stage, tone = LIGHT[element], body: Element = element === 'ion' ? 'fire' : element
    // The dark one breathes in before it goes off.
    if (element === 'dark' && !calm) { vfx.gather(x, y, r * 2, 'dark', 40, 2); fx.mark('ring', x, y, r * 3, RED, .5) }
    fx.mark('flash', x, y, r * 3.4, [1, 1, 1], .5); fx.mark('ring', x, y, r * 2.6, tone, .8); fx.mark('ring', x, y, r * 1.7, [1, .9, .8], .55, .06, .12); fx.column(x, y, r * .42, 26, tone, 1.1)
    fx.chunks(x, .5, y, 26, [DUST, DARK, ...stuff.bits], 11, .5, 2.8, r * .3); fx.smoke(x, 1, y, 12, DARK, r, 4.5, 2.6)
    if (calm) fx.glow(x, 1, y, 24, tone, 5, 2.4, .8); else vfx.doom(x, y, r * .82, body)
    this.scar('soot', x, y, r * 1.35, SOOT, .9); this.scar('crater', x, y, r * .62, SOOT, .95)
    if (element === 'sun') { fx.column(x, y, r * .9, 40, SUN, 1.4); fx.motes(x, y, r * 1.6, 60, SUN, .9, 2.2) }
    if (element === 'star') for (let k = 0; k < 3; k++) fx.shards(x, 1.4, y, 26, k % 2 ? ROSE : STAR, 9 + k * 3, .5, 1.1)
    if (element === 'plasma') for (let k = 0; k < 9; k++) this.scar('slime', x + (Math.random() - .5) * r * 1.8, y + (Math.random() - .5) * r * 1.8, 1 + Math.random() * 1.6, [.24, .19, .31], .8)
    this.stage.jolt(1)
  }

  // ---- whoever falls ---------------------------------------------------------------------
  private death({ x, y, a, side }: Fx, crowded: number) {
    const { fx, vfx } = this.stage, def = UNITS[a], stuff = def.race === 'neutral' && def.id.startsWith('merc') || def.id === 'raider' ? STUFF.human : STUFF[def.race], air = def.armor === 'air', high = air ? 4.6 : .7
    if (def.giant) { this.giant(x, y, def.r, air, stuff); return }
    if (def.r > .48) {
      if (this.afford(1.6)) vfx.burst(x, y, .5 + def.r * .8, stuff.hurt, .7, high)
      fx.shards(x, high, y, 9 * crowded, stuff.bits[0], 4.4, .34, .7); if (!air) { fx.chunks(x, .8, y, 3, stuff.bits, 4.6, .3, 1.8, .3); this.scar(stuff.stain, x, y, def.r * 1.5, stuff.stainTone, .75); this.scar('chips', x, y, def.r * 1.4, stuff.chips, .9) }
      return
    }
    fx.shards(x, high, y, 2.6 * crowded, stuff.bits[Math.random() < .6 ? 0 : 1], 2.8, .22, .5); fx.glow(x, high, y, 1.2 * crowded, LIGHT[stuff.hurt], 1, .95, .28)
    if (air) return
    if (Math.random() < .4) this.scar(stuff.stain, x, y, .42 + Math.random() * .4, stuff.stainTone, .5 + Math.random() * .3)
    if (Math.random() < .16) this.scar('chips', x, y, .6, stuff.chips, .85)
  }
  /** Somebody who came unseen gives itself away: the air ripples once and lets go of a few embers. */
  appear(x: number, y: number, high: number, side: number) {
    if (!this.afford(.35)) return
    const { fx } = this.stage, { tone } = this.stuffOf(side)
    fx.mark('ring', x, y, 1.6, tone, .36, high + .5); fx.glow(x, high + .8, y, 2, tone, 1.4, .3, .3)
  }
  /** A flier has hit the ground. */
  crash(x: number, y: number, side: number, type: number) {
    const { fx, vfx } = this.stage, def = UNITS[type], stuff = def.race === 'neutral' ? STUFF.neutral : STUFF[def.race]
    fx.shards(x, .4, y, 5, stuff.bits[0], 4, .28, .6); fx.smoke(x, .4, y, 1.4, DARK, .6, 1.5, 1)
    if (this.afford(1.2)) vfx.burst(x, y, .5 + def.r * .7, stuff.hurt, .55, .5)
    this.scar(stuff.stain, x, y, .5 + def.r * 1.1, stuff.stainTone, .7); this.scar('chips', x, y, .5 + def.r, stuff.chips, .9)
  }
  private giant(x: number, y: number, r: number, air: boolean, stuff: Stuff) {
    const { fx, vfx, calm } = this.stage, high = air ? 5 : 2.4, el = stuff.hurt
    this.stage.jolt(.3)
    if (calm) { fx.chunks(x, 2, y, 10, stuff.bits, 6, .5); fx.smoke(x, 1, y, 8, DARK, r, 3); return }
    for (let k = 0; k < 6; k++) vfx.after(k * .17, () => { const a = Math.random() * 6.283, d = r * .7 * Math.random(); vfx.burst(x + Math.cos(a) * d, y + Math.sin(a) * d, .8 + r * .25, el, .7, high * (1 - (air ? k * .13 : .05))); fx.shards(x, high * .8, y, 6, stuff.bits[0], 6, .4, .8) })
    vfx.after(1.05, () => {
      vfx.burst(x, y, r * 1.25, el, 1.3, .8); vfx.fume(x, 1, y, 8, 1.6); fx.mark('ring', x, y, r * 3, stuff.tone, .5); fx.mark('flash', x, y, r * 2.6, stuff.tone, .4)
      fx.chunks(x, 1.4, y, 18, stuff.bits, 7.5, .55, 2.8, r * .5); this.scar('crater', x, y, r * 1.15, SOOT, .85); this.scar(stuff.stain, x, y, r * 1.7, stuff.stainTone, .85); this.scar('chips', x, y, r * 1.8, stuff.chips, 1); this.stage.jolt(.42)
    })
  }
  private raze({ x, y, side, a: r, id }: Fx) {
    const { fx, vfx, calm } = this.stage, stuff = this.stuffOf(side)
    if (id === 'core') {
      // The last building of the battle goes out with everything.
      for (let k = 0; k < 12; k++) vfx.after(k * .15, () => { const a = Math.random() * 6.283, d = 4.4 * Math.sqrt(Math.random()); vfx.burst(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.8, k % 3 ? stuff.hurt : stuff.own, 1, 1 + Math.random() * 5); fx.chunks(x, 3, y, 6, stuff.bits, 9, .6, 2.8, 3); this.stage.jolt(.3) })
      const last = () => { this.doom(x, y, 7.5, stuff.own === 'acid' ? 'plasma' : stuff.own, stuff); this.scar('chips', x, y, 7, stuff.chips, 1); this.stage.heap(stuff.heap, x, y, r * 1.05, side) }
      if (calm) last(); else vfx.after(1.7, last)
      return
    }
    const small = id === 'turret'
    fx.chunks(x, 1.6, y, small ? 8 : 20, stuff.bits, small ? 5 : 7.5, small ? .36 : .56, 2.8, r * .6); fx.smoke(x, 1, y, small ? 5 : 11, DARK, r, 2.6, 2); fx.mark('flash', x, y, r * 2, stuff.tone, .4); fx.mark('ring', x, y, r * 2.2, stuff.tone, .5)
    if (small) vfx.burst(x, y, 1.3, stuff.hurt, .9); else vfx.collapse(x, y, r, stuff.hurt, 3.2)
    this.scar('soot', x, y, r * 1.5, SOOT, .9); this.scar(stuff.stain, x, y, r * 1.1, stuff.stainTone, .85); this.scar('chips', x, y, r * 1.35, stuff.chips, 1); if (!small) this.scar('chips', x + r * .5, y - r * .4, r * 1.1, stuff.chips, 1)
    if (!small) this.stage.heap(stuff.heap, x, y, r, side)
    this.stage.jolt(small ? .1 : .36)
  }

  /** A building has gone up a level. The higher it is by now the more is made of it; its people crown the last level in their own way. */
  private grow({ x, y, side, a: level, b: r, id, n }: Fx) {
    const { battle, fx, vfx, calm } = this.stage, stuff = this.stuffOf(side), core = id === 'core', far = (level - 1) / (core ? 5 : 3)
    fx.column(x, y, r * 1.02, 5.5 + far * 5, stuff.tone, 1); fx.mark('ring', x, y, r * 2, stuff.tone, .6); fx.motes(x, y, r, 34, GOLD, .7, 1.4); vfx.pillar(x, y, r, stuff.own, 14); vfx.gather(x, y, r * 1.8, stuff.own, 9)
    if (core) {
      // The light runs out to where one may build from now on.
      const yard = zoneOf(battle, side as Side)
      fx.mark('ring', x, y, yard, stuff.tone, 1.2, .06, .2)
      vfx.after(.9, () => { for (let k = 0; k < 44; k++) { const a = k / 44 * 6.283; fx.motes(x + Math.cos(a) * yard, y + Math.sin(a) * yard, .3, 1.4, stuff.tone, .7, 1.3) } })
    }
    if (calm) return
    if (level > 2) { fx.column(x, y, r * .6, 9 + far * 6, GOLD, .9, .22); fx.mark('ring', x, y, r * 2.9, GOLD, .8, .06, .28); vfx.after(.24, () => vfx.pillar(x, y, r * .6, 'gold', 9, 1.25)) }
    if (level >= 4) vfx.after(.75, () => this.crown(x, y, r, this.stage.heightOf(n), side))
  }
  private crown(x: number, y: number, r: number, high: number, side: number) {
    const { battle, fx, vfx } = this.stage, race = battle.sides[side as Side].race.id, around = (n: number, far: number, put: (x: number, y: number, k: number) => void) => { for (let k = 0; k < n; k++) { const a = (k + .5) / n * 6.283; put(x + Math.cos(a) * far, y + Math.sin(a) * far, k) } }
    // A salute of flares from all around the deck.
    if (race === 'human') around(8, r * .95, (ax, ay, k) => vfx.after(k * 3 % 8 * .09, () => {
      const bx = x + (ax - x) * 2.3, by = y + (ay - y) * 2.3, up = high + 3 + k % 3 * 1.3, kind = (['gold', 'ion', 'fire'] as const)[k % 3]
      fx.dart(ax, .6, ay, bx, up, by, LIGHT[kind], .36, 0); vfx.after(.36, () => vfx.salute(bx, up, by, kind))
    }))
    // It opens like a flower, petal after petal, and the spores drift off.
    else if (race === 'swarm') { around(10, r * 1.32, (ax, ay, k) => fx.column(ax, ay, r * .3, 4.6, k % 2 ? [.75, .64, .53] : ACID, 1, k * .035)); vfx.burst(x, y, 1.6, 'acid', .8, high); fx.glow(x, high, y, 1, [.9, .93, .74], .1, 6, .5); vfx.embers(x, high, y, 'acid', 30, r * 2.2); vfx.embers(x, high * .7, y, 'plasma', 18, r * 2.6) }
    // A sun rises over it, ray by ray.
    else if (race === 'radiant') { fx.mark('rune', x, y, r * 2.1, SUN, 1.5); fx.column(x, y, .42, 30, SUN, 1.3); around(12, r * 1.5, (ax, ay, k) => fx.column(ax, ay, .2, 6.5 + k % 2 * 2.5, SUN, .75, k * .035)); fx.glow(x, high + .6, y, 1, [1, .95, .76], .1, 6.5, .9) }
    // Bolts climb in from outside, one after the other, until the top discharges.
    else if (race === 'dark') { around(6, r * 2, (ax, ay, k) => { fx.lightning(ax, .3, ay, x, high, y, .42, .3, RED, k * .08); fx.column(ax, ay, .34, 7, RED, .7, k * .08); fx.mark('flash', ax, ay, 1.5, RED, .4, .06, k * .08) }); vfx.after(.56, () => { vfx.burst(x, y, 1.9, 'dark', .9, high + .3); fx.glow(x, high, y, 1, [1, .7, .5], .1, 6, .3); fx.mark('ring', x, y, r * 3.8, RED, .6); fx.shards(x, high, y, 26, [1, .5, .34], 8, .36, .7) }) }
    // Falling stars come to rest on it.
    else for (let k = 0; k < 6; k++) vfx.after(k * .13, () => {
      const a = k * 2.399, bx = x + Math.cos(a) * r * .6, by = y + Math.sin(a) * r * .6, up = high * (.5 + .4 * Math.random())
      this.stage.ray('cometflock', side, [bx + 6, up + 15, by - 6], [bx, up, by], .42, 0)
      vfx.after(.42, () => { vfx.burst(bx, by, .9, 'star', .5, up); fx.shards(bx, up, by, 12, k % 2 ? ROSE : STAR, 6, .36, .85); fx.motes(bx, by, .8, 5, k % 2 ? ROSE : STAR, .6, 1.4) })
    })
  }

  // ---- what the battle reports -----------------------------------------------------------
  event(e: Fx, crowded: number) {
    const { battle, fx, vfx, calm } = this.stage, { k, x, y, side, a, b, id, n } = e, stuff = this.stuffOf(side), team = TEAM_RGB[side] ?? TEAM_RGB[2]
    if (k === 'die') this.death(e, crowded)
    else if (k === 'raze') this.raze(e)
    else if (k === 'build') { fx.mark('ring', x, y, a * 1.7, team, .6); fx.motes(x, y, a, 24, stuff.tone, .6, 1.2); vfx.puff(x, y, 10, a * .7); vfx.pillar(x, y, a * .95, stuff.own, 9, .7) }
    else if (k === 'upgrade') this.grow(e)
    else if (k === 'sell') { fx.smoke(x, .6, y, 9, DUST, a, 2.2); fx.motes(x, y, a, 24, GOLD, .6, 1.1); vfx.puff(x, y, 12, a * .7) }
    else if (k === 'learn') { const core = battle.sides[side as 0 | 1].core; fx.column(x, y, 1.7, 9, GOLD, 1.3); fx.mark('ring', core.x, core.y, 13, GOLD, 1); vfx.pillar(x, y, 1.6, 'gold', 14); fx.motes(x, y, 2, 40, GOLD, .7, 1.6) }
    else if (k === 'gold') fx.motes(x, y, 2, 26, GOLD, .7, 1.5)
    else if (k === 'volley') this.volley(e)
    else if (k === 'hatch') { vfx.burst(x, y, 3.2, 'acid', 1.3); fx.mark('ring', x, y, 7, ACID, .7); fx.shards(x, .8, y, 34, ACID, 8, .42, .9); fx.chunks(x, .8, y, 10, [CLAY, ACID], 7, .5); for (let i = 0; i < 6; i++) this.scar('slime', x + (Math.random() - .5) * 6, y + (Math.random() - .5) * 6, .8 + Math.random(), SLIME, .8); this.stage.jolt(.2) }
    else if (k === 'cast') this.cast(e)
    else if (k === 'strike') this.strike(x, y, a, id, side)
    else if (k === 'resort') this.resort(side, id)
    else if (k === 'chest') { fx.column(x, y, 4, 14, GOLD, 1.6); fx.mark('ring', x, y, 12, GOLD, 1); fx.motes(x, y, 5, 90, GOLD, .9, 1.9); vfx.pillar(x, y, 4.4, 'gold', 26); vfx.embers(x, 5, y, 'gold', 30, 4) }
    else if (k === 'raid' || k === 'hunt') { fx.mark('rune', x, y, 6.4, team, 1.6); fx.mark('ring', x, y, 7, team, .7) }
    else if (k === 'march') { fx.mark('ring', x, y, 6, team, .7); fx.motes(x, y, 3.5, 30, team, .6, 1.2) }
    else if (k === 'capture') { fx.column(x, y, 5.6, 11, team, 1.5); fx.mark('ring', x, y, 13, team, .9); fx.mark('ring', x, y, 8, GOLD, .8, .06, .15); fx.motes(x, y, 5.5, 70, team, .8, 1.7); vfx.pillar(x, y, 5.6, stuff.own, 22, 1.1); this.stage.jolt(.12) }
    else if (k === 'siteup') { fx.column(x, y, 3, 9, stuff.tone, 1.1); fx.mark('ring', x, y, 8, stuff.tone, .7); vfx.pillar(x, y, 3, stuff.own, 14); fx.motes(x, y, 3, 34, GOLD, .7, 1.4); if (!calm && a >= 4) vfx.after(.5, () => this.crown(x, y, 2.6, 4.6, side)) }
    else if (k === 'sally') { fx.mark('ring', x, y, 6.5, team, .5); vfx.puff(x, y, 14, 2) }
    else if (k === 'gate') { fx.mark('flash', x, y + .6, 2.4, stuff.tone, .4); fx.glow(x, 1.6, y, 9, stuff.tone, 2, 1.3, .5) }
    else if (k === 'gift') this.gift(e)
    else if (k === 'omen') this.omen(e)
    else if (k === 'crate') this.crate(e)
    else if (k === 'squad') { if (!calm && Math.random() < .5) { const [ax, ay] = battle.field.ahead[side as 0 | 1]; vfx.puff(x + ax * 2.4, y + ay * 2.4 + .6, 2, .7) } }
    else if (k === 'tower') this.fire(e, n)
  }
  /** The whole front fires at once: a flash runs along the line. */
  private volley({ x, y, side }: Fx) {
    const { battle, fx } = this.stage, { crowd } = battle, tone = TEAM_RGB[side]
    let n = 0
    for (let i = side; i < crowd.top && n < 130; i += 5) if (crowd.alive[i] && crowd.side[i] === side && crowd.aiming[i]) { fx.glow(crowd.x[i], 1.1, crowd.y[i], 1, [1, .82, .45], .3, 1.5, .28); n++ }
    fx.mark('ring', x, y, 24, [tone[0] * .5, tone[1] * .5, tone[2] * .5], .7)
  }
  private cast({ x, y, side, a: area, id }: Fx) {
    const { battle, fx, vfx, calm } = this.stage, stuff = this.stuffOf(side), { crowd } = battle, { core, race } = battle.sides[side as 0 | 1], { effect } = race.tactics.find(tactic => tactic.id === id)!
    if (effect === 'strike') { fx.mark('rune', x, y, area, stuff.tone, 2.2); fx.mark('ring', x, y, area * 1.3, stuff.tone, .8); return }
    /** Spots spread evenly over a circle, for whoever arrives in it. */
    const spread = (n: number, r: number, put: (x: number, y: number, k: number) => void) => { for (let k = 0; k < n; k++) { const a = k * 2.399, d = r * Math.sqrt((k + .4) / n); put(x + Math.cos(a) * d, y + Math.sin(a) * d, k) } }
    if (id === 'lightbridge') {
      // An arch of light from the sanctum to the front, and whoever crosses it steps out of a pillar.
      const far = Math.hypot(x - core.x, y - core.y), steps = Math.max(8, Math.round(far / 2.4))
      for (let k = 0; k <= steps; k++) { const s = k / steps, px = core.x + (x - core.x) * s, py = core.y + (y - core.y) * s, high = 1 + 4 * s * (1 - s) * Math.min(16, far * .24), lay = () => { fx.glow(px, high, py, 3, SUN, .4, 2.2, 1.1); fx.motes(px, py, .8, 3, SUN, .7, 1.2) }; if (calm) lay(); else vfx.after(k / steps * .55, lay) }
      const arrive = () => { fx.column(x, y, 6, 20, SUN, 1.3); fx.mark('ring', x, y, 12, SUN, .8); vfx.pillar(x, y, 5.4, 'sun', 26, 1.2); spread(9, 5.4, (px, py) => { fx.column(px, py, .7, 9, SUN, .8); this.scar('soot', px, py, .9, GLAZE, .5) }); this.stage.jolt(.14) }
      if (calm) arrive(); else vfx.after(.5, arrive)
      return
    }
    if (id === 'shadowdrop') {
      // Cuts in the air that open, let somebody out and close again.
      fx.mark('ring', x, y, 11, RED, .7)
      spread(11, 6, (px, py, k) => { const open = () => { fx.smoke(px, 1, py, 5, PITCH, 1, 2.2, 1.6); fx.lightning(px, 3.4, py, px, .1, py, .4, .12, RED); fx.mark('flash', px, py, 2.4, RED, .4); vfx.gather(px, py, 2.2, 'dark', 5); this.scar('oil', px, py, .9, TAR, .8) }; if (calm) open(); else vfx.after(k * .04, open) })
      this.stage.jolt(.12); return
    }
    if (id === 'shootingstars') {
      spread(12, 6, (px, py, k) => { const wait = k * .05; this.stage.ray('meteor', side, [px, 0, py], [px, .4, py], .7, -wait); const land = () => { vfx.burst(px, py, 1.2, 'star', .7); fx.shards(px, .5, py, 8, k % 2 ? ROSE : STAR, 6, .34, .8); fx.chunks(px, .4, py, 3, [DUST, INDIGO], 5, .3); this.scar('crater', px, py, 1, MIDNIGHT, .8); this.stage.jolt(.08) }; if (calm) land(); else vfx.after(.7 + wait, land) })
      fx.mark('ring', x, y, 9, STAR, .8); return
    }
    if (id === 'droppods') {
      for (let k = 0; k < 9; k++) { const a = k * 2.399, d = 1.5 + 4.6 * Math.sqrt(k / 9), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; this.stage.drop('droppod', px, py, .55, k * .05, () => { vfx.burst(px, py, 1.1, 'fire', .6); vfx.puff(px, py, 6, 1.2); fx.chunks(px, .4, py, 3, [DUST, STEEL], 5, .3); this.scar('crater', px, py, 1, SOOT, .8); this.stage.jolt(.08) }) }
      fx.mark('ring', x, y, 9, ION, .8); return
    }
    if (id === 'eruption') {
      for (let k = 0; k < 12; k++) { const a = k * 2.399, d = 5.6 * Math.sqrt(k / 12), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; const spout = () => { fx.chunks(px, .3, py, 5, [DUST, DARK, [.5, .3, .4]], 7, .36, 1.6, .6); fx.shards(px, .4, py, 7, ACID, 5, .28); vfx.puff(px, py, 7, 1.3); this.scar('crater', px, py, 1 + Math.random() * .5, [.07, .05, .08], .85) }; if (calm) spout(); else vfx.after(k * .05, spout) }
      this.stage.jolt(.26); return
    }
    const mend = effect === 'mend', tone: RGB = mend ? stuff.mend : side ? [1, .5, .24] : [1, .74, .28]
    fx.mark('ring', core.x, core.y, 20, tone, 1.1); fx.column(core.x, core.y, 4.4, 12, tone, 1.2)
    let n = 0
    for (let i = 0; i < crowd.top && n < 150; i += 3 + (crowd.top >> 9)) if (crowd.alive[i] && crowd.side[i] === side) { if (mend) fx.motes(crowd.x[i], crowd.y[i], .6, 2, tone, .62, 1.3); else { fx.glow(crowd.x[i], .8, crowd.y[i], 1.4, tone, 1, 1.4, .5); if (n % 9 === 0) fx.mark('ring', crowd.x[i], crowd.y[i], 2.6, tone, .5) } n++ }
  }
  /** One blow of a storm that was called down, a rock out of the belt, or the shell of the sky gun. */
  private strike(x: number, y: number, r: number, id: string, side: number) {
    const { fx, vfx } = this.stage, acid = id === 'acidrain', tone = acid ? ACID : ION
    if (id === 'belt' || id === 'skygun' || id === 'colossus') {
      const rock = id !== 'skygun', el: Element = rock ? 'fire' : 'relic', light = LIGHT[el]
      fx.mark('flash', x, y, r * 1.9, light, .42); fx.mark('ring', x, y, r * 1.8, light, .6); fx.mark('ring', x, y, r * 1.15, [1, .95, .85], .42, .06, .07)
      vfx.burst(x, y, r * .5, el, 1.35, 1.1); vfx.fume(x, 1, y, rock ? 9 : 5, 1.7)
      if (!rock) { vfx.burst(x, y, r * .3, 'fire', .8); fx.column(x, y, r * .5, 22, RELIC, .85); fx.shards(x, 1, y, 26, RELIC, 9, .4, .9) }
      fx.chunks(x, .6, y, rock ? 24 : 12, rock ? [DUST, DARK, [.36, .26, .22]] : [DUST, BRONZE], 9.5, .52, 2.4, r * .3); fx.smoke(x, 1, y, 9, rock ? DARK : DUST, r * .6, 3.4, 2)
      this.scar('soot', x, y, r * 1.15, SOOT, .9); this.scar('crater', x, y, r * .6, SOOT, .95); this.scar('chips', x, y, r * .9, rock ? [.2, .15, .14] : BRONZE, .8)
      this.stage.jolt(rock ? .36 : .42); return
    }
    if (id === 'sunstorm' || id === 'railstorm' || id === 'meteorrain') {
      const el: Element = id === 'sunstorm' ? 'sun' : id === 'railstorm' ? 'dark' : 'star', light = LIGHT[el], deep = id === 'sunstorm' ? GLAZE : id === 'railstorm' ? TAR : MIDNIGHT
      if (id === 'sunstorm') this.stage.ray('solar', side, [x, 1, y], [x, .3, y], .02, .02)
      else if (id === 'railstorm') this.stage.ray('longrail', side, [x + 2, 40, y - 1], [x, .3, y], .02, .02)
      // The stone is on its way already when the ground feels it.
      else this.stage.ray('gravity', side, [x - 13, 40, y - 8], [x, .4, y], .4, .3)
      fx.mark('flash', x, y, r * 1.35, light, .32); fx.mark('ring', x, y, r * 1.5, light, .42)
      vfx.burst(x, y, r * .54, el, .95); if (id === 'railstorm') vfx.burst(x, y, r * .4, 'fire', .6)
      fx.chunks(x, .4, y, 4, [DUST, deep, this.stuffOf(side).bits[1]], 6.5, .34, 1.6, .8); if (id === 'meteorrain') fx.shards(x, .6, y, 12, Math.random() < .5 ? STAR : ROSE, 7, .36, .8)
      this.scar('soot', x, y, r * .9, deep, .85); if (id !== 'sunstorm') this.scar('crater', x, y, r * .44, deep, .9)
      this.stage.jolt(.16); return
    }
    fx.column(x, y, r * (acid ? .22 : .34), acid ? 18 : 30, tone, acid ? .45 : .6); fx.mark('flash', x, y, r * 1.35, tone, .32); fx.mark('ring', x, y, r * 1.5, tone, .42)
    vfx.burst(x, y, r * .56, acid ? 'acid' : 'ion', .95); if (!acid) vfx.burst(x, y, r * .4, 'fire', .6)
    fx.chunks(x, .4, y, 4, [DUST, DARK], 6.5, .34, 1.6, .8)
    if (acid) { this.scar('slime', x, y, r * .95, SLIME, .9); fx.shards(x, .6, y, 14, ACID, 6, .34, .8) } else { this.scar('soot', x, y, r * .9, SOOT, .85); this.scar('crater', x, y, r * .42, SOOT, .9) }
    this.stage.jolt(.16)
  }
  private resort(side: number, id: string) {
    const { battle, fx, vfx, calm } = this.stage, { crowd } = battle, stuff = this.stuffOf(side), { tone, own: el } = stuff, { core } = battle.sides[side as 0 | 1], foe = battle.sides[1 - side as 0 | 1].core
    const sky = id === 'laststand' || id === 'secondsun' || id === 'zerohour', fresh = id === 'secondsun' || id === 'zerohour' || id === 'lastcomet', deep = stuff.stainTone
    this.stage.jolt(1); fx.mark('flash', W / 2, H / 2, 70, tone, .8); fx.column(core.x, core.y, 5, 24, tone, 2)
    // The newer races show something in the sky first: a sun that rises, a hole that opens, a comet that crosses it all.
    if (!calm) {
      if (id === 'secondsun') this.stage.wonder('newsun', 7, side, [core.x, 4, core.y], [W / 2, 24, H / 2], 2.6, 26)
      if (id === 'zerohour') { this.stage.wonder('singularity', 6.4, side, [W / 2, 20, H / 2], [W / 2, 16, H / 2], 2.2, 0); for (let k = 0; k < 5; k++) vfx.after(k * .3, () => fx.mark('ring', W / 2, H / 2, 70 - k * 12, RED, .8)) }
      if (id === 'lastcomet') this.stage.wonder('starfall', 6, side, [core.x - (foe.x - core.x) * .3, 46, core.y - (foe.y - core.y) * .3], [foe.x + (foe.x - core.x) * .3, 30, foe.y + (foe.y - core.y) * .3], 2.4, 0)
    }
    const spots: [number, number][] = []
    for (let i = 0; i < crowd.top; i += 7) if (crowd.alive[i] && crowd.side[i] !== side && crowd.side[i] < 2) spots.push([crowd.x[i], crowd.y[i]])
    const far = (x: number, y: number) => Math.hypot(x - core.x, y - core.y); spots.sort((p, q) => far(...p) - far(...q))
    const each = Math.max(1, Math.floor(spots.length / 46))
    for (let k = 0; k < spots.length; k += each) {
      const [x, y] = spots[k], hit = () => {
        if (id === 'secondsun' && !calm) this.stage.ray('solar', side, [x, 1, y], [x, .3, y], .02, .02); else if (id === 'zerohour' && !calm) this.stage.ray('longrail', side, [x, 44, y], [x, .3, y], .02, .02); else if (id === 'lastcomet' && !calm) this.stage.ray('gravity', side, [x - 13, 40, y - 8], [x, .4, y], .4, .34)
        else fx.column(x, y, 1.2, sky ? 34 : 13, tone, .7)
        fx.mark('flash', x, y, 3.6, tone, .35); vfx.burst(x, y, 1.6, el, .8); this.scar(stuff.stain === 'slime' ? 'slime' : 'crater', x, y, 1.6, deep, .9)
      }
      if (calm) hit(); else vfx.after((fresh ? .9 : 0) + far(x, y) / W * 1.7, hit)
    }
  }
  /** Something comes out of the sky by itself. */
  private omen({ x, y, a, b, id }: Fx) {
    const { fx, vfx } = this.stage
    if (id === 'belt') {
      // A circle on the ground warns everybody, then the rock itself can be seen.
      fx.mark('rune', x, y, a, FIRE, b + .15); fx.mark('ring', x, y, a * 1.35, FIRE, b)
      this.stage.ray('rock', 2, [x - 24, 56, y - 15], [x, .5, y], PLUMMET, PLUMMET - b)
    } else if (id === 'bolt') {
      const at = (wide: number) => (Math.random() - .5) * wide
      fx.lightning(x + at(9), 38, y - 4, x, 4.6, y, .34, .36, [.7, .66, 1], 0, 4); fx.lightning(x, 4.6, y, x + at(4), .1, y + at(4), .22, .16, [.6, .6, 1], .04, 1)
      vfx.burst(x, y, a * .45, 'ion', .7, 4.6); fx.mark('flash', x, y, a * 1.7, ION, .3); this.scar('soot', x, y, .9, SOOT, .5)
    } else if (id === 'cargo') fx.mark('rune', x, y, 2.4, GOLD, b)
    else if (id === 'colossus') { fx.mark('rune', x, y, a * 1.1, FIRE, b + .6); fx.mark('ring', x, y, a * 1.5, FIRE, b); fx.column(x, y, a * .22, 34, FIRE, b) }
  }
  /** Somebody has opened a supply capsule. */
  private crate({ x, y, side, id }: Fx) {
    const { fx, vfx } = this.stage, team = TEAM_RGB[side], tone = id === 'gold' ? GOLD : id === 'pulse' ? ION : team
    fx.chunks(x, 1, y, 9, [PORCELAIN, [1, .56, .12], GILT], 6.5, .36, 1.7, .5); fx.mark('ring', x, y, 8, team, .6); fx.column(x, y, 1.6, 13, tone, 1.1); fx.motes(x, y, 2.8, 40, tone, .8, 1.6); this.stage.jolt(.1)
    if (id === 'troops') { vfx.puff(x, y, 16, 2.2); vfx.pillar(x, y, 2.4, this.stuffOf(side).own, 12) }
    else { vfx.burst(x, y, 1.4, id === 'gold' ? 'gold' : 'ion', .9); vfx.embers(x, 1.4, y, id === 'gold' ? 'gold' : 'ion', 24, 2.6) }
    if (id === 'pulse') { fx.mark('ring', x, y, 26, ION, 1.1); fx.mark('ring', x, y, 17, team, .9) }
  }
  /** A place has done something for its owner. */
  private gift({ x, y, side, id, n: index }: Fx) {
    const { battle, fx, vfx } = this.stage, { crowd } = battle, team = TEAM_RGB[side]
    if (id === 'skygun') {
      // The barrel jumps back, the ground around it as well, and one great shell crosses half the field.
      const [mx, high, my] = this.stage.barrel(index), { aimX, aimY } = battle.contest.sites[index], el: Element = 'relic'
      this.stage.ray('colossus', side, [mx, high, my], [aimX, .5, aimY], SKYGUN.fall, 0)
      vfx.muzzle(mx, high, my, aimX, aimY, el, 2.6); vfx.burst(mx, my, 1.5, el, .8, high); fx.glow(mx, high, my, 1, [.9, 1, .97], .1, 6.5, .3)
      fx.mark('ring', x, y, 11, RELIC, .6); fx.mark('flash', x, y, 8, RELIC, .35); vfx.puff(x, y, 22, 2.8); fx.smoke(mx, high, my, 6, DUST, 1.4, 2.6, 1.7); this.stage.jolt(.2)
      return
    }
    if (id === 'drones') { fx.mark('ring', x, y, 7, team, .6); fx.motes(x, y, 3, 18, RELIC, .55, 1.1); vfx.sparks(x, 3, y, 'relic', 10, .9); vfx.puff(x, y, 8, 1.4); return }
    if (id === 'pulsar') { fx.mark('ring', x, y, 30, [.8, .9, 1], 1.3); fx.mark('ring', x, y, 20, team, 1); fx.column(x, y, 1.4, 20, [.85, .9, 1], 1); vfx.burst(x, y, 1.6, 'ion', .8, 4) }
    else if (id === 'nano') {
      let n = 0
      for (let i = 0; i < crowd.top && n < 110; i += 4 + (crowd.top >> 9)) if (crowd.alive[i] && crowd.side[i] === side) { fx.motes(crowd.x[i], crowd.y[i], .6, 2, [.8, 1, .95], .6, 1.4); n++ }
      fx.mark('ring', x, y, 14, [.8, 1, .95], 1); vfx.embers(x, 3, y, 'relic', 18, 3)
    } else { fx.mark('ring', x, y, 8, team, .7); vfx.puff(x, y, 16, 2.2); if (id === 'wrecks') { fx.column(x, y, 1.9, 9, RELIC, 1.2); fx.chunks(x, .6, y, 10, [BRONZE, DUST], 5, .4); this.stage.jolt(.2) } }
  }
  /** Smoke and light at the mouth of a tower; the shot itself is drawn elsewhere. */
  private fire({ x, y, side, a: tx, b: ty, id: look }: Fx, struct: number) {
    // The rapid ones fire several times a second; their flash is drawn with the shot.
    if (look === 'gauss' || look === 'spit' || look === 'pinray' || look === 'redhail' || look === 'starhail') return
    const { fx, vfx } = this.stage, [mx, high, my] = this.stage.mouth(struct) ?? [x, 3, y], doom = DOOMS[look as ShotLook]
    const el: Element = doom ?? (look === 'shell' || look === 'barrage' || look === 'quiver' ? 'fire' : look === 'lance' ? 'ion' : look === 'lash' ? 'plasma' : this.stuffOf(side).own)
    if (doom) { fx.column(x, y, 1.6, 22, LIGHT[el], 1); fx.smoke(x, 1, y, 14, DUST, 3, 2.8, 1.8); vfx.puff(x, y, 20, 2.4); fx.mark('ring', x, y, 7, TEAM_RGB[side], .7); this.stage.jolt(.24) }
    // Light has no smoke: a ring of sparks is drawn in before the beam leaves.
    else if (el === 'sun' || el === 'star') { fx.glow(mx, high, my, 5, LIGHT[el], 2.4, 1.5, .34); vfx.sparks(mx, high, my, el, look === 'solar' || look === 'gravity' ? 16 : 9, 1.1); fx.motes(x, y, 1.4, 6, LIGHT[el], .7, .9) }
    else vfx.muzzle(mx, high, my, tx, ty, el, look === 'shell' || look === 'boil' || look === 'longrail' ? 1.15 : .8)
  }
}
