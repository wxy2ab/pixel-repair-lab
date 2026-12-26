// Skeletons of everything that does not walk on two legs: wolves, boars and dragons, birds and moths, spiders and crabs, slimes,
// many-headed things, wagons. And a way to put several bodies together: a rider and his mount, four men and their ram.
import { Body, type Clip, type ClipName, clamp, ease, lerp, loop, once, plus, type Quat, type Rig, spun, step, STRIKE, times, track, turn, wave, type Six, type Key } from './moves'
import type { Vec } from './smith'

const PI = Math.PI
type Three = [number, number, number]
/** Back, landed, through, home: see the blows of the two-legged. */
const beats = (rest: readonly number[], back: readonly number[], land: readonly number[], after: readonly number[]): Key[] => [[0, rest], [.26, back, 'o'], [.36, back], [STRIKE, land, 'i'], [.6, after, 'o'], [.72, after], [1, rest]]
const mirrored = (side: number, yaw: number, pitch: number, roll: number) => side ? turn(-yaw, pitch, -roll) : turn(yaw, pitch, roll)

// ---- on four legs, on two legs with wings, or in the air ------------------------------------------------------------
export interface Limb { at: Vec; foot: readonly [x: number, z: number]; a: number; b: number; /** From the heel down to the toes. */ c: number }
export type Blow = 'bite' | 'gore' | 'claw' | 'claws' | 'rear' | 'pounce' | 'tail' | 'peck' | 'breath' | 'dive' | 'butt'
export interface Creature {
  /** Height of the hips above the ground, and how far ahead of them the shoulders are. */
  high: number; long: number
  neck: { at: Vec; parts: number; long: number; up: number }
  tail?: { at: Vec; parts: number; long: number; up: number }
  front?: Limb; hind?: Limb
  wing?: { at: Vec; parts: readonly [number, number, number]; beat: number; often: number; fold?: number }
  /** Hovers instead of standing. */
  flies?: boolean
  gait?: 'prowl' | 'trot' | 'lumber' | 'hop'
  blows: readonly [Blow, Blow?, Blow?]
  cast?: Blow | 'howl'
  seat?: Vec
}
export interface Bones { BODY: 0; CHEST: number; NECK: number[]; HEAD: number; JAW: number; TAIL: number[]; FRONT: readonly [readonly number[], readonly number[]]; HIND: readonly [readonly number[], readonly number[]]; WING: readonly [readonly number[], readonly number[]]; SEAT: number }
interface Stand { body: Six; bend: Three; neck: Three; head: Three; jaw: number; tail: [yaw: number, pitch: number, curl: number]; feet: [x: number, y: number, z: number, tilt: number][]; wing: [raise: number, fold: number, lag: number]; swing?: number }
type Way = (s: Stand, t: number) => void
const cache = new Map<string, { rig: Rig; bones: Bones }>()
/** Motions that only one animal knows, laid over its stance. */
export type Posture = Stand
export type Habits = Partial<Record<ClipName, { frames: number; seconds: number; loop?: boolean; way(s: Posture, t: number): void }>>
export function creature(build: Creature, own?: Habits) { if (own) return grown(build, own); const key = JSON.stringify(build); let made = cache.get(key); if (!made) cache.set(key, made = grown(build)); return made }
function grown(build: Creature, own: Habits = {}): { rig: Rig; bones: Bones } {
  const { high, long, neck, tail, front, hind, wing, flies = false, gait = 'trot', blows, cast, seat = [long * .5, 0, 0] } = build
  let n = 2; const take = (many: number) => Array.from({ length: many }, () => n++)
  const NECK = take(neck.parts), HEAD = n++, JAW = n++, TAIL = take(tail?.parts ?? 0), FRONT = front ? [take(3), take(3)] as const : [[], []] as const, HIND = hind ? [take(3), take(3)] as const : [[], []] as const, WING = wing ? [take(3), take(3)] as const : [[], []] as const, SEAT = n++, bones: Bones = { BODY: 0, CHEST: 1, NECK, HEAD, JAW, TAIL, FRONT, HIND, WING, SEAT }
  const legs = [...front ? [[front, FRONT, -1] as const] : [], ...hind ? [[hind, HIND, 1] as const] : []]
  const rest = (): Stand => ({ body: [0, 0, 0, 0, 0, 0], bend: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], jaw: .04, tail: [0, 0, 0], feet: legs.flatMap(([leg]): Stand['feet'] => [[leg.foot[0], 0, leg.foot[1], 0], [leg.foot[0], 0, -leg.foot[1], 0]]), wing: flies ? [.05, 0, 0] : [.1, 1, 0] })
  const solve = (s: Stand, before?: Stand) => {
    const pose = new Body(n)
    pose.put(0, [s.body[0] * high, high + s.body[1] * high, s.body[2] * high], turn(s.body[3], s.body[4], s.body[5]))
    pose.hang(1, 0, [long, 0, 0], turn(s.bend[0], s.bend[1], s.bend[2]))
    // The neck rises in an arch, each part a little less than the one before; the head stays level by itself.
    const each = 1 / neck.parts; let on = 1, at = neck.at, pitch = 0
    NECK.forEach((bone, k) => { const up = (neck.up * (1 - k * each * .9) + s.neck[1] * (1 + (k ? -.2 : .2))) * (k ? .75 * each * 1.6 : 1); pose.hang(bone, on, at, turn(s.neck[0] * each, k ? up - pitch * .55 : up, s.neck[2] * each)); pitch = up; on = bone; at = [neck.long, 0, 0] })
    pose.hang(HEAD, on, at, turn(s.head[0], s.head[1] - (s.neck[1] + neck.up) * .82 - s.body[4] * .6 - s.bend[1] * .6, s.head[2])); pose.hang(JAW, HEAD, [0, 0, 0], turn(0, -s.jaw * .7))
    if (tail) {
      const lag = before ? before.body[3] - s.body[3] + (before.body[2] - s.body[2]) * 2 : 0, drop = before ? (before.body[1] - s.body[1]) * 2.2 : 0; on = 0; at = tail.at
      TAIL.forEach((bone, k) => { const f = (k + 1) / TAIL.length; pose.hang(bone, on, at, k ? turn(s.tail[0] * f + lag * f, -(s.tail[1] * .4 + s.tail[2] + drop * .3) - tail.up * .32) : times(turn(s.tail[0] * .5), turn(0, -(s.tail[1] - tail.up)))); on = bone; at = [-tail.long, 0, 0] })
    }
    legs.forEach(([leg, own, knee], pair) => {
      for (const side of [0, 1] as const) {
        const z = side ? -1 : 1, foot = s.feet[pair * 2 + side], lift = foot[3], heel = plus([foot[0] * 1, foot[1], foot[2]], spun(turn(0, lift), [-leg.c * (knee > 0 ? .42 : .12), leg.c * (knee > 0 ? .9 : .98), 0]))
        const root = pose.spot(knee > 0 ? 0 : 1, [leg.at[0], leg.at[1], leg.at[2] * z]), end = pose.limb(own[side][0], own[side][1], root, heel, [knee, .1, .14 * z], leg.a, leg.b)
        pose.put(own[side][2], end, turn(0, lift))
      }
    })
    if (wing) for (const side of [0, 1] as const) {
      const z = side ? -1 : 1, [raise, fold, lag] = s.wing, [a, b, c] = WING[side]
      pose.hang(a, 1, [wing.at[0], wing.at[1], wing.at[2] * z], mirrored(side, fold * .85, fold * .1, -(raise + fold * .75))); pose.hang(b, a, [0, 0, wing.parts[0] * z], mirrored(side, fold * -.35 + .12 * (1 - fold), 0, -(lag * 1.1 - fold * 2.0))); pose.hang(c, b, [0, 0, wing.parts[1] * z], mirrored(side, fold * 1.1 + .18 * (1 - fold), 0, -(lag * 1.5 + fold * 1.2)))
    }
    pose.hang(SEAT, 0, seat, turn(s.bend[0] * .5, s.bend[1] * .4))
    return pose
  }
  const make = (seconds: number, round: boolean, ...ways: Way[]) => { const stand = (t: number) => { const s = rest(); for (const way of ways) way(s, t); return s }; return (t: number) => solve(stand(t), stand(round ? (t - .1 / seconds + 1) % 1 : Math.max(0, t - .1 / seconds))) }
  /** The beat of the wings: arms first, then the forearms, the tips last. */
  const flap = (often: number, much = 1): Way => (s, t) => {
    if (!wing) return
    const a = t * often * PI * 2, up = Math.sin(a); s.wing = [.12 + up * wing.beat * much, .06 + .14 * Math.max(0, -Math.cos(a)) * much, Math.sin(a - 1.15) * wing.beat * .62 * much]; s.body[1] -= up * .06 * much * Math.min(1.4, wing.beat); s.body[4] += Math.cos(a) * .03 * much
  }
  const hang: Way = (s, t) => { legs.forEach(([leg, , knee], pair) => { for (const side of [0, 1]) { const f = s.feet[pair * 2 + side]; f[0] = leg.at[0] + (knee > 0 ? 0 : long) + (knee > 0 ? -.35 : .05) * (leg.a + leg.b) + wave(t, side * .3) * .02; f[1] = high - (leg.a + leg.b) * .72 + wave(t, .2 + side * .4) * .02; f[2] = (side ? -1 : 1) * leg.at[2] * 1.1; f[3] = -.7 } }) }
  const often = wing?.often ?? 1
  const breath: Way = (s, t) => { s.body[1] += wave(t * 2) * .012; s.bend[1] += wave(t * 2, .1) * .02; s.neck[1] += wave(t, .2) * .06; s.head[0] = track(t, [[0, [0]], [.16, [0]], [.28, [.5]], [.44, [.5]], [.58, [-.4]], [.76, [-.4]], [.9, [0]], [1, [0]]])[0]; s.neck[0] = s.head[0] * .4; s.tail = [wave(t * 2, .2) * .25, wave(t, .4) * .08, 0]; s.jaw = .06 + Math.max(0, wave(t * 4)) * .08; s.wing[0] += wave(t * 2) * .02 }
  const ready: Way = (s, t) => { s.body[1] -= .06 - Math.abs(wave(t)) * .02; s.bend[1] = -.08; s.neck[1] -= .18; s.jaw = .22 + wave(t, .1) * .08; s.tail = [wave(t) * .4, -.1, 0]; for (const f of s.feet) f[2] *= 1.12; if (wing && !flies) s.wing = [.35 + wave(t) * .06, .55, 0] }
  const P: { long: number; high: number; planted: number; roll: number; bob: number } = gait === 'lumber' ? { long: .62, high: .2, planted: .7, roll: .1, bob: .035 } : gait === 'prowl' ? { long: .85, high: .22, planted: .62, roll: .05, bob: .02 } : gait === 'hop' ? { long: .8, high: .3, planted: .55, roll: .04, bob: .05 } : { long: .8, high: .3, planted: .58, roll: .05, bob: .035 }
  const reach = hind ? hind.a + hind.b : front ? front.a + front.b : high
  const pacing: Way = (s, t) => {
    // Hind left, fore left, hind right, fore right.
    legs.forEach(([leg, , knee], pair) => { for (const side of [0, 1]) { const shift = legs.length < 2 ? side * .5 : gait === 'trot' ? (knee > 0 ? side : 1 - side) * .5 : (knee > 0 ? .5 - side * .5 : .75 - side * .5), [x, y, tilt] = step(t + shift, P.long * reach, P.high * reach, P.planted), f = s.feet[pair * 2 + side]; f[0] += x; f[1] = y; f[3] = tilt } })
    s.body[1] += Math.cos(t * PI * 4) * P.bob - .03; s.body[5] = wave(t) * P.roll; s.body[3] = wave(t, .25) * P.roll * .8; s.bend[0] = -wave(t, .25) * P.roll * 1.6; s.neck[1] += Math.cos(t * PI * 4 + .6) * .07; s.head[1] += Math.cos(t * PI * 4 + 1) * .05; s.tail = [wave(t, .1) * .3, Math.cos(t * PI * 4) * .06, 0]
    if (gait === 'prowl') { s.neck[1] -= .3; s.body[1] -= .06 }
  }
  const racing: Way = (s, t) => {
    // All four in one bound: gathered under the belly, then stretched out.
    legs.forEach(([leg, , knee], pair) => { for (const side of [0, 1]) { const lone = legs.length < 2, [x, y, tilt] = step(t + (lone ? side * .5 : (knee > 0 ? 0 : .46) + side * .1), (gait === 'lumber' ? 1.05 : 1.5) * reach, .4 * reach, gait === 'lumber' ? .42 : .32), f = s.feet[pair * 2 + side]; f[0] += x; f[1] = y; f[3] = tilt * 1.2 } })
    const a = t * PI * 2, much = gait === 'lumber' ? .6 : 1; s.body[1] += Math.sin(a + 1.9) * .09 * much; s.body[4] = Math.sin(a + .4) * .13 * much; s.bend[1] = -Math.sin(a + 1.2) * .24 * much; s.neck[1] += -.2 - Math.sin(a + .4) * .22 * much; s.head[1] += Math.sin(a) * .1; s.jaw = .3; s.tail = [wave(t) * .15, -.45 + Math.sin(a) * .2, 0]; s.wing[1] = .9
  }
  const strikes: Record<Blow | 'howl', Way> = {
    bite: (s, t) => { const [x, y, p, nk, hd, jaw] = track(t, beats([0, 0, 0, 0, 0, .15], [-.22, -.12, .06, .35, -.1, .5], [.42, -.1, -.1, -.35, .2, 1], [.36, -.08, -.06, -.3, 0, 0])); s.body[0] += x; s.body[1] += y; s.body[4] += p; s.neck[1] += nk; s.head[1] += hd; s.jaw = t > STRIKE && t < .62 ? Math.max(0, 1 - (t - STRIKE) * 18) : jaw; if (t > .5 && t < .8) { s.head[0] = Math.sin((t - .5) * 42) * .35 * (.8 - t) * 3; s.head[2] = s.head[0] * .8 } s.tail[0] += Math.sin(t * 9) * .3 },
    peck: (s, t) => { const [x, nk, hd, jaw] = track(t, beats([0, 0, 0, .05], [-.12, .5, .1, .2], [.26, -.75, -.4, .3], [.2, -.6, -.3, 0])); s.body[0] += x; s.neck[1] += nk; s.head[1] += hd; s.jaw = jaw; s.body[4] += -x * .5 },
    gore: (s, t) => { const [x, y, p, nk, hd] = track(t, beats([0, 0, 0, 0, 0], [-.3, -.16, -.1, -.55, -.35], [.46, -.05, .1, -.2, .15], [.4, .06, .16, .35, .6])); s.body[0] += x; s.body[1] += y; s.body[4] += p; s.neck[1] += nk; s.head[1] += hd; s.head[2] += track(t, beats([0], [-.2], [.1], [.45]))[0]; s.jaw = .3 },
    butt: (s, t) => { const [x, y, p, nk] = track(t, beats([0, 0, 0, 0], [-.35, .04, .12, .2], [.5, -.06, -.12, -.5], [.42, -.04, -.08, -.4])); s.body[0] += x; s.body[1] += y; s.body[4] += p; s.neck[1] += nk },
    claw: (s, t) => swipe(s, t, 0), claws: (s, t) => swipe(s, t, 1),
    rear: (s, t) => { const [p, x, y, nk, jaw] = track(t, beats([0, 0, 0, 0, .1], [.75, -.1, .22, .1, .8], [-.12, .16, -.14, -.25, .5], [-.06, .14, -.1, -.2, .2])); s.body[4] += p; s.body[0] += x; s.body[1] += y; s.neck[1] += nk - p * .3; s.jaw = jaw; if (front) for (const side of [0, 1]) { const f = s.feet[side], up = Math.max(0, p) * 1.25; f[0] += up * .16 * reach + (t > .4 ? .2 * reach * clamp((1 - t) * 3) : 0); f[1] = up * reach * (1.15 + side * .16) + long * Math.max(0, p) * .6; f[3] = -up * .7 } if (wing) s.wing = [.2 + Math.max(0, p) * .9, clamp(1 - Math.max(0, p) * 1.8), .2] },
    pounce: (s, t) => { const [x, y, p] = track(t, beats([0, 0, 0], [-.35, -.3, .02], [.7, .35, .2], [.6, -.12, -.1])); s.body[0] += x; s.body[1] += y; s.body[4] += p; s.jaw = .9 - t * .5; legs.forEach(([, , knee], pair) => { for (const side of [0, 1]) { const f = s.feet[pair * 2 + side], u = Math.sin(clamp((t - .34) / .3) * PI); f[0] += (knee > 0 ? -.4 : .6) * reach * u + x * high * clamp((t - .4) * 5) * clamp((1 - t) * 4); f[1] += u * reach * (knee > 0 ? .3 : .75); f[3] = -u * .8 } }) },
    tail: (s, t) => { const [yaw, y, tl] = track(t, beats([0, 0, 0], [-.7, -.08, -1.1], [1.1, -.05, 1.0], [1.45, -.04, 1.6])); s.body[3] += yaw; s.body[1] += y; s.tail[0] += tl; s.neck[0] -= yaw * .8; const c = Math.cos(yaw), k = Math.sin(yaw); for (const f of s.feet) { const [x, , z] = f; f[0] = x * c - z * k; f[2] = x * k + z * c } },
    breath: (s, t) => { const [nk, p, x, hd] = track(t, [[0, [0, 0, 0, 0]], [.28, [.6, .14, -.18, -.15], 'o'], [.36, [.62, .15, -.2, -.15]], [STRIKE, [-.25, -.05, .14, .15], 'i'], [.84, [-.3, -.05, .14, .12]], [1, [0, 0, 0, 0]]]); s.neck[1] += nk; s.body[4] += p; s.body[0] += x; s.head[1] += hd; s.jaw = t > .4 && t < .88 ? 1 : .2; if (t > STRIKE && t < .84) s.neck[0] += Math.sin((t - STRIKE) / .39 * PI * 2) * .35; if (wing && !flies) s.wing = [.5 + p, .25, .1] },
    dive: (s, t) => { const [x, y, p, nk] = track(t, beats([0, 0, 0, 0], [-.3, .45, .4, .2], [.55, -.35, -.45, -.2], [.4, -.2, .1, 0])); s.body[0] += x; s.body[1] += y; s.body[4] += p; s.neck[1] += nk; s.jaw = .8; if (wing) { const w = track(t, beats([.1, .05], [1.0, .1], [.7, .55], [-.3, .1])); s.wing = [w[0], w[1], -w[0] * .2] } legs.forEach(([, , knee], pair) => { if (knee > 0) for (const side of [0, 1]) { const f = s.feet[pair * 2 + side], u = flashAt(t, STRIKE, .2); f[0] += .45 * reach * u; f[3] = u * .6 } }) },
    howl: (s, t) => { const [nk, p, hd, jaw] = track(t, [[0, [0, 0, 0, .1]], [.3, [.7, .12, .75, 1], 'o'], [.82, [.74, .13, .8, 1]], [1, [0, 0, 0, .1]]]); s.neck[1] += nk + wave(t * 10) * .02; s.body[4] += p; s.head[1] += hd; s.jaw = jaw; if (wing) s.wing = [.55, .15, .15] },
  }
  function swipe(s: Stand, t: number, side: 0 | 1) {
    const z = side ? -1 : 1, [p, yaw, y] = track(t, beats([0, 0, 0], [.32, .35 * z, .06], [-.05, -.3 * z, -.08], [-.05, -.45 * z, -.06])); s.body[4] += p; s.body[1] += y; s.bend[0] += yaw; s.neck[0] -= yaw * .6; s.jaw = .7 - t * .5
    if (front) { const f = s.feet[side], u = track(t, beats([0, 0, 0], [.1, 1.25, .5], [1.15, .55, -.35], [.7, .12, -1.0])); f[0] += u[0] * reach; f[1] = u[1] * reach + Math.max(0, p) * long; f[2] += u[2] * reach * z; f[3] = -u[1] * .5; const o = s.feet[1 - side]; o[1] = Math.max(0, p) * long * .5 }
  }
  const low = -(1 - Math.min(.6, .16 / high)) * .62
  const over: Way = (s, t) => { const u = ease(clamp(t / .55)), k = Math.sin(clamp(t / .5) * PI), drop = clamp((t - .12) / .38); s.body[1] = low * drop * drop + .1 * flashAt(t, .56, .1); s.body[5] = 1.45 * drop * drop; s.body[2] = .3 * drop; s.neck[1] += .3 * k - .5 * u; s.head[0] = .3 * u; s.jaw = .7; s.tail = [.5 * u, .2, .2 * u]; s.wing = [lerp(s.wing[0], .9, u), lerp(s.wing[1], .35, u), .3 * u]; legs.forEach(([, , knee], pair) => { for (const side of [0, 1]) { const f = s.feet[pair * 2 + side], z = side ? -1 : 1; f[1] = lerp(f[1], .08 * high + (side ? .24 * high : .02), u) + k * .18 * reach; f[2] = lerp(f[2], -reach * .95 + .3 * high, u); f[0] += (knee > 0 ? -.14 : .18) * reach * u + z * .1 * reach * u; f[3] = -.5 * u } }) }
  const under: Way = (s, t) => { const u = ease(clamp(t / .4)), v = ease(clamp((t - .28) / .4)); s.body[1] = low * (u * .75 + v * .25) + .06 * flashAt(t, .7, .08); s.body[4] = -.38 * u + .38 * v; s.body[0] = .5 * v; s.neck[1] += -.7 * u; s.head[1] += .1; s.head[2] = .45 * v; s.jaw = .6; s.tail = [.3 * v, .3 * u, 0]; s.wing = [lerp(s.wing[0], .15, u), lerp(s.wing[1], .25, u), -.3 * u]; legs.forEach(([, , knee], pair) => { for (const side of [0, 1]) { const f = s.feet[pair * 2 + side], z = side ? -1 : 1; f[0] += (knee > 0 ? -.75 * v : .35 * u) * reach; f[2] += z * .3 * reach * u; f[1] = .03; f[3] = knee > 0 ? -1.1 * v : 0 } }) }
  const flail: Way = (s, t) => { hang(s, t); s.body[4] = wave(t) * .2; s.bend[1] = wave(t, .2) * .25; s.neck[1] += wave(t, .3) * .5; s.jaw = .9; s.tail = [wave(t) * .7, wave(t, .3) * .5, 0]; legs.forEach((_, pair) => { for (const side of [0, 1]) { const f = s.feet[pair * 2 + side]; f[0] += wave(t, pair * .3 + side * .4) * reach * .4; f[1] += wave(t, pair * .2 + side * .5) * reach * .2 } }); if (wing) s.wing = [.4 + wave(t * 2) * .5, .35 + wave(t, .3) * .25, wave(t * 2, .3) * .4] }
  const air: Way[] = flies ? [hang, (s, t) => { s.body[4] = .04; s.tail = [wave(t * 2, .1) * .12, .1 + wave(t * 2) * .06, 0]; s.neck[1] += wave(t * 2, .3) * .04; s.jaw = .05 }] : []
  const base: Way = flies ? (s, t) => { for (const way of air) way(s, t) } : () => {}, beating = flies ? flap(often) : () => {}
  const clips: Partial<Record<ClipName, Clip>> = {
    idle: loop(flies ? 24 : 40, make(flies ? 1.1 : 3.4, true, base, beating, flies ? () => {} : breath)), guard: loop(20, make(.95, true, base, beating, flies ? (s, t) => { s.body[4] += .16; s.neck[1] -= .1; s.jaw = .3 + wave(t) * .1 } : ready)),
    walk: loop(24, make(.9, true, base, flies ? (s, t) => { flap(often, .8)(s, t); s.body[4] -= .08 } : pacing)), run: loop(20, make(.55, true, base, flies ? (s, t) => { flap(often, 1.1)(s, t); s.body[4] -= .24; s.neck[1] += .15; s.tail[1] = -.1 } : racing)),
    air: loop(16, make(.7, true, flail)), stun: loop(28, make(1.6, true, base, flies ? flap(often, .5) : () => {}, (s, t) => { s.body[5] += wave(t) * .14; s.body[2] += wave(t) * .08; s.body[1] -= .1; s.neck[1] -= .35 + wave(t * 2) * .1; s.neck[0] = wave(t, .2) * .4; s.head[2] = wave(t, .4) * .5; s.jaw = .5; s.tail[1] = .3 })),
    cheer: loop(20, make(.8, true, base, beating, strikes.howl)), channel: loop(16, make(1, true, base, beating, (s, t) => strikes[cast ?? 'howl'](s, .62 + wave(t) * .04))),
    hit: once(26, make(.8, false, base, beating, flies ? () => {} : ready, strikes[blows[0]])),
    hurt: once(14, make(.4, false, base, beating, (s, t) => { const k = Math.exp(-t * 4) * Math.sin(Math.min(1, t * 5) * PI / 2); s.body[0] -= .2 * k; s.body[1] -= .1 * k; s.body[5] += .16 * k; s.neck[1] += .5 * k; s.neck[0] = .5 * k; s.jaw = k })),
    leap: once(20, make(.7, false, base, (s, t) => { const [y, p] = track(t, [[0, [-.3, .1]], [.16, [.1, .4], 'o'], [.55, [.12, .0]], [.86, [0, -.3]], [.93, [-.3, -.05], 'i'], [1, [-.08, 0]]]); s.body[1] += y; s.body[4] = p; s.jaw = .8; const u = Math.sin(clamp(t * 1.1) * PI); legs.forEach(([, , knee], pair) => { for (const side of [0, 1]) { const f = s.feet[pair * 2 + side]; f[0] += (knee > 0 ? -.55 : .5) * reach * u; f[1] += u * reach * .55; f[3] = -u * .7 } }); if (wing) s.wing = [.6 * u + .1, 1 - u * .9, .2 * u]; s.tail[1] = -.4 * u })),
    die: once(26, make(.95, false, base, over)), die2: once(26, make(.95, false, base, under)), rise: once(20, make(.7, false, base, (s, t) => { const a = rest(), b = rest(); base(a, 0); base(b, 0); under(a, 1); const u = ease(clamp(t)), mix = (x: number[], y: number[]) => x.map((v, k) => lerp(v, y[k], u)); s.body = mix(a.body, b.body) as Six; s.neck = mix(a.neck, b.neck) as Three; s.head = mix(a.head, b.head) as Three; s.feet = a.feet.map((f, k) => mix(f, b.feet[k]) as Stand['feet'][number]); s.wing = mix(a.wing, b.wing) as Three })),
    shout: once(28, make(1.1, false, base, beating, strikes.howl)), cast: once(28, make(1.1, false, base, beating, strikes[cast ?? 'howl'])),
  }
  if (blows[1]) clips.hit2 = once(26, make(.8, false, base, beating, flies ? () => {} : ready, strikes[blows[1]])); if (blows[2]) clips.hit3 = once(28, make(.9, false, base, beating, flies ? () => {} : ready, strikes[blows[2]]))
  for (const [name, { frames, seconds, loop: round = true, way }] of Object.entries(own) as [ClipName, NonNullable<Habits[ClipName]>][]) clips[name] = (round ? loop : once)(frames, make(seconds, round, base, beating, way))
  return { bones, rig: { bones: n, upper: new Set(), waist: 0, stride: flies ? 2.4 : P.long / P.planted * reach, runs: flies ? 3 : (gait === 'lumber' ? 1.05 / .42 : 1.5 / .32) * reach, middle: high, clips } }
}
const flashAt = (t: number, at: number, wide: number) => Math.max(0, 1 - Math.abs(t - at) / wide)

// ---- on many legs ----------------------------------------------------------------------------------------------------
export interface Bug {
  high: number; head: Vec; belly: Vec
  /** One entry for every pair of legs: where it grows, where its foot stands, the length of both parts. */
  legs: readonly { at: Vec; foot: readonly [x: number, z: number]; a: number; b: number }[]
  claw?: { at: Vec; a: number; b: number; rest: Vec; reach: Vec }
  /** A tail of so many parts that curls up over the back. */
  sting?: { parts: number; long: number; up: number }
  /** Hops on its last pair of legs. */
  hops?: boolean
  blow: 'fangs' | 'claws' | 'sting' | 'shove' | 'spit'
}
export interface BugBones { BODY: 0; HEAD: 1; JAW: readonly [2, 3]; BELLY: 4; CLAW: readonly [number, number]; PINCER: readonly [number, number]; STING: number[]; LEG: (pair: number, side: number) => number; SEAT: number }
export function bug(build: Bug): { rig: Rig; bones: BugBones } {
  const { high, head, belly, legs, claw, sting, hops, blow } = build; let n = 5; const CLAW = [n++, n++] as const, PINCER = [n++, n++] as const, STING = Array.from({ length: sting?.parts ?? 0 }, () => n++), first = n; n += legs.length * 4; const SEAT = n++
  const LEG = (pair: number, side: number) => first + pair * 4 + side * 2
  interface Creep { body: Six; head: Three; belly: [number, number]; jaw: number; sting: number; hit: number; claws: [Vec, Vec]; pinch: number; feet: Vec[] }
  const rest = (): Creep => ({ body: [0, 0, 0, 0, 0, 0], head: [0, 0, 0], belly: [0, 0], jaw: .15, sting: 0, hit: 0, claws: claw ? [claw.rest, claw.rest] : [[0, 0, 0], [0, 0, 0]], pinch: .15, feet: legs.flatMap(({ foot: [x, z] }): Vec[] => [[x, 0, z], [x, 0, -z]]) })
  const solve = (c: Creep) => {
    const pose = new Body(n); pose.put(0, [c.body[0] * high, high + c.body[1] * high, c.body[2] * high], turn(c.body[3], c.body[4], c.body[5])); pose.hang(1, 0, head, turn(...c.head)); pose.hang(4, 0, belly, turn(c.belly[0], c.belly[1]))
    for (const side of [0, 1] as const) {
      const z = side ? -1 : 1; pose.hang(2 + side, 1, [0, 0, 0], turn(c.jaw * z * .7))
      if (claw) { pose.limb(CLAW[side], PINCER[side], pose.spot(0, [claw.at[0], claw.at[1], claw.at[2] * z]), pose.spot(0, [c.claws[side][0], c.claws[side][1], c.claws[side][2] * z]), spun(pose.turned(0), [-.4, 1, .6 * z]), claw.a, claw.b) } else { pose.hide(CLAW[side]); pose.hide(PINCER[side]) }
      legs.forEach(({ at, a, b }, k) => { const foot = c.feet[k * 2 + side]; pose.limb(LEG(k, side), LEG(k, side) + 1, pose.spot(0, [at[0], at[1], at[2] * z]), foot, [(foot[0] - at[0]) * .3, 1.3, z * .9], a, b) })
    }
    let on = 4, at: Vec = [-Math.abs(belly[0]) * .8, .02, 0]; STING.forEach((b, k) => { const f = k / STING.length; pose.hang(b, on, at, turn(0, k ? -(sting!.up * (.62 - c.sting * .45) + c.hit * .5 * (1 - f)) : -.5 + c.sting * .3)); on = b; at = [-sting!.long, 0, 0] })
    pose.hang(SEAT, 0, [0, high * .3, 0]); return pose
  }
  const make = (...ways: ((c: Creep, t: number) => void)[]) => (t: number) => { const c = rest(); for (const way of ways) way(c, t); return solve(c) }
  const calm = (c: Creep, t: number) => { c.body[1] += wave(t * 2) * .03; c.head[0] = wave(t, .2) * .14; c.head[1] = wave(t * 2) * .05; c.belly[1] = wave(t * 2, .3) * .07; c.jaw = .15 + Math.max(0, wave(t * 3)) * .3; c.sting = wave(t) * .06; if (claw) c.claws = [plus(claw.rest, [0, wave(t) * .04, 0]), plus(claw.rest, [0, wave(t, .3) * .04, 0])] }
  const creep = (long: number, up: number, rush: number) => (c: Creep, t: number) => {
    if (hops) { const u = clamp(t / .62), k = Math.sin(u * PI); c.body[1] += k * 1.5 - .18 * flashAt(t, .8, .22); c.body[4] = lerp(.4, -.35, u) * k; legs.forEach(({ foot: [x, z] }, i) => { for (const side of [0, 1]) c.feet[i * 2 + side] = [x + (i === legs.length - 1 ? -.55 : .2) * high * k * 2, k * high * 1.15, side ? -z : z] }); return }
    legs.forEach(({ foot: [x, z] }, k) => { for (const side of [0, 1]) { const [dx, y] = step(t + ((k + side) % 2) * .5 + k * .05, long, up, .56); c.feet[k * 2 + side] = [x + dx, y, side ? -z : z] } })
    c.body[1] += Math.cos(t * PI * 4) * .035 - rush * .06; c.body[3] = wave(t) * .07; c.body[5] = wave(t, .25) * .06; c.head[0] = -wave(t) * .1; c.head[1] = -rush * .2; c.belly[0] = -wave(t, .1) * .16; c.jaw = .15 + rush * .4; c.sting = -.05 + wave(t * 2) * .05; if (claw) c.claws = [plus(claw.rest, [wave(t) * .06, 0, 0]), plus(claw.rest, [-wave(t) * .06, 0, 0])]
  }
  const curl = (c: Creep, u: number) => { legs.forEach(({ at, foot: [x, z] }, k) => { for (const side of [0, 1]) { const s = side ? -1 : 1, now = c.feet[k * 2 + side]; c.feet[k * 2 + side] = [lerp(now[0], at[0] + (x - at[0]) * .4, u), lerp(now[1], high * .5, u), lerp(now[2], z * .36 * s, u)] } }); c.jaw = .15 + .3 * u }
  const long = Math.max(...legs.map(l => Math.abs(l.foot[1]))) * .62, blows: Record<Bug['blow'], (hand: 0 | 1) => (c: Creep, t: number) => void> = {
    fangs: () => (c, t) => { const [x, p, j, h] = track(t, beats([0, 0, .15, 0], [-.35, .26, 1, .3], [.55, -.2, -.1, -.35], [.42, -.1, -.1, -.2])); c.body[0] += x; c.body[4] += p; c.jaw = j; c.head[1] = h; c.belly[1] = -p; if (p > .1) for (const side of [0, 1]) { const f = c.feet[side]; c.feet[side] = [f[0] + p * .3, p * high * 1.6, f[2]] } },
    shove: () => (c, t) => { const [x, y, p] = track(t, beats([0, 0, 0], [-.4, -.14, .1], [.6, -.02, -.14], [.5, 0, -.06])); c.body[0] += x; c.body[1] += y; c.body[4] += p },
    spit: () => (c, t) => { const [y, p, h, j] = track(t, beats([0, 0, 0, .15], [-.16, .2, .4, .1], [.05, -.12, -.2, 1], [.02, -.06, -.12, .8])); c.body[1] += y; c.body[4] += p; c.head[1] = h; c.jaw = j; c.belly[1] = -p * 1.4 },
    claws: hand => (c, t) => { const u = track(t, beats([0, 0, 0], [-.45, -.12, .12], [1, .3, -.12], [.82, .26, -.08])), to = (k: number): Vec => claw ? claw.rest.map((v, i) => v + (claw.reach[i] - v) * k + (i === 1 && k < 0 ? -k * .5 : 0)) as unknown as Vec : [0, 0, 0]; c.claws = hand ? [to(u[0] * .3), to(u[0])] : [to(u[0]), to(u[0] * .3)]; c.body[0] += u[1]; c.body[4] += u[2]; c.body[3] += (hand ? 1 : -1) * u[0] * .25 },
    sting: () => (c, t) => { const [s, h, p, y] = track(t, beats([0, 0, 0, 0], [-.35, -.5, -.06, -.1], [.95, 1, -.16, .08], [.8, .7, -.1, .04])); c.sting = s; c.hit = h; c.body[4] += p; c.body[1] += y; c.jaw = .6 },
  }
  const clips: Rig['clips'] = {
    idle: loop(32, make(calm)), guard: loop(18, make(calm, c => { c.body[4] = .1; c.jaw = .6; c.sting = -.15; if (claw) c.claws = [plus(claw.rest, [.05, .16, .05]), plus(claw.rest, [.05, .16, .05])] })), walk: loop(22, make(creep(long, high * .5, 0))), run: loop(16, make(creep(long * 1.15, high * .6, 1))),
    air: loop(14, make((c, t) => { legs.forEach(({ foot: [x, z] }, k) => { for (const side of [0, 1]) c.feet[k * 2 + side] = [x + wave(t, k * .29 + side * .37) * long * .4, high * (.5 + .4 * wave(t, k * .41 + side * .2)), (side ? -z : z) * .95] }); c.head[1] = .2 + wave(t) * .2; c.jaw = .8; c.belly[1] = wave(t, .4) * .3 })),
    stun: loop(28, make((c, t) => { c.body[1] -= .22; c.body[5] = wave(t) * .14; c.head[2] = wave(t, .3) * .4; c.jaw = .6; c.sting = .4 })), cheer: loop(18, make((c, t) => { c.body[4] = .3 + wave(t) * .08; c.jaw = .7; for (const side of [0, 1]) { const f = c.feet[side]; c.feet[side] = [f[0], high * (.9 + wave(t, side * .5) * .3), f[2] * .8] } if (claw) c.claws = [plus(claw.rest, [0, .3 + wave(t) * .1, 0]), plus(claw.rest, [0, .3 + wave(t, .5) * .1, 0])] })),
    hit: once(26, make(calm, blows[blow](0))), hurt: once(14, make((c, t) => { const k = Math.exp(-t * 4) * Math.sin(Math.min(1, t * 5) * PI / 2); c.body[0] -= .3 * k; c.body[1] -= .25 * k; c.body[5] += .2 * k; c.jaw = .15 + .6 * k })),
    // On its back, legs drawn in.
    die: once(26, make((c, t) => { const u = clamp((t - .08) / .4); c.body[1] = Math.sin(u * PI) * .9 - u * .45; c.body[5] = u * u * PI * .94; c.body[2] = .5 * u; const v = ease(clamp((t - .3) / .45)); legs.forEach(({ at, foot: [x, z] }, k) => { for (const side of [0, 1]) { const s = side ? -1 : 1, f = c.feet[k * 2 + side], up = high * (.55 - .45 * u + .95 * u); c.feet[k * 2 + side] = [lerp(f[0], at[0] + (x - at[0]) * .35, v), lerp(f[1], up + high * .25 * Math.sin(t * 40 + k) * (1 - v) * u, Math.max(u, v)), lerp(f[2], .5 * high - z * .3 * s, Math.max(v, u * .7))] } }); c.jaw = .7 })), die2: once(22, make((c, t) => { const u = ease(clamp(t / .5)); c.body[1] = -.68 * u + .05 * flashAt(t, .55, .1); legs.forEach(({ foot: [x, z] }, k) => { for (const side of [0, 1]) c.feet[k * 2 + side] = [x * (1 + .25 * u), 0, (side ? -z : z) * (1 + .3 * u)] }); c.head[1] = -.3 * u; c.sting = .7 * u; c.jaw = .5 })),
    rise: once(16, make((c, t) => { const u = 1 - ease(t); c.body[1] = -.6 * u; curl(c, u * .3) })), leap: once(18, make((c, t) => { const u = Math.sin(PI * clamp(t)); legs.forEach(({ foot: [x, z] }, k) => { for (const side of [0, 1]) c.feet[k * 2 + side] = [x - u * long * .5, u * high * .6, (side ? -z : z) * (1 - u * .2)] }); c.body[4] = track(t, [[0, [-.1]], [.2, [.35], 'o'], [.7, [-.1]], [1, [-.3]]])[0]; c.jaw = .9 })),
    shout: once(24, make((c, t) => { const k = Math.sin(clamp(t) * PI); c.body[4] = .32 * k; c.jaw = .3 + k * .7; for (const side of [0, 1]) { const f = c.feet[side]; c.feet[side] = [f[0], high * .8 * k, f[2]] } })),
  }
  if (blow === 'claws') clips.hit2 = once(26, make(calm, blows.claws(1))); if (sting && blow !== 'sting') clips.hit3 = once(28, make(calm, blows.sting(0))); clips.cast = once(26, make(calm, blows.spit(0)))
  return { rig: { bones: n, upper: new Set(), waist: 0, stride: hops ? high * 5 : long / .56, runs: hops ? high * 6 : long * 1.15 / .56, middle: high, clips }, bones: { BODY: 0, HEAD: 1, JAW: [2, 3], BELLY: 4, CLAW, PINCER, STING, LEG, SEAT } }
}

// ---- soft things: slimes, mud, jellyfish --------------------------------------------------------------------------------
/** Lumps on top of each other, so that a jump squeezes and stretches them. */
export const BASE = 0, MID = 1, TOP = 2, SLAP = [3, 4] as const, CORE = 5, CREST = 6, BLOB = 7
export interface Blob { r: number; tall: number; arm?: Vec; hover?: number }
export function blob({ r, tall, arm = [r * .4, tall * .45, r], hover = 0 }: Blob): Rig {
  const pose = (o: { up?: number; press?: number; lean?: number; roll?: number; arms?: readonly [number, number, number]; arms2?: readonly [number, number, number]; core?: number; flat?: number; yaw?: number }) => {
    const p = new Body(BLOB), s = 1 - (o.press ?? 0), w = 1 / Math.sqrt(Math.max(.2, s)), f = 1 - (o.flat ?? 0), lean = o.lean ?? 0, q = turn(o.yaw ?? 0, lean, o.roll ?? 0)
    p.put(BASE, [0, hover + (o.up ?? 0) * r, 0], turn(o.yaw ?? 0, lean * .3, (o.roll ?? 0) * .3)); p.s[BASE] = w; p.hang(MID, BASE, spun(q, [0, tall * .4 * s * f, 0]), q); p.s[MID] = .5 + w * .5; p.hang(TOP, MID, spun(q, [0, tall * .36 * s * f, 0]), q); p.s[TOP] = Math.max(.2, 1.3 - w * .3); p.hang(CREST, TOP, [0, tall * .2 * s * f, 0], q); p.hang(CORE, MID, [Math.sin(o.core ?? 0) * r * .12, Math.cos((o.core ?? 0) * 1.3) * r * .08, 0], turn(o.core ?? 0))
    for (const side of [0, 1] as const) { const z = side ? -1 : 1, a = (side ? o.arms2 : o.arms) ?? o.arms ?? [0, 0, 0]; p.hang(SLAP[side], BASE, [arm[0] + a[0] * r, arm[1] * s * f + a[1] * r, (arm[2] + a[2] * r) * z], turn(0, a[1] * .4, 0)) } return p
  }
  const hop = (t: number, much: number) => { const u = clamp((t - .2) / .5), up = Math.sin(u * PI); return pose({ up: hover ? wave(t) * .08 : up * much, press: hover ? wave(t) * .1 : t < .2 ? .34 * Math.sin(t / .2 * PI / 2) : t < .7 ? .34 - .62 * Math.sin(Math.min(1, u * 1.5) * PI / 2) : .32 * (1 - (t - .7) / .3), lean: hover ? -.1 : -.16 * up, core: t * PI * 2, arms: [-.1, up * .3, .05] }) }
  const hit = (k: 0 | 1) => (t: number) => { const [press, lean, x, y] = track(t, beats([0, 0, 0, 0], [.2, .3, -.5, .7], [-.12, -.42, .95, -.1], [.12, -.3, .8, -.25])), a = [x, y, -x * .4] as const, b = [x * .3, y * .3, 0] as const; return pose({ press, lean, arms: k ? b : a, arms2: k ? a : b, core: t * 6, yaw: (k ? 1 : -1) * x * .2 }) }
  return { bones: BLOB, upper: new Set(), waist: 0, stride: r * 1.9, runs: r * 2.6, middle: hover + tall * .45, clips: {
    idle: loop(28, t => pose({ press: wave(t * 2) * .05, core: t * PI * 2, roll: wave(t) * .04, up: hover ? wave(t) * .06 : 0, arms: [0, wave(t) * .05, 0] })), guard: loop(18, t => pose({ press: .08 + wave(t) * .06, core: t * PI * 2, arms: [.2, .2 + wave(t) * .06, .1] })), walk: loop(26, t => hop(t, .5)), run: loop(20, t => hop(t, .8)), air: loop(14, t => pose({ press: wave(t) * .2, roll: wave(t, .2) * .3, core: t * 9, arms: [wave(t) * .3, .4, .2] })),
    stun: loop(24, t => pose({ press: .18, roll: wave(t) * .22, lean: wave(t, .25) * .14, core: t * PI * 2 })), cheer: loop(18, t => pose({ up: Math.abs(wave(t)) * .5, press: -.15 * Math.abs(wave(t)), arms: [0, .8, .1], core: t * 6 })), hit: once(26, hit(0)), hit2: once(26, hit(1)),
    hit3: once(28, t => { const [up, press] = track(t, [[0, [0, 0]], [.2, [0, .4], 'o'], [.36, [1.1, -.3], 'o'], [STRIKE, [0, .55], 'i'], [.62, [.1, .1], 'o'], [1, [0, 0]]]); return pose({ up, press, arms: [.2, up * .6, .3], core: t * 6 }) }),
    cast: once(26, t => { const [press, lean] = track(t, beats([0, 0], [.35, .2], [-.3, -.1], [-.1, 0])); return pose({ press, lean, arms: [.1, .7, .1], core: t * 14 }) }), hurt: once(14, t => pose({ press: Math.exp(-t * 4) * Math.sin(t * 20) * .3, lean: Math.exp(-t * 5) * .4, core: t })), die: once(24, t => pose({ flat: ease(clamp(t * 1.2)) * .8, press: ease(clamp(t * 1.3)) * .45, core: t })), rise: once(14, t => pose({ press: (1 - t) * .5 })), leap: once(18, t => pose({ press: t < .15 ? .35 : t > .88 ? .4 : -.25, arms: [0, .5, .1] })) } }
}

// ---- things with many necks or arms: hydras, krakens, worms ---------------------------------------------------------------
export interface Many { high: number; chains: readonly { at: Vec; /** Which way it grows: to the side, and how steeply up. */ yaw: number; up: number; parts: number; long: number; /** How it bows on its way, for every part. */ bow: number }[]; legs?: Limb; walks?: boolean }
export function many({ high, chains, legs, walks = true }: Many): { rig: Rig; BODY: 0; CHAIN: number[][]; LEGS: readonly [number[], number[]] } {
  let n = 1; const CHAIN = chains.map(c => Array.from({ length: c.parts }, () => n++)), LEGS = [Array.from({ length: legs ? 3 : 0 }, () => n++), Array.from({ length: legs ? 3 : 0 }, () => n++)] as const, LEGS2 = [Array.from({ length: legs ? 3 : 0 }, () => n++), Array.from({ length: legs ? 3 : 0 }, () => n++)] as const
  interface Out { body: Six; reach: number[]; sway: number; lift: number; wag: number; walk: number | null }
  const solve = (t: number, o: Partial<Out>) => {
    const pose = new Body(n), b = o.body ?? [0, 0, 0, 0, 0, 0]; pose.put(0, [b[0] * high, high + b[1] * high, b[2] * high], turn(b[3], b[4], b[5]))
    chains.forEach((c, i) => { let on = 0, at = c.at; const reach = o.reach?.[i % (o.reach.length || 1)] ?? 0; CHAIN[i].forEach((bone, k) => { const f = k / c.parts, a = (t + i * .37 - f * .55) * PI * 2, sway = Math.sin(a) * .16 * (o.sway ?? 1), nod = Math.cos(a * (1 + i % 2)) * .1 * (o.sway ?? 1); pose.hang(bone, on, at, k ? turn(sway, c.bow + nod + (o.lift ?? 0) * .1 - reach * (k === 1 ? -.55 : .42)) : times(turn(c.yaw * (1 - Math.max(0, reach) * .6) + sway * .5), turn(0, c.up + nod + (o.lift ?? 0) + reach * -.35))); on = bone; at = [c.long, 0, 0] }) })
    if (legs) [LEGS, LEGS2].forEach((own, pair) => { for (const side of [0, 1] as const) { const z = side ? -1 : 1, front_ = pair ? 1 : -1, [dx, y, tilt] = o.walk == null ? [0, 0, 0] : step(o.walk + ((pair + side) % 2) * .5, .6 * (legs.a + legs.b), .2 * (legs.a + legs.b), .66), foot: Vec = [legs.foot[0] * front_ + dx, y, legs.foot[1] * z], end = pose.limb(own[side][0], own[side][1], pose.spot(0, [legs.at[0] * front_, legs.at[1], legs.at[2] * z]), plus(foot, [0, legs.c, 0]), [-front_, .1, .3 * z], legs.a, legs.b); pose.put(own[side][2], end, turn(0, tilt * .5)) } })
    return pose
  }
  const blow = (which: number) => (t: number) => { const u = track(t, beats([0, 0], [-.5, .14], [1, -.1], [.8, -.05])); return solve(t * .6, { reach: chains.map((_, i) => i === which % chains.length || which < 0 ? u[0] : u[0] * .15), body: [u[0] * .18, 0, 0, 0, u[1], 0] }) }
  return { BODY: 0, CHAIN, LEGS, rig: { bones: n, upper: new Set(), waist: 0, stride: legs ? .6 / .66 * (legs.a + legs.b) : 1.2, runs: legs ? 1 * (legs.a + legs.b) : 1.6, middle: high, clips: {
    idle: loop(48, t => solve(t, { body: [0, wave(t * 2) * .02, 0, 0, 0, 0] })), guard: loop(32, t => solve(t, { sway: 1.4, lift: .1 })), walk: loop(28, t => solve(t, { walk: walks ? t : null, body: [0, Math.cos(t * PI * 4) * .03, wave(t) * .04, wave(t, .25) * .05, 0, wave(t) * .05] })), run: loop(22, t => solve(t, { walk: walks ? t : null, sway: 1.3, body: [0, Math.cos(t * PI * 4) * .05, wave(t) * .05, 0, -.06, wave(t) * .06] })), air: loop(20, t => solve(t, { sway: 3 })), stun: loop(30, t => solve(t, { sway: .6, lift: -.5, body: [0, -.1, 0, 0, 0, wave(t) * .08] })), cheer: loop(24, t => solve(t, { sway: 1.6, lift: .35 })),
    hit: once(28, blow(0)), hit2: once(28, blow(1)), hit3: once(30, blow(-1)), cast: once(32, t => { const u = track(t, [[0, [0]], [.3, [.5], 'o'], [.38, [.5]], [STRIKE, [-.2], 'i'], [.85, [-.2]], [1, [0]]])[0]; return solve(t, { lift: u, sway: 1.4, body: [0, u * .1, 0, 0, u * .1, 0] }) }), shout: once(32, t => solve(t, { lift: Math.sin(clamp(t) * PI) * .45, sway: 2 })), hurt: once(14, t => solve(t * .3, { lift: Math.exp(-t * 4) * .4, body: [-.1 * Math.exp(-t * 4), -.06 * Math.exp(-t * 4), 0, 0, 0, .08 * Math.exp(-t * 4)] })),
    die: once(34, t => { const u = ease(clamp(t * 1.15)), v = u * u; return solve(t * .4, { sway: 1 - u * .8, lift: Math.sin(clamp(t * 2) * PI) * .4 - v * 1.15, body: [0, -.62 * v, 0, 0, 0, .12 * v] }) }), rise: once(18, t => solve(t, { lift: -(1 - t) })), leap: once(18, t => solve(t, { lift: .3 })) } } }
}

// ---- wheels ------------------------------------------------------------------------------------------------------------------
export const HULL = 0, ARM_ = 1, SLIDE = 2, MAST = 3, WHEELS = 4
export interface Wagon { wheels: readonly { at: Vec; r: number }[]; arm?: Vec; slide?: Vec; mast?: Vec; high?: number; blow: 'ram' | 'shoot' | 'throw' | 'none' }
export function wagon({ wheels, arm = [0, .5, 0], slide = [.2, 0, 0], mast = [0, .5, 0], high = 0, blow }: Wagon): Rig {
  const bones = WHEELS + wheels.length * 2, r = wheels[0]?.r ?? .3, pose = (o: { roll?: number; y?: number; pitch?: number; lean?: number; arm?: number; yaw?: number; slide?: number; sail?: number; drop?: number }) => {
    const p = new Body(bones); p.put(HULL, [0, high + (o.y ?? 0) - (o.drop ?? 0), 0], turn(0, o.pitch ?? 0, o.lean ?? 0)); p.hang(ARM_, HULL, arm, turn(o.yaw ?? 0, o.arm ?? 0)); p.hang(SLIDE, ARM_, plus(slide, [o.slide ?? 0, 0, 0])); p.hang(MAST, HULL, mast, turn(o.sail ?? 0, 0, (o.lean ?? 0) * .5))
    wheels.forEach(({ at }, k) => { for (const side of [0, 1]) { const out = (o.drop ?? 0) * 1.6; p.put(WHEELS + k * 2 + side, [at[0], Math.max(r * .2, at[1] - out * .6), side ? -at[2] - out * .3 : at[2] + out * .3], turn(0, -(o.roll ?? 0) * PI * 2, (side ? 1 : -1) * out * .9)) } }); return p
  }
  const strike = (t: number) => { if (blow === 'ram') { const [x, p] = track(t, beats([0, 0], [-.42, .03], [.5, -.05], [.2, 0])); return pose({ slide: x, pitch: p }) } if (blow === 'throw') { const [a, p] = track(t, beats([.1, 0], [-.35, .02], [1.35, -.05], [1.2, .02])); return pose({ arm: a, pitch: p }) } const k = t < STRIKE ? 0 : ((1 - t) / (1 - STRIKE)) ** 2; return pose({ slide: -.2 * k, pitch: .06 * k, arm: .1 * k }) }
  return { bones, upper: new Set(), waist: 0, stride: PI * 2 * r, runs: PI * 2 * r, middle: high + .5, clips: {
    idle: loop(30, t => pose({ sail: wave(t) * .06 })), walk: loop(28, t => pose({ roll: t, y: Math.abs(wave(t * 3)) * .02, pitch: wave(t * 2) * .012, lean: wave(t * 3, .2) * .02, sail: wave(t) * .1 })), run: loop(20, t => pose({ roll: t, y: Math.abs(wave(t * 3)) * .035, pitch: wave(t * 2) * .02, lean: wave(t * 3, .2) * .03, sail: wave(t) * .12 })), hit: once(28, strike), hurt: once(12, t => pose({ lean: Math.exp(-t * 4) * Math.sin(t * 18) * .1 })), stun: loop(20, t => pose({ lean: wave(t) * .04 })), air: loop(14, t => pose({ roll: t, arm: wave(t) * .3 })),
    die: once(24, t => { const u = ease(clamp(t * 1.4)); return pose({ drop: Math.max(0, high * .5 + r * .55) * u * u + .04 * flashAt(t, .8, .1), lean: .16 * u, pitch: -.08 * u, arm: -.3 * u, roll: u * .3, sail: .4 * u }) }) } }
}

// ---- several bodies in one ------------------------------------------------------------------------------------------------------
export interface Part { rig: Rig; at?: Vec; yaw?: number; size?: number; /** Sits on a bone of an earlier part. */ on?: readonly [part: number, bone: number]; /** Not everybody keeps step. */ shift?: number; /** What it does while the others do something else. */ does?: Partial<Record<ClipName, ClipName>> }
/** Puts bodies together. The first one leads: it says how far a step goes. `first[k]` is the first bone of part k. */
export function together(parts: readonly Part[], { upper = [], waist = 0 }: { upper?: readonly number[]; waist?: number } = {}): { rig: Rig; first: number[] } {
  const first: number[] = []; let n = 0; for (const p of parts) { first.push(n); n += p.rig.bones }
  const names = new Set<ClipName>(); for (const p of parts) for (const name of Object.keys(p.rig.clips) as ClipName[]) names.add(name)
  const clips: Rig['clips'] = {}
  for (const name of names) {
    const list = parts.map(p => p.rig.clips[p.does?.[name] ?? name] ?? p.rig.clips.idle!), lead = list[0], isLoop = lead.loop && list.every((c, k) => c.loop || !k)
    clips[name] = { frames: lead.frames, loop: isLoop, at: t => {
      const whole = new Body(n)
      parts.forEach((part, k) => {
        const clip = list[k], pose = clip.at(clip.loop ? (t + (part.shift ?? 0)) % 1 : clamp(t)), size = part.size ?? 1, q = turn(part.yaw ?? 0), at = part.at ?? [0, 0, 0]; let base: Quat = q, spot: Vec = at
        if (part.on) { const b = first[part.on[0]] + part.on[1]; base = times(whole.turned(b), q); spot = whole.spot(b, at) }
        for (let b = 0; b < part.rig.bones; b++) { const p = spun(base, [pose.p[b * 3] * size, pose.p[b * 3 + 1] * size, pose.p[b * 3 + 2] * size]); whole.put(first[k] + b, plus(spot, p), times(base, pose.turned(b))); whole.s[first[k] + b] = pose.s[b] * size }
      })
      return whole
    } }
  }
  const lead = parts[0].rig
  return { first, rig: { bones: n, upper: new Set(upper), waist, stride: lead.stride * (parts[0].size ?? 1), runs: lead.runs * (parts[0].size ?? 1), middle: lead.middle, clips } }
}
/** Just one motionless piece, or one that turns, bobs or swings all the time. */
export const piece = (way: 'still' | 'spin' | 'bob' | 'swing' | 'roll' = 'still', much = 1, frames = 48): Rig => ({ bones: 1, upper: new Set(), waist: 0, stride: 2, runs: 2, middle: .5, clips: { idle: loop(frames, t => { const p = new Body(1); p.put(0, [0, way === 'bob' ? wave(t) * .08 * much : 0, 0], way === 'spin' ? turn(t * PI * 2 * much) : way === 'swing' ? turn(0, 0, wave(t) * .3 * much) : way === 'roll' ? turn(0, -t * PI * 2 * much) : turn(0)); return p }) } })
