// What all parts of the battle's picture share: the rules' state, the stage, the crowd, the effects, and where everybody is drawn.
import type { Selection } from '../../hero-towers/battleView'
import type { Engine } from '../../hero-towers/engine'
import type { HeroId } from '../../hero-towers/hero'
import type { Reward } from '../../hero-towers/rewards'
import type { TowerKind } from '../../hero-towers/types'
import type { Skin } from '../art/kin'
import { STRIKE, times, turn } from '../art/moves'
import type { Roster } from '../art/roster'
import { Actor } from '../scene/actor'
import { Cast, type Form, type Model } from '../scene/cast'
import type { Chart } from '../scene/chart'
import type { Country } from '../scene/country'
import type { Eye } from '../scene/eye'
import type { Fx, Paint } from '../scene/fx'
import { ink } from '../scene/fx'
import type { Land } from '../scene/land'
import { BITS, BURN, COLUMN, CUT, FLASH, GONE, ICED, MIX, PACK, PITCH, ROW, SEED, SIZE, SQUASH, STONE, TINT, TINTED, TURN, TWIST, VENOM, WEIGHT, X, Y, Z } from '../scene/skin'
import type { Stage } from '../scene/stage'
import type { Allies } from './allies'
import type { Arts } from './arts'
import type { Debris } from './debris'
import type { Fallen } from './fallen'
import type { Foes } from './foes'
import type { Place } from './place'
import type { Shots } from './shots'
import type { Towers } from './towers'
import type { Signs } from './signs'
import type { Trails } from './trails'
import type { Words } from './words'
import type { Zones } from './zones'

/** Figures are drawn this much larger than they are made, or nobody could tell them apart from above. */
export const LOOK = 1.35
/** The rules count headings from the south, turning left; bodies look along x. */
export const yawOf = (heading: number) => Math.PI / 2 - heading
export interface Xyz { x: number; y: number; z: number }
/** Somebody who can be seen: where his feet are, how tall and how broad he is. */
export interface Shown extends Xyz { tall: number; wide: number; actor: Actor; seen: boolean }
export interface Piece { yaw?: number; pitch?: number; roll?: number; size?: number; seed?: number; when?: number; clip?: 'idle' | 'hit' | 'walk' | 'run' | 'air' | 'die' | 'cast' | 'guard'; side?: number; rank?: number; bits?: number; flash?: number; gone?: number; way?: number; tint?: Paint; much?: number; ice?: number; burn?: number; venom?: number; stone?: number; cut?: number; squash?: number; aim?: number }

/** What the player has earned and put on: dresses for heroes, towers and the castle, the wreath and the sign over the fallen. */
export interface Finery { heroes: Partial<Record<HeroId, Skin>>; towers: Partial<Record<TowerKind, Skin>>; castle?: Skin; kill?: Reward; aura?: Reward }

const { sin, cos, atan2, hypot, min, max, random, PI } = Math
export class World {
  now = 0; dt = 0
  /** Seconds that passed in the rules since the last picture. */
  step = 0
  /** How much larger than usual the towers are built. */
  grand = 1
  /** What the player has picked out: a pad, a place of the map's wonder, a spot for a skill. */
  chosen: Selection = {}
  /** Everybody who stands on the ground, for the grass to give way. */
  readonly feet: number[] = []
  towers!: Towers; foes!: Foes; allies!: Allies; shots!: Shots; place!: Place; fallen!: Fallen; trails!: Trails; debris!: Debris; zones!: Zones; arts!: Arts; signs!: Signs
  private readonly scratch: Actor
  constructor(readonly engine: Engine, readonly stage: Stage, readonly crowd: Cast, readonly fx: Fx, readonly eye: Eye, readonly land: Land, readonly chart: Chart, readonly country: Country, readonly roster: Roster, readonly words: Words, public finery: Finery = { heroes: {}, towers: {} }) {
    this.scratch = new Actor(crowd.form(roster.troop('footman')), 1, .5)
  }
  get light() { return this.stage.light }
  shake(much: number) { this.fx.shake(much) }
  /** Draws a thing that needs no memory: it is simply there in this picture. */
  piece(model: Model | null | undefined, x: number, y: number, z: number, { yaw = 0, pitch = 0, roll = 0, size = 1, seed = 0, when = 0, clip = 'idle', side = 0, rank = 0, bits = 0, flash = 0, gone = 0, way = 0, tint, much = 1, ice = 0, burn = 0, venom = 0, stone = 0, cut = 0, squash = 1, aim = 0 }: Piece = {}): Form | null {
    if (!model || size <= .001) return null
    const { crowd } = this, form = crowd.form(model), { n } = this.scratch, q = turn(yaw, pitch, roll)
    n.fill(0); n[X] = x; n[Y] = y; n[Z] = z; n[SIZE] = size; n[TURN] = q[0]; n[TURN + 1] = q[1]; n[TURN + 2] = q[2]; n[TURN + 3] = q[3]; n[ROW] = Cast.line(form, clip, when); n[COLUMN] = form.tape.column; n[MIX] = 0; n[WEIGHT] = 0; n[TWIST] = aim; n[PITCH] = 0
    n[FLASH] = flash; n[BITS] = bits; n[GONE] = gone; n[PACK] = Math.floor((seed % 1) * 4.999) + rank * 8 + way * 64 + side * 512; n[SEED] = seed; n[SQUASH] = squash; n[CUT] = cut; n[ICED] = ice; n[BURN] = burn; n[VENOM] = venom; n[STONE] = stone; if (tint !== undefined) { n[TINT] = ink(tint).p; n[TINTED] = much }
    crowd.put(form, n); return form
  }
  /** The same, laid along a direction in space: arrows, rockets, whatever flies. */
  flying(model: Model | null | undefined, x: number, y: number, z: number, dx: number, dy: number, dz: number, more: Piece = {}) { return this.piece(model, x, y, z, { ...more, yaw: atan2(dz, dx), pitch: atan2(dy, hypot(dx, dz)) }) }
  /** Whether a spot is in the picture, and near enough for small things to be worth drawing. */
  near(x: number, y: number, z: number, r = 1) { return this.crowd.sees(x, y, z, r) }
  /** True about so many times a second. */
  often(times: number) { return random() < times * this.dt * this.fx.motes.rich }
}
/** Turned about its own axis first and then as a whole. */
export const spun = (yaw: number, pitch: number, roll: number) => times(turn(yaw, pitch), turn(0, 0, roll))
export const ease = (v: number) => { const t = max(0, min(1, v)); return t * t * (3 - 2 * t) }
/** Comes up over its size and settles. */
export const springy = (v: number) => { const t = max(0, min(1, v)) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t }
export const clamp = (v: number, a = 0, b = 1) => max(a, min(b, v))
/** Goes towards a value, `rate` a second, and gets there. */
export const toward = (v: number, to: number, by: number) => v < to ? min(to, v + by) : max(to, v - by)
export const around = (a: number, b: number) => { const d = b - a; return d - Math.round(d / (2 * PI)) * 2 * PI }
export const some = (s: number) => (random() - .5) * s
export { cos, hypot, max, min, random, sin, STRIKE }
