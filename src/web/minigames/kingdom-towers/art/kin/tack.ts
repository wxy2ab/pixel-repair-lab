// Harness: what beasts and riders of both sides share. How somebody sits on a beast, what a veteran beast wears, and simple legs
// and wings for the small ones of which there are very many.
import type { Model } from '../../scene/cast'
import { creature, together, type Creature } from '../creatures'
import { ARM, biped, Body, type Build, clamp, type Clip, type ClipName, ease, FOOT, HAND, HEAD, LEG, lengths, lerp, loop, OFF, once, PROP, type Rig, SHIN, STRIKE, track, turn, wave } from '../moves'
import { lighter, Tamer } from '../pelt'
import { dyed, type Paint, plain, type Point2, type Smith, Tailor, type Vec } from '../wear'

export const PI = Math.PI
/** The colour of whichever side somebody is on: blue for the kingdom. */
export const BLUE = dyed(0xffffff)
/** Turns whatever stands upright so that it lies along the way ahead, or runs around it. */
export const AHEAD: Vec = [0, -PI / 2, 0]
/** Turns a wheel so that it stands. */
export const WHEEL: Vec = [0, 0, PI / 2]

/** A smith for whom every bone lies `by` further on. So the second one of two bodies is dressed like the first. */
export function further(f: Smith, by: number): Smith {
  const other: Smith = new Proxy(f, { get: (own, key) => { if (key === 'on') return (bone: number) => { own.on(bone + by); return other }; const v: unknown = Reflect.get(own, key); return typeof v === 'function' ? v.bind(own) : v } })
  return other
}

type Does = Partial<Record<ClipName, ClipName>>
export interface Riding {
  steed: Creature; rider: Build
  /** How large the rider is, and where he sits on the seat of his beast. */
  size?: number; at?: Vec; girth?: number
  animal: (t: Tamer) => void; person: (t: Tailor) => void
  /** What the two of them do while the others do something else. */
  beast?: Does; man?: Does
  /** The rider turns in the saddle towards his foe, and only he takes part in a shot. */
  turns?: boolean
}
/** From a saddle the ground is further down than its owner thinks: what he held flies off in a curve and comes to lie beside them. */
const thrown = (clip: Clip, b: number, to: Vec, lie = turn(.35, 0, 1.5)): Clip => ({ ...clip, at: t => {
  const pose = clip.at(t), u = clamp((t - .24) / .36), then = clip.at(.24), from = then.spot(b, [0, 0, 0]); if (!u || from[1] < -5) return pose
  const q = then.turned(b), same = q.reduce((sum, v, k) => sum + v * lie[k], 0) < 0 ? -1 : 1, [x, y, z, w] = q.map((v, k) => lerp(v, lie[k] * same, u)), n = Math.hypot(x, y, z, w)
  pose.put(b, [lerp(from[0], to[0], u), lerp(from[1], to[1], u * u) + Math.sin(u * PI) * .35, lerp(from[2], to[2], u)], [x / n, y / n, z / n, w / n]); return pose
} })
/** A rider and his mount in one body. */
export function mounted(name: string, { steed, rider, size = 1, at = [0, 0, 0], girth = 1, animal, person, beast = {}, man = {}, turns = false }: Riding): Model {
  const { rig, bones } = creature(steed), build: Build = { ...rider, gait: 'sit' }, own = biped(build), { hip } = lengths(build), seat = steed.seat ?? [steed.long * .5, 0, 0]
  const parts = [{ rig, does: { block: 'hurt', die3: 'die', work: 'guard', ...beast } as Does }, { rig: own, on: [0, bones.SEAT] as const, at: [at[0], at[1] - hip * size, at[2]] as Vec, size, does: man }]
  const first = together(parts).first[1], both = turns ? together(parts, { upper: [...own.upper].map(b => b + first), waist: seat[1] + at[1] + own.waist * size }) : together(parts)
  const clips = { ...both.rig.clips }; for (const way of ['die', 'die2', 'die3'] as const) if (clips[way]) clips[way] = thrown(thrown(clips[way], first + PROP, [-.15, .1, .9]), first + OFF, [.75, .05, .95], turn(-.7, 1.5, 0))
  return { name, rig: { ...both.rig, clips, split: turns || both.rig.split }, build: f => { animal(new Tamer(f, steed, bones)); person(new Tailor(further(f, first), build, girth)) } }
}

/** The whole body larger or smaller than it was forged, with its head and its weapon. */
export const sized = (m: Model, k: number): Model => { const { rig } = m, made = together([{ rig, size: k }], { upper: [...rig.upper], waist: rig.waist * k }).rig; return { ...m, tall: m.tall === undefined ? undefined : m.tall * k, rig: { ...made, middle: rig.middle * k, split: rig.split } } }

// ---- what veterans wear --------------------------------------------------------------------------------------------------
/** A collar around the neck of a beast. `spike` gives it thorns all round. */
export const collar = (t: Tamer, at: number, r: number, look: Paint, spike?: Paint, { many = 7, high = 1, up = 0 }: { many?: number; high?: number; up?: number } = {}) => t.on(t.b.NECK[0], f => {
  f.hoop(look, [at, up, 0], r, r * .15, { round: 11, turn: AHEAD, tall: 1.9 })
  if (spike) f.middle(() => { for (let k = 0; k < many; k++) { const a = (k + .5) / many * PI * 2, y = Math.cos(a), z = Math.sin(a); f.horn(spike, [[at, up + y * r, z * r], [at - r * .1, up + y * r * (1.5 + high * .12), z * r * 1.62]], r * .17, { round: 4 }) } })
})
/** A thorn that stands upright. */
export const thorn = (f: Smith, look: Paint, at: Vec, tall: number, r: number, turn: Vec = [0, 0, 0]) => f.rod(look, at, r, r * .08, tall, { round: 5, turn })
/** Plates that overlap like tiles, from the first spot to the last one: over a back, down a neck. */
export const scutes = (f: Smith, look: Paint, from: Vec, to: Vec, many: number, [long, high, wide]: Vec) => { for (let k = 0; k < many; k++) { const u = many < 2 ? 0 : k / (many - 1), at: Vec = [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u, from[2] + (to[2] - from[2]) * u]; f.ball(look, at, [long, high, wide], { round: 10, from: .52, turn: [0, .16, 0] }) } return f }
/** A small flag on a pole. It hangs down on both sides of the way ahead, so that it is seen from behind and above. */
export const pennant = (f: Smith, pole: Paint, look: Paint, at: Vec, tall: number, [wide, long]: readonly [number, number], tip: Paint, lean = -.12) => f.at(at, [0, lean, 0], () => { f.rod(pole, [0, 0, 0], tall * .024 + .006, tall * .02 + .004, tall, { round: 5 }); f.rod(tip, [0, tall, 0], tall * .04 + .008, .003, tall * .16, { round: 5 }); f.rod(pole, [-.012, tall * .94, -wide * .54], .009, .009, wide * 1.08, { round: 4, turn: [0, 0, PI / 2] }); f.drape(look, [-.02, tall * .94, 0], wide, long, { folds: 1, deep: .02, tails: 2 }) })
/** A flag on a lance, `at` metres along it. It flies to the side and back, which looks right whether the lance stands or is levelled. */
export const guidon = (f: Smith, look: Paint, at: number, [wide, long]: readonly [number, number]) => f.sheet(look, [0, .5, 1].map(u => [0, .34, .67, 1].map((v): Vec => [at - wide * u * (1 - v * .25) - long * v * .55, Math.sin(v * 5 + u) * .016, v * long * (v === 1 && u === .5 ? .74 : .9)])), .01)

/** Small pieces that must be seen from afar all the same: without its tail a rat is a sausage. */
export const lasting = (f: Smith, work: () => void) => {
  if (!f.far) { work(); return f }
  const own = f as unknown as { far: number; emit?: (...piece: unknown[]) => void }, { far } = own, emit = own.emit!
  own.emit = (...piece) => { own.far = 0; emit.apply(own, piece); own.far = far }
  work(); delete own.emit
  return f
}

/** A comb of horsehair over a helmet, from the brow to the neck. */
export const comb = (f: Smith, look: Paint, tall = .13, { r = .19, y = .175, thick = .055, from = .85, to = 2.9, many = 6 } = {}) => {
  const rim: Point2[] = [], spot = (u: number, by: number): Point2 => { const a = from + (to - from) * u; return [Math.cos(a) * by, y + Math.sin(a) * by] }
  for (let k = 0; k <= many; k++) rim.push(spot(k / many, r + tall * (.55 + .45 * Math.sin(Math.min(1, k / many * 1.5 + .12) * PI / 2)) * (k === many ? .75 : 1))); for (let k = many; k >= 0; k -= 2) rim.push(spot(k / many, r * .95))
  return f.plate(look, [0, 0, 0], rim, thick, { edge: .25 })
}
/** The cross on the shields of the kingdom, painted on whatever faces outwards along +x. */
export const cross = (f: Smith, look: Paint, s = 1, [long, wide]: readonly [number, number] = [.4, .28]) => f.block(look, [0, -.02 * s, 0], [.014, long * s, .046 * s], { edge: 0 }).block(look, [0, .06 * s, 0], [.014, .046 * s, wide * s], { edge: 0 })

/** Arms and legs of few corners, for those who come in rows; a boot takes the place of the shin instead of lying over it. */
export const limbs = (t: Tailor, { arm, fore = arm, hand = fore, leg, shin = leg, boot, foot = boot ?? shin, r = .056, q = .076, tall = .62, big = 1 }: { arm: Paint; fore?: Paint; hand?: Paint; leg: Paint; shin?: Paint; boot?: Paint; foot?: Paint; r?: number; q?: number; tall?: number; big?: number }) => {
  const { f, l, girth: g } = t, a = r * g, b = q * g, h = l.shin * tall, k = l.ankle, w = .09 * big
  const rod = (look: Paint, long: number, r0: number, r1: number, belly: number) => f.turned(look, [0, 0, 0], [[r1 * .9, -long - r1 * .35], [r1, -long + .01], [(r0 + r1) / 2 * (1 + belly), -long * .42], [r0, -.004], [0, r0 * .7]], { round: 8, crease: 1.2 })
  t.pair(ARM, () => lasting(f, () => rod(arm, l.arm, a * 1.08, a * .92, .1))).pair(HAND, () => { rod(fore, l.fore * .92, a * .95, a * .74, .1); f.block(hand, [.004, -l.fore, 0], [a * 1.4, a * 1.5, a * 1.6], { edge: .3 }); f.fine(() => { f.block(hand, [a * .62, -l.fore - a * .42, 0], [a * .8, a * .85, a * 1.5], { edge: .35 }); f.ball(hand, [a * .55, -l.fore + a * .35, -a * .8], [a * .5, a * .3, a * .3], { round: 5 }) }) })
  t.pair(LEG, () => lasting(f, () => rod(leg, l.thigh, b * 1.08, b * .84, .08))).pair(SHIN, () => {
    if (!boot || f.far > 1) { lasting(f, () => rod(boot ?? shin, l.shin, b * .86, b * .7, .2)); return }
    f.turned(shin, [0, 0, 0], [[b * .74, -l.shin + h * .8], [b * .86, -l.shin * .2], [0, b * .5]], { round: 8, crease: 1.2 }); f.turned(boot, [0, -l.shin, 0], [[b * .78, -.02], [b * .84, h * .45], [b * 1.05, h], [b * .8, h + .014]], { round: 8 })
  })
  return t.pair(FOOT, () => { f.block(foot, [w * .42, -k * .5, 0], [w * 2.3, k * .98, w * 1.16], { edge: .3, taper: [.72, .84], lean: [-w * .2, 0] }); f.middle(() => f.ball(foot, [w * 1.34, -k * .54, 0], [w * .52, k * .47, w * .62], { round: 7 })) })
}
/** A finer face than a soldier needs: an oval, a small nose, eyes with some white in them, brows. With `long` ears they lie back. */
export const fair = (t: Tailor, look: Paint, { eye = plain(0x33506a), hair = plain(0x6a5236), long = false, glow = false }: { eye?: Paint; hair?: Paint; long?: boolean; glow?: boolean } = {}) => t.on(HEAD, f => {
  f.ball(look, [-.004, .182, 0], [.146, .158, .143], { round: 13 }); f.ball(look, [.036, .112, 0], [.106, .098, .094], { round: 10 }); f.bent(look, [[.14, .188, 0], [.158, .152, 0], [.15, .133, 0]], [.008, .015, .011], { round: 5 }); f.fine(() => f.bent(plain(0xa8685a), [[.128, .094, .028], [.141, .089, 0], [.128, .094, -.028]], [.003, .006, .003], { round: 4 }))
  f.both(() => { if (!glow) f.fine(() => f.ball(plain(0xd9d3c8), [.114, .17, .056], [.026, .027, .032], { round: 8 })); lasting(f, () => f.ball(eye, [.13, .17, .057], [.0165, .026, .022], { round: 7 })); f.bent(hair, [[.149, .213, .018], [.146, .23, .052], [.12, .222, .088]], [.005, .0085, .004], { round: 4 }); if (long) lasting(f, () => f.horn(look, [[.01, .165, .13], [-.045, .2, .185], [-.13, .25, .225]], .038, { round: 6, flat: .4 })); else f.ball(look, [-.005, .165, .142], [.026, .038, .016], { round: 6 }) })
})
/** Hair with a high brow, so that it covers no eyes when it has fewer corners: long and open, or tied behind. */
export const locks = (t: Tailor, look: Paint, kind: 'long' | 'tail') => t.on(HEAD, f => {
  f.ball(look, [-.016, .184, 0], [.164, .178, .16], { round: 13, from: .56, turn: [0, .52, 0] }); f.ball(look, [-.05, .18, 0], [.128, .165, .158], { round: 11 })
  if (kind === 'long') { f.ball(look, [-.09, .06, 0], [.088, .19, .145], { round: 10 }); f.middle(() => { for (let k = -2; k <= 2; k++) f.blade(look, [-.1, .06, k * .052], [-.13, -.18, k * .066], .04, .4); f.both(() => f.horn(look, [[.05, .27, .125], [.055, .15, .155], [.03, .0, .15]], .034, { round: 5, flat: .5 })) }) }
  else { f.horn(look, [[-.15, .24, 0], [-.27, .23, 0], [-.31, .06, 0], [-.27, -.12, 0]], .062, { round: 7 }); f.middle(() => f.hoop(plain(0x8d6a3c), [-.19, .245, 0], .044, .014, { round: 7, turn: AHEAD })) }
})
/** A band around the top of the boots. */
export const cuffs = (t: Tailor, look: Paint, tall = .85, r = .078) => t.pair(SHIN, f => f.hoop(look, [0, -t.l.shin * (1 - tall), 0], r, .013, { round: 9 }))

// ---- wings for somebody on two legs -----------------------------------------------------------------------------------------
/** Two wings of two parts: bones 0 and 1 are the right one, 2 and 3 the left one. They are half folded while he stands, beat while he
 *  moves, open for a blow, and sink to the ground with him. */
export function plumage(arm: number, apart = .06): Rig {
  const pose = (up: number, back: number, bend: number, twist = 0) => { const p = new Body(4); for (const [k, s] of [[0, 1], [2, -1]] as const) { p.put(k, [0, 0, apart * s], turn(back * s, twist, -up * s)); p.hang(k + 1, k, [0, 0, arm * s], turn(bend * s, 0, up * .55 * s)) } return p }
  const beat = (t: number, much: number, mid: number, back: number, bend = .5) => pose(mid + wave(t) * much, back, bend + wave(t, -.2) * much * .5, wave(t, -.25) * much * .3)
  const blow = (t: number) => { const [up, back] = track(t, [[0, [.45, .55]], [.3, [1.0, .15], 'o'], [.38, [1.0, .15]], [STRIKE, [-.15, .1], 'i'], [.62, [-.1, .3], 'o'], [1, [.45, .55]]]); return pose(up, back, .25) }, open = (t: number) => { const [up, back] = track(t, [[0, [.45, .55]], [.35, [.8, -.05], 'o'], [.75, [.8, -.05]], [1, [.45, .55]]]); return pose(up, back, .1) }
  const fall = (t: number) => { const u = ease(clamp(t * 1.4)); return pose(.45 - u * .75, .55 + u * .35, .5 + u * .35) }
  return { bones: 4, upper: new Set(), waist: 0, stride: 2, runs: 2, middle: .5, clips: {
    idle: loop(56, t => beat(t, .1, .45, .55)), guard: loop(36, t => beat(t, .14, .6, .4)), walk: loop(26, t => beat(t, .34, .4, .35)), run: loop(20, t => beat(t, .5, .4, .25)), air: loop(14, t => beat(t, .6, .3, .1)), stun: loop(40, t => beat(t, .06, -.15, .7, .9)), cheer: loop(24, t => beat(t, .3, .8, .05, .2)),
    hit: once(24, blow), hit2: once(24, blow), hit3: once(26, blow), cast: once(32, open), shout: once(32, open), die: once(34, fall), die2: once(34, fall), die3: once(34, fall),
  } }
}

/** The same on the right and on the left of whatever has been turned: `both` mirrors at the middle of the bone, not of the piece. */
export const sides = (f: Smith, work: (z: 1 | -1) => void) => { work(1); work(-1); return f }

// ---- small ones --------------------------------------------------------------------------------------------------------------
/** Thin legs of few corners, for beasts that come by the dozen. */
export const slight = (t: Tamer, which: 'front' | 'hind', look: Paint, [r0, r1, r2]: readonly [number, number, number], foot: Paint = look) => {
  const leg = t.c[which]!, own = which === 'front' ? t.b.FRONT : t.b.HIND, x = leg.c * (which === 'hind' ? .42 : .12), y = -leg.c * (which === 'hind' ? .9 : .98)
  t.pair([own[0][0], own[1][0]], f => f.turned(look, [0, 0, 0], [[r1, -leg.a - r1 * .5], [r0, -leg.a * .4], [r0 * .7, r0 * .4]], { round: 6, crease: 2 }))
  t.pair([own[0][1], own[1][1]], f => f.turned(look, [0, 0, 0], [[r2, -leg.b], [r1, r1 * .4]], { round: 6 }))
  return t.pair([own[0][2], own[1][2]], f => { if (which === 'front') f.mark('claw', [x + r2 * 2.6, y + r2, 0]); f.bent(look, [[0, 0, 0], [x, y + r2 * .6, 0]], [r2 * 1.05, r2 * .95], { round: 5 }); f.ball(foot, [x + r2 * 1.1, y + r2 * .55, 0], [r2 * 2.1, r2 * .62, r2 * 1.35], { round: 6 }) })
}
/** Feathered wings of few feathers: an arm, a row of quills and a spread hand. */
export const pinions = (t: Tamer, look: Paint, tip: Paint, deep: number, many = 3, thick = .02) => {
  const [a, b, c] = t.c.wing!.parts, W = t.b.WING
  quills(t.f, [W[0][0], W[1][0]], [W[0][1], W[1][1]], [a, b], look, deep, many, thick)
  return t.pair([W[0][2], W[1][2]], f => hand(f, tip, c, deep, many + 2))
}
/** An arm and a forearm with their rows of quills, on the right bones and the left ones. */
export const quills = (f: Smith, upper: readonly [number, number], lower: readonly [number, number], [a, b]: readonly [number, number], look: Paint, deep: number, many: number, thick: number) => {
  const light = lighter(look, 1.2), row = (f: Smith, long: number, d0: number, d1: number, out: number) => { for (let k = 0; k < many; k++) { const u = (k + .5) / many, z = long * u, d = d0 + (d1 - d0) * u; f.blade(look, [.012, .003 * (k % 2), z], [-d, -.008, z + out * u * d], long / many * .92, .5) } f.middle(() => f.sheet(light, [[[.014, .006, 0], [-d0 * .42, .01, 0]], [[.014, .006, long], [-d1 * .42, .01, long]]], .004)) }
  f.both(side => { f.on(upper[side]).bent(look, [[0, 0, 0], [0, 0, a]], [thick, thick * .9], { round: 5 }); row(f, a, deep * .82, deep * .95, .05); f.on(lower[side]).bent(look, [[0, 0, 0], [0, 0, b]], [thick * .9, thick * .65], { round: 5 }); row(f, b, deep * .95, deep * 1.12, .16) })
  return f
}
/** The spread feathers at the end of a wing. */
export const hand = (f: Smith, tip: Paint, c: number, deep: number, many: number) => { for (let k = 0; k < many; k++) { const u = k / (many - 1), way = .3 + u * 1.2, l = deep * (1.1 + u * .35) + c * .25 * u; f.blade(tip, [.004, .004 * (k % 2), c * u * .5], [-Math.cos(way) * l, -.01, c * u * .5 + Math.sin(way) * l], .034 + deep * .07, .55) } return f }
