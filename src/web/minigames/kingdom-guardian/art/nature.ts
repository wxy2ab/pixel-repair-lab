// What grows and lies about by itself: trees of all countries, bushes, reeds, boulders and cliffs.
import { chance, paint, type Vec } from '../../interstellar-defense/art/forge'
import { bark, BARK, ember, gem, glow, HAY, leaf, type Mason, NEEDLE, plain, rubble, stone, SWAY, timber } from './mason'

const needle = (c: number, to?: number) => paint(c, NEEDLE, .1, to)
const TRUNK = bark(0x6d5239, 0x8a6c4c), BIRCH = bark(0xcfc6b4, 0xe6dfd0), CHARRED = bark(0x2e2528, 0x4a3a3a), SCALE = paint(0x927044, BARK, .1)
/** Leaves are white here: every country lays its own green over them. */
const LEAVES = leaf(0xb7bfa2, 0xffffff), UNDER = leaf(0x8f9a80, 0xc9d0b4), NEEDLES = needle(0xa2ad9c, 0xf2f5ea), DEEP = needle(0x747f70, 0xb2bcab)

type Blob = readonly [x: number, y: number, z: number, r: number, flat?: number]
/** Leaves all over a lump; those that look into another lump are left out. */
function leaves(f: Mason, blobs: readonly Blob[], k: number, many: number, size: number, look = LEAVES) {
  const [x, y, z, r, flat = .82] = blobs[k]
  for (let i = 0; i < many; i++) {
    const h = 1 - (i + .5) / many * 1.72, a = i * 2.39996 + k * 1.9, s = Math.sqrt(Math.max(0, 1 - h * h)), out: Vec = [Math.cos(a) * s, h, Math.sin(a) * s], at: Vec = [x + out[0] * r * .97, y + h * r * flat * .97, z + out[2] * r * .97]
    if (blobs.some(([u, v, w, q, e = .82], j) => j !== k && Math.hypot(at[0] - u, (at[1] - v) / e, at[2] - w) < q * .86)) continue
    f.sprig(look, at, out, size, k * 31 + i, f.far ? 4 : 5)
  }
}
/** A crown of lumps, the boughs that carry it, and leaves on it. */
function crowned(f: Mason, blobs: readonly Blob[], fork: Vec, thick: number, trunk = TRUNK) {
  const from = f.far > 1 ? 3 : f.far ? 7 : 99, some = blobs.length > from ? [...blobs].sort((a, b) => b[3] - a[3]).slice(0, from).map(([x, y, z, r, flat]): Blob => [x, y, z, r * (f.far > 1 ? 1.34 : 1.08), flat]) : blobs
  some.forEach(([x, y, z, r, flat = .82], k) => { f.ball(UNDER, [x, y, z], [r * .95, r * flat * .95, r * .95], { round: f.far ? 13 : 11, turn: [k * 1.7, 0, 0] }); if (f.far < 2) leaves(f, some, k, Math.round((f.far ? 13 : 34) * Math.min(1.25, r / .8)), f.far ? r * .52 : r * .34 + .06, k % 3 === 2 ? UNDER : LEAVES) })
  if (f.far < 2) for (const [x, y, z, r] of blobs) if (r > .5) f.bent(trunk, [fork, [(fork[0] + x) / 2 + (z - fork[2]) * .1, (fork[1] + y) / 2 - .1, (fork[2] + z) / 2], [x, y - r * .3, z]], [thick, thick * .7, thick * .3], { round: 6 })
}
const roots = (f: Mason, r: number, look = TRUNK, n = 5) => { f.middle(() => { f.around(n, r * .7, k => { f.bent(look, [[-.02, r * 1.7, 0], [r * .5, r * .5, 0], [r * 1.5, -.05, r * .3 * (k % 2 ? 1 : -1)]], [r * .4, r * .42, r * .16], { round: 6 }) }) }) }
const alive = (f: Mason, work: () => void) => f.moving(SWAY, [0, 0, 0], work)

function oak(f: Mason) {
  alive(f, () => {
    roots(f, .24); f.bent(TRUNK, [[0, -.1, 0], [.03, .7, .02], [-.04, 1.5, 0], [.02, 2, .02]], [.27, .2, .17, .13], { round: 9 })
    crowned(f, [[0, 3, 0, 1.2], [.82, 2.6, .3, .92], [-.78, 2.55, .35, .96], [.2, 2.5, -.86, .94], [-.25, 2.45, .9, .88], [.5, 3.4, -.32, .84], [-.52, 3.45, -.2, .86], [.1, 3.6, .45, .78], [1.12, 2.15, -.45, .58], [-1.1, 2.1, -.42, .6]], [0, 1.7, 0], .1)
  })
}
function elm(f: Mason) {
  alive(f, () => {
    roots(f, .2); f.bent(TRUNK, [[0, -.1, 0], [-.05, 1, .02], [.06, 2.1, 0], [.02, 3, 0]], [.22, .16, .13, .08], { round: 8 })
    crowned(f, [[.05, 4, 0, 1, 1.15], [.44, 3.2, .3, .84], [-.46, 3.3, -.25, .88], [.1, 3, -.52, .78], [-.15, 2.9, .56, .8], [.12, 4.75, .05, .7, 1.2], [-.5, 2.45, .1, .56], [.54, 2.5, -.2, .55]], [.03, 2.2, 0], .08)
  })
}
function birch(f: Mason) {
  alive(f, () => {
    f.bent(BIRCH, [[0, -.1, 0], [.06, 1, 0], [-.03, 2.2, .04], [.05, 3.5, .02]], [.13, .1, .08, .03], { round: 8 })
    f.fine(() => { const r = chance(5); for (let k = 0; k < 9; k++) { const y = .3 + k * .3, a = r() * 6.28; f.block(plain(0x3a332e, .1), [Math.cos(a) * .1, y, Math.sin(a) * .1], [.03, .035, .12], { turn: [a, 0, 0] }) } })
    crowned(f, [[.05, 3.6, 0, .62, 1.15], [.4, 2.9, .15, .52, 1], [-.38, 3, -.1, .55, 1], [.05, 2.6, -.42, .48, .95], [-.08, 2.5, .44, .5, .95], [.05, 4.3, .03, .4, 1.2]], [0, 1.9, .02], .04, BIRCH)
  })
}
/** Whorls of boughs, one above the other. */
function fir(f: Mason) {
  alive(f, () => {
    f.rod(TRUNK, [0, -.1, 0], .17, .05, 3.9, { round: 7 }); roots(f, .13, TRUNK, 4)
    const n = f.far > 1 ? 4 : f.far ? 6 : 9
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1), y = .8 + t * 3.3, r = (1.3 - t * 1.08) * (k % 2 ? .92 : 1), tall = (1.05 - t * .3) * (8 / n) ** .5
      f.turned(DEEP, [0, y, 0], [[r * .3, 0], [r * (f.far > 1 ? 1 : .88), -tall * .18], [r * .5, tall * .2], [r * .2, tall * .58], [.02, tall]], { round: f.far ? 14 : 12, crease: 3 })
      if (f.far < 2) { const m = Math.max(5, Math.round((f.far ? 7 : 12) * (1.05 - t * .5))); for (let j = 0; j < m; j++) f.frond(NEEDLES, [0, y + tall * .16, 0], (j + k * .43) / m * 6.283, r * (1 + Math.sin(j * 3.3 + k) * .08), r * (f.far ? .95 : .74), { rise: .02, fall: tall * .5, teeth: f.far ? 2 : 4, seed: j + k }) }
    }
  })
}
function pine(f: Mason) {
  alive(f, () => {
    roots(f, .17); f.bent(TRUNK, [[0, -.1, 0], [.08, 1.4, 0], [-.05, 2.8, .05], [.1, 4.4, 0]], [.19, .14, .11, .05], { round: 8 })
    const tufts: Blob[] = [[.1, 4.7, 0, .62, .7], [.75, 4, .2, .56, .55], [-.7, 4.1, -.2, .6, .55], [.1, 3.7, -.75, .52, .5], [-.1, 3.5, .8, .55, .5], [.95, 3.2, -.35, .42, .5], [-.85, 3.05, .3, .42, .5]]
    tufts.slice(0, f.far > 1 ? 4 : 7).forEach(([x, y, z, r, flat = 1], k) => { f.ball(DEEP, [x, y, z], [r * 1.05, r * flat, r * 1.05], { round: 11 }); if (f.far < 2) leaves(f, tufts, k, f.far ? 12 : 30, f.far ? r * .6 : r * .42, NEEDLES); if (f.far < 2) f.bent(TRUNK, [[.02, y - .55, .02], [x * .6, y - .28, z * .6], [x, y - .05, z]], [.06, .045, .02], { round: 5 }) })
  })
}
function palm(f: Mason) {
  alive(f, () => {
    f.bent(SCALE, [[0, -.1, 0], [.14, .9, 0], [.42, 2, .05], [.85, 3.3, .08]], [.2, .15, .13, .11], { round: 9 })
    f.fine(() => { for (let k = 0; k < 9; k++) { const t = k / 9, y = .2 + t * 3; f.hoop(SCALE, [.05 + t * t * .82, y, .06 * t], .155 - t * .04, .022, { round: 9, turn: [0, .25 * t, 0] }) } })
    f.at([.86, 3.35, .08], () => {
      f.around(f.far > 1 ? 6 : 11, .04, k => { f.frond(LEAVES, [0, 0, 0], 0, 1.5 + (k * 37 % 5) * .09, 1.05, { rise: .42 - (k % 3) * .1, fall: .85 + (k * 53 % 7) * .09, teeth: f.far > 1 ? 3 : f.far ? 6 : 12, seed: k }) }, .3)
      f.fine(() => { for (let k = 0; k < 4; k++) f.ball(timber(0x7a5230), [Math.cos(k * 1.7) * .12, -.1, Math.sin(k * 1.7) * .12], [.075, .085, .075], { round: 7 }) })
    })
  })
}
function cactus(f: Mason) {
  const green = plain(0xb7c199, .2, 0xf0f2d8), rib = (path: Vec[], r: number) => { f.bent(green, path, path.map((_, k) => k === path.length - 1 ? r * .75 : r), { round: 10 }); f.ball(green, path[path.length - 1], [r * .74, r * .62, r * .74], { round: 10 }) }
  rib([[0, -.1, 0], [.02, .8, 0], [0, 1.7, 0], [.02, 2.2, 0]], .22)
  rib([[.05, .85, .1], [.05, .8, .5], [.05, .95, .62], [.05, 1.55, .64]], .13); rib([[0, 1.2, -.1], [0, 1.18, -.46], [0, 1.32, -.56], [0, 1.95, -.57]], .115)
  f.fine(() => { for (const spot of [[.02, 2.36, 0], [.05, 1.66, .64], [0, 2.05, -.57]] as Vec[]) f.at(spot, () => { f.around(5, .05, () => { f.ball(plain(0xe8a0a8, .2), [0, 0, 0], [.05, .025, .03], { round: 6, turn: [0, .5, 0] }) }) }) })
}
function bare(f: Mason, look = CHARRED, glowing = false) {
  alive(f, () => {
    roots(f, .2, look)
    f.bent(look, [[0, -.1, 0], [.06, .8, .03], [-.08, 1.6, 0], [.1, 2.5, .06], [.02, 3.1, .02]], [.24, .17, .13, .07, .02], { round: 8 })
    for (const [a, y, l, up] of [[.4, 1.2, 1.05, .8], [2.5, 1.5, 1.15, .7], [4.2, 1.9, .8, .75], [5.6, 1.05, .7, .5], [1.5, 2.2, .7, .6]]) f.at([0, y, 0], [a, 0, 0], () => { f.bent(look, [[0, 0, 0], [l * .45, up * .35, .05], [l * .8, up, -.05], [l, up * 1.3, 0]], [.085, .06, .04, .012], { round: 5 }); f.middle(() => { f.bent(look, [[l * .5, up * .4, .04], [l * .75, up * .45, .28], [l * .95, up * .8, .4]], [.045, .03, .008], { round: 5 }); f.bent(look, [[l * .72, up * .85, 0], [l * .6, up * 1.2, -.22], [l * .62, up * 1.55, -.3]], [.035, .022, .008], { round: 5 }) }) })
    if (glowing) f.middle(() => { for (const [x, y, z] of [[.2, .5, .02], [-.16, 1.15, .06], [.12, 1.7, -.08], [.03, .9, -.18]] as Vec[]) f.rock(ember(0xff7a2c), [x * .9, y, z], [.05, .16, .05], y * 9, { fine: 0 }) })
  })
}
/** Grows where the ground is hot: black wood, leaves like embers going out. */
function cinder(f: Mason) {
  bare(f, CHARRED, true)
  alive(f, () => { for (const [x, y, z, r] of [[.95, 2.45, .3, .5], [-1, 2.6, .5, .55], [-.35, 2.8, -.7, .48], [.1, 3.2, .1, .55], [.6, 1.9, -.5, .38]].slice(0, f.far > 1 ? 3 : 5) as unknown as Blob[]) { f.ball(UNDER, [x, y, z], [r * .9, r * .56, r * .9], { round: 10 }); if (f.far < 2) leaves(f, [[x, y, z, r, .62]], 0, f.far ? 10 : 24, f.far ? r * .6 : r * .4) } })
}
function bush(f: Mason) { alive(f, () => { const some: Blob[] = [[0, .34, 0, .46], [.36, .26, .16, .34], [-.32, .28, .2, .36], [.04, .24, -.38, .34], [.12, .56, .05, .3]]; some.slice(0, f.far > 1 ? 2 : 5).forEach(([x, y, z, r], k) => { f.ball(UNDER, [x, y, z], [r * .94, r * .78, r * .94], { round: 10 }); if (f.far < 2) leaves(f, some, k, f.far ? 9 : 22, f.far ? r * .6 : r * .42, k === 3 ? UNDER : LEAVES) }) }) }
function berries(f: Mason) { bush(f); f.fine(() => { const r = chance(11); for (let k = 0; k < 16; k++) { const a = r() * 6.28, b = .25 + r() * .9; f.ball(plain(0xb23a4a, .7), [Math.cos(a) * Math.cos(b) * .55, .3 + Math.sin(b) * .42, Math.sin(a) * Math.cos(b) * .55], [.035, .035, .035], { round: 6 }) } }) }
function stump(f: Mason) { roots(f, .26); f.turned(TRUNK, [0, 0, 0], [[.33, -.05], [.27, .2], [.26, .46]], { round: 11 }); f.turned(timber(0xc79a62), [0, 0, 0], [[.26, .455], [.255, .475], [0, .48]], { round: 11, crease: .4 }); f.fine(() => { for (const r of [.08, .15, .21]) f.hoop(timber(0x9a7244), [0, .478, 0], r, .008, { round: 14 }) }) }
function log(f: Mason) {
  f.at([-1.02, .3, 0], () => { f.pipe(TRUNK, [0, 0, 0], .3, .25, 2.04, 12); for (const [x, s] of [[-.005, 1], [2.045, -1]]) f.rod(timber(0xc79a62), [x, 0, 0], .27, .24, .02 * s, { round: 12, turn: [0, -Math.PI / 2, 0] }) })
  f.middle(() => { f.bent(TRUNK, [[.3, .5, 0], [.38, .78, .08], [.5, .95, .1]], [.08, .06, .03], { round: 6 }); f.bent(TRUNK, [[-.4, .4, .22], [-.44, .55, .5]], [.07, .03], { round: 6 }) })
  f.fine(() => { for (const [x, z, r] of [[-.6, .1, .16], [.1, -.05, .2], [.7, .08, .14]]) f.ball(leaf(0x8a9a5a, 0xb5bf80), [x, .52, z], [r * 1.3, .07, r], { round: 8 }) })
}
// ---- stones: white here as well, every country has its own ----------------------------------------------------
const ROCKS = rubble(0xb8b8b8, 0xf0f0f0), DARKER = rubble(0x9c9c9c, 0xd8d8d8)
function boulder(f: Mason) { f.rock(ROCKS, [0, .34, 0], [.62, .52, .55], 3, { rough: .17 }); f.rock(DARKER, [.52, .16, .34], [.3, .26, .28], 8, { rough: .2 }); f.rock(ROCKS, [-.5, .13, .4], [.22, .18, .24], 5); f.fine(() => { f.rock(DARKER, [.2, .08, -.62], [.15, .12, .16], 2, { fine: 0 }); f.rock(ROCKS, [.78, .07, -.1], [.12, .1, .1], 4, { fine: 0 }) }) }
function crag(f: Mason) { f.rock(ROCKS, [0, .62, 0], [.56, 1.02, .5], 6, { rough: .2, turn: [0, .16, .1] }); f.rock(DARKER, [.44, .36, .2], [.4, .62, .36], 9, { rough: .22, turn: [.5, -.2, 0] }); f.rock(ROCKS, [-.42, .22, -.25], [.36, .4, .38], 1, { rough: .2 }); f.middle(() => { f.rock(DARKER, [-.1, .12, .58], [.26, .2, .22], 7, { fine: 0 }) }) }
function pebbles(f: Mason) { const r = chance(21); for (let k = 0; k < (f.far ? 3 : 7); k++) { const a = k * 2.4, d = .1 + r() * .5, s = .1 + r() * .16; f.rock(k % 2 ? ROCKS : DARKER, [Math.cos(a) * d, s * .3, Math.sin(a) * d], [s, s * .7, s * 1.1], k + 3, { fine: 0 }) } }
/** A big piece of a ridge, in layers. */
function cliff(f: Mason) {
  // It looks along +x and leans back against its hill: tall slabs side by side, ledges before them, rubble at the foot.
  const r = chance(33); for (const [z, x, w, h] of [[-1.05, -.12, .82, 2.05], [-.38, .06, .74, 2.75], [.3, -.05, .8, 2.35], [.98, -.18, .86, 2.6]]) { const n = h > 2.5 ? 3 : 2; let y = -.3; for (let k = 0; k < n; k++) { const t = (h + .3) / n * (.86 + r() * .28), s = 1 - k * .09; f.block(k + (z > 0 ? 1 : 0) & 1 ? DARKER : ROCKS, [x - k * .13 + (r() - .5) * .16, y + t / 2, z + (r() - .5) * .12], [1.05 * s, t * 1.06, w * s], { edge: .16, taper: [.82 + r() * .1, .86 + r() * .1], turn: [(r() - .5) * .5, (r() - .5) * .08, .07 + (r() - .5) * .1] }); y += t } }
  for (const [z, x, w, h] of [[-.7, .5, .7, .95], [.05, .58, .62, .6], [.72, .44, .78, 1.15]]) f.block(r() > .5 ? DARKER : ROCKS, [x, h / 2 - .1, z], [.62, h, w], { edge: .2, taper: [.7, .8], turn: [(r() - .5) * .7, 0, .12] })
  f.middle(() => { for (let k = 0; k < 5; k++) f.rock(ROCKS, [.85 + r() * .4, .1, (r() - .5) * 2.4], [.16 + r() * .12, .13 + r() * .08, .16 + r() * .1], k * 7 + 3, { rough: .2, turn: [r() * 6, 0, 0], fine: 0 }) })
}
/** Columns of black stone, as lava leaves them. */
function basalt(f: Mason) { const r = chance(12); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const x = (i + (j & 1) * .5) * .5, z = j * .43, d = Math.hypot(x, z); if (d > 1.15) continue; const h = (2.5 - d * 1.25) * (.72 + r() * .5); f.turned(stone(0xa8a8b0, 0xe0dde0), [x, 0, z], [[.29, -.1], [.27, h - .06], [.22, h], [0, h + .02]], { round: 6, crease: .3 }) } }
function ruinous(f: Mason) {
  const old = stone(0xd6cbb2)
  f.block(old, [0, .1, 0], [3.2, .2, 2.6], { edge: .1 }); f.block(old, [0, .28, 0], [2.7, .18, 2.1], { edge: .1 })
  const heights = [2.2, 1.1, 2.2, .6, 1.7, 2.2]
  heights.forEach((h, k) => { const x = -1 + (k % 3), z = k < 3 ? -.75 : .75; f.turned(old, [x, .36, z], [[.24, 0], [.24, .1], [.18, .16], [.165, h * .9], [.18, h]], { round: 12, crease: .5 }); if (h > 2) f.block(old, [x, .36 + h + .07, z], [.46, .15, .46], { edge: .12 }) })
  f.block(old, [-.5, 2.86, -.75], [1.5, .24, .42], { edge: .08, turn: [0, .03, 0] })
  f.block(old, [.5, .5, 1.25], [.34, .3, .3], { edge: .1, turn: [.7, .3, .5] }); f.turned(old, [1.35, .28, -1.35], [[.17, 0], [.17, .8]], { round: 10, turn: [.6, 0, 1.45] }); f.rock(rubble(0xc9bfa9), [-1.3, .16, 1.2], [.3, .2, .26], 4)
}
// ---- by the water ------------------------------------------------------------------------------------------------
function reeds(f: Mason) {
  const r = chance(9), green = leaf(0xa7ad74, 0xe6e0a8), n = f.far > 1 ? 4 : f.far ? 8 : 16
  alive(f, () => { for (let k = 0; k < n; k++) { const a = r() * 6.28, d = r() * .42, h = .8 + r() * .7, x = Math.cos(a) * d, z = Math.sin(a) * d, lean = .12 + r() * .25; f.at([x, -.1, z], [r() * 6.28, 0, 0], () => { f.bent(green, [[0, 0, 0], [lean * .3, h * .5, 0], [lean, h, 0]], [.022, .02, .005], { round: 4, flat: .5 }); if (k % 3 === 0) f.rod(timber(0x6b4326), [lean * .8, h * .84, 0], .035, .03, .2, { round: 6 }) }) } })
}
function lily(f: Mason) {
  for (const [x, z, r, a] of [[0, 0, .3, 0], [.46, .2, .22, 2], [-.3, .38, .2, 4]]) f.at([x, .015, z], [a, 0, 0], () => { f.plate(leaf(0x9db46a), [0, 0, 0], Array.from({ length: 12 }, (_, k): [number, number] => { const t = .22 + k / 11 * 5.85; return [Math.cos(t) * r, Math.sin(t) * r] }).concat([[0, 0]]), .02, { edge: 0, turn: [0, 0, Math.PI / 2] }) })
  f.fine(() => { f.at([.05, .05, .02], () => { f.around(7, .07, () => { f.ball(plain(0xf3d9e0, .3), [0, .04, 0], [.09, .022, .045], { round: 6, turn: [0, .6, 0] }) }); f.ball(plain(0xf0c24a), [0, .06, 0], [.04, .04, .04], { round: 6 }) }) })
}
function toadstools(f: Mason) { for (const [x, z, s] of [[0, 0, 1], [.24, .13, .7], [-.16, .2, .55]]) f.at([x, 0, z], () => { f.rod(plain(0xe6dcc6), [0, 0, 0], .045 * s, .035 * s, .22 * s, { round: 7 }); f.turned(plain(0xa84a34, .5), [0, .2 * s, 0], [[.04 * s, -.02], [.15 * s, 0], [.13 * s, .07 * s], [.06 * s, .13 * s], [0, .14 * s]], { round: 10 }); f.fine(() => { f.around(5, .09 * s, k => { f.ball(plain(0xf3ead6), [0, .29 * s - (k % 2) * .02, 0], [.022 * s, .012, .022 * s], { round: 5 }) }) }) }) }
function icy(f: Mason) { const ice = gem(0x8fc4e0, 0xe6f4fb); for (const [x, z, r, h, a] of [[0, 0, .26, 1.5, .05], [.34, .14, .18, .95, -.25], [-.28, .2, .2, 1.1, .3], [.05, -.34, .17, .8, .2]]) f.gem(ice, [x, -.1, z], r, h, { sides: 6, tip: .4, turn: [a * 9, a, a * .7] }) }
function snowman(f: Mason) {
  const snow = plain(0xf2f6fb, .2)
  f.ball(snow, [0, .42, 0], [.5, .46, .5]); f.ball(snow, [0, 1.02, 0], [.36, .33, .36]); f.ball(snow, [0, 1.47, 0], [.25, .24, .25])
  f.rod(plain(0xe08a3c), [.23, 1.47, 0], .045, .005, .26, { round: 7, turn: [0, -Math.PI / 2, 0] }); for (const z of [-.09, .09]) f.ball(plain(0x22201f, .7), [.225, 1.55, z], [.03, .03, .03], { round: 6 })
  f.middle(() => { f.hoop(plain(0x3d5c8f, .1), [0, 1.27, 0], .24, .06, { round: 14 }); f.block(plain(0x3d5c8f, .1), [.24, 1.1, .12], [.05, .36, .13]); f.turned(plain(0x34373f), [0, 1.66, 0], [[.27, 0], [.27, .035], [.17, .04], [.16, .3], [0, .31]], { round: 12, crease: .5 }); for (const s of [-1, 1]) f.bent(timber(0x5a4030), [[0, 1.1, s * .3], [.08, 1.3, s * .62], [.05, 1.52, s * .8]], [.03, .024, .012], { round: 5 }) })
}
function haystack(f: Mason) { f.turned(HAY, [0, 0, 0], [[.72, -.05], [.86, .3], [.78, .75], [.45, 1.2], [.1, 1.45], [0, 1.47]], { round: 14, crease: 2 }); f.rod(timber(0x8a6038), [0, 1.2, 0], .035, .03, .55, { round: 6 }); f.fine(() => { f.rod(timber(0x9a7044), [.7, 0, .5], .022, .02, 1.5, { round: 5, turn: [.3, .32, 0] }) }) }
/** What the horde has left of others, near its gates. */
function bones(f: Mason) {
  const bone = plain(0xd8ccb0, .25)
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) f.bent(bone, [[k * .3 - .6, .05, 0], [k * .3 - .6, .46 - Math.abs(k - 2) * .06, s * .34], [k * .3 - .56, .8 - Math.abs(k - 2) * .1, s * .2]], [.05, .045, .015], { round: 6 })
  f.pipe(bone, [-.8, .06, 0], .07, .04, 1.7, 7); f.ball(bone, [1.12, .2, 0], [.28, .22, .2], { round: 11 }); f.block(bone, [1.34, .1, 0], [.26, .12, .2], { edge: .3 })
  f.middle(() => { for (const s of [-1, 1]) { f.bent(bone, [[1.02, .32, s * .14], [.95, .55, s * .32], [1.08, .75, s * .42]], [.06, .045, .01], { round: 6 }); f.ball(plain(0x1a1416, .1), [1.27, .24, s * .11], [.06, .06, .05], { round: 7 }) } })
}
/** Violet stones that the gates of the horde make grow out of the ground. */
function blight(f: Mason) { const stone_ = gem(0x4a2450, 0xb066c8); for (const [x, z, r, h, a] of [[0, 0, .2, 1.25, .1], [.3, .1, .13, .75, -.35], [-.22, .22, .15, .9, .4], [.02, -.3, .12, .6, .3]]) f.gem(stone_, [x, -.12, z], r, h, { sides: 5, tip: .55, turn: [a * 11, a, a * .6] }); f.fine(() => { f.ball(glow(0xb05ad0), [0, .1, 0], [.12, .06, .12], { round: 7 }) }) }

export const NATURE: Record<string, (f: Mason) => void> = {
  oak, elm, birch, fir, pine, palm, cactus, bare: f => bare(f), cinder, bush, berries, stump, log, boulder, crag, pebbles, cliff, basalt, ruins: ruinous, reeds, lily, toadstools, icy, snowman, haystack, bones, blight,
}
