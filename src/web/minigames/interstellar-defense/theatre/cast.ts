// Everybody who speaks in the story, and whoever is on duty beside them. They come from the same world as the soldiers: white ceramic
// and blue lamps, violet shells, ivory and gold, black steel, glowing stone; only that one can look them in the face here.
import { EMBER, FLESH, GEM, LAMP, METAL, paint, PLAIN, ROCK, TEAM, type Paint, type Vec } from '../art/forge'
import { suit } from '../art/figure'
import { ARM, CHEST, FOOT, HAND, HEAD, HIPS, LEG, OFF, PACK, PROP, SHIN } from '../art/moves'
import { DARK } from '../art/dark'
import { HUMAN } from '../art/human'
import { METEOR } from '../art/meteor'
import { MODELS } from '../art/models'
import { RADIANT } from '../art/radiant'
import { SWARM } from '../art/swarm'
import { plus, spun, times, turn } from '../art/pose'
import type { Voice } from '../story/types'
import type { RaceId } from '../types'
import { aimed, along, biped, blend, clamp, doing, drift, hash, lap, mix, MORE, PALM, skirt, smooth, TAU, type Build, type Doing, type Face } from './body'
import { EARTH, EYE, FACE, LEAF, LENS, PAGE, WOVEN } from './shade'
import { Body, type Tailor } from './tailor'

/** Something that burns or shines: where, in which colour, how far it reaches, and how large the flame is if there is one. */
export interface Glow { bone: number; at: Vec; color: number; reach: number; power: number; flame?: number; /** How far in front of its middle the flame is seen: the glass around it. */ push?: number; halo?: number; /** Something behind it throws its light ahead. */ ahead?: true }
/** Everything that can be put on the stage, living or not. Its own space has x ahead, y up and z to its right, and the ground at 0. */
export interface Figure {
  bones: number; rest: Body
  build(f: Tailor): void
  pose(d: Doing, out: Body): void
  /** Somebody who walks and speaks. */
  alive?: true
  face?: Face
  /** How high the eyes are, how much room it takes on the ground, how fast it goes, and how far one round of steps carries it. */
  eyes: number; r: number; speed?: number; stride?: number
  colors?: readonly [team: number, tone: number]
  glow?: Glow; steam?: { bone: number; at: Vec; size: number }
  /** What may stand on it: how high, and half its length and width. */
  top?: readonly [high: number, long: number, wide: number]
  /** How high one sits on it. */
  seat?: number
  /** Small enough to lie on a table; or it hangs on a wall, so high; or it hangs from above. */
  small?: true; wall?: number; hung?: number
  /** Only this part of it turns when somebody turns it: the head of a lamp. */
  swivel?: number
  /** Too small for a chair: sits on top of whatever others sit on. */
  perch?: true
  /** How far the head turns before the body has to help, and how far the face may be turned away from the viewer before nobody can read it. */
  neck?: number; away?: number
  /** Has two hands for a letter; the left hand is the free one; or carries things on the back: which bone, and where. */
  reads?: true; left?: true; back?: { bone: number; at: Vec }
}

/** Points on the bow that begins at the first spot, ends at the last and is drawn towards the two between them. */
const arc = (a: Vec, b: Vec, c: Vec, d: Vec, many: number): Vec[] => Array.from({ length: many }, (_, k) => { const t = k / (many - 1), u = 1 - t, at = (q: 0 | 1 | 2) => u * u * u * a[q] + 3 * u * u * t * b[q] + 3 * u * t * t * c[q] + t * t * t * d[q]; return [at(0), at(1), at(2)] })
const { cos, sin, abs, max, min, hypot, PI } = Math, pick = <T>(list: readonly T[], n: number) => list[Math.floor(hash(n) * list.length) % list.length]
const brass = paint(0xc19c5c, METAL, .66), iron = paint(0x596273, METAL, .5), dark = paint(0x2c3340, METAL, .45), leather = paint(0x6b4932, PLAIN, .3), sole = paint(0x231d1c, PLAIN, .2), ceramic = paint(0xe2e7ec, PLAIN, .55), warm = paint(0xffc070, LAMP, .8)

// ---- hands, boots and heads that several people share ---------------------------------------------------
/** A hand with a thumb and four fingers, slightly bent as if it held something. The palm looks to the other hand. */
function hand(f: Tailor, s: 0 | 1, look: Paint, size = 1, curl = 1) {
  const q = size
  f.on(PALM[s]).ball(look, [.002 * q, -.044 * q, -.002 * q], [.041 * q, .052 * q, .021 * q], { round: 10 })
  ;[[-.028, .053, .0098], [-.0098, .066, .0108], [.0098, .068, .011], [.0285, .058, .0104]].forEach(([x, long, r]) => f.bent(look, [[x * q, -.07 * q, 0], [x * q * 1.02, -(.076 + long * .5) * q, -.005 * q * curl], [x * q * .98, -(.076 + long * .86) * q, -.02 * q * curl], [x * q * .95, -(.074 + long) * q, -.036 * q * curl]], [r * q * 1.02, r * q, r * q * .96, r * q * .72], { round: 7 }))
  f.bent(look, [[.026 * q, -.02 * q, -.004 * q], [.052 * q, -.05 * q, -.013 * q], [.054 * q, -.082 * q, -.026 * q]], [.0135 * q, .013 * q, .0095 * q], { round: 7 })
}
/** Boots with a cuff, up to below the knee. */
function boots(f: Tailor, b: Build, look: Paint, high = .6, w = 1) {
  f.both(s => {
    f.on(SHIN[s]).turned(look, [0, -b.shin, 0], [[.05 * w, 0], [.053 * w, .05], [.06 * w, b.shin * high * .7], [.067 * w, b.shin * high], [.07 * w, b.shin * high + .012], [.058 * w, b.shin * high + .012], [.05 * w, b.shin * high - .03]], { round: 14 })
    const low = -b.ankle, form = (x: number, y: number, z: number): readonly [number, number, number] => { const t = max(0, x - .02) / .16; return [x, low + (y - low) * (1 - .34 * t * t), z * (1 - .2 * t * t) * (x < -.03 ? .92 : 1)] }
    f.on(FOOT[s]).shaped((x, y, z) => form(x, max(y, low + .012), z), () => f.ball(look, [.046 * w, low * .5, 0], [.122 * w, b.ankle * .66, .056 * w], { round: 18 })).shaped(form, () => f.turned(sole, [.046 * w, low, 0], [[0, 0], [.055 * w, 0], [.0575 * w, .008], [.0565 * w, .022], [0, .023]], { round: 26, wide: 1, turn: [0, 0, 0] }))
  })
}
/** A head seen as people see each other: broad at the temples, a small chin, a flat face to draw on. `spot` is its middle. */
function skull(f: Tailor, look: Paint, [cx, cy, cz]: Vec, [rx, ry, rz]: Vec, { chin = .26, flat = .1, round = 26 }: { chin?: number; flat?: number; round?: number } = {}) {
  f.shaped((x, y, z) => {
    const u = (x - cx) / rx, v = (y - cy) / ry, w = (z - cz) / rz, low = max(0, -v), t = low * low
    return [cx + rx * (u > 0 ? u * (1 - flat * u * u * (1 - abs(v) * .5)) + .06 * t : u * (1 - .3 * t)), cy + ry * v * (v < 0 ? 1.02 : 1), cz + rz * w * (1 - chin * t)]
  }, () => f.ball(look, [cx, cy, cz], [rx, ry, rz], { round }))
}
type Hair = 'short' | 'tousled' | 'bun' | 'long' | 'curls' | 'none'
type Hat = 'warden' | 'beanie' | 'band' | 'phones' | 'none'
interface Head { skin: number; hair: Hair; color: number; hat: Hat; hatColor: number; at: Vec; size?: number }
/** Skin, ears, nose, hair and hat. The face itself is drawn by the light, see `shade.ts`. */
function head(f: Tailor, { skin, hair, color, hat, hatColor, at: [cx, cy, cz], size: q = 1 }: Head) {
  const face = paint(skin, FACE, .28), ear = paint(skin, PLAIN, .25), locks = paint(color, PLAIN, .32, lighter(color, 1.35)), at = (x: number, y: number, z: number): Vec => [cx + x * q, cy + y * q, cz + z * q], size = (x: number, y: number, z: number): Vec => [x * q, y * q, z * q]
  f.on(HEAD).rod(ear, at(-.018, -.24, 0), .052 * q, .05 * q, .15 * q, { round: 14, open: true })
  skull(f, face, [cx, cy, cz], size(.128, .15, .122))
  f.ball(face, at(.124, -.036, 0), size(.021, .018, .0165), { round: 12 })
  f.both(() => f.ball(ear, at(-.012, -.018, .122), size(.02, .031, .012), { round: 10, turn: [.25, -.12, 0] }))
  if (hair !== 'none') {
    // The hair is a second, larger skull without a face. Without a hat it needs a parting, a fringe and some locks of its own.
    const bare = hat !== 'warden' && hat !== 'beanie', from = hair === 'long' ? .34 : .47, back = bare ? .5 : .74, spot = bare ? at(-.004, .01, 0) : at(-.012, .008, 0), wide = bare ? size(.137, .157, .133) : size(.134, .152, .131)
    f.shaped((x, y, z) => { const a = Math.atan2(z - cz, x - cx), v = (y - cy) / (.15 * q), low = max(0, -v); return [x + .005 * q * cos(a * 9 + v * 4), y + .004 * q * sin(a * 13), (z - cz) * (1 - .3 * low * low) + cz + .003 * q * sin(a * 11)] }, () => f.ball(locks, spot, wide, { round: 30, from, turn: [0, back, 0] }))
    f.both(() => f.bent(locks, [at(.052, .062, .112), at(.05, .015, .12), at(.044, hair === 'long' ? -.05 : -.025, .119)], [.017 * q, .014 * q, .005 * q], { round: 6, flat: .5 }))
    if (bare && hair !== 'curls') lock(f, locks, spot, wide, hair === 'tousled' ? 1 : .35, color)
    if (hair === 'bun') f.ball(locks, at(-.13, .085, 0), size(.058, .056, .058), { round: 14 }).hoop(paint(0xb9863c, WOVEN, .2), at(-.098, .068, 0), .036 * q, .011 * q, { round: 14, turn: [0, 1.0, 0] })
    if (hair === 'curls') for (let k = 0; k < 26; k++) { const a = k * 2.39996, y = 1 - (k + .5) / 26 * 1.25, r = Math.sqrt(max(0, 1 - y * y)), x = cos(a) * r; if (x > .55 && y < .5) continue; f.ball(locks, at(-.014 + x * .125, .03 + y * .14, sin(a) * r * .126), size(.043, .04, .043), { round: 9 }) }
  }
  const cloth = paint(hatColor, WOVEN, .15)
  if (hat === 'warden') {
    // A cap as harbour wardens have: a band, a wide crown that rises in front, a dark brim and a small brass lamp.
    const tilt: Vec = [0, .1, 0], band = paint(lighter(hatColor, .62), WOVEN, .15)
    f.at(at(-.006, .062, 0), tilt, () => {
      f.turned(band, [0, 0, 0], [[.12 * q, .0], [.1395 * q, .0], [.1415 * q, .045 * q]], { round: 30 }).hoop(brass, [0, .046 * q, 0], .1415 * q, .0036 * q, { round: 36 })
      f.shaped((x, y, z) => [x * 1.03, y + clamp((y - cy - .11 * q) / (.05 * q)) * (x - cx) * .24, z], () => f.turned(cloth, [0, 0, 0], [[.138 * q, .044 * q], [.152 * q, .07 * q], [.166 * q, .098 * q], [.163 * q, .11 * q], [.13 * q, .121 * q], [.06 * q, .125 * q], [0, .1255 * q]], { round: 30, crease: 1.2 }))
      f.shaped((x, y, z) => [x, y - .9 * z * z / q - max(0, x - .12 * q) * .42, z], () => f.ball(paint(0x1d2433, PLAIN, .72), [.098 * q, .003 * q, 0], [.105 * q, .0065 * q, .128 * q], { round: 26 }))
      f.at([.1435 * q, .036 * q, 0], [0, .06, 0], () => f.hoop(brass, [0, 0, 0], .017 * q, .0036 * q, { round: 16, turn: [0, PI / 2, 0] }).ball(paint(0xffcf8a, LAMP, .8), [.001 * q, 0, 0], [.004 * q, .0085 * q, .007 * q], { round: 8 }).bent(brass, [[0, .021 * q, 0], [.004 * q, .033 * q, 0]], .003 * q, { round: 5 }))
    })
  }
  if (hat === 'beanie') f.shaped((x, y, z) => { const a = Math.atan2(z - cz, x - cx); return [x * (1 + .012 * cos(a * 22)), y, z * (1 + .012 * cos(a * 22))] }, () => f.ball(cloth, at(-.014, .04, 0), size(.142, .146, .138), { round: 44, from: .53, turn: [0, .16, 0] }).turned(cloth, at(-.012, .035, 0), [[.143 * q, 0], [.152 * q, .012 * q], [.152 * q, .042 * q], [.142 * q, .054 * q]], { round: 44, turn: [0, .16, 0], crease: 2 })).ball(cloth, at(-.036, .194, 0), size(.03, .028, .03), { round: 10 })
  if (hat === 'band') f.hoop(cloth, at(-.006, .062, 0), .134 * q, .013 * q, { round: 30, tall: 1.7, turn: [0, .16, 0] }).bent(cloth, [at(-.136, .035, .008), at(-.165, -.01, .03), at(-.17, -.07, .038)], [.014 * q, .016 * q, .006 * q], { flat: .35 }).bent(cloth, [at(-.136, .035, -.008), at(-.172, .0, -.02), at(-.185, -.045, -.018)], [.014 * q, .015 * q, .006 * q], { flat: .35 })
  if (hat === 'phones') f.at(at(-.006, .0, 0), [0, .1, 0], () => f.hoop(iron, [0, 0, 0], .146 * q, .0085 * q, { round: 30, turn: [0, 0, PI / 2], from: .5, to: 1 }).both(() => f.rod(dark, [0, -.004 * q, .118 * q], .036 * q, .04 * q, .034 * q, { round: 16, turn: [0, 0, -PI / 2] }).hoop(paint(hatColor, PLAIN, .4), [0, -.004 * q, .15 * q], .03 * q, .005 * q, { round: 16, turn: [0, 0, PI / 2] })))
}
/** Locks that start at the crown and lie along the head. The wilder they are, the more they lift at their ends. */
function lock(f: Tailor, look: Paint, [cx, cy, cz]: Vec, [rx, ry, rz]: Vec, wild: number, seed: number) {
  const many = 15, tip = .42
  for (let k = 0; k < many; k++) {
    // Around the crown, which lies a little behind the highest point; in front they stop at the forehead.
    const a = (k + .4 * hash(k + seed)) / many * TAU, front = cos(a), long = (front > .3 ? .92 : 1.25) + .16 * hash(k + seed + 7) - .3, at = (u: number): Vec => {
      const b = .12 + long * u, bow = a + (hash(k + seed + 3) - .5) * .5 * u * (1 + wild), x0 = sin(b) * cos(bow), y0 = cos(b), z0 = sin(b) * sin(bow), x = x0 * cos(tip) - y0 * sin(tip), y = x0 * sin(tip) + y0 * cos(tip), s = 1.015 + .035 * sin(PI * min(1, u * 1.25)) + (.02 + .15 * wild * (.4 + .6 * hash(k + seed + 11))) * u * u * u
      return [cx + x * rx * s, cy + y * ry * s, cz + z0 * rz * s]
    }, n = at(.5)
    f.bent(look, [0, .25, .5, .75, .92, 1].map(at), [.012, .031, .036, .027, .013, .003].map(v => v * rx / .134), { round: 8, flat: .5, up: [n[0] - cx, n[1] - cy, n[2] - cz] })
  }
}
/** A colour, lighter or darker. */
export const lighter = (c: number, by: number) => (min(255, (c >> 16 & 255) * by) << 16) | (min(255, (c >> 8 & 255) * by) << 8) | min(255, (c & 255) * by) | 0
const HUMAN_FACE = (at: Vec, q = 1): Pick<Face, 'bone' | 'at' | 'eyes' | 'mouth' | 'brow' | 'blush'> => ({ bone: HEAD, at, eyes: [.0465 * q, -.004 * q, .0145 * q, .0225 * q], mouth: [-.0795 * q, .025 * q], brow: .0046 * q, blush: 1 })

/** A coat or a robe: a shell around the chest, and a skirt that hangs on the hips and both legs. Rows are radius and height. */
function skirted(f: Tailor, b: Build, look: Paint, rows: readonly (readonly [number, number])[], { first, wide = 1.12, folds = 9, deep = .035, soft = .9, round = 40, seed = 0, also }: { /** The bones of the cloth. */ first: number; wide?: number; folds?: number; deep?: number; soft?: number; round?: number; seed?: number; also?: () => void }) {
  const floor = rows.reduce((low, [, y]) => min(low, y), 0), hem = rows.findIndex(([, y]) => y === floor), outside = rows.slice(hem + 1), [top, low] = rows
  // The inner side bends at the same heights as the outer one. Cut in one straight piece it would come through as soon as a knee is bent.
  const inside = outside.filter(([, y]) => y < top[1] - .01 && y > low[1] + .02).reverse().map(([r, y]) => [min(r - .02, mix(top[0], low[0], (top[1] - y) / (top[1] - low[1]))), y] as const), all = [top, ...inside, ...rows.slice(1)]
  f.on(HIPS).drape(skirt(b.thigh, soft, first), () => f.shaped((x, y, z) => { const t = smooth((-y + .02) / (-floor)), a = Math.atan2(z, x), s = 1 + deep * t * (cos(a * folds + seed) * .7 + cos(a * (folds * 2 - 3) + 2 + seed) * .4); return [x * s, y, z * s] }, () => { f.turned(look, [0, 0, 0], all, { round, wide, crease: 1.1 }); also?.() }))
}

/** The middle line of a sleeve or a trouser leg, from the shoulder over the joint to so far below it. */
const limb = (upper: number, lower: number): Vec[] => [[0, .035, 0], [0, .002, 0], [0, -upper * .35, 0], [0, -upper * .7, 0], [0, -upper * .88, 0], [0, -upper, 0], [0, -upper * 1.12, 0], [0, -upper - lower * .45, 0], [0, -upper - lower * .82, 0], [0, -upper - lower, 0]]
// ---- Cen Deng, the gatekeeper -------------------------------------------------------------------------
const CEN: Build = { hip: .86, wide: .092, thigh: .42, shin: .37, ankle: .085, waist: .13, neck: [.012, .425, 0], shoulder: [-.012, .345, .178], arm: .265, fore: .245, stride: 1.2, lift: .12, right: 'lamp', apart: .055 }
const SCARF = MORE, SCARF_TIP = MORE + 1, KEYS = MORE + 2, LAP = MORE + 3
/** The hand lamp every gatekeeper has carried: brass, four bars, and a flame that does not go out in the wind. Its ring is at 0. */
export function handLamp(f: Tailor, bone: number, q = 1) {
  f.on(bone).hoop(brass, [0, -.004 * q, 0], .036 * q, .0052 * q, { round: 20, turn: [0, 0, PI / 2], tall: 1 })
  f.turned(brass, [0, 0, 0], [[.0, -.284 * q], [.068 * q, -.284 * q], [.07 * q, -.262 * q], [.056 * q, -.25 * q], [.05 * q, -.238 * q], [0, -.238 * q]], { round: 20 }).turned(brass, [0, 0, 0], [[.062 * q, -.1 * q], [.062 * q, -.09 * q], [.05 * q, -.074 * q], [.03 * q, -.056 * q], [.018 * q, -.05 * q], [.014 * q, -.036 * q], [0, -.036 * q]], { round: 20 })
  for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4; f.rod(brass, [cos(a) * .054 * q, -.25 * q, sin(a) * .054 * q], .0042 * q, .0042 * q, .154 * q, { round: 6 }) }
  f.hoop(brass, [0, -.172 * q, 0], .055 * q, .003 * q, { round: 20 }).ball(paint(0xffbe66, LAMP, .8), [0, -.186 * q, 0], [.017 * q, .032 * q, .017 * q], { round: 12 }).ball(paint(0xffa44a, GEM, .9), [0, -.178 * q, 0], [.044 * q, .06 * q, .044 * q], { round: 16 })
}
const LAMP_GLOW: Omit<Glow, 'bone'> = { at: [0, -.18, 0], color: 0xffb260, reach: 7.5, power: 1.6, flame: .055, halo: .42 }
function cendeng(): Figure {
  const coat = paint(0x3b4e78, WOVEN, .2), lining = paint(0x27324b, WOVEN, .15), ochre = paint(0xb8873a, WOVEN, .15, 0xcda052), glove = paint(0x7a5538, PLAIN, .34), boot = paint(0x4a362b, PLAIN, .45), b = CEN, at: Vec = [.018, .148, 0], blue = paint(0x8fd2ff, LAMP, .8)
  const { rest, pose } = biped(b, LAP + 4, (out, d) => {
    lap(out, LAP, smooth(d.sit), .84)
    const go = d.walk * (1 - d.sit), flap = drift(d.now * .9, d.seed) * .05 + go * .28 + abs(sin(d.gait * TAU)) * .1 * go
    out.hang(SCARF, CHEST, [.152, .352, -.05], turn(.12, -.02 + flap * .4, .06)); out.hang(SCARF_TIP, SCARF, [0, -.15, 0], turn(0, flap, drift(d.now * .7, 5) * .06))
    out.hang(KEYS, HIPS, [.06, .035, -.19], turn(0, sin(d.gait * TAU * 2) * .22 * go, 0))
  })
  lap(rest, LAP, 0)
  return {
    bones: LAP + 4, rest, pose, alive: true, reads: true, left: true, eyes: 1.57, r: .3, speed: 1.15, stride: b.stride, colors: [0x5d8bbd, 0x9fd4ff], face: { ...HUMAN_FACE(at), ink: [0x2c211c, 0x241a16, 0x43332b, 0xc56a50] }, glow: { bone: PROP, ...LAMP_GLOW },
    build(f) {
      boots(f, b, boot, .62); f.both(s => f.on(LEG[s]).bent(lining, [[0, -b.thigh * .5, 0], [0, -b.thigh * .85, 0]], [.036, .046], { round: 12 }).on(SHIN[s]).bent(lining, [[0, -.03, 0], [0, -b.shin * .3, 0], [0, -b.shin * .5, 0]], [.034, .054, .058], { round: 12 })) // No more of the trousers than the coat can hide on a chair.
      // The coat: open in front below the belt, with a broad edge.
      const cut = [[.12, -.12], [.222, -.548], [.236, -.556], [.242, -.545], [.226, -.42], [.204, -.28], [.18, -.13], [.156, .0], [.142, .1], [.14, .13]] as const
      skirted(f, b, coat, cut, { first: LAP, wide: 1.14, folds: 7, deep: .045, round: 48, also: () => f.bent(lining, [...cut.slice(3)].reverse().map(([r, y]): Vec => [r + .002, y, -.02]), [.01, .013, .015, .016, .017, .017, .015], { round: 7, flat: .42 }) })
      f.shaped((x, y, z) => [x * (x > 0 ? .86 : .8), y, z], () => f.on(CHEST).turned(coat, [0, 0, 0], [[.138, -.04], [.147, .05], [.163, .16], [.172, .26], [.166, .33], [.136, .385], [.086, .425], [.06, .435]], { round: 32, wide: 1.14, crease: 1.4 }))
      f.on(HIPS).shaped((x, y, z) => [x * .98, y, z], () => f.turned(leather, [0, .092, 0], [[.14, 0], [.1525, .004], [.1525, .042], [.14, .046]], { round: 32, wide: 1.14 })).block(brass, [.153, .115, -.012], [.012, .05, .058], { edge: .3 }).block(leather, [.16, .115, -.012], [.008, .026, .03], { edge: .3 }).block(leather, [.085, .075, .16], [.07, .075, .04], { edge: .3, turn: [-.6, 0, 0] })
      // Two rows of buttons, a collar that stands up, and a small bright strip that shows the way in the dark.
      f.on(CHEST); for (const [y, x] of [[.08, .13], [.17, .1405], [.26, .147]]) f.both(() => f.ball(brass, [x * .97, y, .044], [.009, .0125, .0125], { round: 10 }))
      f.shaped((x, y, z) => { const a = Math.atan2(z, x), open = smooth(1 - abs(a) / .62); return [x + .012 * open, y - .05 * open, z * (1 + .22 * open)] }, () => f.turned(coat, [.004, .375, 0], [[.082, .0], [.102, .02], [.118, .068], [.113, .072], [.095, .03]], { round: 28, wide: 1.08 }))
      f.hoop(ochre, [.012, .412, 0], .084, .032, { round: 26, tall: .9, turn: [0, -.12, .05] }).hoop(ochre, [.018, .438, 0], .076, .028, { round: 26, tall: .9, turn: [.4, -.18, -.1] }).ball(ochre, [.108, .378, -.046], [.032, .036, .036], { round: 12 })
      f.on(SCARF).drape((_x, y) => y > -.09 ? null : [SCARF_TIP, smooth((-.09 - y) / .11)], () => { f.bent(ochre, [[.004, .02, 0], [.006, -.05, .002], [.002, -.12, -.002], [.006, -.2, .002], [.004, -.265, 0]], [.028, .034, .038, .041, .043], { round: 14, flat: .26 }); for (let k = 0; k < 7; k++) f.rod(ochre, [.004, -.31, -.036 + k * .012], .0032, .0045, .046, { round: 5 }) })
      f.both(s => {
        f.on(ARM[s]).drape(along(b.arm, HAND[s]), () => f.bent(coat, limb(b.arm, b.fore * .93), [.05, .074, .07, .064, .062, .061, .0605, .06, .062, .068], { round: 16 }))
        f.on(HAND[s]).turned(lining, [0, -b.fore * .95, 0], [[.052, -.006], [.0735, -.004], [.0735, .056], [.066, .06]], { round: 18 }).hoop(brass, [0, -b.fore * .95 + .052, 0], .074, .003, { round: 20 }); hand(f, s, glove, 1.06)
      })
      // On one shoulder the plate of the guard, whose white paint wore off long ago.
      f.on(ARM[0]).shaped((x, y, z) => [x, y, z + .01], () => f.ball(paint(0x7f8da2, PLAIN, .45), [0, .012, -.008], [.092, .098, .094], { round: 18, from: .46, turn: [0, 0, .32] })).hoop(paint(0xb99a5e, METAL, .5), [0, -.002, .012], .091, .006, { round: 22, turn: [0, 0, .32] }).block(blue, [0, .096, .046], [.052, .007, .012], { edge: .3, turn: [0, 0, .5] })
      f.on(KEYS).hoop(iron, [0, -.022, 0], .02, .003, { round: 14, turn: [0, 0, PI / 2] }); for (const k of [-1, 0, 1]) f.at([.001 * k, -.04, 0], [0, k * .3, k * .14], () => f.rod(iron, [0, -.062, 0], .0035, .0035, .06, { round: 6 }).block(iron, [.008, -.056, 0], [.014, .012, .003], { edge: .2 }).hoop(iron, [0, 0, 0], .008, .003, { round: 10, turn: [0, 0, PI / 2] }))
      head(f, { skin: 0xd3a784, hair: 'short', color: 0x4d4540, hat: 'warden', hatColor: 0x3b4e78, at }); handLamp(f, PROP)
    } }
}

// ---- people on duty and the recruit ------------------------------------------------------------------------
const FOLK: Build = { hip: .84, wide: .092, thigh: .41, shin: .36, ankle: .085, waist: .13, neck: [.012, .42, 0], shoulder: [-.012, .345, .182], arm: .262, fore: .24, stride: 1.25, lift: .12, apart: .02 }
const SKINS = [0xd9ab88, 0xb98560, 0x8f6245, 0xe2b99a, 0xc99a76], HAIRS = [0x3a2f2a, 0x5b4031, 0x2a2528, 0x7a5a3c, 0x55504e], WORK = [0x857659, 0x5d6d7d, 0x7b5f55, 0x636a58, 0x6b6470]
function folk(seed: number): Figure {
  const b = FOLK, at: Vec = [.018, .146, 0], color = pick(WORK, seed), over = paint(color, WOVEN, .15), shirt = paint(pick([0xb9b2a2, 0x8c97a6, 0xa68f78], seed + 5), WOVEN, .12), skin = pick(SKINS, seed + 1), apron = hash(seed + 9) > .72
  const { rest, pose } = biped(b)
  return {
    bones: MORE, rest, pose, alive: true, reads: true, eyes: 1.54, r: .3, speed: 1.2, stride: b.stride, colors: [0x5d8bbd, 0x9fd4ff], face: { ...HUMAN_FACE(at), ink: [0x2c211c, 0x241a16, lighter(pick(HAIRS, seed + 2), .8), 0xc56a50] },
    build(f) {
      boots(f, b, paint(0x4b3a30, PLAIN, .4), .42, 1.04)
      f.both(s => {
        f.on(LEG[s]).drape(along(b.thigh, SHIN[s]), () => f.bent(over, limb(b.thigh, b.shin * .62), [.07, .094, .088, .077, .073, .071, .07, .07, .076, .068], { round: 16 }))
        f.on(SHIN[s]).shaped((x, y, z) => [x - 6 * z * z, y, z], () => f.block(paint(lighter(color, .78), WOVEN, .15), [.066, .0, 0], [.024, .1, .09], { edge: .4 }))
        f.on(ARM[s]).drape(along(b.arm, HAND[s]), () => f.bent(shirt, limb(b.arm, b.fore * .5), [.046, .068, .064, .058, .056, .055, .055, .055, .057, .061], { round: 14 }))
        f.on(HAND[s]).bent(paint(skin, PLAIN, .25), [[0, -b.fore * .42, 0], [0, -b.fore * .8, 0], [0, -b.fore, 0]], [.044, .036, .031], { round: 12 }).hoop(shirt, [0, -b.fore * .5, 0], .052, .012, { round: 16, tall: 1.4 }); hand(f, s, hash(seed + 7) > .5 ? leather : paint(skin, PLAIN, .25))
      })
      f.on(HIPS).turned(over, [0, 0, 0], [[.05, -.1], [.13, -.07], [.158, .0], [.152, .08], [.148, .14]], { round: 26, wide: 1.14 }).turned(leather, [0, .095, 0], [[.148, 0], [.158, .003], [.158, .036], [.148, .04]], { round: 28, wide: 1.13 }).block(brass, [.158, .114, 0], [.01, .036, .044], { edge: .3 }).block(leather, [.03, .05, .185], [.1, .1, .05], { edge: .3 }).rod(iron, [.03, .06, .19], .008, .008, .12, { round: 8, turn: [0, .16, 0] }).block(iron, [.012, .185, .19], [.03, .035, .012], { edge: .25 })
      f.on(CHEST).shaped((x, y, z) => [x * (x > 0 ? .86 : .8), y, z], () => f.turned(shirt, [0, 0, 0], [[.146, -.04], [.156, .05], [.172, .16], [.18, .26], [.172, .325], [.138, .38], [.08, .42], [.055, .43]], { round: 30, wide: 1.13, crease: 1.4 })).turned(shirt, [.008, .392, 0], [[.07, 0], [.084, .012], [.08, .05], [.068, .046]], { round: 22 })
      // The bib of the overalls with its straps, and something in the pocket.
      f.shaped((x, y, z) => [x - z * z * 1.9, y, z], () => f.block(over, [.142, .115, 0], [.022, .25, .215], { edge: .4, taper: [1, .84] }).block(paint(lighter(color, .84), WOVEN, .15), [.156, .13, 0], [.012, .09, .1], { edge: .4 }))
      f.both(() => f.bent(over, [[.142, .225, .088], [.14, .3, .1], [.08, .375, .102], [-.01, .395, .1], [-.1, .34, .086], [-.14, .18, .06], [-.13, .02, .04]], .016, { round: 6, flat: .5 }).ball(brass, [.152, .228, .086], [.007, .011, .011], { round: 8 }))
      f.rod(paint(0xd9cfae, PLAIN, .3), [.163, .15, .02], .005, .005, .07, { round: 6, turn: [0, 0, .1] })
      if (apron) f.drape(() => null, () => f.on(HIPS).block(paint(0x7d8078, WOVEN, .15), [.17, -.12, 0], [.014, .36, .26], { edge: .4, taper: [1, .9] }))
      head(f, { skin, hair: pick(['short', 'bun', 'curls', 'tousled'], seed + 3), color: pick(HAIRS, seed + 2), hat: pick(['beanie', 'phones', 'band', 'none'], seed + 4), hatColor: pick([0x7c4a3a, 0x4d6272, 0xa5823f, 0x6b5a72], seed + 6), at })
    } }
}
function recruit(): Figure {
  const b: Build = { ...FOLK, hip: .85, shoulder: [-.012, .35, .195] }, at: Vec = [.02, .15, 0], under = paint(0x2f394b, PLAIN, .25), glass = paint(0x8fd2ff, LAMP, .8)
  const { rest, pose } = biped(b)
  return {
    bones: MORE, rest, pose, alive: true, reads: true, eyes: 1.56, r: .32, speed: 1.3, stride: b.stride, colors: [0x5d8bbd, 0x9fd4ff], face: { ...HUMAN_FACE(at, 1.02), eyes: [.047, -.002, .0165, .0255], ink: [0x33241c, 0x261a15, 0x5b3b28, 0xd0705a] },
    build(f) {
      suit(f, { carry: 'fists', hip: b.hip, wide: b.wide, thigh: b.thigh, shin: b.shin, ankle: b.ankle, waist: b.waist, shoulder: b.shoulder, neck: b.neck, arm: b.arm, fore: b.fore }, { plate: ceramic, under, trim: paint(0xaab4c2, PLAIN, .45), lamp: glass }, { w: .84, chest: .98, boot: 1, pad: .92 })
      f.both(s => hand(f, s, under, 1.04))
      // The collar is too wide and the pack too large: both were made for somebody else.
      f.on(CHEST).turned(ceramic, [.0, .395, 0], [[.07, 0], [.118, .012], [.132, .062], [.122, .066], [.09, .02]], { round: 24, wide: 1.06 }).hoop(team, [0, .456, 0], .127, .0055, { round: 28 })
      f.on(PACK).block(paint(0x5f6b7c, PLAIN, .3), [-.1, .0, 0], [.2, .44, .36], { edge: .22 }).block(paint(0x4a5566, PLAIN, .3), [-.21, -.06, 0], [.06, .22, .26], { edge: .3 }).rod(paint(0xb8a98a, WOVEN, .1), [-.1, .265, -.2], .06, .06, .4, { round: 14, turn: [0, 0, PI / 2] }).both(() => f.hoop(leather, [-.1, .265, .12], .061, .008, { round: 14, turn: [0, 0, PI / 2] })).rod(iron, [-.13, .2, .17], .006, .004, .36, { round: 6 }).ball(glass, [-.13, .565, .17], [.012, .012, .012], { round: 8 })
      head(f, { skin: 0xdcae8b, hair: 'tousled', color: 0x7a5238, hat: 'none', hatColor: 0, at, size: 1.02 })
    } }
}
const team = paint(0xffffff, TEAM, .5)

// ---- Xianzhao, who collects an old debt ---------------------------------------------------------------------
const XIAN: Build = { hip: 1.1, wide: .075, thigh: .54, shin: .47, ankle: .08, waist: .17, neck: [.012, .475, 0], shoulder: [-.012, .395, .165], arm: .34, fore: .3, stride: 1.3, lift: .08, left: 'paper', apart: .05, lively: .85 }
const RING = MORE, TAGS = MORE + 1, SASH = MORE + 2
function radiantFace(at: Vec, q = 1): Face { return { bone: HEAD, at, eyes: [.043 * q, .006 * q, .0225 * q, .0185 * q], mouth: [-.086 * q, .022 * q], brow: .0038 * q, blush: .5, iris: true, ink: [0xc9902e, 0x4a3414, 0x7a5c2c, 0xc48aa0], heavy: .14 } }
/** The folded paper: older than whoever wrote it, sealed once and opened many times. */
export function oldPaper(f: Tailor, bone: number, q = 1) {
  const sheet = paint(0xe8dcbc, PAGE, .15), other = paint(0xd9c9a2, PAGE, .15)
  f.on(bone).at([0, 0, 0], [0, 0, 0], () => f.block(sheet, [.0, .034 * q, 0], [.004 * q, .078 * q, .16 * q], { edge: .3, turn: [0, .1, 0] }).block(other, [.0, -.034 * q, 0], [.004 * q, .076 * q, .16 * q], { edge: .3, turn: [0, -.12, 0] }).rod(paint(0xa8553f, PLAIN, .5), [.004 * q, -.045 * q, .05 * q], .013 * q, .012 * q, .005 * q, { round: 12, turn: [0, -PI / 2, 0] }))
  for (let k = 0; k < 4; k++) f.block(paint(0x5c5268, PLAIN, .1), [.0035 * q - .0012 * k * q, (.058 - k * .014) * q, -.004 * q], [.0016 * q, .0036 * q, (.12 - .03 * hash(k)) * q], { edge: .1, turn: [0, .1, 0] })
}
function xianzhao(): Figure {
  const ivory = paint(0xdccfb2, WOVEN, .25), white = paint(0xe6dfd0, WOVEN, .25), gold = paint(0xd6ab5c, METAL, .74), skin = paint(0xcfc4ea, FACE, .35), light = paint(0xffe3a0, LAMP, .8), b = XIAN, at: Vec = [.022, .185, 0], violet = paint(0x8d7fb4, WOVEN, .2)
  const { rest, pose } = biped(b, LAP + 4, (out, d) => {
    lap(out, LAP, smooth(d.sit))
    const go = d.walk, m = d.mood
    out.hang(RING, CHEST, [-.16, .66 + sin(d.now * .8) * .012 + m[5] * .03 - m[2] * .02, 0], turn(0, .1 + sin(d.now * .5) * .03, d.now * .05 + sin(d.now * .3) * .1)); out.live[RING] = .75 + .2 * sin(d.now * .9) + .35 * m[5] + .15 * d.talk
    out.hang(TAGS, HIPS, [.075, .1, .155], turn(0, sin(d.gait * TAU * 2) * .14 * go + sin(d.now * 1.1) * .02, 0)); out.hang(SASH, HIPS, [.128, .11, 0], turn(0, .03 + go * .12 + sin(d.now * .7) * .015 + .75 * smooth(d.sit), 0))
  })
  lap(rest, LAP, 0)
  return {
    bones: LAP + 4, rest, pose, alive: true, eyes: 2.0, r: .32, speed: 1.0, stride: b.stride, colors: [0xd9b25c, 0xffe6a8], face: { ...radiantFace(at), ink: [0xd49a34, 0x4a3414, 0x6a5470, 0xc48aa0] },
    build(f) {
      f.both(s => { f.on(FOOT[s]).ball(gold, [.04, -b.ankle * .5, 0], [.105, .034, .038], { round: 12 }).block(gold, [.04, -b.ankle + .008, 0], [.2, .016, .07], { edge: .4 }) })
      // An inner robe down to the ground, and over it a mantle that is open in front.
      const split = (corners: readonly Vec[]) => corners.every(([x]) => x > 0) && corners.some(([, , z]) => z > 0) && corners.some(([, , z]) => z < 0)
      skirted(f, b, white, [[.12, -.3], [.232, -1.055], [.242, -1.06], [.246, -1.04], [.22, -.8], [.184, -.5], [.154, -.22], [.13, .0], [.114, .13], [.112, .17]], { first: LAP, wide: 1.06, folds: 9, deep: .05, soft: .82, round: 48 })
      f.drape(skirt(b.thigh, .82, LAP), () => f.shaped((x, y, z) => { const a = Math.atan2(z, x), s = 1 + .05 * (cos(a * 9) * .7 + cos(a * 15 + 2) * .4); return [x * s, y, z * s] }, () => f.turned(gold, [0, 0, 0], [[.24, -1.022], [.2485, -1.022], [.2455, -.99], [.237, -.99]], { round: 48, wide: 1.06 })))
      const gap = (y: number) => .22 + .3 * smooth((.17 - y) / 1.05), cut = [[.152, -.4], [.262, -.93], [.274, -.935], [.277, -.915], [.252, -.7], [.222, -.45], [.186, -.2], [.156, .0], [.142, .08], [.122, .15], [.1, .17]] as const, fold = (a: number, y: number) => 1 + .05 * smooth(-y / .9) * (cos(a * 9) * .7 + cos(a * 15 + 2) * .4)
      f.drape(skirt(b.thigh, .82, LAP), () => {
        f.open(split, () => f.shaped((x, y, z) => { const a = Math.atan2(z, x), g = gap(y), w = Math.sign(a || 1) * (g + abs(a) / PI * (PI - g)), r = Math.hypot(x, z / 1.07) * fold(w, y); return [cos(w) * r, y, sin(w) * r * 1.07] }, () => f.turned(ivory, [0, 0, 0], cut, { round: 44, wide: 1.07, crease: 1.1 })))
        for (const s of [1, -1]) f.bent(gold, cut.slice(3).map(([r, y]): Vec => { const w = gap(y), q = r * fold(w * s, y); return [cos(w) * q, y, sin(w) * q * 1.07 * s] }), .0075, { round: 6 })
      })
      f.on(HIPS).turned(violet, [0, .072, 0], [[.13, -.004], [.1535, 0], [.156, .012], [.1475, .098], [.142, .106], [.1, .106]], { round: 40, wide: 1.09, crease: .9 }).turned(gold, [0, .115, 0], [[.14, 0], [.1565, .002], [.1555, .018], [.14, .02]], { round: 40, wide: 1.09 }).gem(paint(0xffdf98, GEM, .9), [.157, .104, 0], .02, .044, { sides: 6, tip: .5, foot: .5, wide: 1 })
      f.on(SASH).block(violet, [.034, -.2, 0], [.014, .42, .07], { edge: .4, taper: [1, .8] }).block(gold, [.034, -.415, 0], [.017, .02, .074], { edge: .3 })
      f.on(CHEST).shaped((x, y, z) => [x * (x > 0 ? .82 : .8), y, z], () => f.turned(white, [0, 0, 0], [[.113, -.05], [.12, .06], [.142, .2], [.152, .31], [.142, .375], [.105, .425], [.062, .46], [.045, .475]], { round: 30, wide: 1.14, crease: 1.4 }))
      const rows = [[.131, -.03], [.137, .06], [.158, .2], [.168, .31], [.16, .382], [.122, .432], [.094, .445]] as const, at_ = (a: number, y: number, over = .006): Vec => { let k = 1; while (k < rows.length - 1 && rows[k][1] < y) k++; const [r0, y0] = rows[k - 1], [r1, y1] = rows[k], r = mix(r0, r1, clamp((y - y0) / (y1 - y0))) + over; return [cos(a) * r * (cos(a) > 0 ? .84 : .82), y, sin(a) * r * 1.14] }, lapel = (y: number) => .24 + .16 * smooth(y / .4)
      f.open(split, () => f.shaped((x, y, z) => { const a = Math.atan2(z, x), g = lapel(y), w = Math.sign(a || 1) * (g + abs(a) / PI * (PI - g)), r = Math.hypot(x, z / 1.14); return [cos(w) * r * (cos(w) > 0 ? .84 : .82), y, sin(w) * r * 1.14] }, () => f.turned(ivory, [0, 0, 0], rows, { round: 34, wide: 1.14, crease: 1.4 })))
      for (const s of [1, -1]) f.bent(gold, [-.03, .06, .14, .22, .31, .38, .43].map(y => at_(lapel(y) * s, y, .001)), .0065, { round: 6 })
      // The collar stands up behind the head like an opened book, and its edges are gold.
      f.shaped((x, y, z) => { const a = Math.atan2(z, x), open = 1.0, wrapped = Math.sign(a || 1) * (open + abs(a) / PI * (PI - open)), r = Math.hypot(x, z), t = (y - .4) / .2; return [cos(wrapped) * r - .012 * t, y - .07 * t * smooth((cos(wrapped) + .35) / .9), sin(wrapped) * r * (1 + .12 * t)] }, () => f.turned(ivory, [0, .4, 0], [[.07, .0], [.098, .02], [.125, .13], [.15, .2], [.145, .204], [.118, .132], [.088, .03]], { round: 36 }).turned(gold, [0, .4, 0], [[.146, .198], [.152, .196], [.154, .208], [.146, .21]], { round: 36 }))
      f.both(s => {
        f.on(ARM[s]).drape(along(b.arm, HAND[s]), () => f.shaped((x, y, z) => { const t = smooth((-y - b.arm) / b.fore); return [x - .045 * t * t, y - t * t * (.036 - .24 * x), z] }, () => f.turned(ivory, [0, 0, 0], [[.03, -b.arm - b.fore * .7], [.092, -b.arm - b.fore * .985], [.1, -b.arm - b.fore], [.101, -b.arm - b.fore * .97], [.082, -b.arm - b.fore * .7], [.066, -b.arm - b.fore * .4], [.058, -b.arm - b.fore * .15], [.055, -b.arm], [.053, -b.arm * .8], [.056, -b.arm * .4], [.06, 0], [.045, .03], [0, .04]], { round: 22, crease: 1.1 }).turned(gold, [0, -b.arm, 0], [[.099, -b.fore * 1.0], [.104, -b.fore * .985], [.102, -b.fore * .93], [.097, -b.fore * .93]], { round: 22 }))).ball(gold, [0, .02, -.004], [.066, .05, .068], { round: 16, from: .56, turn: [0, 0, .3] })
        f.on(HAND[s]).bent(white, [[0, -b.fore * .5, 0], [0, -b.fore, 0]], [.03, .026], { round: 10 }).hoop(gold, [0, -b.fore * .97, 0], .028, .006, { round: 14 }); hand(f, s, paint(0xcfc4ea, PLAIN, .35), .98, .7)
      })
      // Three tokens for three debts that have been paid, and a bag for the ones that have not.
      f.on(TAGS); for (let k = 0; k < 3; k++) f.at([0, 0, .012 * k], [0, k * .12 - .12, .06 * k], () => f.rod(gold, [0, -.13 - k * .02, 0], .0018, .0018, .13 + k * .02, { round: 5 }).rod(gold, [0, -.155 - k * .02, -.002], .017, .017, .005, { round: 14, turn: [0, 0, PI / 2] }))
      f.on(HIPS).block(paint(0xa8855a, PLAIN, .35), [-.02, -.04, -.21], [.17, .15, .055], { edge: .3, taper: [.94, .9] }).block(paint(0x8d6c45, PLAIN, .35), [-.02, .0, -.226], [.175, .08, .05], { edge: .35 }).block(gold, [.0, -.035, -.254], [.03, .024, .008], { edge: .3 }).on(CHEST)
      f.bent(paint(0x8d6c45, PLAIN, .35), [[-1.75, -.03], [-1.3, .05], [-.85, .13], [-.4, .2], [.05, .27], [.5, .33], [.95, .375], [1.35, .4], [1.9, .39], [2.5, .32], [3.0, .22], [3.6, .1], [4.2, .0]].map(([a, y]) => at_(a, y)), .011, { round: 6, flat: .5 })
      // A long quiet face under a cap of white and gold.
      f.on(HEAD).rod(paint(0xcfc4ea, PLAIN, .35), [-.004, -.05, 0], .037, .036, .13, { round: 14, open: true }); skull(f, skin, at, [.104, .152, .098], { chin: .34, flat: .12 }); f.shaped((x, y, z) => [x - .15 * max(0, y - .165), y, z], () => f.ball(skin, [.117, .165, 0], [.013, .034, .011], { round: 12 }))
      f.both(() => f.shaped((x, y, z) => [x - 1.3 * max(0, y - .2) ** 1.2, y, z], () => f.ball(paint(0xcfc4ea, PLAIN, .35), [-.006, .2, .099], [.017, .052, .01], { round: 10 })))
      f.ball(white, [-.018, .205, 0], [.112, .152, .108], { round: 26, from: .5, turn: [0, .52, 0] }); f.shaped((x, y, z) => [x - .6 * max(0, y - .3), y, z * (1 - .8 * max(0, y - .28))], () => f.ball(white, [-.05, .31, 0], [.075, .115, .07], { round: 20, from: .3 }))
      f.hoop(gold, [-.004, .247, 0], .108, .0075, { round: 34, turn: [0, .26, 0], tall: 1.5 }).gem(light, [.105, .262, 0], .012, .044, { sides: 6, tip: .5, foot: .5 }).both(() => f.bent(gold, [[.07, .262, .083], [.0, .33, .09], [-.09, .4, .062]], [.006, .005, .002], { round: 6 }))
      // A glass for small print, on a chain.
      f.hoop(gold, [.112, .188, .044], .027, .0028, { round: 22, turn: [.2, PI / 2, 0] }).bent(gold, [[.108, .162, .054], [.085, .11, .088], [.03, .03, .085]], .0016, { round: 4 })
      // Whoever has had a halo for so long does not notice any more that a piece of it is missing. Two crumbs of it still hang in the gap, which reaches from .16 to .41 of the way round.
      f.on(RING).at([0, 0, 0], [0, PI / 2, 0], () => f.hoop(light, [0, 0, 0], .27, .0085, { round: 60, from: .1, to: .83 }).hoop(gold, [0, .004, 0], .285, .0055, { round: 60, from: .115, to: .815 })); for (const [a, long, r] of [[.222, .009, .278], [.327, .0055, .262]]) f.bent(light, [-1, 0, 1].map((k): Vec => [0, sin((a + k * long) * TAU) * r, cos((a + k * long) * TAU) * r]), .0082, { round: 8 })
      oldPaper(f, OFF)
    } }
}

// ---- Zero-Seven, who inspects ---------------------------------------------------------------------------
const SEVEN: Build = { hip: .88, wide: .135, thigh: .4, shin: .42, ankle: .1, waist: .1, neck: [.03, .47, 0], shoulder: [0, .34, .235], arm: .3, fore: .27, stride: 1.05, lift: .13, knee: -1, right: 'tool', left: 'board', apart: .03, lively: .5 }
const LID_UP = MORE, LID_LOW = MORE + 1, MAST = MORE + 2, SPIN = MORE + 3, VOICE = MORE + 4
function machine(number: boolean, seed: number): Figure {
  const hull = paint(0x5a6273, PLAIN, .5, 0x6d7688), black = paint(0x262b35, PLAIN, .55), edge = paint(0x9aa3b8, METAL, .6), mark = paint(number ? 0xb58d4e : pick([0x7b8d6a, 0xa3684a, 0x5f7f98], seed), PLAIN, .45), violet = paint(0xb7a0ec, LAMP, .8), rope = paint(0x15171d, PLAIN, .4), b: Build = number ? SEVEN : { ...SEVEN, left: undefined }, at: Vec = [.06, .13, 0]
  const { rest, pose } = biped(b, MORE + 9, (out, d) => {
    const [, warm, worried, amused, grave, glad] = d.mood, shut = smooth(d.blink)
    // Two shutters above and below the lens do what brows and lids do elsewhere.
    out.hang(LID_UP, HEAD, [.12, .142, 0], turn(0, .62 + .2 * worried + .14 * glad - .42 * grave - .22 * amused - .06 * warm - shut * .85 + d.start * .3, worried * .1 - amused * .2)); out.hang(LID_LOW, HEAD, [.12, .118, 0], turn(0, -.62 + .52 * glad + .3 * warm + .22 * amused + .12 * grave + shut * .6, amused * -.1))
    out.hang(MAST, HEAD, [-.07, .26, -.09], turn(0, .12 + sin(d.now * 1.7) * .03 + sin(d.gait * TAU * 2) * .12 * d.walk - .3 * worried + .1 * glad, .05 + .12 * worried)); out.live[MAST] = .35 + .65 * (Math.floor(d.now * 1.1 + seed) % 2)
    out.hang(SPIN, PALM[0], [0, -.045, 0], turn(d.work * d.worked * 14 + d.wave * sin(d.waved * 6) * 1.2, 0, 0))
    for (let k = 0; k < 5; k++) { const loud = d.talk * d.mouth * (.55 + .45 * sin(d.said * 21 + k * 2.1)); out.hang(VOICE + k, CHEST, [.192, .22, (k - 2) * .032], turn(0, 0, 0)); out.size(VOICE + k, 1, .28 + 1.1 * max(0, loud), 1); out.live[VOICE + k] = .3 + .9 * max(0, loud) }
    out.live[PROP] = 0
  })
  return {
    bones: MORE + 9, rest, pose, alive: true, eyes: 1.6, r: .36, speed: .95, stride: b.stride, colors: [0x767b90, 0xb9a6ea], face: { bone: HEAD, at, eyes: [0, 0, .01, .01], lens: [.098, 0, 0, .088], glow: 1, ink: [0xb8a2ee, 0x14161d, 0x3b4150, 0] },
    build(f) {
      f.both(s => {
        f.on(LEG[s]).ball(edge, [0, 0, 0], [.055, .055, .05], { round: 14 }).block(hull, [0, -b.thigh * .5, .012], [.09, b.thigh * .74, .075], { edge: .28, taper: [1.35, 1.1] }).block(mark, [.052, -b.thigh * .36, .012], [.012, .1, .05], { edge: .3 }).rod(edge, [-.05, -b.thigh * .92, 0], .012, .012, b.thigh * .6, { round: 8 })
        f.on(SHIN[s]).ball(edge, [0, 0, 0], [.045, .045, .06], { round: 14 }).block(black, [0, -b.shin * .5, 0], [.058, b.shin * .82, .05], { edge: .3, taper: [1.5, 1.2] }).rod(edge, [.038, -b.shin * .86, 0], .009, .009, b.shin * .56, { round: 8 })
        f.on(FOOT[s]).ball(edge, [0, -.004, 0], [.038, .036, .046], { round: 12 }).block(hull, [.045, -b.ankle * .56, 0], [.22, b.ankle * .6, .13], { edge: .3, taper: [.62, .8], lean: [-.03, 0] }).block(black, [.045, -b.ankle + .014, 0], [.24, .028, .145], { edge: .4 }); for (const z of [-.045, .045]) f.block(black, [.15, -b.ankle + .02, z], [.07, .036, .042], { edge: .35 })
      })
      f.on(HIPS).block(black, [0, .0, 0], [.2, .13, .25], { edge: .3 }).rod(edge, [0, .05, 0], .07, .06, .09, { round: 16 }).block(mark, [.1, -.01, 0], [.012, .07, .1], { edge: .3 })
      // A round-shouldered body: a door in front with a voice behind it, and a row of vents at the back.
      f.on(CHEST).shaped((x, y, z) => { const t = (y - .2) / .24; return [x * (1 - .1 * t * t), y, z * (1 - .12 * t * t)] }, () => f.block(hull, [0, .2, 0], [.33, .4, .42], { edge: .2, taper: [.88, .95] })).block(black, [.172, .22, 0], [.03, .13, .2], { edge: .3 }).block(paint(0x49505f, PLAIN, .5), [.168, .09, .0], [.022, .1, .3], { edge: .3 }).block(edge, [0, .408, 0], [.22, .03, .26], { edge: .35 })
      for (let k = 0; k < 4; k++) f.block(black, [-.172, .12 + k * .06, 0], [.02, .026, .25], { edge: .3 })
      f.both(() => { for (const y of [.055, .125]) f.ball(edge, [.18, y, .135], [.006, .008, .008], { round: 8 }) }).block(violet, [.18, .092, -.115], [.008, .012, .03], { edge: .3 }).block(warm, [.18, .092, -.065], [.008, .012, .03], { edge: .3 })
      // A number that has been painted over once and is still there.
      if (number) { const digit = (x: number, bars: string) => { const w = .044, h = .037; for (const c of bars) { const [z, y, dz, dy] = ({ a: [0, h, w, .011], b: [.5, .5, .011, h], c: [.5, -.5, .011, h], d: [0, -h, w, .011], e: [-.5, -.5, .011, h], f: [-.5, .5, .011, h] } as Record<string, number[]>)[c]; f.block(mark, [.189, .335 + (dy > .02 ? y * h : y), -x - (dz > .02 ? 0 : z * w)], [.006, dy, dz], { edge: .2 }) } }; digit(-.052, 'abcdef'); digit(.036, 'abc') }
      for (let k = 0; k < 5; k++) f.on(VOICE + k).block(violet, [0, 0, 0], [.012, .085, .014], { edge: .35 })
      // The neck is a bundle of cables around a steel spine, long enough to look behind things.
      f.on(CHEST).rod(edge, [.02, .41, 0], .04, .032, .06, { round: 14 }).both(() => f.bent(rope, [[.0, .4, .05], [-.03, .47, .062], [.0, .56, .045]], .011, { round: 7 }))
      f.on(HEAD).rod(edge, [-.01, -.09, 0], .026, .03, .14, { round: 12 }); for (let k = 0; k < 4; k++) f.hoop(rope, [-.01, -.07 + k * .028, 0], .032, .009, { round: 16 })
      f.shaped((x, y, z) => { const t = max(0, -x) / .16; return [x, .13 + (y - .13) * (1 - .24 * t * t), z * (1 - .22 * t * t)] }, () => f.block(hull, [-.01, .13, 0], [.27, .23, .3], { edge: .28 })).block(mark, [-.02, .249, .07], [.17, .008, .035], { edge: .3 }).both(() => f.rod(edge, [-.02, .13, .14], .05, .045, .026, { round: 18, turn: [0, 0, -PI / 2] }).rod(black, [-.02, .13, .152], .03, .03, .02, { round: 16, turn: [0, 0, -PI / 2] }))
      f.at([.105, .13, 0], [0, -PI / 2, 0], () => f.turned(black, [0, 0, 0], [[.115, -.01], [.118, .034], [.11, .05], [.094, .052], [.09, .034]], { round: 34 }).hoop(edge, [0, .05, 0], .102, .0055, { round: 36 }))
      f.ball(paint(0x14161d, LENS, .96), [.11, .13, 0], [.05, .09, .09], { round: 30 })
      for (const [lid, s] of [[LID_UP, 1], [LID_LOW, -1]] as const) f.on(lid).shaped((x, y, z) => [x - 1.6 * z * z, y - .5 * z * z * s, z], () => f.block(hull, [.052, .012 * s, 0], [.115, .013, .235], { edge: .4, taper: [1, 1] })).block(mark, [.108 - .001, .012 * s, 0], [.01, .016, .1], { edge: .3 })
      f.on(MAST).rod(edge, [0, -.02, 0], .007, .004, .2, { round: 7 }).ball(violet, [0, .188, 0], [.013, .013, .013], { round: 10 })
      // Right a gripper with a driver between its fingers, left the list of everything that ought to be there.
      f.both(s => {
        f.on(ARM[s]).ball(hull, [0, .004, .0], [.088, .092, .078], { round: 18 }).hoop(mark, [0, -.01, .062], .05, .006, { round: 22, turn: [0, 0, PI / 2] }).bent(black, [[0, -.05, 0], [0, -b.arm, 0]], [.036, .032], { round: 12 }).rod(edge, [-.034, -b.arm * .9, 0], .009, .009, b.arm * .7, { round: 7 })
        f.on(HAND[s]).ball(edge, [0, 0, 0], [.044, .044, .046], { round: 14 }).block(hull, [0, -b.fore * .56, 0], [.1, b.fore * .74, .1], { edge: .28, taper: [.8, .8] }).block(mark, [0, -b.fore * .84, 0], [.104, .026, .104], { edge: .3 })
      })
      f.on(PALM[0]).rod(edge, [0, -.045, 0], .032, .026, .05, { round: 16 }).on(SPIN).rod(edge, [0, -.075, 0], .0055, .0055, .07, { round: 8 }).block(brass, [0, -.09, 0], [.012, .034, .004], { edge: .2 }); for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + .5; f.at([cos(a) * .024, -.004, sin(a) * .024], [a, 0, 0], () => f.bent(black, [[0, 0, 0], [.03, -.035, 0], [.026, -.08, 0], [.006, -.112, 0]], [.011, .012, .01, .006], { round: 7 })) }
      if (number) f.on(PALM[1]).block(black, [0, -.03, 0], [.06, .06, .05], { edge: .3 }).on(OFF).at([.03, .05, -.03], [-.12, -1.0, 0], () => clipboard(f)); else hand(f, 1, black, 1.1)
    } }
}
/** A board with a clamp, and a page on it whose lines have been ticked off one after the other. */
function clipboard(f: Tailor) {
  const wood = paint(0x7a6652, PLAIN, .3), sheet = paint(0xdcd5c2, PAGE, .15)
  f.block(wood, [0, 0, 0], [.012, .27, .2], { edge: .3 }).block(sheet, [-.009, -.012, 0], [.004, .262, .188], { edge: .2 }).block(sheet, [-.0115, -.004, .004], [.002, .25, .192], { edge: .2, turn: [0, 0, .03] }).block(iron, [-.004, .13, 0], [.032, .03, .08], { edge: .3 }).block(sheet, [.0068, .02, .02], [.0015, .07, .1], { edge: .2, turn: [0, 0, .05] }).both(() => f.block(iron, [0, -.128, .092], [.017, .022, .024], { edge: .3 }))
  for (let k = 0; k < 6; k++) f.block(paint(0x59606e, PLAIN, .1), [-.0125, .078 - k * .032, .012], [.0014, .0045, .1 - .035 * hash(k + 2)], { edge: .1 }).block(paint(k < 5 ? 0x7f9470 : 0xb06a50, PLAIN, .1), [-.0125, .078 - k * .032, -.064], [.0016, .012, .012], { edge: .2 })
}

// ---- Echo, the larva that hums ------------------------------------------------------------------------------
const E = { base: 0, low: 1, mid: 2, chest: 3, head: 4, feeler: [5, 7], tip: [6, 8], arm: [9, 10], leg: [11, 12], tail: [13, 14, 15], foot: [16, 17, 18, 19] } as const
/** Larvae: one hums, the others are its brothers and sisters. */
function larva(seed: number, q = 1): Figure {
  const own = seed === 0, skin = own ? 0xe2b490 : pick([0xd9a884, 0xcfa08a, 0xddb596], seed), shell = own ? 0x70587c : pick([0x7a4b45, 0x5d4a78, 0x84603f, 0x6a5560], seed + 1), belly = paint(skin, FLESH, .4), back = paint(shell, PLAIN, .6, lighter(shell, 1.3)), rim = paint(lighter(shell, .7), PLAIN, .5), amber = paint(0xffb95a, LAMP, .8), bone = paint(0xe6d6b2, PLAIN, .5)
  const spots: readonly (readonly [bone: number, x: number, y: number, r: number])[] = [[E.tail[2], -.385, .05, .05], [E.tail[1], -.29, .068, .07], [E.tail[0], -.18, .088, .09], [E.base, -.065, .102, .105], [E.low, .0, .17, .1], [E.mid, .026, .235, .092], [E.chest, .038, .293, .082]]
  const pose = (d: Doing, out: Body) => {
    const [, warm, worried, amused, grave, glad] = d.mood, t = d.now, sit = smooth(d.sit), go = d.walk, g = d.gait * TAU, breath = sin(t * 2.1), hum = (d.talk * .6 + glad * .5 + warm * .2) * sin(t * 4.6) * .05, up = 1 - .42 * go - .16 * sit - .08 * grave
    // Going, it stretches out and a wave runs through it from the tail to the head.
    const run = (k: number) => sin(g - k * .9) * go, hop = glad * abs(sin(t * 4.6)) * .025 * (1 - go)
    out.put(E.base, [-.065, .102 + max(0, run(3)) * .018 + hop, 0], turn(run(3) * .05, .02 * breath, 0))
    out.put(E.tail[0], [-.18 + .012 * run(2), .088 + max(0, run(2)) * .022 + hop * .5, 0], turn(.1 * sin(t * .8) * (1 - go) + run(2) * .1, 0, 0)); out.put(E.tail[1], [-.29 + .016 * run(1), .068 + max(0, run(1)) * .02, .012 * sin(t * .8) + .012 * run(1)], turn(.2 * sin(t * .8 - .5), 0, 0)); out.put(E.tail[2], [-.385 + .02 * run(0), .05 + max(0, run(0)) * .02 + (glad * .02 + .008) * (1 + sin(t * 5)) * (1 - go), .03 * sin(t * .8 - 1) + glad * .03 * sin(t * 9)], turn(.3 * sin(t * .8 - 1), .1, 0))
    const lean = .55 * go + .1 * grave - .06 * glad + .12 * d.work - .16 * d.start - .5 * clamp(-d.pitch, 0, .6) * .5, side = clamp(d.yaw, -1.6, 1.6)
    out.hang(E.low, E.base, [.065 + .02 * go, .068 * up, 0], turn(side * .16, -lean * .3 + .012 * breath, hum * .4)); out.hang(E.mid, E.low, [.026 + .03 * go, .066 * up, 0], turn(side * .14, -lean * .32, hum * .6)); out.hang(E.chest, E.mid, [.012 + .026 * go, .06 * up, 0], turn(side * .14, -lean * .3 + .02 * breath, hum))
    const nod = d.nod * max(0, sin(d.nodded * 8)) * .34
    out.hang(E.head, E.chest, [.022 + .04 * go, .142 * (1 - .12 * go) + .004 * breath, 0], turn(clamp(side * .56, -1, 1), lean * .85 + clamp(d.pitch, -.6, .7) * .7 - nod + .06 * glad + d.talk * sin(d.said * 6) * .025, -hum * .8 + .13 * amused + .08 * warm * sin(t * .7) - .07 * worried))
    for (const s of [0, 1] as const) {
      const k = s ? -1 : 1, twitch = max(0, drift(t * .9, d.seed + s * 7) - .45) * .5
      out.hang(E.feeler[s], E.head, [-.012, .118, k * .055], turn(-k * (.12 + .3 * glad), .12 + .5 * worried + .42 * grave - .2 * glad - .3 * d.start + twitch + .1 * sin(t * 1.3 + s) - .3 * go, k * (.3 + .1 * glad - .12 * worried + (s ? .32 : -.1) * amused))); out.hang(E.tip[s], E.feeler[s], [0, .1, 0], turn(0, -.62 + 1.15 * worried + .8 * grave + .24 * glad + .15 * sin(t * 1.9 + s * 2) + d.talk * .12 * sin(d.said * 7 + s), k * .12)); out.live[E.tip[s]] = .55 + .3 * sin(t * 1.7) + .5 * d.talk + .3 * glad
      // The front legs keep time: three taps, a pause, and four when it is happy.
      const beat = (t * (1 + .4 * glad) + s * .16) % 2.6, tapping = (beat < 1.2 ? max(0, sin(beat * TAU * (glad > .5 ? 3.33 : 2.5))) : 0) * (1 - go) * (1 - .8 * grave) * (1 - .7 * worried)
      const at = blend(blend([.115, -.02, k * .045], [.12, .06 + .05 * sin(d.said * 5 + s * 2), k * .085], d.talk * .8), [.07, .2 + .012 * cos(d.waved * 9), k * (.205 + .035 * sin(d.waved * 9))], d.wave * (s ? 0 : 1)), hold = blend(at, [.1, .02, k * .018], worried * (1 - d.wave)), reach = blend(blend(hold, [.17, .0 + .06 * max(0, sin(d.worked * 9 + s * PI)), k * .04], d.work), [.2, .08, k * .03], d.reach), from: Vec = [.05, .0, k * .052], way: Vec = [reach[0] - from[0], reach[1] - from[1], reach[2] - from[2]]
      out.hang(E.arm[s], E.chest, from, aimed(way, [1, 0, 0])); out.size(E.arm[s], 1, Math.hypot(...way) / .1, 1)
      out.hang(E.leg[s], E.low, [.065, .0, k * .06], aimed([.55 + .3 * tapping + .3 * sin(g + s * PI) * go, -1 + .55 * tapping + .3 * go, k * .28], [1, .4, 0]))
      for (const j of [0, 1] as const) out.hang(E.foot[j * 2 + s], j ? E.tail[1] : E.tail[0], [.01, -.04, k * (j ? .05 : .066)], turn(0, sin(g * 2 + j * 2 + s * PI) * .5 * go, k * .25))
    }
  }
  const rest = new Body(20); pose(doing(0), rest); for (let k = 0; k < 20; k++) rest.size(k, 1)
  return {
    bones: 20, rest, pose, alive: true, perch: true, neck: 1.1, away: .68, back: { bone: E.base, at: [-.06, .09, 0] }, eyes: .45 * q, r: .22 * q, speed: .75, stride: .34, colors: [0x8a5a86, 0xffbf6a], face: { bone: E.head, at: [.03, .02, 0], eyes: [.066, .01, .05, .05], ball: [.082, .012, .068, .72], mouth: [-.062, .02], brow: own ? .0062 : 0, blush: 1, ink: [own ? 0xb0702c : pick([0x9a5f34, 0x7d6a34, 0x8a4a3a], seed + 2), 0x20110f, 0x5a3440, 0xd07a5c] },
    build(f) {
      for (const [bone_, , , r] of spots) f.on(bone_).ball(belly, [0, 0, 0], [r, r * .96, r * 1.02], { round: 20 }).ball(back, [-r * .03, r * .05, 0], [r * 1.08, r * 1.05, r * 1.1], { round: 28, from: .48, turn: [0, bone_ === E.base ? .6 : bone_ >= 13 ? .18 : 1.2, 0] }).hoop(rim, [-r * .03, r * .05, 0], r * 1.085, r * .055, { round: 30, turn: [0, bone_ === E.base ? .6 : bone_ >= 13 ? .18 : 1.2, 0] })
      f.on(E.tail[2]).bent(bone, [[-.03, .02, 0], [-.068, .04, 0], [-.085, .072, 0]], [.018, .011, .002], { round: 7 })
      f.on(E.chest).ball(paint(lighter(skin, 1.1), FLESH, .4), [.03, -.012, 0], [.062, .07, .058], { round: 16 })
      // The head is half of it, and the eyes are half of the head.
      const h: Vec = [.03, .02, 0]
      f.on(E.head).shaped((x, y, z) => { const low = max(0, (h[1] - y) / .13); return [x + .012 * low, y, z * (1 - .1 * low * low)] }, () => f.ball(paint(skin, FACE, .34), h, [.132, .128, .148], { round: 32 }))
      f.at([.006, .034, 0], [0, .46, 0], () => f.ball(back, [0, 0, 0], [.143, .132, .157], { round: 36, from: .5 }).shaped((x, y, z) => [x, y, z], () => f.turned(rim, [0, 0, 0], [[.139, -.008], [.1475, -.009], [.1505, .0], [.1475, .009], [.141, .012]], { round: 40, wide: 1.092, crease: 2 })))
      f.both(() => { f.ball(paint(skin, EYE, .9), [h[0] + .082, h[1] + .012, .068], [.056, .056, .056], { round: 26 }); f.ball(rim, [-.04, .148, .03], [.03, .014, .013], { round: 10, turn: [.2, .4, 0] }); f.ball(rim, [-.085, .115, .06], [.026, .014, .014], { round: 10, turn: [.3, .8, 0] }) })
      f.both(s => {
        f.on(E.feeler[s]).bent(rim, [[0, -.01, 0], [.004, .05, 0], [0, .1, 0]], [.0125, .0095, .008], { round: 8 }).on(E.tip[s]).bent(rim, [[0, 0, 0], [.004, .04, 0], [0, .078, 0]], [.008, .006, .005], { round: 8 }).ball(amber, [0, .086, 0], [.0155, .0175, .0155], { round: 12 })
        f.on(E.arm[s]).bent(back, [[0, .01, 0], [-.012, -.045, 0], [0, -.088, 0]], [.016, .0135, .009], { round: 9 }).bent(bone, [[0, -.08, 0], [.003, -.096, 0], [.012, -.112, 0]], [.007, .0058, .001], { round: 9 })
        f.on(E.leg[s]).bent(back, [[0, .01, 0], [-.014, -.08, 0], [0, -.14, 0]], [.02, .016, .011], { round: 9 }).bent(bone, [[-.001, -.13, 0], [.004, -.151, 0], [.014, -.17, 0]], [.0088, .007, .001], { round: 9 })
        for (const j of [0, 1] as const) f.on(E.foot[j * 2 + s]).bent(rim, [[0, .01, 0], [.004, -.026, .008], [.012, -.045, .014]], [.017, .012, .005], { round: 8 })
      })
    } }
}

// ---- the brood mother ---------------------------------------------------------------------------------------
const M = { base: 0, torso: 1, head: 2, sac: [3, 4, 5], leg: [6, 8, 10, 12], arm: [14, 16], claw: [18, 20], egg: 22, veil: 23 } as const
function muhou(): Figure {
  const shell = paint(0x5c3d6c, PLAIN, .62, 0x7d5a8c), deep = paint(0x3f2b4c, PLAIN, .55), belly = paint(0xc4a6b4, PLAIN, .4, 0xd2b6bf), band = paint(0x9c7d95, PLAIN, .4), leaf = paint(0x755487, PLAIN, .6, 0x9270a2), bone = paint(0xb9a680, PLAIN, .5, 0xdccca4), rust = paint(0x8a4f3c, PLAIN, .55, 0xb0714e), glow = paint(0xe0a060, GEM, .8), h: Vec = [.1, .2, 0]
  const pose = (d: Doing, out: Body) => {
    const [, warm, worried, amused, grave, glad] = d.mood, t = d.now, breath = sin(t * .85), side = clamp(d.yaw, -1.5, 1.5), low = .22 * smooth(d.sit), go = d.walk, g = d.gait * TAU
    out.put(M.base, [0, 1.12 - low + .02 * breath + .03 * abs(sin(g)) * go, .03 * sin(t * .3)], turn(side * .1, .06, .02 * sin(g) * go)); out.hang(M.torso, M.base, [.12, .42, 0], turn(side * .24, -.02 + .025 * breath - .08 * worried - .05 * grave + .05 * glad - .1 * d.work, .03 * sin(t * .4) - .04 * amused))
    out.hang(M.head, M.torso, [.1, .8, 0], turn(clamp(side * .66, -1, 1), clamp(d.pitch, -.7, .5) * .8 + .02 * breath - d.nod * max(0, sin(d.nodded * 5.5)) * .26 - .06 * grave + .05 * glad + d.talk * drift(d.said * 1.8, 3) * .05, .1 * warm * sin(t * .5) + .1 * amused - .06 * worried))
    out.hang(M.sac[0], M.base, [-.72, -.24, 0], turn(.05 * sin(t * .5), .04 * breath, 0)); out.hang(M.sac[1], M.sac[0], [-.86, -.14, 0], turn(.08 * sin(t * .5 - .6), .03 * sin(t * .85 - .8), 0)); out.hang(M.sac[2], M.sac[1], [-.66, -.14, 0], turn(.12 * sin(t * .5 - 1.2), .06 + .05 * sin(t * .85 - 1.5), 0))
    for (let k = 0; k < 3; k++) { const s = 1 + .018 * sin(t * .85 - k * .7); out.size(M.sac[k], s, s, s); out.live[M.sac[k]] = .8 + .3 * sin(t * .85 - k * .7) }
    M.leg.forEach((leg, k) => { const s = k % 2 ? -1 : 1, fore = k < 2, swing = sin(g + (k === 0 || k === 3 ? 0 : PI)) * go, from = out.spot(M.base, [fore ? .18 : -.3, -.1, s * .3]); out.limb(leg, leg + 1, from, [(fore ? .72 : -.75) + .25 * swing, .04 + max(0, cos(g + (k === 0 || k === 3 ? 0 : PI))) * .14 * go, s * (fore ? .82 : 1.0)], [fore ? .4 : -.4, 1.4, s * .9], .86, .98) })
    const chest = (at: Vec) => out.spot(M.torso, at)
    for (const s of [0, 1] as const) {
      const k = s ? -1 : 1, says = d.talk * (.5 + .5 * sin(d.said * 1.7 + s * 2.2)) * .8
      // Small arms hold an egg, always. The large ones are folded and only open for a greeting.
      out.limb(M.arm[s], M.arm[s] + 1, chest([.2, .4, k * .22]), blend(chest([.46, .16 + .012 * breath, k * .1]), chest([.6, .1 + .03 * sin(d.worked * 5 + s), k * .14]), d.work), [-.3, -1, k * .8], .3, .3)
      out.limb(M.claw[s], M.claw[s] + 1, chest([.02, .62, k * .34]), blend(blend(blend(chest([.42, .52, k * .44]), chest([.62, .62 + .1 * sin(d.said * 2), k * .62]), says), chest([.5, 1.2, k * (.85 + .12 * sin(d.waved * 6))]), d.wave * (s ? .25 : 1)), chest([.7, .55, k * .3]), d.reach), [-.2, .9, k * .9], .62, .62)
    }
    out.put(M.egg, plus(chest([.49, .17 + .012 * breath, 0]), [0, 0, 0]), turn(.1 * sin(t * .6), .08 * sin(t * .85), 0)); out.live[M.egg] = .8 + .4 * sin(t * 1.7); out.hang(M.veil, M.torso, [-.2, .6, 0], turn(0, .05 * breath + .1 * go, 0))
  }
  const rest = new Body(24); pose(doing(0), rest); for (let k = 0; k < 24; k++) rest.size(k, 1)
  return {
    bones: 24, rest, pose, alive: true, eyes: 2.58, r: 1.15, speed: .7, stride: 1.4, colors: [0x8a5a86, 0xffbf6a], face: { bone: M.head, at: h, eyes: [.125, .02, .09, .075], ball: [.17, .015, .128, .52], mouth: [-.135, .055], brow: .0115, blush: .9, ink: [0xd8963c, 0x26120f, 0x5a3548, 0xc97a60], heavy: .16, soft: .5 },
    build(f) {
      // Below the waist she wears leaves of shell in rows, like a gown.
      f.on(M.base).shaped((x, y, z) => [x, y, z * (1 - .1 * y)], () => f.ball(deep, [0, .02, 0], [.38, .42, .36], { round: 24 })).ball(shell, [-.07, .05, 0], [.44, .46, .43], { round: 26, from: .5, turn: [0, 1.0, 0] }).hoop(rust, [.045, .335, 0], .235, .022, { round: 36, tall: 1.5 })
      for (let row = 2; row >= 0; row--) { const n = 5 + row, R = [.27, .355, .4][row], y = [.2, .03, -.17][row]; for (let j = 0; j < n; j++) { const a = (j - (n - 1) / 2) * [.52, .46, .42][row]; f.ball((j + row) % 2 ? shell : leaf, [cos(a) * R, y, sin(a) * R], [.05, .165, .115], { round: 14, turn: [a, .42 - .2 * row, 0] }) } }
      f.on(M.torso).shaped((x, y, z) => { const t = (y - .2) / .5; return [x, y, z * (1 + .22 * smooth(t))] }, () => f.ball(belly, [.02, .22, 0], [.25, .52, .26], { round: 24 })).ball(shell, [-.05, .26, 0], [.29, .52, .32], { round: 26, from: .44, turn: [0, 1.25, 0] }); for (let k = 0; k < 4; k++) f.hoop(band, [.05, -.06 + k * .13, 0], .222 + .012 * k, .016, { round: 26, from: -.22, to: .22, turn: [0, .06, 0] })
      // A collar of plates like the leaves of an artichoke, and a mantle of shell over the back.
      f.both(() => { for (let k = 0; k < 4; k++) f.shaped((x, y, z) => [x, y, z], () => f.ball(k % 2 ? rust : shell, [.12 - k * .1, .6 - k * .015, .16 + k * .05], [.05, .19, .12], { round: 14, turn: [-.3 - k * .5, .34, -.5] })) })
      f.on(M.veil).both(() => { for (let k = 0; k < 3; k++) f.bent(deep, [[0, .0 - k * .02, .1 + k * .08], [-.22, -.2, .2 + k * .12], [-.4, -.62 - k * .05, .24 + k * .14]], [.1, .09, .02], { round: 10, flat: .25 }) })
      M.sac.forEach((bone_, k) => { const r = [.66, .56, .36][k]; f.on(bone_).ball(belly, [0, 0, 0], [r * 1.05, r * .95, r], { round: 28 }).ball(shell, [0, r * .05, 0], [r * 1.075, r * .99, r * 1.05], { round: 28, from: .66 }).hoop(deep, [0, r * .42, 0], r * .95, r * .05, { round: 34, tall: .7 }); // A row of small lights along each side, like the windows of a ship at night.
        f.both(() => { for (let j = 0; j < 6 - k; j++) { const a = .62 + j * .4, y = -.2 - .07 * sin(j * 1.3 + k), q = Math.sqrt(1 - y * y); f.ball(glow, [cos(a) * q * r * 1.03, y * r * .95, sin(a) * q * r * .98], [r * .055, r * .1, r * .055], { round: 12, turn: [a, 0, 0] }) } }) })
      M.leg.forEach((leg, k) => f.on(leg).bent(shell, [[0, .02, 0], [.03, -.4, 0], [0, -.86, 0]], [.12, .1, .06], { round: 14 }).ball(rust, [0, -.86, 0], [.08, .08, .08], { round: 12 }).on(leg + 1).bent(shell, [[0, 0, 0], [-.03, -.4, 0], [0, -.8, 0]], [.07, .062, .035], { round: 12 }).bent(bone, [[0, -.78, 0], [.01, -.9, 0], [.03, -.99, 0]], [.034, .024, .004], { round: 8 }).block(rust, [.05, -.25, 0], [.03, .3, .05], { edge: .4, taper: [.4, .4], turn: [0, .05 * (k % 2), 0] }))
      f.both(s => {
        f.on(M.arm[s]).bent(shell, [[0, .02, 0], [0, -.3, 0]], [.06, .046], { round: 12 }).on(M.arm[s] + 1).bent(belly, [[0, 0, 0], [0, -.16, 0], [0, -.27, 0]], [.044, .036, .03], { round: 12 }); for (const z of [-.022, 0, .022]) f.bent(bone, [[0, -.26, z], [.012, -.31, z * 1.6], [.004, -.35, z * 1.9]], [.013, .01, .003], { round: 6 })
        f.on(M.claw[s]).bent(shell, [[0, .03, 0], [.02, -.3, 0], [0, -.62, 0]], [.085, .075, .055], { round: 14 }).ball(rust, [0, -.62, 0], [.066, .066, .066], { round: 12 }).on(M.claw[s] + 1).bent(shell, [[0, 0, 0], [-.05, -.22, 0], [-.02, -.42, 0]], [.052, .062, .045], { round: 12 }).bent(bone, [[-.02, -.4, 0], [.03, -.58, 0], [.14, -.72, 0]], [.04, .032, .003], { round: 9, flat: .6 })
      })
      f.on(M.egg).shaped((x, y, z) => { const t = y / .16; return [x * (1 - .13 * t), y, z * (1 - .13 * t)] }, () => f.ball(paint(0xe7a868, GEM, .8), [0, 0, 0], [.118, .155, .118], { round: 22 })).ball(paint(0xffc070, LAMP, .8), [0, -.02, 0], [.05, .07, .05], { round: 12 })
      // The head: broad cheeks, eyes that have watched over many, and five horns that are a crown.
      f.on(M.head).bent(belly, [[-.12, -.16, 0], [-.03, .0, 0], [0, .12, 0]], [.13, .11, .1], { round: 16 }); f.shaped((x, y, z) => { const lo = max(0, (h[1] - y) / .28); return [x + .05 * lo * lo, y, z * (1 - .34 * lo * lo)] }, () => f.ball(paint(0xdca684, FACE, .36), h, [.25, .285, .27], { round: 34 }))
      f.ball(shell, [.05, .235, 0], [.285, .3, .3], { round: 34, from: .55, turn: [0, .62, 0] }).hoop(rust, [.03, .245, 0], .296, .02, { round: 44, turn: [0, .62, 0] })
      f.both(() => { f.ball(paint(0xdca684, EYE, .9), [h[0] + .17, h[1] + .015, .128], [.083, .083, .083], { round: 26 }); f.bent(shell, [[.16, .06, .22], [.05, -.05, .26], [-.08, -.1, .22]], [.03, .05, .02], { round: 10, flat: .5 }) })
      f.bent(bone, [[.0, .5, 0], [-.07, .72, 0], [-.2, .94, 0]], [.06, .042, .004], { round: 10 }).both(() => f.bent(bone, [[-.0, .46, .12], [-.06, .66, .18], [-.2, .86, .22]], [.055, .038, .004], { round: 10 }).bent(bone, [[-.03, .38, .21], [-.08, .54, .32], [-.22, .72, .4]], [.05, .034, .004], { round: 10 }))
    } }
}

// ---- Sprout, a stone that talks -----------------------------------------------------------------------------
const S = { body: 0, stem: 1, leaf: [2, 3], arm: [4, 5], foot: [6, 7], brow: [8, 9] } as const
function shanya(seed = 0): Figure {
  const own = seed === 0, rock = paint(own ? 0x8d8290 : pick([0x87786f, 0x767c86, 0x8f7f74], seed), FACE, .16), stone = paint(own ? 0x7a7080 : 0x746a68, ROCK, .16), light = paint(own ? 0xa89cab : 0x99908b, ROCK, .16), green = paint(0x86a05c, LEAF, .3), stalk = paint(0x6f8a4c, PLAIN, .3), hot = paint(0xffa550, EMBER, .3), c: Vec = [0, 0, 0]
  const pose = (d: Doing, out: Body) => {
    const [, warm, worried, amused, grave, glad] = d.mood, t = d.now, sit = smooth(d.sit), go = d.walk, g = d.gait * TAU, hop = glad * abs(sin(t * 4.4)) * .03 * (1 - go) * (1 - .7 * sit), breath = sin(t * 1.7) * .006, nod = d.nod * max(0, sin(d.nodded * 7.5)) * .24
    // It has no neck, so all of it looks around.
    out.put(S.body, [0, .285 - .075 * sit + breath + hop + abs(sin(g)) * .03 * go, 0], turn(clamp(d.yaw, -1.2, 1.2) * .85, clamp(d.pitch, -.4, .7) * .75 - nod + .07 * glad - .06 * grave - .05 * worried + .1 * d.start - .16 * d.work + d.talk * drift(d.said * 2.2, 4) * .06, .1 * amused + sin(g) * .13 * go + .05 * warm * sin(t * .8) + d.talk * drift(d.said * 1.3, 9) * .07))
    out.hang(S.stem, S.body, [-.03, .235, .015], turn(0, .12 * sin(t * 1.1) + .35 * worried + .24 * grave - .1 * glad + .25 * go, .1 * sin(t * .83) + .12 * glad * sin(t * 4.4)))
    for (const s of [0, 1] as const) {
      const k = s ? -1 : 1, flap = .12 * sin(t * 1.4 + s) + glad * .3 * sin(t * 8.8) - .55 * worried - .45 * grave + d.start * .5 + d.talk * .12 * sin(d.said * 6), up = d.wave * (s ? 0 : 1)
      out.hang(S.leaf[s], S.stem, [0, .125, 0], turn(k * .35, 0, -k * (1.05 - flap - .25 * glad)))
      out.hang(S.arm[s], S.body, [.05, -.04, k * .232], turn(-k * (.25 + .3 * d.work), .25 + .2 * sin(t * 1.2 + s) + d.talk * (.5 + .5 * sin(d.said * 3 + s * 2)) * .9 + 1.0 * d.work + .3 * max(0, sin(d.worked * 8 + s * PI)) * d.work + .5 * sin(g + s * PI) * go + 1.2 * d.reach, -k * (.35 + 2.0 * up + .28 * up * sin(d.waved * 10) + .5 * glad * (1 - up))))
      out.put(S.foot[s], [mix(.02 + .11 * sin(g + s * PI) * go, .21, sit), .055 + max(0, cos(g + s * PI)) * .06 * go + .03 * sit, k * .115], turn(k * .12, .75 * sit + .2 * sin(t * 2 + s * 2) * sit, 0))
      // The brows lie on the stone, wherever they are.
      const rise = .118 + .022 * worried + .03 * glad + (s ? 0 : .034) * amused - .024 * grave + .03 * d.start
      out.hang(S.brow[s], S.body, [.92 * Math.sqrt(.06 - rise * rise) + .013, rise, k * .088], turn(0, .1 + (rise - .118) * 3, k * (.42 * worried - .42 * grave + .1 * glad)))
    }
  }
  const rest = new Body(10); pose(doing(0), rest)
  return {
    bones: 10, rest, pose, alive: true, perch: true, neck: .6, away: .5, eyes: .33, r: .27, speed: .7, stride: .42, colors: [0x8fa06a, 0xffa550], face: { bone: S.body, at: c, eyes: [.088, .032, .036, .043], mouth: [-.075, .052], blush: .7, glow: 1.5, ink: [0xffb25a, 0x3a1c0c, 0x3a2016, 0xc9744a] },
    build(f) {
      // Not quite round, with a flat place in front for the face.
      f.on(S.body).shaped((x, y, z) => { const a = Math.atan2(z, x), u = 1 + .055 * sin(a * 3 + 1) * cos(y * 9) + .035 * cos(a * 5 + y * 14), front = max(0, x) / .26; return [x * u * (1 - .1 * front * front), y * (1 + .03 * sin(a * 2)), z * u] }, () => f.mark(1, () => f.ball(rock, c, [.26, .25, .262], { round: 34 })))
      f.rock(light, [-.1, -.03, .2], [.09, .075, .085], 4).rock(stone, [-.17, -.07, -.13], [.1, .1, .09], 7).rock(stone, [-.06, .17, -.13], [.08, .06, .08], 12).rock(light, [.02, -.17, .16], [.08, .06, .07], 15)
      // One cap of moss that runs down on one side. Two round patches on its back would look like eyes.
      const moss = paint(0x74875a, WOVEN, .05, 0x8c9c6c); f.shaped((x, y, z) => { const r = hypot(x, z) || 1, a = Math.atan2(z, x), w = 1 + .2 * sin(a * 3 + 1.3) + .12 * sin(a * 7); return [x * w - .045, y - .5 * Math.max(0, r - .05), z * w + .025] }, () => f.ball(moss, [0, .235, 0], [.115, .034, .105], { round: 26 })); f.bent(moss, [[-.1, .225, .045], [-.145, .195, .06], [-.187, .155, .07], [-.216, .108, .07], [-.236, .06, .063], [-.248, .015, .055], [-.254, -.025, .05], [-.255, -.055, .048]], [.036, .046, .049, .045, .036, .025, .013, .002], { round: 12, flat: .42 })
      f.bent(hot, [[-.1, -.12, .215], [-.05, -.07, .245], [-.06, .0, .25], [.0, .05, .252]], [.004, .01, .008, .003], { round: 5 })
      if (!own) f.gem(paint(0x9fd4e6, GEM, .9), [-.06, .2, -.02], .035, .14, { turn: [0, .3, .2] }).gem(paint(0x9fd4e6, GEM, .9), [-.09, .19, .06], .026, .1, { turn: [0, .5, -.3] })
      else {
        f.on(S.stem).bent(stalk, [[0, -.02, 0], [.012, .06, 0], [0, .128, 0]], [.011, .009, .007], { round: 8 })
        f.both(s => f.on(S.leaf[s]).shaped((x, y, z) => { const t = clamp(y / .19), w = 1.25 * (1 - t) ** .55 * (.35 + .65 * smooth(t * 3.2)); return [x * w + .012 * sin(t * 5), y, z + 5 * x * x - .9 * y * y] }, () => f.ball(green, [0, .095, 0], [.058, .096, .0055], { round: 18 }).bent(paint(0xa9b87c, LEAF, .3), [[0, .004, .003], [0, .09, .006], [0, .18, .003]], [.005, .0035, .001], { round: 5 })))
      }
      f.both(s => { f.on(S.arm[s]).rock(stone, [0, -.05, .02], [.052, .078, .05], 21 + s).rock(light, [.012, -.125, .025], [.05, .046, .048], 25 + s); f.on(S.foot[s]).rock(stone, [.02, 0, 0], [.092, .056, .072], 31 + s, { rough: .13 }) })
      f.both(s => f.on(S.brow[s]).shaped((x, y, z) => [x - .5 * z * z, y - 1.4 * z * z, z], () => f.block(light, [.004, 0, 0], [.045, .03, .092], { edge: .4 })))
    } }
}

// ---- Old Mountain ------------------------------------------------------------------------------------------
const O = { body: 0, head: 1, brow: [2, 3], hand: 4, finger: [5, 6, 7, 8] } as const
function laoshan(): Figure {
  const earth = paint(0x6f6671, EARTH, .1), rock = paint(0x776e78, ROCK, .15, 0x8b828b), deep = paint(0x4c4551, ROCK, .12), moss = paint(0x66724f, WOVEN, .06, 0x7f8a64), light = paint(0x768259, WOVEN, .06, 0x8c966c), dry = paint(0x7c7459, WOVEN, .06, 0x928968), quartz = paint(0xb9a5e6, GEM, .92), h: Vec = [1.0, .5, 0]
  const pose = (d: Doing, out: Body) => {
    const [, warm, worried, amused, grave, glad] = d.mood, t = d.now * .6, breath = sin(t), talk = d.talk
    out.put(O.body, [0, .03 * breath + .1 * glad * abs(sin(d.now * 1.8)), 0], turn(0, .006 * breath, .006 * sin(t * .5)))
    out.hang(O.head, O.body, [.4, 4.35, 0], turn(clamp(d.yaw, -1, 1) * .42, clamp(d.pitch, -.6, .4) * .3 + .012 * breath - d.nod * max(0, sin(d.nodded * 4)) * .12 - .04 * grave + .03 * glad + talk * drift(d.said * .9, 3) * .025, .03 * amused + .015 * warm * sin(t) + talk * drift(d.said * .5, 7) * .02))
    for (const s of [0, 1] as const) { const k = s ? -1 : 1; out.hang(O.brow[s], O.head, [2.15, 1.42 + .12 * worried + .16 * glad + (s ? 0 : .2) * amused - .16 * grave + .2 * d.start - .1 * d.blink, k * .86], turn(k * .1, .1, k * (.05 + .22 * worried - .24 * grave + .06 * glad))) }
    // One hand comes out of the ground when there is something to greet, to carry or to do.
    const up = max(d.wave, d.reach, d.work, .0), sway = sin(d.waved * 3.2)
    out.put(O.hand, [3.1, mix(-3.4, 2.0, smooth(up)) + d.work * .3 * sin(d.worked * 3), 4.2 + sway * .28 * d.wave], turn(-.2, .1 + .5 * d.reach, sway * .16 * d.wave)); O.finger.forEach((bone_, k) => out.hang(bone_, O.hand, [k === 3 ? .15 : .0, k === 3 ? .1 : .72, k === 3 ? -.72 : (k - 1) * .46], turn(0, -.12 - .5 * d.work - .3 * d.reach, k === 3 ? .8 : (k - 1) * -.13)))
  }
  const rest = new Body(9); pose(doing(0), rest)
  return {
    bones: 9, rest, pose, alive: true, eyes: 5.2, r: 4.6, speed: .3, stride: 3, colors: [0x7d9159, 0xffa550], face: { bone: O.head, at: h, eyes: [.8, .3, .4, .38], ball: [1.38, .32, .84, .44], mouth: [-.95, .82], glow: .9, ink: [0xff9f45, 0x2a1009, 0x241318, 0xb06a4a], heavy: .24 }, top: [3.42, 1.0, 1.3],
    build(f) {
      // Shoulders like two hills, flat enough to sit on, and everything between them grown over.
      f.on(O.body).shaped((x, y, z) => { const a = Math.atan2(z, x); return [x * (1 + .07 * sin(a * 4 + y)), y, z * (1 + .05 * cos(a * 6 + y * 1.3))] }, () => f.turned(earth, [-.9, 0, 0], [[4.9, -1.2], [4.6, 0], [4.1, 1.1], [3.5, 2.2], [2.6, 3.0], [1.4, 3.5], [0, 3.6]], { round: 46, wide: 1.18, crease: 2 }))
      f.both(s => { f.shaped((x, y, z) => { const flat = 3.42; return [x, y > flat - .35 ? flat - .35 + (y - flat + .35) * .32 : y, z] }, () => f.ball(earth, [.2, 2.2, 3.9], [1.9, 1.75, 1.8], { round: 34 })); f.rock(rock, [1.6, 1.1, 3.6], [1.3, 1.3, 1.2], 3 + s, { rough: .16 }).rock(rock, [.4, 1.2, 5.3], [1.2, 1.1, .9], 14 + s, { rough: .2 }); f.mark(1, () => f.rock(deep, [2.2, .3, 2.6], [1.2, .8, 1.1], 9 + s, { rough: .18 })) })
      f.mark(1, () => f.rock(rock, [2.5, .5, .2], [1.5, 1.1, 1.8], 22, { rough: .14 }).rock(deep, [3.3, .1, -1.6], [.9, .6, .9], 24)).rock(rock, [3.2, .1, 1.7], [.7, .5, .8], 26)
      // The face: one great boulder, darker around the eyes, with a crack that is the mouth.
      const head_ = paint(0x7f7680, FACE, .12)
      const boulder = (x: number, y: number, z: number): [number, number, number] => { const a = Math.atan2(z, x - h[0]), v = (y - h[1]) / 1.9, front = max(0, x - h[0]) / 1.5, u = 1 + .045 * sin(a * 4 + y * 1.7) + .03 * cos(a * 7 - y * 2.3); return [h[0] + (x - h[0]) * u * (1 - .12 * front * front) + (v < -.1 ? .16 * front : 0), y, z * u * (1 - .1 * max(0, v)) * (v < 0 ? 1 - .12 * v * v : 1)] }
      f.on(O.head).shaped(boulder, () => f.mark(1, () => f.ball(head_, h, [1.5, 1.95, 1.95], { round: 44 })))
      // Earth has gathered on it like snow on a stone: it lies close, and where it ends it goes into the rock.
      const grown = (x: number, y: number, z: number): [number, number, number] => { const [px, py, pz] = boulder(x, y, z), a = Math.atan2(z, x - h[0]), v = (y - h[1]) / 1.95, k = .97 + .085 * smooth((v - .47 - .2 * cos(a) - .06 * sin(a * 5 + 1) - .035 * sin(a * 11 + 2)) / .24); return [h[0] + (px - h[0]) * k, h[1] + (py - h[1]) * k, pz * k] }
      f.shaped(grown, () => f.ball(earth, h, [1.5, 1.95, 1.95], { round: 64, from: .55 }))
      f.rock(rock, [2.42, .18, 0], [.34, .58, .36], 41, { rough: .1, turn: [0, .16, 0] }).both(s => { f.ball(deep, [2.02, .82, .84], [.42, .54, .56], { round: 20 }).ball(paint(0x857b85, EYE, .5), [h[0] + 1.38, h[1] + .32, .84], [.42, .42, .42], { round: 28 }); f.rock(rock, [1.9, -.05, 1.3], [.56, .5, .5], 45 + s, { rough: .13 }).rock(rock, [.7, .4, 1.95], [.6, .85, .36], 51 + s, { rough: .16 }) })
      // A beard of moss that lies on the chest. It comes out from under the chin, and every strand is as long as it likes.
      for (let k = 0; k < 50; k++) {
        const row = k < 22 ? 0 : k < 38 ? 1 : 2, a = ((k - [0, 22, 38][row] + .5) / [22, 16, 12][row] - .5) * [2.3, 2.0, 1.6][row] + .1 * (hash(k + 30) - .5), long = [1.0, .8, .5][row] + .6 * hash(k) + [.95, .7, .5][row] * (1 - abs(a) / 1.2) ** 1.4, bow = [1.28, 1.42, 1.54][row], c = h[0] + cos(a) * bow, z = sin(a) * (bow + .2), y = -1.02 + .34 * a * a + .06 * row, lean = .34 * (hash(k + 50) - .5), thick = .1 + .05 * hash(k + 70)
        f.bent(k % 7 === 3 ? dry : k % 3 ? moss : light, arc([h[0] + cos(a) * .8, y + .2, sin(a) * .95], [c + .1, y - .02, z], [c + .3, y - long * .6, z * 1.03 + lean * .4], [c + .16, y - long, z * .96 + lean], 9), [.09, thick, thick * 1.12, thick * 1.1, thick, thick * .84, thick * .62, thick * .36, .008], { round: 7, flat: .72 })
      }
      f.both(s => f.on(O.brow[s]).shaped((x, y, z) => [x - .16 * z * z, y - .1 * z * z, z], () => f.rock(rock, [0, 0, 0], [.34, .22, .72], 61 + s, { rough: .12 }).ball(moss, [-.06, .13, 0], [.27, .13, .6], { round: 14 })))
      // Crystals have grown out of its head in two places. They stand on its skin, with their feet in a little rubble.
      f.on(O.head)
      const grow = (a: number, b: number, up: number, work: () => void) => {
        const at = grown(h[0] + 1.5 * cos(b) * cos(a), h[1] + 1.95 * sin(b), 1.95 * cos(b) * sin(a)), wx = cos(b) * cos(a), wy = sin(b) + up, wz = cos(b) * sin(a), l = hypot(wx, wy, wz), u: Vec = [wx / l, wy / l, wz / l], m = hypot(u[0], u[2]) || 1, s: Vec = [-u[2] / m, 0, u[0] / m], e: Vec = [s[1] * u[2] - s[2] * u[1], s[2] * u[0] - s[0] * u[2], s[0] * u[1] - s[1] * u[0]]
        f.shaped((x, y, z) => [at[0] + s[0] * x + u[0] * y + e[0] * z, at[1] + s[1] * x + u[1] * y + e[1] * z, at[2] + s[2] * x + u[2] * y + e[2] * z], work)
      }
      for (const [a, b, up, r, tall] of [[1.72, 1.02, .5, .24, 1.3], [2.0, .82, .3, .17, .95], [1.42, .84, .2, .13, .68], [1.62, .78, -.1, .09, .4], [-1.8, .98, .45, .2, 1.05], [-1.46, .84, .2, .13, .7], [-2.0, .8, .1, .1, .5]] as const) grow(a, b, up, () => { f.gem(quartz, [0, -.2, 0], r, tall); for (let k = 0; k < 4; k++) { const w = k * 1.7 + a * 5, q = r * (.62 + .3 * hash(k + a * 7)); f.rock(k % 2 ? rock : deep, [cos(w) * r * 1.05, -.02, sin(w) * r * 1.05], [q, q * .62, q * .9], Math.floor(a * 10) + k + 90, { rough: .18 }) } })
      // Behind his ears stand a few pines that nobody has planted.
      f.on(O.body)
      for (const [x, y, z, size, seed] of [[-1.5, 3.06, 2.62, 1.0, 1], [-2.0, 2.86, 3.3, .68, 2], [-1.35, 3.06, -2.66, .8, 3]] as const) {
        f.rod(paint(0x5a4a40, ROCK, .1), [x, y - .1, z], .075 * size, .03 * size, .9 * size, { round: 7 })
        for (let k = 0; k < 4; k++) { const r = (.44 - .09 * k) * size, low = y + (.28 + .3 * k) * size, tall = (.5 - .04 * k) * size; f.shaped((px, py, pz) => { const a = Math.atan2(pz - z, px - x), t = (py - low) / tall, s = 1 + (.16 * sin(a * 5 + seed + k * 2) + .1 * sin(a * 9 + k)) * (1 - t); return [x + (px - x) * s, py - (1 - t) * .07 * size * (1 + sin(a * 5 + seed + k * 2)), z + (pz - z) * s] }, () => f.turned(paint(k % 2 ? 0x50624c : 0x485a48, WOVEN, .05), [x, low, z], [[0, .09 * size], [r * .6, .04 * size], [r, 0], [r * .62, tall * .42], [r * .26, tall * .8], [0, tall]], { round: 18, crease: 2 })) }
      }
      f.on(O.hand).rock(rock, [0, .1, 0], [.42, .78, .82], 71, { rough: .13 }).rock(earth, [-.1, -.9, 0], [.5, 1.1, .7], 72, { rough: .14 }); O.finger.forEach((bone_, k) => f.on(bone_).rock(rock, [0, .32, 0], [.24, .46, .22], 74 + k, { rough: .12 }).rock(rock, [.03, .92, 0], [.2, .38, .19], 79 + k, { rough: .12 }))
    } }
}

// ---- somebody with a halo, from the lantern hall --------------------------------------------------------------
function attendant(seed: number): Figure {
  const robe = paint(pick([0xe9dcc0, 0xd8cde0, 0xe6d3b4], seed), WOVEN, .22), white = paint(0xf6f0e2, WOVEN, .22), gold = paint(0xd6a852, METAL, .7), light = paint(0xffe3a0, LAMP, .8), b: Build = { ...XIAN, hip: .98, thigh: .47, shin: .43, waist: .15, left: undefined, neck: [.012, .45, 0], shoulder: [-.012, .37, .155], arm: .3, fore: .27 }, at: Vec = [.02, .17, 0]
  const { rest, pose } = biped(b, LAP + 4, (out, d) => { lap(out, LAP, smooth(d.sit)); out.hang(RING, HEAD, [-.02, .39 + sin(d.now * .9) * .01, 0], turn(0, .16 + .03 * sin(d.now * .6), 0)); out.live[RING] = .75 + .2 * sin(d.now) })
  lap(rest, LAP, 0)
  return {
    bones: LAP + 4, rest, pose, alive: true, reads: true, eyes: 1.78, r: .3, speed: 1.0, stride: b.stride, colors: [0xd9b25c, 0xffe6a8], face: { ...radiantFace(at, .96), heavy: .1 },
    build(f) {
      skirted(f, b, robe, [[.12, -.3], [.21, -.93], [.22, -.935], [.223, -.92], [.2, -.7], [.17, -.4], [.145, -.15], [.124, .05], [.112, .15]], { first: LAP, wide: 1.08, folds: 8, deep: .055, soft: .82 }); f.on(HIPS).drape(skirt(b.thigh, .82, LAP), () => f.shaped((x, y, z) => { const a = Math.atan2(z, x), s = 1 + .055 * (cos(a * 8) * .7 + cos(a * 13 + 2) * .4); return [x * s, y, z * s] }, () => f.turned(gold, [0, 0, 0], [[.219, -.9], [.226, -.9], [.224, -.872], [.217, -.872]], { round: 40, wide: 1.08 })))
      f.turned(gold, [0, .09, 0], [[.112, 0], [.128, .003], [.126, .03], [.11, .034]], { round: 30, wide: 1.1 }).block(white, [.13, -.13, 0], [.012, .44, .08], { edge: .4 })
      f.on(CHEST).shaped((x, y, z) => [x * .82, y, z], () => f.turned(robe, [0, 0, 0], [[.113, -.05], [.124, .06], [.145, .2], [.153, .3], [.14, .365], [.1, .415], [.055, .45]], { round: 28, wide: 1.13, crease: 1.4 })).turned(white, [.006, .385, 0], [[.075, 0], [.092, .012], [.088, .055], [.074, .05]], { round: 24 })
      f.both(s => { f.on(FOOT[s]).ball(gold, [.04, -b.ankle * .5, 0], [.1, .034, .038], { round: 10 }).on(ARM[s]).drape(along(b.arm, HAND[s]), () => f.turned(robe, [0, 0, 0], [[.03, -b.arm - b.fore * .7], [.078, -b.arm - b.fore * .98], [.083, -b.arm - b.fore], [.082, -b.arm - b.fore * .96], [.066, -b.arm - b.fore * .5], [.055, -b.arm - .02], [.054, -b.arm * .8], [.055, -b.arm * .4], [.058, 0], [.044, .03], [0, .04]], { round: 18, crease: 1.1 })).on(HAND[s]); f.bent(white, [[0, -b.fore * .5, 0], [0, -b.fore, 0]], [.029, .025], { round: 8 }); hand(f, s, paint(0xcfc4ea, PLAIN, .35), .92, .7) })
      f.on(HEAD).rod(paint(0xcfc4ea, PLAIN, .35), [-.004, -.05, 0], .036, .035, .12, { round: 12, open: true }); skull(f, paint(0xd2c7ea, FACE, .35), at, [.103, .14, .098], { chin: .32 }); f.ball(paint(0xd2c7ea, FACE, .35), [.116, .15, 0], [.012, .026, .01], { round: 10 }).ball(white, [-.018, .19, 0], [.111, .14, .107], { round: 24, from: .48, turn: [0, .6, 0] }).hoop(gold, [-.004, .226, 0], .106, .006, { round: 30, turn: [0, .3, 0] }).both(() => f.ball(paint(0xcfc4ea, PLAIN, .35), [-.006, .185, .098], [.015, .042, .01], { round: 8 }))
      f.on(RING).hoop(light, [0, 0, 0], .13, .0075, { round: 40 })
    } }
}

// ---- soldiers and buildings of the game as they are -----------------------------------------------------------
/** Somebody from the battlefield. He brings his own way of standing and walking, and no face. */
const HOMES: readonly (readonly [RaceId, Readonly<Record<string, unknown>>])[] = [['human', HUMAN], ['swarm', SWARM], ['meteor', METEOR], ['radiant', RADIANT], ['dark', DARK]]
export function unit(id: string): Figure | null {
  const model = MODELS[id]
  if (!model) return null
  const { rig } = model, idle = rig.clips.idle, walk = rig.clips.walk ?? idle, aim = rig.clips.aim ?? idle, as = (from: { q: Float32Array; p: Float32Array }) => { const body = new Body(rig.bones); body.q.set(from.q); body.p.set(from.p); return body }
  if (!idle || !walk || !aim) return null
  const frac = (v: number) => v - Math.floor(v), rest = as(idle.at(0)), tall = rig.middle * 2 * rig.size
  return {
    colors: PEOPLE[HOMES.find(([, list]) => id in list)?.[0] ?? 'human'],
    bones: rig.bones, rest, alive: true, eyes: tall * .85, r: clamp(tall * .3, .2, 4), speed: 1.6 * Math.sqrt(max(.5, rig.size)), stride: rig.stride,
    build(f) {
      model.build(f)
      // Better gear and drills are for the field: only what everybody has from the beginning is kept.
      const keep = (v: number) => { const gate = f.meta[v * 4 + 3]; return gate % 8 === 0 && Math.floor(gate / 8) % 4 === 0 }, index: number[] = []
      for (let k = 0; k < f.index.length; k += 3) if (keep(f.index[k])) index.push(f.index[k], f.index[k + 1], f.index[k + 2])
      f.index.length = 0; for (const v of index) f.index.push(v); for (let k = 3; k < f.meta.length; k += 4) f.meta[k] = 0
    },
    pose(d, out) {
      const base = d.walk > .5 ? walk.at(frac(d.gait)) : idle.at(frac(d.now / (idle.frames / 24 || 3)))
      out.q.set(base.q); out.p.set(base.p)
      if (d.wave + d.work > .5 && rig.clips.cast) { const other = rig.clips.cast.at(frac((d.waved + d.worked) / 1.6)); out.q.set(other.q); out.p.set(other.p) } else if (d.reach > .5) { const other = aim.at(0); out.q.set(other.q); out.p.set(other.p) }
      // Whoever has no face to show turns all of himself a little.
      const q = turn(clamp(d.yaw, -.6, .6) * .5, d.nod * max(0, sin(d.nodded * 7)) * -.14, 0)
      for (let b = 0; b < rig.bones; b++) out.put(b, spun(q, [out.p[b * 3], out.p[b * 3 + 1], out.p[b * 3 + 2]]), times(q, out.turned(b)))
    } }
}

/** Colours of the five peoples, for what is painted in the colours of a side. */
export const PEOPLE: Readonly<Record<RaceId, readonly [team: number, tone: number]>> = { human: [0x5d8bbd, 0x9fd4ff], swarm: [0x8a5a86, 0xffbf6a], meteor: [0xb8683c, 0xffa550], radiant: [0xd9b25c, 0xffe6a8], dark: [0x767b90, 0xb9a6ea] }
/** Whoever is on duty: people, larvae, attendants, small machines or talking stones, no two alike. */
export function crew(seed: number, race: RaceId = 'human'): Figure {
  const n = 1 + Math.floor(hash(seed) * 97)
  return race === 'swarm' ? larva(n) : race === 'radiant' ? attendant(n) : race === 'dark' ? machine(false, n) : race === 'meteor' ? shanya(n) : folk(n)
}
/** The voices with a body. The old recording is a thing, see `props.ts`, and the narrator is nobody. */
export const CAST: Readonly<Partial<Record<Voice, () => Figure>>> = { cendeng, xiaohui: () => larva(0), xianzhao, lingqi: () => machine(true, 7), shanya: () => shanya(0), laoshan, muhou, recruit, crew: () => folk(3) }
