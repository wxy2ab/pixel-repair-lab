// What a player has earned and wears into battle: a banner over the own core, a pattern on the ground around it, a lamp beside it, the
// way the own radar draws its round, and a tint for the accent lights. It is there to be looked at and changes nothing: it lies below
// every ring and sign that means something, keeps away from the bar over the core, and never touches the colour of a side.
import type { Scene } from '@babylonjs/core/scene'
import { EMBER, FLESH, GEM, LAMP, METAL, PLAIN, paint, TEAM, type Paint, type Vec } from '../art/forge'
import type { Battle } from '../engine'
import type { SHAPES, Slot } from '../honours/types'
import type { Side } from '../types'
import type { Shape, Workshop } from './kit'
import { Layer, QUAD, type Form } from './layer'
import { COMMON, LIGHT, type Light } from './shade'
import { stand, type Solids } from './solid'
import { cast, DONE, FORGED, Smith, type Figure, type Glow } from './things'
import type { Veils } from './veils'

/** How a reward looks, as it is written in `Reward.look`. */
export interface Look { shape: string; color: string; second?: string }
/** What is worn, one thing in each place. */
export type Regalia = Partial<Record<Extract<Slot, 'banner' | 'halo' | 'lamp' | 'sweep' | 'paint'>, Look>>
type Of<K extends keyof typeof SHAPES> = (typeof SHAPES)[K][number]

// ---- colours -------------------------------------------------------------------------------------------------
const parts = (hex: string) => { const n = parseInt(hex.slice(1), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255] as const }
const linear = (hex: string) => parts(hex).map(v => (v / 255) ** 2.2) as [number, number, number]
const numberOf = (rgb: readonly number[]) => rgb.reduce((sum, v) => sum * 256 + Math.max(0, Math.min(255, Math.round(v))), 0)
/** Lamps are drawn much brighter than their paint, so the paint has to be darker than the light one wants to see. */
const lampOf = (hex: string, most = 158) => { const rgb = parts(hex), top = Math.max(...rgb, 1); return paint(numberOf(rgb.map(v => v * Math.min(1, most / top))), LAMP) }
/** The same colour, but about as bright as all the others: patterns on the ground have to show on sand as well as on ice. */
const even = (hex: string, want = .56) => { const rgb = linear(hex), [r, g, b] = rgb, luma = r * .2126 + g * .7152 + b * .0722, by = Math.min(2.4, want / Math.max(.02, luma)); return rgb.map(v => Math.min(1, v * by)) as [number, number, number] }
const solidOf = (hex: string, kind = PLAIN, gloss = .4) => paint(numberOf(parts(hex)), kind, gloss)
const hueOf = ([r, g, b]: readonly number[]) => Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b)
/** The accent light of a side with some of the player's own paint in it: never all of it, and hardly any if it would look like the lights of the others. */
export function painted(tone: string, look: Look | undefined, foe: string) {
  if (!look) return tone
  const own = parts(tone), new_ = parts(look.color), other = parts(foe), d = Math.abs(hueOf(new_) - hueOf(other)), far = Math.min(d, Math.PI * 2 - d), grey = Math.max(...new_) - Math.min(...new_) < 40, by = grey ? .5 : far < .6 ? .2 : far < 1 ? .4 : .68
  return '#' + numberOf(own.map((v, k) => v + (new_[k] - v) * by)).toString(16).padStart(6, '0')
}

/** What goes onto bodies and buildings. Paint that comes near the colour of the other side gets paler and greyer, but it is always there. */
export function dyed(look: Look, foe: string): string {
  const new_ = parts(look.color), d = Math.abs(hueOf(new_) - hueOf(parts(foe))), far = Math.min(d, Math.PI * 2 - d), grey = Math.max(...new_) - Math.min(...new_) < 40, by = grey ? 0 : Math.max(0, Math.min(.62, (1 - far) * .8)), mean = new_[0] * .3 + new_[1] * .55 + new_[2] * .15
  return '#' + numberOf(new_.map(v => v + (mean * .7 + 74 - v) * by)).toString(16).padStart(6, '0')
}

// ---- the lamp beside the core, and the pole of the banner ------------------------------------------------------
const iron = paint(0x4d5763, METAL, .45), brass = paint(0xa9854a, METAL, .6), stone = paint(0x8b8780, PLAIN, .12), wax = paint(0xd8cfbb, PLAIN, .4), own = paint(0xffffff, TEAM, .4), soot = paint(0x25282e, PLAIN, .2)
/** The lights of the five, and how high the lamp of the little lighthouse sits. */
const FIVE = ['#8fc6e8', '#e0a860', '#f2dc98', '#c98f58', '#c9a0b4'], BEACON = 2.26
/** What a prism scatters over the ground around it. */
const SPECKS: readonly Glow[] = [[1.5, .2, '#c9a0b4'], [1.95, 1.5, '#e0c078'], [1.45, 2.5, '#a8c8a0'], [2.1, 3.6, '#8fc6e8'], [1.6, 4.6, '#e0a878'], [2.0, 5.5, '#b0a8d8']].map(([r, a, c]) => ({ at: [Math.cos(a as number) * (r as number), 0, Math.sin(a as number) * (r as number)] as Vec, r: 0, rgb: linear(c as string).map(v => v * 2.6) as [number, number, number], rule: 0, t: 0, many: 1, floats: false, pool: .5 }))
/** How many of the five are lit: one after the other, then all of them for a while, then they go out the same way. */
const watch = (now: number) => { const t = now % 14; return Math.max(0, Math.min(1, t < 9 ? t / 4.6 : (12.6 - t) / 3)) }
const TAU = Math.PI * 2, around = (a: number, r: number, y = 0): Vec => [Math.cos(a) * r, y, Math.sin(a) * r], ringed = (many: number, work: (a: number, k: number) => void, from = 0) => { for (let k = 0; k < many; k++) work(from + k / many * TAU, k) }
function foot(f: Smith, band: Paint, r = .72) { f.turned(stone, [0, 0, 0], [[r, 0], [r, .14], [r * .86, .22], [r * .8, .3]], { round: 14 }).hoop(own, [0, .24, 0], r * .92, .05, { round: 20 }).turned(band, [0, .3, 0], [[r * .7, 0], [r * .62, .1], [r * .34, .2]], { round: 14 }) }
/** Each gets the light, the metal around it, and the same light as a colour one can paint with. */
const LAMPS: Record<Of<'lamp'>, (f: Smith, light: Paint, body: Paint, bright: Paint) => void> = {
  lantern(f, light, body) {
    // An old lantern for the hand, hung up beside the core. It sways a little.
    foot(f, body); f.rod(iron, [0, .4, 0], .09, .065, 2.5, { round: 8 }).bent(iron, [[0, 2.8, 0], [0, 3.16, .08], [0, 3.28, .4], [0, 3.16, .76]], .05, { round: 6 }).bent(iron, [[0, 2.2, 0], [0, 2.62, .16], [0, 3.2, .3]], .032, { round: 5 }).ball(brass, [0, 2.92, 0], [.09, .09, .09], { round: 8 })
    f.joint('dangle', [0, 3.14, .76], () => {
      f.bent(iron, [[0, 3.14, .76], [0, 2.98, .76]], .02, { round: 5 }).hoop(brass, [0, 2.84, .76], .14, .028, { round: 12, turn: [0, 0, Math.PI / 2] }).turned(body, [0, 2.46, .76], [[.4, 0], [.36, .08], [.14, .24], [.08, .32], [0, .34]], { round: 6 }).turned(body, [0, 1.56, .76], [[.12, 0], [.38, .06], [.4, .16], [.3, .18]], { round: 6 })
      f.lamp('always', () => f.turned(light, [0, 1.72, .76], [[.2, 0], [.3, .24], [.27, .6], [.12, .74]], { round: 12 }).glow([0, 2.06, .76], 1.6, light, 3.8)); ringed(6, a => f.bent(iron, [[Math.cos(a) * .33, 1.7, .76 + Math.sin(a) * .33], [Math.cos(a) * .4, 2.05, .76 + Math.sin(a) * .4], [Math.cos(a) * .3, 2.48, .76 + Math.sin(a) * .3]], .024, { round: 5 }))
    })
  },
  candle(f, light, body) {
    // It has burned through twenty waves: what is left is one finger high, in a wide pool of its own wax.
    foot(f, body); f.turned(brass, [0, .5, 0], [[.12, 0], [.1, .2], [.34, .34], [.72, .4], [.76, .54], [.67, .54], [.34, .46], [0, .46]], { round: 18 }).hoop(brass, [0, .98, .86], .15, .04, { round: 12, turn: [0, Math.PI / 2, 0] })
    f.turned(wax, [0, .95, 0], [[.6, 0], [.54, .08], [.4, .13], [.33, .24], [.31, .5], [.27, .56], [.2, .5], [0, .47]], { round: 16 }); ringed(6, (a, k) => f.rod(wax, around(a, .335, 1.04), .075, .045, .22 + k % 3 * .1, { round: 7 }), .4)
    f.rod(soot, [0, 1.4, 0], .024, .018, .18, { round: 5 }).joint('flame', [0, 1.5, 0], () => f.lamp('won', () => f.turned(light, [0, 1.5, 0], [[.03, 0], [.18, .2], [.16, .42], [.06, .72], [0, .9]], { round: 10 }))).lamp('won', () => f.glow([0, 1.9, 0], 1.8, light, 4.2))
  },
  egg(f, light, body, bright) {
    // Somebody inside is turning over: the bright patches wander round the shell.
    foot(f, body); ringed(7, (a, k) => f.bent(body, [around(a, .56, .3), around(a + .3, .74, .9), around(a + .7, .6, 1.5 + k % 2 * .22)], [.08, .06, .02], { round: 6 }))
    f.joint('breathe', [0, .46, 0], () => f.lamp('always', () => f.turned({ ...bright, c: numberOf([16, 8, 0].map(n => (bright.c >> n & 255) * .62)), kind: FLESH, gloss: .6 }, [0, .46, 0], [[.12, 0], [.44, .22], [.56, .62], [.5, 1.08], [.32, 1.48], [.12, 1.68], [0, 1.72]], { round: 18 }).glow([0, 1.35, 0], 1.7, light, 3.4)))
    f.joint('turret', [0, 1.1, 0], () => f.lamp('always', () => { f.ball(light, [.375, 1.2, 0], [.19, .34, .28], { round: 12 }).ball(light, [.3, 1.72, .14], [.13, .17, .17], { round: 10 }).ball(light, [-.39, .98, .2], [.15, .22, .2], { round: 10 }).ball(light, [-.3, 1.5, -.28], [.14, .16, .15], { round: 10 }) }))
  },
  prism(f, light, body, bright) {
    foot(f, body); ringed(3, a => f.bent(body, [around(a, .4, .4), around(a, .62, 1.1), around(a, .42, 1.62)], [.07, .06, .02], { round: 6 }))
    // A splinter of light between three blades of glass that go round it slowly.
    const glass = { ...bright, kind: GEM, gloss: .95 }
    f.joint('turret', [0, 2, 0], () => { f.lamp('always', () => f.gem(light, [0, 2.02, 0], .25, 1.5, { sides: 6 }).glow([0, 2.02, 0], 1.7, light, 3.6)); ringed(3, a => f.at(around(a, .4, 2), [-a, 0, .1], () => f.block(glass, [0, 0, 0], [.1, 1.25, .34], { edge: .3, taper: [.7, .3] }))); ringed(3, a => f.gem(glass, around(a, .56, 1.42), .09, .36, { sides: 5 }), .52) })
  },
  gear(f, light, body) {
    foot(f, body); f.both(() => f.bent(iron, [[.1, .4, .34], [0, 1.1, .42], [0, 1.95, .36]], .08, { round: 6 }))
    f.joint('wheel', [0, 1.95, 0], () => { f.hoop(body, [0, 1.95, 0], .66, .16, { round: 24, tall: 1.3, turn: [0, 0, Math.PI / 2] }); f.at([0, 1.95, 0], () => { ringed(10, a => f.block(body, [Math.cos(a) * .84, Math.sin(a) * .84, 0], [.24, .24, .2], { edge: .14 })); ringed(5, a => f.bent(iron, [[Math.cos(a) * .2, Math.sin(a) * .2, 0], [Math.cos(a) * .6, Math.sin(a) * .6, 0]], .05, { round: 5 })) }) })
    f.lamp('always', () => f.ball(light, [0, 1.95, 0], [.28, .28, .22], { round: 14 }).glow([0, 1.95, 0], 1.5, light, 3.4))
  },
  ember(f, light, body) {
    ringed(3, a => f.bent(iron, [around(a, .78, 0), around(a, .5, .7), around(a, .62, 1.34)], .075, { round: 6 })); f.hoop(own, [0, .56, 0], .5, .05, { round: 18 }).turned(body, [0, 1.1, 0], [[.2, 0], [.56, .16], [.74, .5], [.8, .56], [.72, .56], [.5, .4], [0, .36]], { round: 16 })
    f.lamp('always', () => { ringed(7, (a, k) => f.rock({ ...light, kind: EMBER }, around(a, .4, 1.6 + k % 2 * .06), [.2, .16, .2], 700 + k, { rough: .16, fine: 0 })); f.rock({ ...light, kind: EMBER }, [0, 1.7, 0], [.3, .24, .3], 710, { rough: .16, fine: 0 }).glow([0, 1.85, 0], 1.7, light, 3.8) })
    f.joint('flame', [0, 1.74, 0], () => f.lamp('won', () => ringed(3, a => f.turned(light, around(a, .16, 1.74), [[.03, 0], [.11, .14], [.08, .3], [0, .54]], { round: 8 }))))
  },
  beacon(f, light, body) {
    foot(f, stone, .8); f.turned(wax, [0, .3, 0], [[.52, 0], [.44, .62]], { round: 14 }).turned(body, [0, .92, 0], [[.45, 0], [.39, .5]], { round: 14 }).turned(wax, [0, 1.42, 0], [[.4, 0], [.34, .5]], { round: 14 }).turned(iron, [0, 1.9, 0], [[.36, 0], [.58, .08], [.58, .14], [0, .14]], { round: 14 }).block(iron, [.47, .56, 0], [.08, .5, .26], { edge: .2 })
    f.joint('turret', [0, BEACON, 0], () => f.lamp('always', () => f.turned(light, [0, 2.04, 0], [[.2, 0], [.26, .2], [.2, .44], [0, .46]], { round: 12 }).glow([0, BEACON, 0], 1.6, light, 3.8)).both(() => f.rod(brass, [0, BEACON, .2], .15, .19, .1, { round: 10, turn: [0, 0, Math.PI / 2] }))); ringed(6, a => f.rod(iron, around(a, .36, 2.02), .02, .02, .52, { round: 5 })); f.turned(body, [0, 2.52, 0], [[.46, 0], [.38, .16], [.14, .34], [0, .4]], { round: 14 }).ball(brass, [0, 2.96, 0], [.07, .07, .07], { round: 8 })
  },
  five(f, light, body) {
    // One light for each of the five who stand watch together. They come on one after the other.
    f.turned(stone, [0, 0, 0], [[1.02, 0], [1.02, .14], [.92, .22], [.86, .3]], { round: 20 }).hoop(own, [0, .24, 0], .97, .05, { round: 26 }).turned(body, [0, .3, 0], [[.44, 0], [.38, .1], [.16, .18], [.12, .5], [.2, .56], [0, .66]], { round: 12 }); void light
    FIVE.forEach((tint, k) => { const a = (k + .5) / 5 * TAU, x = Math.cos(a) * .68, z = Math.sin(a) * .68, y = 1.35 - Math.cos(a) * .5, lamp = lampOf(tint); f.rod(iron, [x, .3, z], .055, .04, y - .3, { round: 7 }).turned(body, [x, y - .04, z], [[.05, 0], [.2, .07], [.21, .14], [.1, .14]], { round: 10 }).nth(k, 5, () => f.turned(lamp, [x, y + .08, z], [[.1, 0], [.18, .15], [.11, .34], [0, .42]], { round: 10 }).glow([x, y + .24, z], .95, lamp, 2.4)).bent(iron, [[x, y + .1, z - .2], [x, y + .56, z - .1], [x, y + .56, z + .1], [x, y + .1, z + .2]], .018, { round: 5 }) })
  },
}
/** Everything flies on the same kind of pole; only what sits on its top differs. */
const POLE = 9.6
function pole(f: Smith, shape: Of<'banner'>, main: Paint, second: Paint) {
  f.turned(stone, [0, 0, 0], [[.62, 0], [.62, .16], [.5, .26], [.42, .5]], { round: 12 }).hoop(own, [0, .3, 0], .5, .05, { round: 18 }).rod(iron, [0, .3, 0], .13, .07, POLE - .3, { round: 8 }); for (const y of [2.6, 5.4]) f.rod(own, [0, y, 0], .135, .13, .34, { round: 10 })
  f.turned(brass, [0, POLE - .08, 0], [[.1, 0], [.17, .06], [.09, .14]], { round: 10 })
  if (shape === 'egg') f.ball(second, [0, POLE + .3, 0], [.18, .25, .18], { round: 12 })
  else if (shape === 'sun') f.ball(second, [0, POLE + .28, 0], [.16, .16, .16], { round: 12 }).at([0, POLE + .28, 0], () => ringed(8, a => f.gem(brass, [Math.cos(a) * .3, Math.sin(a) * .3, 0], .05, .2, { sides: 4, turn: [0, 0, 0] })))
  else if (shape === 'gear') f.hoop(second, [0, POLE + .3, 0], .2, .08, { round: 12, turn: [0, 0, Math.PI / 2] })
  else if (shape === 'peak') f.gem(second, [0, POLE + .34, 0], .2, .6, { sides: 4 })
  else if (shape === 'gate') f.hoop(second, [0, POLE + .34, 0], .24, .05, { round: 18, turn: [Math.PI / 2, 0, Math.PI / 2] })
  else f.gem(brass, [0, POLE + .3, 0], .12, .58, { sides: 4, tip: .7 })
  if (shape === 'long') f.pipe(brass, [-.1, POLE - .32, 0], .05, .05, 2.2, 8).ball(brass, [2.12, POLE - .32, 0], [.08, .08, .08], { round: 8 })
  void main
}
const LAMP_NAME = 'worn-lamp', POLE_NAME = 'worn-pole'
/** The workshop of the things of a task, and what the player wears besides. */
export function wardrobe({ lamp, banner }: Regalia = {}): Workshop {
  const made = new Map<string, Figure>(), make = (name: string) => {
    const f = new Smith()
    if (name === LAMP_NAME) (LAMPS[lamp!.shape as Of<'lamp'>] ?? LAMPS.lantern)(f, lampOf(lamp!.color), solidOf(lamp!.second ?? '#7d6a4a', METAL, .5), solidOf(lamp!.color))
    else pole(f, banner!.shape as Of<'banner'>, solidOf(banner!.color), solidOf(banner!.second ?? '#d8c08a', METAL, .55))
    return cast(f)
  }
  const mine = (name: string) => name === LAMP_NAME ? !!lamp : name === POLE_NAME && !!banner
  return { has: name => FORGED.has(name) || mine(name), shape: (name, level) => { if (!mine(name)) return FORGED.shape(name, level); let figure = made.get(name); if (!figure) made.set(name, figure = make(name)); return figure } }
}

// ---- the cloth of the banner -----------------------------------------------------------------------------------
const CLOTHS: Record<Of<'banner'>, { wide: number; tall: number }> = { swallow: { wide: 4.4, tall: 2.3 }, long: { wide: 1.9, tall: 4.4 }, square: { wide: 3.3, tall: 2.9 }, pennant: { wide: 3, tall: 3.9 }, gate: { wide: 3.9, tall: 2.6 }, egg: { wide: 3.9, tall: 2.6 }, sun: { wide: 3.9, tall: 2.6 }, gear: { wide: 3.9, tall: 2.6 }, peak: { wide: 3.9, tall: 2.6 } }
const BANNERS = Object.keys(CLOTHS), SHEET: Form = (() => { const position: number[] = [], index: number[] = [], w = 18, h = 6; for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) position.push(i / w, j / h, 0); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, b = a + w + 1; index.push(a, a + 1, b + 1, a, b + 1, b) } return { position, index } })()
const CLOTH_VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection;
out vec2 vUv; out vec3 vWorld; out vec3 vNormal; flat out vec4 vMain; flat out vec4 vSecond; flat out vec4 vSize;
void main() {
  // It is held by the pole; farther out its lower edge swings towards whoever looks down on the field, or he would see nothing but its edge.
  float u = position.x, v = position.y, w = world1.x, h = world1.y, yaw = world1.z, hand = world1.w, kind = world2.w, wave, slope; vec3 way = vec3(cos(yaw), 0, sin(yaw)) * hand, to = vec3(-sin(yaw), 0, cos(yaw)), p;
  if (kind == 1.) { float t = 1. - v; wave = sin(t * 5. - uTime * 2.1 + u * 1.2) * .2 * t; slope = 0.; p = world0.xyz + way * (u * w + .06) - vec3(0, t * h, 0) + to * (wave + t * h * .34); }
  else {
    // Three small ones on one pole have a mind of their own each, and beat against one another when the wind is strong.
    float n = kind == 3. ? floor(min(v * 3., 2.99)) : 0., high = kind == 3. ? h / 3. : h, on = n * 2.1, gust = kind == 3. ? 1.35 : 1.;
    wave = (sin(u * 6.6 - uTime * 3. * gust + v * 1.1 + on) * .3 + sin(u * 12.5 - uTime * 4.6 + on) * .07) * smoothstep(0., .35, u) * gust; slope = (cos(u * 6.6 - uTime * 3. * gust + v * 1.1 + on) * 1.98) * smoothstep(0., .35, u) / w;
    p = world0.xyz + way * u * w * .97 - vec3(0, (1. - v) * h + u * u * high * (.14 + .05 * sin(uTime * .8 + on)), 0) + to * (wave + (1. - v) * h * .5 * smoothstep(-.12, .5, u));
  }
  vNormal = normalize(to * 1. + vec3(0, .5, 0) - way * slope); vUv = position.xy; vWorld = p; vMain = world2; vSecond = world3; vSize = vec4(w, h, world0.w, 0.); gl_Position = viewProjection * vec4(p, 1.);
}`
const CLOTH = LIGHT + /* glsl */`
in vec2 vUv; in vec3 vWorld; in vec3 vNormal; flat in vec4 vMain; flat in vec4 vSecond; flat in vec4 vSize;
void main() {
  float kind = vMain.w, u = vUv.x, v = vUv.y, mid = abs(v * 2. - 1.), mark = 0., line = 0.; vec2 q = (vUv - vec2(.52, .5)) * vec2(vSize.x / vSize.y, 1.) * 2.; if (hash2(floor(gl_FragCoord.xy)) > vSecond.w) discard;
  float asp = vSize.x / vSize.y, e = max(abs(q.x) - asp, abs(q.y) - 1.); vec3 main = vMain.rgb, second = vSecond.rgb;
  if (kind < .5) { if (u > 1. - .3 * (1. - mid)) discard; line = step(.3, mid) * step(mid, .46); mark = step(u, .34) * step(length((vUv - vec2(.2, .5)) * vSize.xy) , .52); }
  else if (kind < 1.5) {
    // Five pieces of cloth, each from somewhere else, and no seam like the other.
    if (v < .13 * (1. - abs(u * 2. - 1.))) discard; if (v < .05 && fract(u * 7.) < .16) discard;
    float d = (1. - v) * 5., k = min(4., floor(d)), f = fract(d), x = u * vSize.x, seam = (floor(d + .5) - d) * vSize.y / 5., s = floor(d + .5); vec2 m = vec2(x, f * vSize.y / 5.);
    line = k < .5 ? 0. : k < 1.5 ? .5 : k < 2.5 ? .12 : k < 3.5 ? .78 : .3;
    if (k == 1.) line += .3 * step(.5, fract(m.y * 4.)); else if (k == 2.) line += .7 * step(length(fract(m * 2.6) - .5), .2); else if (k == 3.) line -= .4 * step(.62, fract((m.x + m.y) * 2.4)); else if (k == 0.) line += .8 * step(abs(length(m - vec2(vSize.x * .5, .44)) - .22), .055) + .8 * step(length(m - vec2(vSize.x * .5, .44)), .07);
    float st = s < 1.5 ? step(abs(seam), .035) * step(.42, fract(x * 5.)) : s < 2.5 ? step(abs(seam - (abs(fract(x * 3.4) - .5) - .25) * .4), .03) : s < 3.5 ? step(abs(abs(seam) - abs(fract(x * 4.) - .5) * .25), .026) : step(length(vec2((fract(x * 5.5) - .5) / 5.5, seam)), .05);
    if (s > .5 && s < 4.5) { line = mix(line, k == 3. || s == 3. ? 0. : 1., st); } line = max(line, step(.9, abs(u * 2. - 1.)) * .9);
  }
  else if (kind < 2.5) {
    // A hundred and sixty-five stars, fifteen by eleven. There is not much cloth to be seen between them.
    vec2 g = vUv * vec2(15., 11.), c = floor(g), o = fract(g) - .5 + (vec2(hash2(c), hash2(c + 7.3)) - .5) * .26; float px = fwidth(g.x) + fwidth(g.y), a = atan(o.y, o.x) + hash2(c + 1.7) * 6.2832, R = (.4 + .16 * hash2(c + 3.1)) * (.5 + .5 * pow(abs(fract(a / 6.2832 * 5.) - .5) * 2., 1.6));
    mark = mix(smoothstep(px * .5, -px * .5, length(o) - R), .46, smoothstep(.5, 1.1, px)) * (.78 + .22 * sin(uTime * .9 + hash2(c) * 40.));
  }
  else if (kind < 3.5) {
    float n = floor(min(v * 3., 2.99)), m = abs(fract(min(v * 3., 2.99)) * 2. - 1.) * 1.12; if (m > 1. - u * .97) discard;
    line = n > 1.5 ? 0. : n > .5 ? 1. : .5; float edge = step(1. - u * .97 - .2, m), dot_ = step(length(vec2(u - .24, (m) * .5 / 3. * 1.) * vSize.xy), .24); line = mix(line, n > 1.5 ? 1. : n > .5 ? 0. : 1., max(edge * .9, dot_)); mid = 0.;
  }
  else {
    float r = length(q), a = atan(q.y, q.x); line = step(-.13, e);
    if (kind < 4.5) {
      // A door that stands ajar, and what falls through it.
      float side = abs(q.x + .1), arch = q.y < .16 ? side - .52 : length(q - vec2(-.1, .16)) - .52, low = q.y + .66, in_ = step(arch, 0.) * step(0., low);
      mark = step(abs(arch - .065), .065) * step(0., low) + in_ * (.16 + .2 * step(abs(abs(q.x + .32) - .1), .02) * step(abs(q.y + .1), .34)); float slit = q.x - .16; mark = mix(mark, 1., in_ * step(abs(slit), .075)); mark = max(mark, step(low, 0.) * step(-.27, low) * step(abs(slit + low * .5), .075 - low * .8));
      mark = max(mark, step(length(q - vec2(.03, -.16)), .045) * .9);
    }
    else if (kind < 5.5) {
      // An egg that beats time.
      float d = length(q * vec2(1.32, q.y > 0. ? .94 : 1.18)), up = abs(atan(q.y, abs(q.x))); mark = step(d, .6) + step(abs(r - .74), .045) * step(up, .5) + step(abs(r - .95), .045) * step(up, .36);
      mark = min(mark, 1.) - step(d, .6) * .75 * (step(length((vec2(abs(q.x), q.y) - vec2(.15, .06)) * vec2(1., 1.7)), .055) + step(abs(length(q - vec2(0., -.06)) - .11), .02) * step(q.y, -.09));
    }
    else if (kind < 6.5) { mark = step(r, .33) + step(.44, r) * step(r, .76) * step(abs(fract(a / 6.2832 * 8.) - .5), .5 - .38 * smoothstep(.2, .8, r)) * step(abs(fract(a / 6.2832 * 8.) - .5), .2); line = max(line, .55 * step(-.42, abs(q.x) - asp + abs(q.y) - 1.)); }
    else if (kind < 7.5) { mark = step(r, .5 + .16 * step(.5, fract(a / 6.2832 * 8.))) * step(.2, r); line *= step(.46, fract((q.x + q.y) * 1.9)); }
    else { q *= 1. + .035 * sin(uTime * .9); float d = max(-q.y - .5, abs(q.x) * .78 + q.y - .56), g = max(-q.y - .5, abs(q.x - .52) * .78 + q.y - .12); mark = step(min(d, g), 0.) * (1. - step(.16 + .1 * abs(fract(q.x * 2.6) - .5), q.y) * step(q.y, .24 + .1 * abs(fract(q.x * 2.6) - .5))); }
  }
  // The edge at the pole has the colour of the side, whatever else is on it.
  vec3 base = mix(main, second, clamp(kind > .5 && kind < 1.5 || kind > 2.5 && kind < 3.5 ? line : line * .85 + mark, 0., 1.)); base = mix(base, uTeams[int(vSize.z + .5)], step(u * vSize.x, .3) * step(kind, .5) + step(u * vSize.x, .3) * step(1.5, kind) + step(.93, v) * step(.5, kind) * step(kind, 1.5));
  float weave = .94 + .06 * noise2(vUv * vec2(vSize.x, vSize.y) * 34.); vec3 v_ = normalize(uEye - vWorld), n = normalize(vNormal); if (dot(n, v_) < 0.) n = -n;
  // Some of the sun comes through the cloth.
  vec3 c = lit(base * weave, n, v_, vWorld, 1., .12, 0., 1.) + base * uSunColor * .1 * max(0., -dot(n, uSunWay)); outColor = vec4(finished(hazy(c, vWorld)), 1.);
}`

// ---- the pattern around the core ----------------------------------------------------------------------------------
const HALOS: readonly Of<'halo'>[] = ['ring', 'dashes', 'twelve', 'petals', 'orbit', 'steps', 'waves', 'teeth', 'strata']
const HALO_VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection;
out vec2 vP; flat out vec4 vMain; flat out vec4 vSecond; flat out vec4 vMore;
void main() { vP = position.xy * (world0.w + .4); vMain = world1; vSecond = world2; vMore = vec4(world3.xyz, world0.w); gl_Position = viewProjection * vec4(world0.x + vP.x, world0.y, world0.z + vP.y, 1.); }`
const HALO = COMMON + /* glsl */`
in vec2 vP; flat in vec4 vMain; flat in vec4 vSecond; flat in vec4 vMore; layout(location = 0) out vec4 outColor;
float px; float line(float d, float w) { return smoothstep(w + px, w - px * .3, abs(d)); }
void main() {
  px = max(fwidth(vP.x), fwidth(vP.y)); float r = length(vP), from = vMore.x, to = vMore.w, mid = (from + to) * .5, a = atan(vP.y, vP.x) - vMore.y, t = a / 6.2832, kind = vMain.w, w = max(.07, px * .7), slow = uTime * .006, p = 0., q = 0.; if (r < from - .3 || r > to + .4) discard;
  if (kind < .5) {
    // A path worn bright by those who walk it at night: somebody has just gone past.
    float n = 52., k = floor(t * n), f = (fract(t * n) - .5) * 6.2832 / n * r, o = r - mid - (mod(k, 2.) - .5) * .56, d = length(vec2(f * .62, o)) - .13, gone = fract(uTime * .021 - (k + .5) / n);
    p = line(r - to + .2, w * 1.5) + line(r - from - .5, w) + smoothstep(px, -px, d) * (.22 + .78 * smoothstep(.42, 0., gone) * smoothstep(0., .02, gone)); q = smoothstep(from, mid, r) * smoothstep(to, mid, r) * .3;
  }
  else if (kind < 1.5) {
    // Five watches: before one of them ends, the next has begun.
    float k = fract(t + .5) * 5., f = fract(k), on = fract(uTime / 13. - floor(k) / 5.), lit = smoothstep(0., .06, on) * smoothstep(.31, .23, on); p = (line(r - mid, .26) * (.42 + .9 * lit) + smoothstep(1.1, .2, abs(r - mid)) * lit * .3) * smoothstep(.05, .06, f) * smoothstep(.95, .94, f); q = line(r - from - .3, w) + line(r - to + .1, w) * .7;
  }
  else if (kind < 2.5) { float d = length(vec2((fract(t * 12.) - .5) * .5236 * r, r - mid)), beat = .82 + .18 * sin(uTime * .7 + floor(t * 12.) * .52); p = smoothstep(.36 + px, .36 - px, d) * beat + smoothstep(1.5, .3, d) * .3 * beat; q = line(d - .64, w) + line(r - mid, w * .6) * step(.64, d) * .7; }
  else if (kind < 3.5) { float k = abs(cos(t * 6.2832 * 6.)), R = mix(from + .2, to, pow(k, .7)); p = line(r - R, w * 1.2) + smoothstep(R, from, r) * .22 * step(r, R); float k2 = abs(sin(t * 6.2832 * 6.)), R2 = mix(from, to - .9, pow(k2, .7)); q = line(r - R2, w); }
  else if (kind < 4.5) {
    // Five lights on one round, all equally far from each other.
    float f = fract(t * 5. - uTime * .055) - .5, along = f * 1.2566 * r, d = length(vec2(along, r - mid)); p = (smoothstep(.34 + px, .34 - px, d) + smoothstep(1.5, .2, d) * .45 + line(r - mid, .13) * step(along, 0.) * exp(along * .5) * .9) * 1.35; q = line(r - mid, w * .7) * .8 + line(r - from - .35, w * .6) * .6 + line(r - to + .25, w * .6) * .6;
  }
  else if (kind < 5.5) {
    // Twenty steps that wind outwards, twice around.
    for (float i = 0.; i < 2.; i++) { float k = floor(fract(t) * 10.) + i * 10., f = fract(t * 10.), R = mix(from + .1, to - .15, k / 19.), ends = smoothstep(.02, .035, f) * smoothstep(.98, .965, f), slab = ends * smoothstep(.4 + px, .4 - px, abs(r - R)); if (mod(k, 2.) < .5) p += slab * (.5 + .45 * k / 19.); else q += slab * (.5 + .45 * k / 19.); p += line(r - R - .4, w * .8) * ends * .6; }
  }
  else if (kind < 6.5) { for (float i = 0.; i < 4.; i++) { float age = fract(uTime * .085 + i * .25), l = line(r - mix(from - .1, to, age) - .12 * sin(t * 6.2832 * 9. + i * 1.57), w * 1.5) * smoothstep(0., .22, age) * smoothstep(1., .66, age); if (mod(i, 2.) > .5) q += l; else p += l; } }
  else if (kind < 7.5) {
    // One wheel in the teeth of another.
    float k = fract(t * 22. + slow * 22.), up = smoothstep(.16, .27, k) * smoothstep(.77, .66, k), R = mix(mid - .42, mid + .42, up); p = line(r - R + .13, w * 1.3) + smoothstep(R - .1, R - 1.1, r) * 0. + step(r, R - .13) * smoothstep(from + .1, R, r) * .24 + line(r - from - .3, w * .7); q = line(r - R - .13, w * 1.3) + step(R + .13, r) * smoothstep(to, R, r) * .24 + line(r - to + .15, w * .7);
  }
  else { float b = (r - from) / (to - from), s = b * 4.2 + (noise2(vP * .55 + 7.) - .5) * 2.4, k = floor(s), e = abs(fract(s) - .5); float in_ = smoothstep(0., .12, b) * smoothstep(1., .85, b); p = smoothstep(.12, .05, e) * in_; q = (mod(k, 2.) < .5 ? .22 : .08) * in_; }
  // Dim enough to be forgotten: whatever has something to say lies above it and shines brighter.
  p = clamp(p, 0., 1.); q = clamp(q, 0., 1.); vec3 c = mix(vSecond.rgb, vMain.rgb, p / max(.001, p + q)); float cover = clamp(max(p, q * .85), 0., 1.) * vMore.z * .42, bed = smoothstep(from - .3, from + 1., r) * smoothstep(to + .4, to - .9, r) * vMore.z * .17; if (max(cover, bed) < .004) discard;
  #ifdef DIRECT
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  #endif
  // It lies on a faint shade of its own, so that it can be told from sand of the same colour.
  outColor = vec4(c * cover, cover + bed * (1. - cover));
}`

// ---- the round of the radar ------------------------------------------------------------------------------------------
const SWEEPS: readonly Of<'sweep'>[] = ['ring', 'double', 'spokes', 'dots', 'waves', 'ticks', 'petals']
const SWEEP_VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection;
out vec2 vP; flat out vec4 vMain; flat out vec4 vSecond; flat out vec2 vAge;
void main() { float age = (uTime - world0.w) / world2.x; if (age < 0. || age >= 1.) { gl_Position = vec4(0, 0, -2, 1); return; } vP = position.xy; vMain = world1; vSecond = world3; vAge = vec2(age, world0.z); gl_Position = viewProjection * vec4(world0.x + vP.x * world0.z, .06, world0.y + vP.y * world0.z, 1.); }`
const SWEEP = COMMON + /* glsl */`
in vec2 vP; flat in vec4 vMain; flat in vec4 vSecond; flat in vec2 vAge; layout(location = 0) out vec4 outColor;
float line(float d, float w) { return smoothstep(w, 0., abs(d)); }
void main() {
  float r = length(vP), k = vAge.x, a = atan(vP.y, vP.x), t = a / 6.2832, kind = vMain.w, R = 1. - pow(1. - min(1., k * 1.5), 2.), back = R - r, p, q = 0.; if (r > 1.) discard;
  // Every one of them has a front as strong as the ordinary one, wherever it comes to pieces.
  float front = line(r - R, .02) * 1.6; p = front;
  if (kind < .5) p = line(r - R, .013) * 2.1;
  else if (kind < 1.5) q = line(r - R + .11, .019) * 1.6 * step(.11, R);
  else if (kind < 2.5) { float d = abs(fract(t * 12. + k * .3) - .5) / 12. * 6.2832 * r; q = line(d, .012) * step(r, R) * smoothstep(.03, .3, r) * 1.1; }
  else if (kind < 3.5) { float n = 84., step_ = 6.2832 / n * r, d = length(vec2((fract(t * n) - .5) * step_, r - R)), size = clamp(step_ * .36, .006, .021); p = smoothstep(size, size * .5, d) * 2.2; d = length(vec2((fract(t * n + .5) - .5) * step_, r - R + .048)); q = smoothstep(size * .7, size * .35, d) * 1.7; }
  else if (kind < 4.5) { float a = t * 6.2832 * 26.; p = line(r - R - .008 * sin(a - k * 9.), .019) * 1.6; q = line(r - R + .055 + .013 * sin(a + 1.2 - k * 7.), .009) + line(r - R + .105 + .015 * sin(a + 2.6 - k * 5.), .008) * .7; }
  else if (kind < 5.5) { float n = 60., s = t * n + floor(k * 16.), big = step(mod(floor(s), 5.), .5); q = smoothstep(.12, .06, abs(fract(s) - .5) * r) * step(0., back) * step(back, .04 + .04 * big) * 1.2; }
  else { float R5 = R * (.72 + .28 * pow(abs(cos(t * 15.708)), .62)), in_ = R5 - r; p = line(in_, .02) * 1.6; q = smoothstep(.2, 0., in_) * step(0., in_) * .34 + line(in_ - .07, .008) * .8; }
  float glow = smoothstep(1., .6, k); vec3 c = (vMain.rgb * p + vSecond.rgb * q) * glow; outColor = vec4(finished(c), min(1., (p + q) * glow * .4));
}`

export class Worn {
  private readonly cloth: Layer | null; private readonly halo: Layer | null; private readonly rounds: Layer | null
  private left = 1; private fallen = 0
  constructor(scene: Scene, light: Light, private readonly battle: Battle, private readonly side: Side, private readonly regalia: Regalia) {
    const { banner, halo, sweep } = regalia
    this.cloth = banner ? new Layer(scene, light, 'banner', SHEET, 1, CLOTH_VERTEX, CLOTH, { lit: true }) : null
    this.halo = halo ? new Layer(scene, light, 'halo', QUAD, 1, HALO_VERTEX, HALO, { mixed: true, order: 7 }) : null
    this.rounds = sweep ? new Layer(scene, light, 'rounds', QUAD, 6, SWEEP_VERTEX, SWEEP, { mixed: true, order: 11 }) : null
  }
  /** Where things stand on the rim of the core: towards the back of the base, the tall one (`up` is 1) farther from whoever looks, the small one nearer, so that the core hides neither. */
  private rim(yaw: number, up: number): [number, number] {
    const { battle: { field, sides }, side } = this, { core } = sides[side], [ax, ay] = field.ahead[side], ux = Math.sin(yaw), uy = -Math.cos(yaw), along = ax * ux + ay * uy
    // Where the road leads up or down the picture, the back of the base is no place to be seen: there they stand to the left and the right.
    const [x, y] = Math.abs(along) > .7 ? [Math.cos(yaw) * -up * .92 + ux * up * .4, Math.sin(yaw) * -up * .92 + uy * up * .4] : [-ax * .62 + ux * up * .78, -ay * .62 + uy * up * .78], d = Math.hypot(x, y) || 1
    return [core.x + x / d * 5.25, core.y + y / d * 5.25]
  }
  /** `yaw` is how the picture is turned as a whole, not where a drone happens to look. */
  frame(solids: Solids, veils: Veils, step: number, real: number, now: number, yaw: number) {
    const { regalia: { banner, halo, lamp }, battle: { sides }, side } = this, { core } = sides[side]
    if (!core.alive) this.fallen += step
    this.left = Math.max(0, Math.min(1, this.left + (core.alive ? 1 : -1) * real * 1.2))
    const at = (x: number, z: number, seed: number) => ({ ...stand({ x, z, side, seed, turn: yaw + Math.PI / 2, gone: this.fallen }), state: DONE, share: 1 })
    if (lamp) { const [x, y] = this.rim(yaw, -1), o = at(x, y, .3); o.aim = now * .35
      // A gear turns about the axis that runs across the figure, and is seen from the side.
      if (lamp.shape === 'gear') o.turn = yaw + .35
      if (lamp.shape === 'five') o.share = watch(now)
      solids.put(LAMP_NAME, 1, o); if (core.alive) { const { glows, tall } = solids.shape(LAMP_NAME, 1) as Shape as Figure; veils.put({ thing: lamp.shape === 'beacon' ? 'beacon' : '', level: 1, glows, tall, stand: o }, 1, now); if (lamp.shape === 'prism') veils.put({ thing: '', level: 1, glows: SPECKS, tall, stand: { ...o, turn: o.aim } }, 1, now) } }
    if (banner) {
      const [x, y] = this.rim(yaw, 1), kind = Math.max(0, BANNERS.indexOf(banner.shape)), { wide, tall } = CLOTHS[BANNERS[kind] as Of<'banner'>], [r, g, b] = linear(banner.color), [r2, g2, b2] = linear(banner.second ?? '#e8dcc0'), hand = (x - core.x) * Math.cos(yaw) + (y - core.y) * Math.sin(yaw) < 0 ? -1 : 1
      // The cloth flies away from the core, or it would lie behind the bar that shows its strength.
      solids.put(POLE_NAME, 1, { ...at(x, y, .7), turn: yaw + (hand < 0 ? Math.PI : 0) })
      this.cloth!.begin(); if (this.left > .02) this.cloth!.push(x, POLE - (kind === 1 ? .36 : .12), y, side, wide, tall, yaw, hand, r, g, b, kind, r2, g2, b2, this.left); this.cloth!.end()
    }
    if (halo) { const [r, g, b] = even(halo.color), [r2, g2, b2] = even(halo.second ?? halo.color, .5); this.halo!.begin(); if (this.left > .02) this.halo!.push(core.x, .04, core.y, 9.1, r, g, b, Math.max(0, HALOS.indexOf(halo.shape as Of<'halo'>)), r2, g2, b2, 0, 6.2, yaw - Math.PI / 2, this.left, 0); this.halo!.end() }
    this.rounds?.flush(now)
  }
  /** The own radar begins its round. False if it is the ordinary one. */
  sweep(x: number, y: number, now: number) {
    const { sweep } = this.regalia; if (!sweep || !this.rounds) return false
    const [r, g, b] = linear(sweep.color).map(v => v * 1.5), [r2, g2, b2] = linear(sweep.second ?? sweep.color).map(v => v * 1.5), kind = Math.max(0, SWEEPS.indexOf(sweep.shape as Of<'sweep'>))
    // Some of them say that there is one ring, or two, and nothing else.
    for (const [far, seconds, power] of kind < 3 ? [[58, 2.6, .85]] : [[58, 2.6, .8], [30, 1.6, .6]]) this.rounds.keep(now + seconds, x, y, far, now, r * power, g * power, b * power, kind, seconds, 0, 0, 0, r2 * power, g2 * power, b2 * power, 0)
    return true
  }
  dispose() { this.cloth?.dispose(); this.halo?.dispose(); this.rounds?.dispose() }
}
/** Everything that can be drawn, by its place: nothing in \`honours/types.ts\` may be missing here. */
export const DRAWN = { banner: BANNERS, halo: HALOS as readonly string[], lamp: Object.keys(LAMPS), sweep: SWEEPS as readonly string[], paint: ['plain'] } as const
