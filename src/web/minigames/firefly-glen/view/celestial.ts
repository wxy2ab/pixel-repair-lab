// The gods of the four seasons as people see them: a figure of silk and light with a long scarf, flying the way they do on
// old cave paintings. Everything is a sheet along a line; cloth, hair and scarf move in the shader.
import * as THREE from 'three'
import { loose, sharp } from './loose'
import type { Look } from './look'
import { Sheets, type Four, type V3 } from './sheets'

type Spot = readonly [x: number, y: number, z: number, wide: number, deep: number, twist: number]
const turned = (a: number, b: number, c: number, d: number, g: number) => b + .5 * g * (c - a + g * (2 * a - 5 * b + 4 * c - d + g * (3 * (b - c) + d - a)))
const along = (line: readonly (readonly number[])[], t: number, k: number) => { const last = line.length - 1, f = Math.max(0, Math.min(last - 1e-6, t * last)), i = Math.floor(f); return turned(line[Math.max(0, i - 1)][k], line[i][k], line[i + 1][k], line[Math.min(last, i + 2)][k], f - i) }
const norm = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sum = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
/** Which way the line runs, where its left is and where its front, after a twist in degrees: at 0 it looks where it is going, at 90 towards whoever is watching. */
function frame(line: readonly (readonly number[])[], t: number, twist: number): { c: V3; d: V3; l: V3; f: V3 } {
  const at = (v: number): V3 => [along(line, v, 0), along(line, v, 1), along(line, v, 2)], c = at(t), a = at(Math.max(0, t - .02)), b = at(Math.min(1, t + .02)), d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), z = norm(sum([0, 0, 1], d, -d[2])), f0 = cross(d, z), k = twist * Math.PI / 180, co = Math.cos(k), si = Math.sin(k)
  const f: V3 = [f0[0] * co + z[0] * si, f0[1] * co + z[1] * si, f0[2] * co + z[2] * si]; return { c, d, l: cross(d, f), f }
}
/** A body along a line with a wide and a narrow side. `puff` bends its outline: around, along. */
function limb(s: Sheets, sides: number, rows: number, line: readonly Spot[], part: (u: number, v: number, p: V3) => Four, puff: (a: number, v: number) => number = () => 1) {
  s.sheet(sides, rows, (u, v) => { const { c, l, f } = frame(line, v, along(line, v, 5)), a = u * Math.PI * 2, k = puff(a, v), w = Math.cos(a) * along(line, v, 3) * k, h = Math.sin(a) * along(line, v, 4) * k; return sum(sum(c, l, w), f, h) }, part, true)
}
const ball = (s: Sheets, sides: number, rows: number, c: V3, r: V3, part: (u: number, v: number, p: V3) => Four) => s.sheet(sides, rows, (u, v) => {
  const a = u * Math.PI * 2, b = v * Math.PI
  return [c[0] + Math.cos(a) * Math.sin(b) * r[0], c[1] + Math.cos(b) * r[1], c[2] + Math.sin(a) * Math.sin(b) * r[2]]
}, part, true)

/** What the parts are, for the shader. */
const SKIN = 0, ROBE = 1, SKIRT = 2, SLEEVE = 3, SCARF = 4, HAIR = 5, GOLD = 6, SASH = 7, CAPE = 8
type Pose = {
  /** Hips to neck, then the head, how far it leans and which way the face looks: 0 ahead, 90 at the viewer. */
  spine: readonly Spot[]; head: V3; lean: number; face: number
  /** Waist to the end of the train. */
  skirt: readonly Spot[]
  /** Shoulder, elbow, wrist, tip of the hand: the arm that is further away, then the near one. Which way sleeves hang. */
  arms: readonly [readonly V3[], readonly V3[]]; hang: V3
  /** The scarf from one end to the other. */
  scarf: readonly (readonly [x: number, y: number, z: number, wide: number, twist: number, free: number])[]
  sashes: readonly (readonly (readonly [number, number, number, number, number, number])[])[]
  /** Collar and short skirt over the long one. */
  collar: readonly Spot[]; apron: readonly Spot[]
  /** The middle of the disc of light. */
  heart: readonly [number, number]
  hair: 'loops' | 'bun' | 'long' | 'knot'; crown: 'flowers' | 'rays' | 'leaves' | 'crystal'
}
/** Lying on the wind, one hand ahead, one hand holding the scarf behind. */
const FLYING: Pose = {
  spine: [[0, 0, 0, .165, .13, 40], [.09, .13, 0, .13, .1, 46], [.17, .25, 0, .112, .085, 52], [.26, .4, .01, .142, .1, 56], [.34, .54, .01, .165, .095, 58], [.385, .625, .01, .13, .07, 58], [.415, .68, .012, .05, .048, 56], [.44, .74, .016, .036, .036, 52], [.462, .8, .02, .036, .036, 50]], head: [.508, .899, .035], lean: -.24, face: 66,
  skirt: [[.17, .25, 0, .114, .087, 50], [.09, .13, 0, .138, .108, 44], [-.02, -.01, 0, .178, .14, 38], [-.2, -.14, .01, .19, .15, 32], [-.44, -.22, .02, .18, .135, 28], [-.72, -.215, .02, .2, .12, 26], [-1, -.13, .02, .25, .11, 28], [-1.34, -.03, .01, .32, .1, 34], [-1.74, .01, 0, .39, .085, 42], [-2.2, -.05, 0, .44, .06, 52], [-2.7, -.02, .02, .4, .035, 60]],
  arms: [[[.44, .5, -.1], [.69, .4, -.02], [.93, .56, .1], [1.08, .7, .14]], [[.235, .585, .12], [.0, .44, .3], [-.16, .7, .4], [-.17, .88, .41]]], hang: [-.62, -.78, .06],
  scarf: [[-3.5, 1.02, .3, .1, 20, 1], [-2.9, 1.2, .36, .12, 40, .95], [-2.2, .98, .42, .13, 20, .8], [-1.5, 1.08, .46, .13, -10, .6], [-.8, .88, .47, .12, 10, .32], [-.2, .78, .44, .09, 40, 0], [-.4, 1.12, .24, .1, 70, .1], [-.24, 1.5, -.02, .11, 80, .16], [.2, 1.72, -.18, .11, 90, .18], [.68, 1.58, -.2, .11, 90, .16], [.98, 1.12, -.1, .1, 80, .1], [.9, .6, .09, .09, 40, 0], [.64, .16, .2, .11, 20, .14], [.2, -.28, .3, .12, 10, .3], [-.45, -.62, .34, .13, 0, .5], [-1.2, -.6, .34, .13, -20, .7], [-1.95, -.82, .3, .13, -40, .85], [-2.75, -.66, .24, .12, -10, 1], [-3.4, -.86, .18, .09, 10, 1]],
  sashes: [[[.17, .22, .1, .045, 60, 0], [.1, .02, .19, .05, 50, .05], [-.12, -.24, .24, .055, 40, .2], [-.5, -.4, .25, .06, 30, .4], [-1, -.34, .22, .065, 10, .7], [-1.6, -.36, .18, .06, -10, 1], [-2.1, -.22, .12, .04, 0, 1]], [[.16, .22, .1, .04, 60, 0], [.16, .0, .2, .045, 60, .1], [.02, -.3, .27, .05, 40, .3], [-.3, -.55, .28, .055, 20, .5], [-.8, -.56, .25, .055, 0, .8], [-1.3, -.7, .2, .04, 0, 1]]],
  collar: [[.418, .685, .012, .05, .05, 57], [.395, .642, .01, .118, .085, 58], [.352, .565, .01, .2, .135, 58], [.29, .455, .01, .235, .165, 57]], apron: [[.125, .175, 0, .128, .1, 47], [.05, .07, 0, .17, .135, 43], [-.07, -.06, .005, .235, .185, 38], [-.24, -.16, .01, .285, .215, 33], [-.4, -.2, .015, .3, .21, 30]],
  heart: [.12, .4], hair: 'loops', crown: 'flowers',
}
/** The same flight, with one hand high up as if it held the string of a kite. */
const LEADING: Pose = { ...FLYING, hair: 'knot', crown: 'leaves', face: 60,
  arms: [[[.44, .5, -.1], [.68, .58, -.06], [.84, .86, .02], [.93, 1.03, .05]], [[.235, .585, .12], [.0, .43, .3], [-.27, .47, .42], [-.44, .53, .44]]], hang: [-.5, -.86, .06],
  scarf: [[-3.6, .5, .3, .1, 20, 1], [-2.95, .74, .36, .12, 40, .95], [-2.25, .5, .42, .13, 20, .8], [-1.55, .7, .47, .13, -10, .6], [-.9, .5, .48, .12, 10, .32], [-.3, .54, .46, .09, 40, 0], [-.52, .98, .26, .1, 70, .1], [-.32, 1.42, 0, .11, 80, .16], [.12, 1.72, -.18, .11, 90, .18], [.6, 1.7, -.2, .11, 90, .16], [.94, 1.34, -.1, .1, 80, .1], [.82, .9, .05, .09, 40, 0], [.74, .36, .18, .11, 20, .14], [.32, -.16, .3, .12, 10, .3], [-.35, -.56, .34, .13, 0, .5], [-1.1, -.6, .34, .13, -20, .7], [-1.9, -.86, .3, .13, -40, .85], [-2.7, -.74, .24, .12, -10, 1], [-3.4, -.98, .18, .09, 10, 1]] }
/** Upright, both arms lifted: whatever stands below is called to grow. */
const RISING: Pose = {
  spine: [[0, 0, 0, .165, .13, 56], [.014, .15, 0, .13, .1, 60], [.02, .28, 0, .112, .085, 62], [.03, .45, .01, .142, .1, 64], [.05, .6, .01, .165, .095, 65], [.062, .69, .01, .13, .07, 65], [.07, .75, .012, .05, .048, 64], [.078, .81, .016, .036, .036, 62], [.086, .87, .02, .036, .036, 60]], head: [.105, .973, .03], lean: -.06, face: 72,
  skirt: [[.02, .28, 0, .114, .087, 60], [.014, .15, 0, .138, .108, 60], [0, 0, 0, .178, .14, 58], [-.02, -.2, .01, .2, .16, 56], [-.05, -.45, .02, .21, .16, 54], [-.1, -.72, .02, .225, .15, 50], [-.2, -1, .02, .26, .14, 46], [-.42, -1.27, .01, .32, .12, 42], [-.78, -1.46, 0, .39, .1, 44], [-1.26, -1.55, 0, .44, .07, 50], [-1.82, -1.5, .02, .4, .04, 58]],
  arms: [[[.2, .64, -.1], [.43, .7, -.14], [.58, .97, -.08], [.66, 1.14, -.04]], [[-.09, .645, .11], [-.33, .68, .2], [-.5, .95, .24], [-.58, 1.12, .24]]], hang: [-.3, -.95, .06],
  scarf: [[-3.1, -.86, .3, .1, 20, 1], [-2.6, -.5, .36, .12, 40, .95], [-2, -.58, .42, .13, 20, .8], [-1.45, -.16, .46, .13, -10, .6], [-.98, .0, .44, .12, 10, .34], [-.64, .42, .36, .1, 40, .1], [-.52, .97, .26, .09, 60, 0], [-.6, 1.42, .1, .11, 75, .1], [-.28, 1.84, -.08, .11, 85, .16], [.2, 1.98, -.16, .11, 90, .18], [.62, 1.74, -.18, .11, 85, .14], [.76, 1.32, -.14, .1, 70, .08], [.6, .95, -.06, .09, 50, 0], [.7, .46, .08, .11, 40, .12], [.54, -.04, .22, .12, 20, .3], [.12, -.44, .34, .13, 0, .5], [-.5, -.86, .36, .13, -20, .7], [-1.2, -1.02, .32, .13, -40, .85], [-2, -1.36, .26, .12, -10, 1], [-2.7, -1.2, .18, .09, 10, 1]],
  sashes: [[[.02, .25, .1, .045, 60, 0], [.05, .02, .19, .05, 60, .05], [.04, -.34, .26, .055, 50, .2], [-.05, -.74, .28, .06, 40, .4], [-.28, -1.08, .26, .065, 30, .7], [-.68, -1.32, .2, .06, 10, 1], [-1.15, -1.38, .14, .04, 0, 1]], [[.01, .25, .1, .04, 60, 0], [-.02, .0, .2, .045, 60, .1], [-.08, -.36, .27, .05, 50, .3], [-.22, -.72, .28, .055, 30, .5], [-.5, -1, .25, .055, 10, .8], [-.92, -1.14, .2, .04, 0, 1]]],
  collar: [[.071, .755, .012, .05, .05, 64], [.064, .708, .01, .118, .085, 65], [.052, .625, .01, .2, .135, 65], [.036, .505, .01, .235, .165, 64]], apron: [[.016, .2, 0, .128, .1, 60], [.008, .08, 0, .17, .135, 59], [-.006, -.08, .005, .235, .185, 57], [-.025, -.25, .01, .28, .215, 55], [-.04, -.4, .015, .3, .22, 54]],
  heart: [.04, .5], hair: 'bun', crown: 'rays',
}
/** Upright as well, hands low and open: walking through the air. */
const WALKING: Pose = { ...RISING, hair: 'long', crown: 'crystal', face: 68,
  arms: [[[.2, .64, -.1], [.42, .47, -.1], [.68, .56, .02], [.84, .64, .06]], [[-.09, .645, .11], [-.28, .44, .24], [-.5, .4, .4], [-.66, .43, .46]]], hang: [-.42, -.9, .06],
  scarf: [[-3.3, .3, .3, .1, 20, 1], [-2.75, .56, .36, .12, 40, .95], [-2.1, .3, .42, .13, 20, .8], [-1.5, .5, .47, .13, -10, .6], [-.98, .3, .48, .12, 10, .32], [-.52, .46, .44, .09, 40, 0], [-.72, .92, .26, .1, 70, .1], [-.5, 1.4, 0, .11, 80, .16], [-.06, 1.74, -.18, .11, 90, .18], [.42, 1.68, -.2, .11, 90, .16], [.78, 1.2, -.1, .1, 80, .1], [.7, .6, .06, .09, 40, 0], [.72, .1, .18, .11, 20, .14], [.4, -.4, .3, .12, 10, .3], [-.1, -.8, .34, .13, 0, .5], [-.8, -.94, .34, .13, -20, .7], [-1.6, -1.2, .3, .13, -40, .85], [-2.4, -1.08, .24, .12, -10, 1], [-3.1, -1.3, .18, .09, 10, 1]] }
const POSES: readonly Pose[] = [FLYING, RISING, LEADING, WALKING]
function figure(pose: Pose, fine: number) {
  const s = new Sheets(), n = (k: number) => Math.max(4, Math.round(k * fine)), { spine, skirt, arms, scarf, head: h } = pose
  limb(s, n(26), n(26), spine, (u, v) => [v > .76 ? SKIN : ROBE, v, u, 0], (a, v) => 1 + .05 * Math.max(0, Math.sin(a)) * Math.exp(-(((v - .5) / .13) ** 2)))
  // Folds begin at the belt and grow deeper towards the hem.
  limb(s, n(72), n(70), skirt, (u, v) => [SKIRT, v, u, 0], (a, v) => 1 + (.02 + .15 * v) * Math.sin(a * 9 + Math.sin(a * 2 + 1) * 1.6 + v * 3.4) * Math.min(1, v * 3) + .06 * v * Math.sin(a * 17 + v * 5))
  for (const [own, [a, b, c, d]] of arms.entries()) {
    const between = (p: V3, q: V3, k: number): V3 => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k], spot = (p: V3, w: number, deep: number, t = 0): Spot => [p[0], p[1], p[2], w, deep, t]
    limb(s, n(10), n(14), [spot(b, .034, .034), spot(between(b, c, .5), .032, .032), spot(c, .02, .023), spot(between(c, d, .35), .034, .015), spot(between(c, d, .7), .025, .01), spot(d, .003, .003)], (u, v) => [SKIN, v, u, own])
    // The sleeve lies close to the arm; below the wrist it opens into a wide wing of silk that hangs and blows back.
    limb(s, n(16), n(16), [spot(a, .055, .055), spot(between(a, b, .4), .072, .068), spot(b, .07, .066), spot(between(b, c, .5), .066, .06), spot(between(b, c, .96), .06, .052)], (u, v) => [SLEEVE, v * .3, u * .2, own])
    s.sheet(n(22), n(18), (u, v) => { const top = between(b, c, -.35 + 1.33 * u), drop = v * (.1 + .66 * Math.sin(Math.min(1, u * 1.02) * 1.5708) ** 2.2) * (1 - .2 * Math.max(0, u - .8) * 5), curl = v * v, wave = Math.sin(u * 11 + v * 3 + own * 2) * .045 * v + Math.sin(u * 5 - v * 2) * .05 * v; return [top[0] + pose.hang[0] * drop - .16 * curl * u, top[1] + pose.hang[1] * drop + .07 * curl * u, top[2] + pose.hang[2] * drop + wave + (own ? .03 : -.02)] }, (u, v) => [SLEEVE, .3 + .7 * v, u, own])
  }
  // A collar of petals over the shoulders, and a short skirt over the long one.
  limb(s, n(48), n(10), pose.collar, (u, v) => [CAPE, v, u, 0], (a, v) => 1 + .07 * v * v * Math.abs(Math.sin(a * 6)))
  limb(s, n(56), n(14), pose.apron, (u, v) => [CAPE, v, u, 1], (a, v) => 1 + .09 * v * Math.sin(a * 8 + v * 2) + .05 * v * v * Math.abs(Math.sin(a * 8)))
  const cloth = (line: readonly (readonly number[])[], cols: number, rows: number, kind: number, own: number) => s.sheet(cols, rows, (u, v) => { const { c, l } = frame(line, v, along(line, v, 4)), w = along(line, v, 3) * (u * 2 - 1); return sum(c, l, w) }, (u, v) => [kind, v, u, along(line, v, 5) + own * 2])
  cloth(scarf, n(6), n(190), SCARF, 0); for (const [i, line] of pose.sashes.entries()) cloth(line, n(4), n(60), SASH, i)
  const co = Math.cos(pose.lean), si = Math.sin(pose.lean), up: V3 = [-si, co, 0], ahead: V3 = [co, si, 0]
  head(s, pose, up, ahead, n)
  // Long strands stream away from the neck.
  const many = pose.hair === 'long' ? 7 : 4; for (let i = 0; i < many; i++) { const k = i - (many - 1) / 2, long = pose.hair === 'long' ? 1.45 - .1 * Math.abs(k) : .85, drop = pose.hair === 'long' ? .42 : .16, from = sum(sum(h, ahead, -.07), up, -.03 - .012 * i), line = [0, .25, .5, .75, 1].map(t => [from[0] - long * t * (1 - .08 * Math.abs(k)) * (pose.hair === 'long' ? .82 : 1), from[1] - drop * t * (1.4 - .4 * t) + .09 * k * t + .05 * Math.sin(t * 5 + i), from[2] - .02 + k * .03, .036 * (1 - t * .8), 80 - 30 * t, t]); cloth(line, 2, n(24), HAIR, 1 + i) }
  return s.build()
}

/** Shape the head, hair and ornaments in the same frame, even when the figure is leaning into the wind. */
function head(s: Sheets, pose: Pose, up: V3, ahead: V3, n: (k: number) => number) {
  const h = pose.head, turn = pose.face * Math.PI / 180, front: V3 = [ahead[0] * Math.cos(turn), ahead[1] * Math.cos(turn), Math.sin(turn)]
  const right = cross(up, front), at = (x: number, y: number, z: number) => sum(sum(sum(h, right, x), up, y), front, z)
  // The two eyes must stay on the same continuous surface. Interpolate face coordinates, never the angle across the seam.
  const sphere = (u: number, v: number): V3 => {
    const a = (u - .5) * 2 * Math.PI, b = v * Math.PI
    return [Math.sin(a) * Math.sin(b), Math.cos(b), Math.cos(a) * Math.sin(b)]
  }
  s.sheet(n(36), n(26), (u, v) => {
    const [x, y, z] = sphere(u, v), taper = 1 - .24 * Math.min(y, 0) ** 2
    const nose = .009 * Math.exp(-72 * x * x - 38 * (y + .26) ** 2) * Math.max(z, 0)
    return at(.132 * x * taper, .138 * y, .123 * z * taper + nose)
  }, (u, v) => { const [x, y, z] = sphere(u, v); return [SKIN, y, x, 2 + z] }, true)

  // A sweep of hair from a low parting to the nape. The edge curves over the temples.
  s.sheet(n(40), n(16), (u, v) => {
    const a = (u - .5) * Math.PI * 2, t = Math.cos(a)
    const b = v * (1.02 + 1.45 / (1 + Math.exp(6 * (t - .3))) + .08 * Math.cos(6 * a))
    return at(.147 * Math.sin(a) * Math.sin(b), .16 * Math.cos(b) + .005, .146 * t * Math.sin(b) - .012)
  }, (u, v) => [HAIR, v, u, 0], true)
  const top = at(0, .142, -.04)
  if (pose.hair === 'loops') for (const k of [-1, 1]) {
    s.sheet(n(24), n(8), (u, v) => {
      const a = u * Math.PI * 2, b = v * Math.PI * 2, r = .062 + Math.cos(b) * .023, y = Math.sin(a) * r
      return at(k * (.071 + Math.cos(a) * r + .46 * y), .172 + y * 1.26, -.05 + Math.sin(b) * .023 - .28 * y)
    }, (u, v) => [HAIR, v, u, 1], true)
  } else if (pose.hair === 'knot') for (const [k, r] of [[0, .085], [1, .058], [2, .034]] as const) ball(s, n(16), n(10), sum(sum(top, up, .023 + k * .063), front, -.036 - k * .032), [r * 1.15, r, r], (u, v) => [HAIR, v, u, 1])
  else ball(s, n(18), n(12), sum(sum(top, up, .028), front, -.043), [.09, .081, .084], (u, v) => [HAIR, v, u, 1])

  for (const k of [-1, 1]) {
    // A soft lock curves inwards beside each cheek.
    const lock: Spot[] = [[.052, .106, .08, .026], [.099, .071, .081, .028], [.117, .021, .067, .019], [.119, -.044, .051, .014], [.1, -.102, .055, .002]].map(([x, y, z, w]) => [...at(k * x, y, z), w, w, 0])
    limb(s, n(9), n(16), lock, (u, v) => [HAIR, v, u, 1])
    ball(s, n(10), n(8), at(k * .13, -.027, .012), [.022, .03, .018], () => [SKIN, 0, 0, 0])
    ball(s, n(10), n(8), at(k * .14, -.05, .03), [.013, .013, .013], (u, v) => [GOLD, v, u, 0])
    ball(s, n(10), n(8), at(k * .14, -.082, .03), [.012, .024, .012], (u, v) => [GOLD, v, u, 2])
  }
  crown(s, pose, { h, up, front, right }, n)
}
/** Each of them wears what grows in its season. */
function crown(s: Sheets, pose: Pose, { h, up, front, right }: { h: V3; up: V3; front: V3; right: V3 }, n: (k: number) => number) {
  const out = (a: number): V3 => sum([front[0] * Math.cos(a), front[1] * Math.cos(a), front[2] * Math.cos(a)], right, Math.sin(a))
  const band = (a: number, v: number) => {
    const radius = .146 + .013 * Math.sin(a) ** 2 - .009 * v - .085 * Math.max(0, Math.abs(a) - 1.25)
    return sum(sum(sum(h, up, .075 + .022 * v - .012 * Math.cos(a * 3)), front, -.008), out(a), radius)
  }
  s.sheet(n(32), 3, (u, v) => band((u - .5) * 3.6, v), (u, v) => [GOLD, v, u, 0])
  const leaf = (from: V3, way: V3, normal: V3, long: number, w: number, own: number) => {
    const wide = norm(cross(way, normal))
    s.sheet(2, 6, (u, v) => {
      const curve = Math.sin(v * Math.PI)
      return sum(sum(sum(from, way, long * v), wide, w * (u * 2 - 1) * curve ** (own === 2 ? .42 : .86)), normal, w * curve * (.45 - Math.abs(u - .5)))
    }, (u, v) => [GOLD, v, u, own])
  }
  if (pose.crown === 'rays' || pose.crown === 'crystal') {
    const ice = pose.crown === 'crystal'
    for (let i = -4; i <= 4; i++) {
      const a = i * .37, way = norm(sum(sum(up, right, Math.sin(a) * .94), front, Math.cos(a) * .15))
      leaf(band(a, .38), way, out(a), (ice ? .176 : .146) * (i % 2 ? .58 : 1) * (1 - Math.abs(i) * .08), ice ? .026 : .022, 1)
      if (i % 2 === 0) ball(s, n(8), 6, sum(band(a, .5), out(a), .005), [.014, .017, .014], (u, v) => [GOLD, v, u, 3])
    }
  } else for (let i = -2; i <= 2; i++) {
    const a = i * .58, c = band(a, .84), tip = norm(sum(out(a), up, .28)), x = norm(cross(tip, up)), y = cross(x, tip), r = i === 0 ? .05 : .038
    const flower = pose.crown === 'flowers'
    for (let p = 0; p < (flower ? 5 : 3); p++) {
      const b = Math.PI / 2 + (flower ? p * Math.PI * .4 : (p - 1) * .75)
      const way = norm(sum(sum([x[0] * Math.cos(b), x[1] * Math.cos(b), x[2] * Math.cos(b)], y, Math.sin(b)), tip, .25))
      leaf(c, way, tip, flower ? r : r * 1.68, r * .43, flower ? 2 : 1)
    }
    ball(s, n(8), 6, sum(c, tip, .008), [.012, .012, .012], (u, v) => [GOLD, v, u, 0])
  }
}
/** How each god is dressed: skin and robe, the hem of the skirt, the two sides of the scarf, hair, and the light around it. */
type Dress = { robe: number; hem: number; scarf: number; lining: number; hair: number; gold: number; light: number }
const DRESS: readonly Dress[] = [
  { robe: 0xff9db4, hem: 0x86d8a4, scarf: 0xf4608a, lining: 0x8fe0b4, hair: 0x3a1c30, gold: 0xffd27a, light: 0xffc2cf },
  { robe: 0x46d69a, hem: 0x0f8f78, scarf: 0xffcc54, lining: 0x37d894, hair: 0x0c2e2e, gold: 0xffe07a, light: 0x8dffc6 },
  { robe: 0xffb85c, hem: 0xe0521e, scarf: 0xf0541e, lining: 0xffd98a, hair: 0x3c1a0c, gold: 0xffe48c, light: 0xffc766 },
  { robe: 0xcfdcff, hem: 0x6f98f0, scarf: 0x9d86f4, lining: 0x9fe6ff, hair: 0xcfe0ff, gold: 0xe6f4ff, light: 0xb4d2ff },
]
const SWING = /* glsl */`
  attribute vec4 part; varying vec4 vPart; varying vec3 vAt; uniform float uStir;
  /** Cloth follows the way: waves run through it from where it is held to where it is free. */
  vec3 stirred(vec3 p) {
    float t = uTime * uStir, k = part.x, v = part.y;
    if (k > 1.5 && k < 2.5) { float w = v * v; p.y += w * (.13 * sin(v * 7.5 - t * 2.1) + .05 * sin(v * 15. - t * 3.3 + part.z * 12.)); p.z += w * .15 * sin(v * 6. - t * 1.7 + 1.) ; }
    else if (k > 2.5 && k < 3.5) { float w = v * v * v; p.x -= w * .05 * sin(t * 1.9 + part.w * 2.); p.y += w * (.05 * sin(t * 2.3 + part.z * 9. + part.w * 2.)); p.z += w * .05 * sin(t * 1.6 + part.z * 6.); }
    else if (k > 7.5) { float w = v * v * part.w; p.y += w * .03 * sin(v * 6. - t * 2.2 + part.z * 12.); p.z += w * .03 * sin(t * 1.7 + part.z * 9.); }
    else if (k > 3.5 && k < 4.5 || k > 6.5) { float own = floor(part.w * .5), free = part.w - own * 2., s = v * (k > 6.5 ? 9. : 24.); p.y += free * (.2 * sin(s - t * 2.2 + own) + .07 * sin(s * 2.1 - t * 3.7)); p.z += free * .2 * sin(s * .8 - t * 1.8 + 2. + own * 2.); p.x += free * .08 * sin(s * .6 - t * 1.5); }
    else if (k > 4.5 && k < 5.5 && part.w > 1.5) { float w = part.w - 2. * floor(part.w * .5); p.y += w * .1 * sin(v * 6. - t * 2.6 + part.w * 2.); p.z += w * .07 * sin(v * 5. - t * 2.1 + part.w); }
    return p;
  }
  // Both passes have to come to the very same depth.
  invariant gl_Position; varying vec3 vW; void stand() { vPart = part; vAt = position; vW = (modelMatrix * vec4(stirred(position), 1.)).xyz; gl_Position = projectionMatrix * (viewMatrix * vec4(vW, 1.)); }`
/** A great disc of light behind the figure: soft inside, with a ring of whatever grows in that season. */
const DISC = /* glsl */`
  varying vec2 vP; uniform vec3 uLight, uGold, uScarf, uLining; uniform float uThere, uOpen2;
  float ring(float r, float at, float w, float px) { return smoothstep(w + px, w * .4, abs(r - at)); }
  void main() {
    vec2 p = vP; float r = length(p), a = atan(p.y, p.x), px = length(fwidth(p)) * .8, t = uTime; if (r > 1.) discard;
    vec3 light = vec3(0.); float cover = 0., open = smoothstep(r - .1, r + .1, uOpen2 * 1.15), soft = smoothstep(.66, .0, r);
    float moon = smoothstep(.602, .592, r), at = min(r / .6, 1.);
    #if GOD == 1 || GOD == 3
      // At night it is a bowl of glass that glows along its rim.
      light += uLight * moon * (.05 + .1 * at + .5 * pow(at, 5.)) * MOON; cover += .5 * moon;
    #else
      light += mix(vec3(1.), uLight, .3 + .7 * at) * moon * (.86 + .1 * nz(p * .4 + t * .004).r) * MOON; cover += .82 * moon;
    #endif
    light += uLight * .3 * smoothstep(1., .6, r) * (1. - moon);
    light += uGold * (1.5 * ring(r, .6, .004, px) + .7 * ring(r, .575, .002, px) + .9 * ring(r, .86, .002, px)); light += uGold * .9 * ring(length(vec2((fract((a + t * .03) * 11.459) - .5) * .0873 * .635, r - .635)), 0., .0075, px);
    #if GOD == 0
      // Twelve blossoms with five petals each, and leaves in between.
      float seg = .5236, b = a - t * .05, k = floor(b / seg + .5); b -= k * seg; vec2 q = vec2(r * cos(b) - .735, r * sin(b)); float s = length(q), g = atan(q.y, q.x) + k * 1.3 + t * .2, petal = .062 * (.62 + .38 * abs(cos(g * 2.5))), in_ = smoothstep(petal + px, petal - px, s); light += (mix(uScarf, vec3(1., .93, .94), smoothstep(.0, .06, s)) * 1.05 + uGold * 1.4 * smoothstep(.014, .006, s)) * in_; cover += in_ * .7;
      float c = a - t * .05 + seg * .5; c -= floor(c / seg + .5) * seg; vec2 l = vec2(r * cos(c) - .735, r * sin(c)); float leaf = smoothstep(px, -px, abs(l.x) - .02 * smoothstep(.055, .0, abs(l.y))); light += uLining * .8 * leaf; cover += leaf * .4;
    #elif GOD == 1
      // The sun: long rays and short flames, turning against each other.
      float b = a + t * .06, f = abs(fract(b * 3.8197) - .5) * 2., long_ = smoothstep(px * 3., -px * 3., abs(f - 1.) * r * .13 - .03 * smoothstep(.98, .66, r)) * step(.66, r); light += mix(uGold, vec3(1.5, 1.3, .8), .4) * long_ * 1.25; cover += long_ * .4;
      float c = a - t * .09 + .09 * sin(r * 40. - t * 1.5) * smoothstep(.66, .9, r), h = abs(fract(c * 3.8197 + .5) - .5) * 2., flame = smoothstep(px * 3., -px * 3., abs(h - 1.) * r * .13 - .034 * smoothstep(.86, .66, r)) * step(.66, r); light += uLining * flame * .95; cover += flame * .3;
    #elif GOD == 2
      // Ginkgo fans, all leaning the same way.
      float seg = .4488, b = a + t * .045, k = floor(b / seg + .5); b -= k * seg; vec2 q = vec2(r * cos(b) - .665, r * sin(b)); float ang = atan(q.y, q.x), s = length(q), rim = .15 - .012 * abs(sin(ang * 6.)) - .06 * exp(-ang * ang * 110.), fan = smoothstep(px, -px, s - rim) * smoothstep(.02, -.02, abs(ang) - .74) * step(0., q.x); light += mix(uScarf * .8, uGold, smoothstep(.0, .13, s)) * (.78 + .22 * sin(ang * 44.)) * fan * 1.05; cover += fan * .7;
    #else
      // A crystal of ice with six arms and their twigs.
      float seg = 1.0472, b = a - t * .025; b -= floor(b / seg + .5) * seg; vec2 q = vec2(r * cos(b), abs(r * sin(b))); float arm = smoothstep(.006 + px, .002, q.y) * smoothstep(.98, .94, q.x) * step(.6, q.x); for (int i = 0; i < 4; i++) { float at = .66 + float(i) * .075, x = q.x - at, long_ = .115 - float(i) * .024; arm = max(arm, smoothstep(.0055 + px, .002, abs(x - q.y * .62) * .85) * smoothstep(long_, long_ - .012, q.y)); }
      float c = a - t * .025 + seg * .5; c -= floor(c / seg + .5) * seg; vec2 l = vec2(r * cos(c) - .74, r * sin(c)); float gem = abs(l.x) * .62 + abs(l.y) - .038; light += mix(uLining, vec3(1.), .4) * (arm * 1.5 + smoothstep(px, -px, abs(gem) - .003) * 1.3 + smoothstep(0., -.03, gem) * .5); cover += arm * .4;
    #endif
    light *= open * uThere; cover *= open * uThere; if (cover + light.r + light.g + light.b < .004) discard; show(light, clamp(cover, 0., .85));
  }`
const DRAWN = /* glsl */`
  varying vec4 vPart; varying vec3 vAt, vNorm; varying vec3 vW; uniform vec3 uRobe, uHem, uScarf, uLining, uHair, uGold, uLight; uniform float uThere;
  // Ink edges soften by half a screen pixel. The thinnest strokes still read from down in the valley.
  float ink(float distance_, float px) { return 1. - smoothstep(-px, px, distance_); }
  vec3 portrait(vec2 p) {
    float x = abs(p.x), y = p.y, px = max(.001, .55 * max(length(dFdx(p)), length(dFdy(p))));
    float far = smoothstep(.018, .09, px);
    vec3 dark = vec3(.037, .012, .023), lips = vec3(.54, .065, .088);
    #if GOD == 3
      dark = vec3(.033, .025, .079);
    #endif
    vec3 skin = mix(vec3(1., .77, .67), vec3(1., .52, .43), .55 * smoothstep(.45, 1., length(p)));
    float blush = length((vec2(x, y) - vec2(.53, -.31)) * vec2(3.3, 6.3));
    skin = mix(skin, vec3(1., .245, .255), .76 * exp(-blush * blush));
    skin = mix(skin, vec3(.82, .31, .24), .45 * ink(length(vec2(x, (y + .29) * 1.6)) - .045, .045 + px));

    // Tapered brows, a small flower between them, and the smile.
    float m = x - .39, brow = abs(y - .187 + 1.1 * m * m + .06 * m) - (.023 + .01 * far) * (1. - 15. * m * m);
    skin = mix(skin, dark, .67 * ink(max(brow, abs(m) - .25), px));
    vec3 mark = vec3(.85, .075, .11);
    #if GOD == 3
      mark = vec3(.21, .27, .98);
    #endif
    float petal = min(1.65 * x + abs(y - .343) - .103, length(vec2(x - .082, y - x * .46 - .26)) - .027);
    skin = mix(skin, mark, ink(petal, px));
    float smile = y + .488 - 1.27 * x * x;
    #if GOD == 1
      smile += .033;
    #endif
    float width = 1. - smoothstep(.07, .205, x);
    skin = mix(skin, vec3(.95, .2, .22), .72 * ink(max(abs(smile + .015) - .054 * width, x - .19), px + .018));
    skin = mix(skin, lips * .6, ink(max(abs(smile) - .014 - .021 * far, x - .182), px));

    // Spring and autumn look out over the town. Summer smiles, winter lowers her eyelids.
    float arch = 1. - 19. * m * m, line = y + .077;
    #if GOD == 0 || GOD == 2
      #if GOD == 0
        vec3 iris = vec3(.54, .137, .193);
        float lift = .122;
      #else
        vec3 iris = vec3(.77, .298, .041);
        float lift = .094;
        line -= m * .16;
      #endif
      float opening = max(line - lift * arch, -line - .116 * arch);
      float gaze = p.x - sign(p.x) * .376, d = length(vec2(gaze, (line - .012) * .9));
      vec3 eye = mix(vec3(1., .89, .84), mix(dark, iris, smoothstep(-.032, .12, -line)), ink(d - .138, px));
      eye = mix(eye, dark * .45, ink(d - .084 - .02 * far, px));
      eye = mix(eye, vec3(1.7), ink(length(vec2(gaze + .044, line - .05)) - .032, px) * (1. - far));
      skin = mix(skin, eye, ink(opening, px));
      float lid = line - lift * arch;
    #elif GOD == 1
      float lid = line - .086 * arch;
    #else
      float lid = line + .061 * arch;
    #endif
    float lash = max(abs(lid) - (.029 + .024 * far + .04 * m), abs(m) - .228);
    float flick = max(abs(line - (m - .214) * .6) - .028 + .28 * (m - .214), max(.202 - m, m - .31));
    return mix(skin, dark, ink(min(lash, flick), px));
  }
  void main() {
    // The cloth has moved since the corners were given their normals, so take them from the picture itself where it is thin.
    float k = vPart.x, v = vPart.y, u = vPart.z; vec3 n = normalize(vNorm), eye = normalize(cameraPosition - vW), flat_ = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(flat_, eye) < 0.) flat_ = -flat_; if (dot(n, eye) < 0.) n = -n;
    if (k > 1.5 && k < 4.5 || k > 6.5) n = normalize(mix(n, flat_, k > 3.5 && k < 7.5 ? .85 : .5)); float near = clamp(dot(n, eye), 0., 1.), rim = pow(1. - near, 2.2), sun = max(dot(n, uSun), 0.), through = max(dot(-n, uSun), 0.), a = 1., shine = 0.; vec3 c, glow = vec3(0.);
    if (k < .5) {
      // Only the front of the head carries ink. Keep it distinct against the halo in all four kinds of light.
      c = vPart.w > 2. ? portrait(vec2(u, v)) : vec3(.91, .61, .51);
      vec3 silk = vec3(.76, .68, .64) + .22 * uSky + .145 * uSunCol * (.35 + sun);
      lay(c * (silk + uLight * rim * .38), uThere, 1.);
      return;
    }
    else if (k < 1.5) {
      // Bodice: one side laid over the other, a wide belt, silk in fine lines.
      c = mix(uRobe, vec3(1.), .18); float x = u < .25 || u > .75 ? cos(u * 6.2832) : cos(u * 6.2832), front = step(0., sin(u * 6.2832)), lap = x * .62 + (v - .5) * 1.5; c = mix(c, uHem, front * smoothstep(.02, -.02, abs(lap - .12) - .045) * step(.36, v)); c = mix(c, uGold, front * smoothstep(.012, -.012, abs(abs(lap - .12) - .055) - .008) * step(.36, v));
      c *= .92 + .1 * sin(u * 44. + v * 16. + sin(v * 9.) * 2.); float belt = smoothstep(.02, .0, abs(v - .29) - .05); c = mix(c, uScarf, belt); c = mix(c, uGold, belt * smoothstep(.0, .012, abs(v - .29) - .034)); shine = .3; glow = c * .1;
    } else if (k < 2.5) {
      float fold = sin(u * 56.5 + sin(u * 12.57 + 1.) * 1.6 + v * 3.4); c = mix(uRobe, uHem, smoothstep(.12, .85, v + .06 * fold)); c *= .82 + .2 * fold * smoothstep(0., .3, v);
      // Close up there is a pattern of small blossoms; far away only silk that grows lighter towards the end of the train.
      vec2 q = vec2(u * 22., v * 24.); q.x += .5 * mod(floor(q.y), 2.); vec2 o = fract(q) - .5; float r = length(o), px = fwidth(q.x) + fwidth(q.y), bloom = r - .16 * (.7 + .3 * cos(atan(o.y, o.x) * 5.)); c = mix(c, uGold, smoothstep(.05 + px, .0, abs(bloom) - .01) * .6 * smoothstep(.5, .12, px) * smoothstep(.1, .2, v));
      c = mix(c, mix(uLining, vec3(1.), .5), smoothstep(.55, 1., v) * .75); c = mix(c, uGold, smoothstep(.006, 0., abs(v + .012 * fold - .8) - .003) * .7);
      a = smoothstep(1., .7, v + .13 * sin(u * 37.7 + sin(u * 18.) * 2.) * smoothstep(.6, .95, v)); shine = .5; glow = c * .12;
    } else if (k < 3.5) { float fold = sin(u * 26. + v * 5. + vPart.w), hem = max(smoothstep(.93, .945, v), v > .3 ? smoothstep(.955, .97, u) : 0.); c = mix(uRobe, mix(uLining, vec3(1.), .35), smoothstep(.35, 1., v)) * (.9 + .12 * fold * v); c = mix(c, uGold, hem); a = 1. - .3 * smoothstep(.6, 1., v); shine = .4; glow = c * .14; }
    else if (k > 7.5) {
      // Petals of cloth, each with a border of gold.
      float of = vPart.w > .5 ? 16. : 12., f = abs(fract(u * of) - .5) * 2., edge = v + .1 * f * f, fold = sin(u * 50. + v * 2.); c = mix(uHem, uLining, smoothstep(.1, .9, v)) * (.86 + .14 * fold * v); if (vPart.w < .5) c = mix(uScarf, uHem, smoothstep(.2, .95, v)); c = mix(c, uGold, smoothstep(.8, .84, edge) * smoothstep(.98, .93, edge)); c = mix(c, uGold, smoothstep(.07, .02, f) * .55 * step(.2, v) * step(v, .82)); c *= 1. - .25 * smoothstep(.12, .0, abs(f - 1.)) * step(.15, v); if (edge > 1.) discard; shine = .6; glow = c * .12;
    }
    else if (k < 4.5 || k > 6.5) {
      float x = abs(u * 2. - 1.), side = gl_FrontFacing ? 1. : 0.; c = mix(uLining, uScarf, side); if (k > 6.5) c = mix(uGold, uHem, .55); c *= .9 + .1 * sin(v * 160. + x * 4.); c = mix(c, uGold, smoothstep(.74, .8, x) * smoothstep(1., .94, x) * .9); float ends = k > 6.5 ? smoothstep(1., .6, v) : smoothstep(0., .13, v) * smoothstep(1., .87, v); a = (.62 + .3 * rim) * ends * smoothstep(1., .93, x); shine = .9; glow = c * .22;
    } else if (k < 5.5) {
      float strand = .83 + .17 * sin(u * 69.12 + v * 5.);
      c = uHair * strand; shine = .38; glow = uLight * .025;
      if (vPart.w > 1.5) a = smoothstep(1., .35, v) * .9;
    } else {
      // A gold band and folded leaves, then the painted petals, drops and inset stones.
      c = uGold; shine = 1.2;
      if (vPart.w > 2.5) c = uHem * (.6 + .55 * v);
      else if (vPart.w > 1.5) c = mix(uGold, uScarf, smoothstep(.08, .5, v));
      else if (vPart.w > .5) c = mix(uHem, uGold, .45 + .5 * v) * (.72 + .48 * u);
      else c *= .74 + .36 * abs(2. * v - 1.);
      glow = c * .24;
    }
    float gloss = pow(max(dot(reflect(-eye, n), uSun), 0.), 26.); vec3 light = c * (uSky * (.55 + .35 * n.y) + uSunCol * (.12 + .34 * sun + .22 * through)) + uSunCol * gloss * shine * .22;
    // Light of its own, brightest along the outline.
    light += glow * 1.3 + c * uNight * .5 + uLight * (rim * .62 + .03); a = clamp(a + rim * .35 * step(.02, a), 0., 1.) * uThere; if (a < .004) discard; lay(light, a, .94);
  }`

const colors = (god: number) => { const d = DRESS[god], one = (hex: number) => ({ value: new THREE.Color(hex) }); return { uRobe: one(d.robe), uHem: one(d.hem), uScarf: one(d.scarf), uLining: one(d.lining), uHair: one(d.hair), uGold: one(d.gold), uLight: one(d.light) } }
/** The disc of light by itself. It always looks straight at the viewer. */
export class Halo {
  readonly mesh: THREE.Mesh; private readonly there = { value: 0 }; private readonly open = { value: 1 }; private readonly x = new THREE.Vector3(); private readonly y = new THREE.Vector3(); private readonly z = new THREE.Vector3(); private readonly r = new THREE.Vector3()
  constructor(look: Look, god: number, direct: boolean, order = 59) {
    const disc = loose(look, { direct, extra: { ...colors(god), uThere: this.there, uOpen2: this.open }, defines: { GOD: god, MOON: ['1.12', '1.', '1.05', '1.1'][god] }, vertex: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }', fragment: DISC }); sharp(disc, direct)
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), disc); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = order; this.mesh.visible = false
  }
  /** Middle, radius, how much of it is there, how far it has opened, and how far it is moved away from the viewer. */
  update(at: THREE.Vector3Like, eye: THREE.Vector3Like, r: number, there: number, open = 1, behind = 0) {
    this.mesh.visible = there > .004; if (!this.mesh.visible) return; this.there.value = there; this.open.value = open; const { x, y, z } = this; z.set(eye.x - at.x, eye.y - at.y, eye.z - at.z).normalize(); x.set(z.z, 0, -z.x).normalize(); y.crossVectors(z, x)
    this.mesh.matrix.makeBasis(x, y, z).scale(this.r.setScalar(r)).setPosition(at.x - z.x * behind, at.y - z.y * behind, at.z - z.z * behind); this.mesh.matrixWorldNeedsUpdate = true
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}

export class Celestial {
  /** Centre of the face in world space, for the altar portrait and the petals in front of the camera. */
  readonly head = new THREE.Vector3()
  readonly group = new THREE.Group(); private readonly there = { value: 0 }; private readonly stir = { value: 1 }; private readonly body: THREE.Mesh; private readonly veil: THREE.Mesh; private readonly halo: Halo; private readonly parts: THREE.Material[]; private readonly pose: Pose
  private readonly f = new THREE.Vector3(); private readonly u = new THREE.Vector3(); private readonly s = new THREE.Vector3(); private readonly m = new THREE.Matrix4()
  constructor(look: Look, readonly god: number, direct: boolean, fine = 1) {
    this.pose = POSES[god]; const g = figure(this.pose, fine), extra = { uThere: this.there, uStir: this.stir, ...colors(god) }
    // First only its depth, so that nothing inside shows through.
    const depth = loose(look, { direct, extra, vertex: `${SWING}\n void main() { stand(); }`, fragment: 'varying vec4 vPart; uniform float uThere; void main() { if (uThere < .5 || vPart.x > 3.5 && vPart.x < 4.5 || vPart.x > 6.5 && vPart.x < 7.5 || vPart.x > 1.5 && vPart.x < 2.5 && vPart.y > .93 || vPart.x > 4.5 && vPart.x < 5.5 && vPart.w > 1.5) discard; gl_FragColor = vec4(0.); }' })
    Object.assign(depth, { depthWrite: true, colorWrite: false })
    const drawn = loose(look, { direct, extra, defines: { GOD: god }, vertex: `${SWING}\n varying vec3 vNorm; void main() { stand(); vNorm = normalize(mat3(modelMatrix) * normal); }`, fragment: DRAWN })
    // It stands out sharply, however far away the lens is looking.
    sharp(drawn, direct); this.parts = [depth, drawn]; this.body = new THREE.Mesh(g, depth); this.veil = new THREE.Mesh(g, drawn); this.halo = new Halo(look, god, direct)
    for (const [i, o] of [this.body, this.veil].entries()) { o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 59.2 + i * .2; this.group.add(o) } this.group.add(this.halo.mesh); this.group.visible = false
  }
  /** Where it is, which way it flies, how much of it is there, and how far the disc behind it has opened. It always shows whoever is watching its better side. */
  update(at: THREE.Vector3Like, way: THREE.Vector3Like, eye: THREE.Vector3Like, size: number, there: number, open = 1) {
    this.group.visible = there > .004; if (!this.group.visible) return; const { f, u, s, m, pose } = this
    f.copy(way).normalize(); s.set(eye.x - at.x, (eye.y - at.y) * .55, eye.z - at.z).normalize(); s.addScaledVector(f, -s.dot(f)).normalize(); u.crossVectors(s, f); if (u.y < 0) u.negate(); m.makeBasis(f, u, s).scale(this.s.setScalar(size)).setPosition(at.x, at.y, at.z); for (const o of [this.body, this.veil]) { o.matrix.copy(m); o.matrixWorldNeedsUpdate = true } this.there.value = there
    this.head.fromArray(pose.head).applyMatrix4(m)
    // The disc stands behind its shoulders.
    this.halo.update(s.copy(f).multiplyScalar(pose.heart[0] * size).addScaledVector(u, pose.heart[1] * size).add(at as THREE.Vector3), eye, 2.1 * size, there, open, .9 * size)
  }
  dispose() { this.body.geometry.dispose(); this.halo.dispose(); for (const m of this.parts) m.dispose() }
}
