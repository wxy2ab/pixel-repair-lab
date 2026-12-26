// What the three files about the trick troops share: what is remembered of everybody, where a loose part has to be put, things that fly
// in an arc to a certain spot, and images of somebody who is not there any more.
import type { GameEvent } from '../../hero-towers/engine'
import type { TrickShow } from '../../hero-towers/trickArts'
import { ARMS } from '../art/arms'
import { type Model, thing, turned } from '../scene/cast'
import { iron, steel } from '../art/stuff'
import { ink, type Paint } from '../scene/fx'
import { turn } from '../art/moves'
import type { Foe } from './foes'
import { SHOT } from './rivals'
import { GHOSTLY, LIGHTS } from '../scene/skin'
import { cos, LOOK, sin, type Piece, type World, type Xyz } from './world'

export type Trick = Extract<GameEvent, { t: 'trick' }>
export type Spot = [number, number, number]
/** The colours of the tricks: earthen, metal, paper, a little spirit light. */
export const HUE = { brass: 0xffd9a0, gold: 0xf2c65a, ember: 0xffa24c, blood: 0xb84a3c, crimson: 0xd8664e, violet: 0xa58ad8, spirit: 0xa8ccd8, steel: 0xa9bcd2, straw: 0xd8ba66, silk: 0xf0e6d2, frost: 0xcfe8f4, mauve: 0xb89ab4, bone: 0xe4dcc4, soil: 0x8a6c4a, slime: 0xc4b070, aqua: 0x9ccfca, dust: 0xcbb692, storm: 0xa9c6ee, bronze: 0xc89a58 } as const
/** Second looks and loose parts, to be forged before anybody waits for them. */
export const MORE: Record<string, readonly string[]> = {
  boulderer: ['boulderer:ball'], snowroll: ['snowroll:ball'], leaper: ['leaper:leap'], shutshell: ['shutshell:shut'], strawcloak: ['strawcloak:dummy'], spelltoad: ['spelltoad:full'], platebearer: ['platebearer:two', 'platebearer:one', 'platebearer:bare', 'platebearer:plate'], chariot: ['chariot:horse'], twinhead: ['twinhead:one'], eggmother: ['eggmother:egg', 'grublet'], bladetwin: ['bladetwin:other'],
  ramcrew: ['ramcrew:ram'], flagheir: ['flagheir:flag'], stelebearer: ['stelebearer:stele'], nestdoll: ['nestdoll:mid', 'nestdoll:small'], swooper: ['swooper:stand'], twofold: ['twofold:disc'], silkworm: ['silkworm:cocoon', 'silkmoth'], stiltman: ['stiltman:short', 'vaulter:pole'], bellmonk: ['bellmonk:bell'], emberchick: ['emberchick:egg'], rivetsmith: ['rivetsmith:plate'], shieldroller: ['shieldroller:wheel'],
  sailcart: ['sailcart:sail'], airbarge: ['airbarge:empty'], astralguard: ['astralguard:ring'], hivequeen: ['bee'], mountebank: ['exorcist:slip'], cloudray: ['rayling'], cloudsheep: ['cloudling'],
}
/** The iron at the end of a bill: a claw that points back at whoever pulls. */
export const HOOK = thing('bill hook', f => { f.bent(iron(0x6a6c74), [[-.2, 0, 0], [.02, 0, 0], [.2, .1, 0], [.24, .27, 0], [.1, .38, 0]], .042).rod(steel, [.1, .38, 0], .042, .004, .2, { round: 6, turn: [0, 0, 1.9] }).hoop(iron(0x4c4e56), [-.24, 0, 0], .06, .02, { round: 9, turn: [Math.PI / 2, 0, 0] }) }, { coarse: 1, fine: 2.4 })
/** What has to be remembered about one of them. */
export class Look {
  seen = 0; show: TrickShow | '' = ''; at = -9
  /** Something that eases, how far it has rolled, where it was last, how far since the last trace, how high it was when it was hit. */
  k = 0; rolled = 0; x = 0; z = 0; far = 0; high = 0; body: boolean = false
  private readonly when: Partial<Record<TrickShow, number>> = {}
  said(show: TrickShow, now: number) { this.show = show; this.at = now; this.when[show] = now }
  /** Seconds since it has last done this. */
  since(show: TrickShow, now: number) { return now - (this.when[show] ?? -99) }
}
export const hump = (k: number) => k <= 0 || k >= 1 ? 0 : sin(k * Math.PI)
export class Kit {
  readonly looks = new Map<number, Look>(); tick = 0
  private readonly there = new Map<string, Model | null>(); private readonly gaps = new Map<string, number>()
  constructor(readonly w: World) {}
  look(id: number) { let m = this.looks.get(id); if (!m) this.looks.set(id, m = new Look()); m.seen = this.tick; return m }
  /** A second look or a loose part, if somebody has forged it. */
  model(name: string): Model | null { let m = this.there.get(name); if (m === undefined) this.there.set(name, m = this.w.roster.has(name) ? this.w.roster.foe(name) : null); return m }
  /** True at most once in so many seconds. */
  often(key: string, gap: number) { const last = this.gaps.get(key) ?? -99; if (this.w.now - last < gap) return false; this.gaps.set(key, this.w.now); return true }
  /** A spot in somebody's own space: so far ahead, up and to his right, in metres of his own body. */
  at(f: Foe, ahead: number, up: number, side: number, out: Spot): Spot { const { yaw } = f.actor, size = f.actor.n[3], c = cos(yaw), s = sin(yaw); out[0] = f.x + (c * ahead - s * side) * size; out[1] = f.y + up * size; out[2] = f.z + (s * ahead + c * side) * size; return out }
  /** A mark on his body, or something near it if his forge has not set one. */
  spot(f: Foe | undefined, name: string, x: number, y: number, z: number): Spot { if (!f || !f.actor.form.points[name]) return [x, y, z]; const p: Spot = [0, 0, 0]; f.actor.point(this.w.crowd, name, p); return p }
  /** Draws a loose part so that the middle of what it fills comes to this spot, however its forge has laid it down. */
  put(model: Model | null, x: number, y: number, z: number, more: Piece = {}) {
    if (!model) return; const { box } = this.w.crowd.form(model), size = more.size ?? 1, q = turn(more.yaw ?? 0, more.pitch ?? 0, more.roll ?? 0), [a, b, c] = turned(q, (box[0] + box[1]) / 2 * size, (box[2] + box[3]) / 2 * size, (box[4] + box[5]) / 2 * size); this.w.piece(model, x - a, y - b, z - c, { side: 1, ...more })
  }
  /** Something round that has rolled so far, its lowest point on the ground. */
  ball(model: Model, x: number, y: number, z: number, yaw: number, angle: number, more: Piece = {}) {
    const { rig } = model; if (rig.clips.walk && Math.abs(rig.stride - Math.PI * 2 * rig.middle) < .06) { this.w.piece(model, x, y, z, { side: 1, ...more, yaw, clip: 'walk', when: angle / 6.2832 }); return }
    const { box } = this.w.crowd.form(model); this.put(model, x, y + (box[3] - box[2]) / 2 * (more.size ?? 1), z, { ...more, yaw, pitch: -angle })
  }
  /** A small light or scrap that leaves here and arrives there after so many seconds. */
  arc(shape: number, from: readonly number[], to: readonly number[], seconds: number, up: number, tone: Paint, size = .14, power = 1, late = 0) { const g = up * 8 / (seconds * seconds); this.w.fx.motes.add(shape, from[0], from[1], from[2], (to[0] - from[0]) / seconds, (to[1] - from[1]) / seconds + g * seconds / 2, (to[2] - from[2]) / seconds, seconds, size, size * .9, g, 0, ink(tone).p, power, 0, late) }
  /** One of their own things, thrown from here to there, end over end. */
  lob(model: Model | null, from: readonly number[], to: readonly number[], seconds: number, up: number, { size = LOOK, spin = 9, seed = 0, land }: { size?: number; spin?: number; seed?: number; land?: (x: number, y: number, z: number) => void } = {}) {
    const yaw = Math.atan2(to[2] - from[2], to[0] - from[0]), a = [...from], b = [...to]; if (land) this.w.fx.after(seconds, () => land(b[0], b[1], b[2]))
    if (model) this.w.fx.run(seconds, k => this.put(model, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + up * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k, { yaw, pitch: -spin * k * seconds, size, seed }))
  }
  /** Somebody who is not there: an image that goes from one spot to another. It comes apart in golden light, or it is only a shade. */
  image(model: Model | null, from: readonly number[], to: readonly number[], yaw: number, seconds: number, tone: Paint, { late = 0, size = LOOK, clip = 'run', shade = false, much = .6 }: { late?: number; size?: number; clip?: Piece['clip']; shade?: boolean; much?: number } = {}) {
    if (!model) return; const { w } = this; w.fx.run(seconds, k => w.piece(model, from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k, { yaw, clip, when: k * 1.4, size, tint: tone, much, side: 1, bits: shade ? GHOSTLY : 0, way: LIGHTS, gone: shade ? 0 : .12 + .88 * k * k }), late)
  }
  /** What is thrown from the tower that stands here. */
  shot(x: number, z: number) { const s = this.w.towers.at(x, z); return (s && SHOT[s.t.kind]) ?? ARMS.arrow }
  /** The roof of the tower that stands here. */
  roof(x: number, z: number) { const s = this.w.towers.at(x, z); return s ? this.w.towers.tallAt(s.pad) : 2.4 }
  say(text: string, kind: string, at: Xyz, up: number, seconds: number) { this.w.words.say(text, kind, at.x, at.y + up, at.z, seconds) }
  tidy() { if (++this.tick % 120 === 0) for (const [id, m] of this.looks) if (this.tick - m.seen > 90) this.looks.delete(id) }
}
