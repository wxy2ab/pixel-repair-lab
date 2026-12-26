// The second shape of the great bosses: where on a body, whatever its build, a crown, wings, a wheel and shoulder pieces belong, and how
// all this moves with him and by itself. The places are measured once on each kind of body, as it stands at rest.
import type { BossAspect } from '../../hero-towers/bossDuels'
import { MANTLES, PINCER } from '../art/kin/mantles'
import { type Quat, times, turn } from '../art/moves'
import { Smith, type Vec } from '../art/smith'
import type { Form, Model } from '../scene/cast'
import { SIZE, X, Z } from '../scene/skin'
import { MATTER } from './duelsMatter'
import { facing, fract, type Held, type Props, spin } from './duelsProps'
import type { Foe } from './foes'
import { clamp, cos, ease, max, min, sin, springy } from './world'

const PI = Math.PI, TAU = PI * 2
/** A spot on a bone, and two more to tell from them which way is ahead and up. */
interface Grip { readonly bone: number; readonly at: readonly [Vec, Vec, Vec] }
export interface Fit { readonly brow: Grip; readonly back: Grip; readonly pads: readonly [Grip, Grip] | null; /** Of the head, and of all that spreads. */ readonly brim: number; readonly span: number; readonly hands: readonly Grip[]; readonly winged: boolean }
/** Bodies that do not go on two legs, or wear something on the head: bone of the head, bone of the back; ahead, up, how wide the brow is and how far to one side; where the back is. */
const ODD: Readonly<Record<string, { head?: number; back?: number; brow?: readonly [x: number, y: number, wide: number, z?: number]; spine?: readonly [x: number, y: number]; winged?: boolean; level?: boolean; span?: number }>> = {
  wolf: { head: 3, back: 0, brow: [.62, .68, .2], level: true }, boarrider: { head: 22, back: 21, brow: [.24, 1.52, .26] }, wyvern: { head: 6, back: 0, brow: [.8, .95, .2], level: true, winged: true }, bat: { head: 3, back: 1, brow: [.16, .33, .17], winged: true }, gargoyle: { head: 3, back: 1, brow: [.36, .84, .26], winged: true },
  spider: { head: 0, back: 4, brow: [.12, .37, .2], level: true }, scarab: { head: 1, back: 4, brow: [.1, .25, .13], level: true }, mudling: { head: 1, back: 1, brow: [.02, .8, .34] }, emberling: { head: 1, back: 1, brow: [0, .38, .3] },
  dragon: { level: true, winged: true }, crab: { level: true }, scorpion: { level: true }, krakenspawn: { level: true }, foxspirit: { level: true }, wolfrider: { level: true },
  // The tortoise carries a town on the shell, so the crown belongs on the head; of the hydra's heads the middle one wears it.
  tortoise: { head: 6, back: 0, brow: [2.08, 1.24, .32], level: true }, hydra: { head: 30, back: 0, brow: [1.14, 2.42, .34, .13], level: true }, slimeking: { back: 98, spine: [-.52, 1.34] }, yeti: { head: 2, back: 1, brow: [.6, 2.02, .36] },
}
const cache = new Map<Form, Fit>()
export function fitOf(form: Form, name: string): Fit {
  let fit = cache.get(form); if (fit) return fit
  const { model } = form, rest = (model.rig.clips.idle ?? Object.values(model.rig.clips)[0]!).at(0), f = new Smith(2), odd = ODD[name.split(':')[0]] ?? {}; model.build(f)
  const boxes = new Map<number, number[]>(), all: Vec[] = []
  for (let k = 0; k < f.p.length; k += 3) { const b = f.meta[k / 3 * 4], s = rest.s[b], p = rest.spot(b, [f.p[k] * s, f.p[k + 1] * s, f.p[k + 2] * s]) as Vec; all.push([p[0], p[1], p[2]]); const q = boxes.get(b) ?? [9, -9, 9, -9, 9, -9]; p.forEach((v, i) => { q[i * 2] = min(q[i * 2], v); q[i * 2 + 1] = max(q[i * 2 + 1], v) }); boxes.set(b, q) }
  const grip = (bone: number, p: Vec): Grip => { const o = rest.spot(bone, [0, 0, 0]), s = max(.001, rest.s[bone]), axes = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vec[]).map(v => { const r = rest.spot(bone, v); return [r[0] - o[0], r[1] - o[1], r[2] - o[2]] }), into = (q: Vec): Vec => { const d = [q[0] - o[0], q[1] - o[1], q[2] - o[2]]; return axes.map(a => (a[0] * d[0] + a[1] * d[1] + a[2] * d[2]) / s) as unknown as Vec }; return { bone, at: [into(p), into([p[0] + .2, p[1], p[2]]), into([p[0], p[1] + .2, p[2]])] } }
  const [x0, x1, , y1, z0, z1] = form.box, two = model.rig.bones >= 18 && boxes.has(2) && boxes.has(1) && odd.head === undefined && !odd.level, top = form.points.top, mouth = form.points.mouth, level = odd.level ?? (x1 - x0 > y1 * 1.35)
  let head = odd.head ?? top?.[0] ?? (two ? 2 : mouth ? mouth[0] : 0); if (!boxes.has(head)) head = 0; let back = odd.back ?? (boxes.has(1) && model.rig.bones >= 18 && !level ? 1 : 0); if (!boxes.has(back)) back = 0
  let brow: Vec, brim: number
  if (odd.brow && head === (odd.head ?? head)) { brow = [odd.brow[0], odd.brow[1], odd.brow[3] ?? 0]; brim = odd.brow[2] }
  else {
    // Horns and plumes stand high, but few of a head's corners are up there.
    const own = head || boxes.size > 1 ? all.filter((_, k) => f.meta[k * 4] === head) : all, ys = own.map(p => p[1]).sort((a, b) => a - b), low = ys[0], high = ys[Math.floor(ys.length * (own === all ? .985 : .86))], skull = own.filter(p => p[1] > high - (high - low) * (own === all ? .16 : .45) && p[1] <= high + .02), xs = skull.map(p => p[0]).sort((a, b) => a - b), zs = skull.map(p => Math.abs(p[2])).sort((a, b) => a - b), mid = xs[Math.floor(xs.length * .42)] ?? 0
    brow = [mid, high, 0]; brim = clamp((zs[Math.floor(zs.length * .6)] ?? .12) * 2, y1 * .1, y1 * .19)
    if (top) { const p = rest.spot(top[0], top[1].map(v => v * rest.s[top[0]]) as unknown as Vec); brow = [p[0], min(p[1], high + brim * .4), 0] }
  }
  // A body all of one piece may carry a tail or several necks over its back: the back is where the first gap above the belly begins.
  let ridge = 0; if (boxes.size === 1) { const mid = (x0 + x1) / 2, over = all.filter(p => Math.abs(p[0] - mid) < (x1 - x0) * .16 && Math.abs(p[2]) < (z1 - z0) * .22).map(p => p[1]).sort((a, b) => a - b); ridge = over[over.length - 1] ?? y1 * .6; for (let k = 1; k < over.length; k++) if (over[k - 1] > y1 * .22 && over[k] - over[k - 1] > y1 * .09) { ridge = over[k - 1]; break } }
  const c = boxes.get(back) ?? [x0, x1, 0, y1, z0, z1], tall = max(y1, (x1 - x0) * .72), spine: Vec = odd.spine && back === odd.back ? [odd.spine[0], odd.spine[1], 0] : level ? [(c[0] + c[1]) / 2 - (c[1] - c[0]) * .05, ridge ? ridge * .94 : c[3] - (c[3] - c[2]) * .12, 0] : back || boxes.size > 1 ? [c[0] + (c[1] - c[0]) * .14, c[2] + (c[3] - c[2]) * .66, 0] : [x0 * .55, y1 * .62, 0]
  const span = (odd.span ?? .32) * tall * (odd.winged ? .72 : 1), arms = two && boxes.has(3) && boxes.has(5) ? [3, 5].map(b => { const q = boxes.get(b)!, s = Math.sign(q[4] + q[5]); return grip(1, [(q[0] + q[1]) / 2, q[3] - .02, s * (min(Math.abs(q[4]), Math.abs(q[5])) + (q[5] - q[4]) * .42)]) }) as [Grip, Grip] : null
  const hands = two && model.rig.bones >= 18 && boxes.has(4) ? [4, 6].filter(b => boxes.has(b)).map(b => { const q = boxes.get(b)!; return grip(b, [(q[0] + q[1]) / 2, q[2] + (q[3] - q[2]) * .2, (q[4] + q[5]) / 2]) }) : [grip(head, [brow[0] + brim, brow[1] - brim * .5, 0])]
  cache.set(form, fit = { brow: grip(head, brow), back: grip(back, spine), pads: arms, brim, span, hands, winged: !!odd.winged }); return fit
}
const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0]
/** Where a grip is in the world just now, and which way it is turned. */
function held(p: Props, f: Foe, g: Grip): { x: number; y: number; z: number; q: Quat } {
  const { crowd } = p.w, { form, n } = f.actor; crowd.spot(form, n, g.bone, g.at[0], A); crowd.spot(form, n, g.bone, g.at[1], B); crowd.spot(form, n, g.bone, g.at[2], C)
  return { x: A[0], y: A[1], z: A[2], q: facing(B[0] - A[0], B[1] - A[1], B[2] - A[2], C[0] - A[0], C[1] - A[1], C[2] - A[2]) }
}
export const handsOf = (p: Props, f: Foe, fit: Fit) => fit.hands.map((g): [number, number, number] => { const h = held(p, f, g); return [h.x, h.y, h.z] })

/** Everything he wears in his second shape. `open` runs from 0 to 1 while it unfolds, `cast` tells how far he is with a spell. */
export function wear(p: Props, f: Foe, fit: Fit, aspect: BossAspect, tier: number, open: number, cast: number, look: { x: number; z: number } | null, parts: Held[]) {
  const { w } = p, { now } = w, mantle = MANTLES[aspect], m = MATTER[aspect], own = f.actor.n[SIZE], big = own * fit.span * (.88 + .07 * tier), k = springy(open), id = f.e.id; parts.length = 0
  const put = (model: Model, x: number, y: number, z: number, q: Quat, size: number, squash = 1) => { p.put(model, x, y, z, q, size, { seed: .3, squash, flash: max(0, .6 - open * 1.2) }); parts.push({ model, x, y, z, size }) }
  const back = held(p, f, fit.back), brow = held(p, f, fit.brow), beat = now * 1.7 + id, near = w.near(f.x, f.y + f.tall * .6, f.z, f.tall); if (!near) return
  // The crown hovers over the brow and breathes.
  const brim = own * fit.brim * 1.2 * k, [ux, uy, uz] = spin(brow.q, 0, 1, 0), lift = brim * (.06 + .05 * sin(beat)); put(mantle.crown, brow.x + ux * lift, brow.y + uy * lift, brow.z + uz * lift, brow.q, brim)
  if (mantle.wings) {
    const share = aspect === 'tide' ? .74 : aspect === 'stone' ? .84 : 1, slow = aspect === 'stone' || aspect === 'grove' || aspect === 'frost', flap = slow ? .035 * sin(beat) : aspect === 'venom' ? .08 * sin(beat * .8) : .17 * sin(beat * 1.5) + .05, up = (1 - ease(open)) * 1.15 - cast * (slow ? .06 : .3), fold = (1 - ease(open)) * .7 + (aspect === 'venom' ? 0 : .12)
    for (const [i, s] of [1, -1].entries()) {
      const q = times(back.q, turn(s * fold, 0, -s * (up + flap))), [ox, oy, oz] = spin(back.q, -.06, 0, s * .1), x = back.x + ox * big, y = back.y + oy * big, z = back.z + oz * big; put(mantle.wings[i], x, y, z, q, big * k * share)
      // Pincers have jaws, and jaws snap.
      if (mantle.more && aspect === 'venom') { const end = PINCER[3], [ex, ey, ez] = spin(q, end[0], end[1], end[2] * s), gape = .34 + .16 * sin(beat * 2 + i) + .5 * cast - (fract(now * .31 + i * .4) < .05 ? .4 : 0); for (const j of [1, -1]) put(mantle.more, x + ex * big * k, y + ey * big * k, z + ez * big * k, times(q, times(turn(s * .25, -.35, 0), turn(0, j * gape, j < 0 ? PI : 0))), big * .78 * k) }
    }
  }
  if (mantle.wheel) { const [ox, oy, oz] = spin(back.q, -.24, .16, 0), roll = aspect === 'storm' ? .1 * sin(beat * .9) : now * (aspect === 'sun' ? .35 : -.22) * (1 + cast * 2), size = big * (aspect === 'storm' ? 1.12 : 1) * k; put(mantle.wheel, back.x + ox * big, back.y + oy * big, back.z + oz * big, times(back.q, turn(0, 0, roll)), size); if (aspect === 'storm' && w.often(5 + 14 * cast)) { const a = -.82 + Math.floor(Math.random() * 7) * .7, spot = (b: number) => { const [x, y, z] = spin(back.q, -.24, .16 + sin(b) * 1.1, cos(b) * 1.1); return { x: back.x + x * big, y: back.y + y * big, z: back.z + z * big } }; w.fx.bolt([spot(a), spot(a + .7)], m.main, .07, .13, { jag: .8, forks: 1, hits: false }) } }
  if (fit.pads) for (const [i, g] of fit.pads.entries()) { const h = held(p, f, g), [ox, oy, oz] = spin(h.q, 0, 1, 0), up = .05 * big; put(mantle.pads[i], h.x + ox * up, h.y + oy * up, h.z + oz * up, h.q, big * .92 * k) }
  // Things that circle him.
  for (let j = 0; j < mantle.moons + (tier > 2 && mantle.moons ? 1 : 0); j++) { const a = now * .9 + j / (mantle.moons + (tier > 2 ? 1 : 0)) * TAU + id, d = (f.wide * .72 + .38 * own * fit.span) * k, y = f.y + f.tall * (.5 + .16 * sin(a * 2 + j)); put(mantle.moon, f.x + cos(a) * d, y, f.z + sin(a) * d, turn(a + now * .6, aspect === 'void' ? 0 : now * .7 + j, 0), big * (aspect === 'void' ? .46 : .27) * (.85 + .3 * fract(j * .618)) * k) }
  if (mantle.blades) {
    const pair = aspect !== 'tide', long = big * (aspect === 'blood' ? 1.15 : 1.35) * k, rise = .16 * sin(beat * .8)
    for (const s of pair ? [1, -1] : [1]) {
      if (aspect === 'blood') { const [ox, oy, oz] = spin(back.q, -.2, .3 + rise * .3, s * .1); put(mantle.blades, back.x + ox * big, back.y + oy * big, back.z + oz * big, times(back.q, times(turn(0, 0, -s * (.72 + .08 * sin(beat)) + s * cast * .5), turn(-s * PI / 2, PI / 2, 0))), long); continue }
      const [ox, oy, oz] = spin(back.q, .1 + .3 * cast, .1 + rise + .3 * cast, s * (1.22 + .1 * sin(beat * .7))); put(mantle.blades, back.x + ox * big, back.y + oy * big, back.z + oz * big, times(back.q, times(turn(0, PI / 2 - .12 - 1.1 * ease(cast)), turn(0, 0, now * (.5 + 3 * cast)))), long)
    }
  }
  if (mantle.more && aspect === 'void') { const [ox, oy, oz] = [ux, uy, uz].map(v => v * brim * (1.5 + .08 * sin(beat))), x = brow.x + ox, y = brow.y + oy, z = brow.z + oz, yaw = look ? Math.atan2(look.z - z, look.x - x) : f.actor.yaw, wink = fract(now * .23 + id * .3); put(mantle.more, x, y, z, turn(yaw, look ? -.42 : -.12), brim * 1.25, wink < .035 ? max(.1, Math.abs(wink / .0175 - 1)) : 1 + cast * .15) }
  if (open > .6) m.breath(w, back.x, back.y, back.z, big * .62)
  // The ground knows him as well.
  if (!f.e.def.flying) m.omen(w, f.actor.n[X], f.actor.n[Z], .7 + f.wide * .62, .55 * clamp(open), .55)
}
/** Everything he will put on, so that nobody waits for it when he does. */
export const wardrobe = (aspect: BossAspect): Model[] => { const { crown, wings, wheel, pads, moon, blades, more } = MANTLES[aspect]; return [crown, ...(wings ?? []), wheel, ...pads, moon, blades, more].filter((m): m is Model => !!m) }
