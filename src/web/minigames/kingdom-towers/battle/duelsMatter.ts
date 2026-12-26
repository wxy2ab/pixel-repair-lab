// The ten powers of the great bosses and what each does to the world: what grows on the ground before a blow, what breaks out when it
// lands, what is drawn into his hands, what flies behind his missiles, what hangs in the sky and what stays behind. A spell asks for all
// this without knowing whose it is; so the same slam throws up rocks here and a breaker with foam there.
import type { BossAspect } from '../../hero-towers/bossDuels'
import { type Arms, DUEL_ARMS } from '../art/kin/duelArms'
import { FENCE, PILLAR } from '../scene/domes'
import { ink, type Paint } from '../scene/fx'
import { CIRCLE, CRACKS, FLAMES, FROST, POOL, RING, RIPPLE, ROOTS, SCORCH, SPIRAL, SPLAT, SUNBURST, VENOM, VOID } from '../scene/marks'
import { ASH, BUBBLE, CHIP, CRACKLE, DROP, DUST, EMBER, FIRE, FLAKE, GLOW, LEAFLET, PETAL, RUNE, SHARD, SMOKE, SPARK, SPLINT, STAR, STONE, WISP } from '../scene/motes'
import { ARCANE, BEAM, BOLT, BURNING, CHAIN, ROPE, SMOKY, TETHER, TOXIN, WATER, WEB } from '../scene/strands'
import { type Leave, type Props, fract } from './duelsProps'
import { cos, max, min, random, sin, some, type World } from './world'

const TAU = Math.PI * 2
export interface Matter {
  readonly arms: Arms; readonly main: number; readonly pale: number; readonly deep: number; /** What a heavy blow whirls up. */ readonly dust: number; readonly leave: Leave
  /** The strand that ties, the strand that draws life. */ readonly cord: number; readonly vein: number
  /** Grows on the ground under a warning; drawn anew in every frame. */
  omen(w: World, x: number, z: number, r: number, k: number, much?: number): void
  /** Breaks out where a blow lands. */
  burst(w: World, x: number, z: number, r: number, much: number): void
  /** A small thing of it goes to pieces in the air or on the ground. */
  chip(w: World, x: number, y: number, z: number, much: number): void
  /** Is drawn towards a point, from all around; so many a second. */
  gather(w: World, x: number, y: number, z: number, r: number, rate: number): void
  /** Behind something that flies. */
  trail(w: World, x: number, y: number, z: number, size: number): void
  scar(w: World, x: number, z: number, r: number, seconds: number): void
  /** Hangs in the sky where something is about to come down. */
  cloud(w: World, x: number, y: number, z: number, r: number, k: number): void
  /** One thing out of the sky; it lands after so many seconds. */
  fall(p: Props, x: number, z: number, size: number, seconds: number): void
  /** Rises from him as long as he is in his second shape. */
  breath(w: World, x: number, y: number, z: number, r: number): void
}
const lin = (c: Paint) => ink(c).l
/** Motes that start on a wide flat ring and all arrive in the middle at the end of their lives. */
function inward(w: World, shape: number, x: number, y: number, z: number, r: number, tone: Paint, size: number, power: number, rate: number, from = .3, stretch = 0) {
  if (!w.often(rate)) return; const a = random() * TAU, d = r * (.7 + random() * .5), life = .34 + random() * .3, px = x + cos(a) * d, pz = z + sin(a) * d, py = max(.08, y * (1 - from) + (random() - .25) * r * from + y * from)
  w.fx.motes.add(shape, px, py, pz, (x - px) / life, (y - py) / life, (z - pz) / life, life, size, size * .35, 0, 0, ink(tone).p, power, stretch)
}
const puffs = (w: World, x: number, y: number, z: number, r: number, tone: Paint, n: number, up: number, power: number, size = 1) => { const { fx } = w; for (let k = fx.some(n); k > 0; k--) { const a = random() * TAU, d = r * Math.sqrt(random()); fx.add(SMOKE, x + cos(a) * d, y + random() * .3, z + sin(a) * d, cos(a) * .9, up * (.5 + random()), sin(a) * .9, .8 + random() * .7, .22 * size, .85 * size, -.12, 1.3, tone, power, 0, random() * .1) } }
const disc = (w: World, x: number, y: number, z: number, r: number, k: number, tone: Paint, power: number, rate: number, size = .55) => { if (!w.often(rate)) return; const a = random() * TAU, d = r * Math.sqrt(random()); w.fx.add(SMOKE, x + cos(a) * d, y + some(.3), z + sin(a) * d, -sin(a) * (1 + k * 1.6), 0, cos(a) * (1 + k * 1.6), .7, size * (.35 + .4 * k), size * (.9 + .7 * k), 0, .4, tone, power) }
/** Something solid comes down along a slanted line. */
function drops(p: Props, m: Matter, x: number, z: number, size: number, seconds: number, { model = m.arms.lump, high = 9, side = 1.6, spin = 7, along = false, scale = 1, land }: { model?: Arms['lump']; high?: number; side?: number; spin?: number; along?: boolean; scale?: number; land?: () => void } = {}) {
  const { w } = p, a = random() * TAU, sx = cos(a) * side, sz = sin(a) * side, turn = random() * 6
  p.play(seconds, k => { const u = k * k * .35 + k * .65, px = x + sx * (1 - u), py = high * (1 - u) + .15, pz = z + sz * (1 - u); if (along) w.flying(model, px, py, pz, -sx, -high, -sz, { size: size * scale, side: 1, roll: turn + k * 4 }); else w.piece(model, px, py, pz, { size: size * scale, yaw: turn + k * spin * .4, pitch: k * spin, side: 1 }); m.trail(w, px, py, pz, size); w.fx.marks.shade(x, z, size * (.3 + .5 * k), .3 * k) }, 0, () => { m.burst(w, x, z, size * 1.05, .55); land?.() })
}

// ---- stone ------------------------------------------------------------------------------------------------------------------
const stone: Matter = {
  arms: DUEL_ARMS.stone, main: 0xd0a468, pale: 0xf0d6aa, deep: 0x5a4030, dust: 0xcbb692, leave: 'sink', cord: CHAIN, vein: SMOKY,
  omen(w, x, z, r, k, much = 1) { w.fx.marks.put(CRACKS, x, z, r * (.45 + .6 * k), lin(0xc07a30), (.45 + .5 * k) * much, { own: .3, own2: .7 }); if (k > .15 && w.often(9 * k * much)) { const a = random() * TAU, d = r * Math.sqrt(random()); w.fx.add(STONE, x + cos(a) * d, .1, z + sin(a) * d, some(.4), .9 + 2 * k, some(.4), .7, .09, .07, 9, 0, 0xa8926e) } },
  burst(w, x, z, r, much) {
    const { fx } = w; fx.skirt(x, z, r * 1.35, 14 * much, 0xcbb692, .8); fx.spray(STONE, x, .25, z, 0xa8926e, 11 * much, 6.4, { size: .2, end: .16, life: 1.2, gravity: 13, up: 1.25, from: r * .5 }); fx.spray(CHIP, x, .3, z, 0x7c6a56, 8 * much, 5, { size: .13, life: 1, gravity: 12, up: 1.1 })
    puffs(w, x, .2, z, r * .6, 0xb8a486, 6 * much, 1.5, .62, r * .55); fx.flash(x, .8, z, r * 2, 0xe0a058, .3, .8 * much); for (let k = fx.some(4 * much); k > 0; k--) w.debris.toss(stone.arms.lump, x + some(r * .7), .3, z + some(r * .7), some(6), 4 + random() * 4, some(6), { size: .16 + random() * .2, life: 1.8 })
  },
  chip(w, x, y, z, much) { w.fx.spray(STONE, x, y, z, 0xa8926e, 5 * much, 3, { size: .12, life: .9, gravity: 11, up: .8 }); w.fx.spray(DUST, x, y, z, 0xcbb692, 3 * much, 1, { size: .16, end: .5, life: .6, power: .6 }) },
  gather(w, x, y, z, r, rate) { inward(w, STONE, x, y, z, r, 0xb8a07a, .12, 1, rate * .7); inward(w, DUST, x, y, z, r, 0xd8c09a, .2, .55, rate * .6); inward(w, EMBER, x, y, z, r, 0xf0a850, .07, 1.5, rate * .5) },
  trail(w, x, y, z, s) { if (w.often(34)) w.fx.add(DUST, x, y, z, some(.4), .2, some(.4), .5, .16 * s, .5 * s, 0, 1.4, 0xcbb692, .55); if (w.often(10)) w.fx.add(STONE, x, y, z, some(1), .3, some(1), .6, .07, .05, 9, 0, 0xa8926e) },
  scar(w, x, z, r, s) { w.fx.cracks(x, z, r, s, 0xc07a30); w.fx.marks.keep(w.now, s * .7, SPLAT, x, z, r * .5, lin(0x6a5238), .5) },
  cloud(w, x, y, z, r, k) { disc(w, x, y, z, r, k, 0xa8906c, .55, 26); if (w.often(12 * k)) w.fx.add(STONE, x + some(r), y, z + some(r), 0, 0, 0, 1.1, .07, .06, 11, 0, 0xa8926e) },
  fall(p, x, z, size, seconds) { drops(p, stone, x, z, size, seconds, { scale: 1.15 }) },
  breath(w, x, y, z, r) { if (w.often(5)) w.fx.add(DUST, x + some(r), y + random() * r, z + some(r), 0, -.3, 0, 1, .06, .14, .3, .6, 0xcbb692, .6); if (w.often(3)) w.fx.add(EMBER, x + some(r), y + random() * r, z + some(r), some(.2), .4, some(.2), 1, .05, .02, -.1, .4, 0xf0a850, 1.4) },
}

// ---- frost ------------------------------------------------------------------------------------------------------------------
const frost: Matter = {
  arms: DUEL_ARMS.frost, main: 0x9fd4f2, pale: 0xeaf7ff, deep: 0x3f78a8, dust: 0xdcecf6, leave: 'sink', cord: WEB, vein: ARCANE,
  omen(w, x, z, r, k, much = 1) { w.fx.marks.put(FROST, x, z, r * (.4 + .62 * k), lin(0x9fd4f2), (.3 + .55 * k) * much); if (w.often(8 * k * much)) { const a = random() * TAU, d = r * Math.sqrt(random()); w.fx.add(FLAKE, x + cos(a) * d, .1, z + sin(a) * d, some(.3), .8, some(.3), 1.1, .1, .06, -.1, .4, 0xffffff) } },
  burst(w, x, z, r, much) {
    const { fx } = w; fx.shell(x, 0, z, r * 1.05, 0xbfe4fa, .5, .7, 'frost', .55 * much); fx.spray(SHARD, x, .4, z, 0xdff2ff, 14 * much, 6, { size: .22, end: .1, life: .9, gravity: 9, up: 1.1, from: r * .4 }); fx.spray(FLAKE, x, .5, z, 0xffffff, 12 * much, 2.6, { size: .13, end: .07, life: 1.7, gravity: .5, up: .9, from: r * .5 })
    for (let k = fx.some(9 * much); k > 0; k--) { const a = random() * TAU, v = r * (1 + random()); fx.add(DUST, x + cos(a) * r * .3, .15, z + sin(a) * r * .3, cos(a) * v, .25, sin(a) * v, 1 + random() * .6, .26, .95 * min(1.6, r * .6), -.05, 2.4, 0xdcecf6, .5) } fx.flash(x, 1, z, r * 2.2, 0x9fd4f2, .32, much)
  },
  chip(w, x, y, z, much) { w.fx.spray(SHARD, x, y, z, 0xdff2ff, 7 * much, 3.4, { size: .14, end: .07, life: .8, gravity: 9, up: .8 }); w.fx.spray(FLAKE, x, y, z, 0xffffff, 4 * much, 1.2, { size: .1, life: 1.2, gravity: .5 }) },
  gather(w, x, y, z, r, rate) { inward(w, FLAKE, x, y, z, r, 0xffffff, .13, 1.1, rate); inward(w, DUST, x, y, z, r, 0xd4e8f6, .22, .45, rate * .5); inward(w, SHARD, x, y, z, r, 0xcfeaff, .09, 1.2, rate * .4) },
  trail(w, x, y, z, s) { if (w.often(30)) w.fx.add(DUST, x, y, z, some(.3), .1, some(.3), .6, .14 * s, .42 * s, 0, 1, 0xdcecf6, .5); if (w.often(22)) w.fx.add(FLAKE, x, y, z, some(.8), some(.5), some(.8), .9, .09, .05, .4, .6, 0xffffff) },
  scar(w, x, z, r, s) { w.fx.marks.keep(w.now, s, FROST, x, z, r * 1.15, lin(0x9fd4f2), .9) },
  cloud(w, x, y, z, r, k) { disc(w, x, y, z, r, k, 0xc4d8e8, .5, 26); if (w.often(26 * k)) w.fx.add(FLAKE, x + some(r * 1.6), y, z + some(r * 1.6), some(.4), -1.6, some(.4), 2, .1, .07, .6, .1, 0xffffff) },
  fall(p, x, z, size, seconds) { drops(p, frost, x, z, size, seconds, { model: frost.arms.dart, along: true, side: 1, scale: 1.9 }) },
  breath(w, x, y, z, r) { if (w.often(8)) w.fx.add(FLAKE, x + some(r * 2), y + random() * r, z + some(r * 2), 0, -.2, 0, 1.4, .08, .05, .2, .5, 0xffffff); if (w.often(4)) w.fx.add(DUST, x + some(r), y - r * .4, z + some(r), some(.3), -.4, some(.3), 1.2, .14, .5, 0, .8, 0xdcecf6, .35) },
}

// ---- tide -------------------------------------------------------------------------------------------------------------------
/** A column of water: foam goes up in the middle, drops fly over the rim, and a white collar runs outwards. */
const spout = (w: World, x: number, z: number, r: number, high: number, n: number) => {
  const { fx } = w; for (let k = fx.some(n * 1.5); k > 0; k--) { const a = random() * TAU, d = r * random(), up = high * (1.3 + random() * 1.9); fx.add(DROP, x + cos(a) * d, .15, z + sin(a) * d, cos(a) * r * (.5 + random()), up, sin(a) * r * (.5 + random()), .8 + random() * .4, .05 + random() * .07, .04, 10, .1, random() < .4 ? 0xe2f0f0 : 0x7fb4c4, 1, 1.5) }
  for (let k = fx.some(n * .45); k > 0; k--) { const a = random() * TAU, d = r * .8 * random(); fx.add(DUST, x + cos(a) * d, .2, z + sin(a) * d, cos(a) * 1.2, high * (.8 + random() * 1.1), sin(a) * 1.2, .4 + random() * .3, .16 * min(2, r), .5 * min(2, r), 6, .6, 0xffffff, .42, 0, random() * .08) }
  for (let k = fx.some(n * .4); k > 0; k--) { const a = random() * TAU, v = r * (1.2 + random()); fx.add(DUST, x + cos(a) * r * .4, .2, z + sin(a) * r * .4, cos(a) * v, .5 + random() * .6, sin(a) * v, .7, .2, .6 * min(1.8, r), .6, 2, 0xffffff, .45) }
}
const tide: Matter = {
  arms: DUEL_ARMS.tide, main: 0x4f9fc0, pale: 0xd8f0f4, deep: 0x1f5470, dust: 0xe4f0f0, leave: 'splash', cord: WATER, vein: WATER,
  omen(w, x, z, r, k, much = 1) { const { marks } = w.fx; marks.put(SPLAT, x, z, r * (.35 + .6 * k), lin(0x2a6078), (.3 + .4 * k) * much, { own: x * .13 % 1 }); for (const j of [0, .5]) marks.put(RIPPLE, x, z, r * .95, lin(0x9fd0dc), .75 * much * (.4 + .6 * k), { share: fract(w.now * .7 + j) }); if (w.often(10 * k * much)) w.fx.add(BUBBLE, x + some(r * 1.3), .08, z + some(r * 1.3), 0, .5, 0, .7, .07, .16, -.2, .4, 0xbfe0e8) },
  burst(w, x, z, r, much) { const { fx } = w; spout(w, x, z, r * .7, 2.4 + r * .6, 26 * much); fx.shell(x, 0, z, r * 1.1, 0x9fd0dc, .5, .42, 'wave', .55 * much); fx.ring(x, z, .3, r * 1.3, 0xd8f0f4, .55, .8 * much, .05); fx.flash(x, 1, z, r * 2, 0x6fb4cc, .3, .6 * much); fx.spray(BUBBLE, x, .4, z, 0xd8f0f4, 7 * much, 2.2, { size: .12, end: .2, life: 1.2, gravity: -.2, up: .8 }) },
  chip(w, x, y, z, much) { w.fx.spray(DROP, x, y, z, 0x9fd0dc, 8 * much, 3, { size: .11, end: .07, life: .7, gravity: 10, up: .9, stretch: 2 }); w.fx.spray(DUST, x, y, z, 0xe4f0f0, 2 * much, 1, { size: .16, end: .4, life: .5, power: .5 }) },
  gather(w, x, y, z, r, rate) { inward(w, DROP, x, y, z, r, 0x7fbccc, .11, 1.1, rate * 1.2, .3, 3); inward(w, BUBBLE, x, y, z, r, 0xd8f0f4, .11, .9, rate * .5) },
  trail(w, x, y, z, s) { if (w.often(44)) w.fx.add(DROP, x, y, z, some(1.2), some(.6), some(1.2), .6, .1, .06, 8, .2, random() < .4 ? 0xeaf6f6 : 0x7fbccc, 1.1); if (w.often(16)) w.fx.add(DUST, x, y, z, some(.3), .1, some(.3), .5, .12 * s, .36 * s, 0, 1, 0xe4f0f0, .5) },
  scar(w, x, z, r, s) { const { marks } = w.fx; marks.keep(w.now, s * .8, SPLAT, x, z, r * 1.05, lin(0x24566c), .62); marks.keep(w.now, s * .4, POOL, x, z, r * .9, lin(0x4f9fc0), .3) },
  cloud(w, x, y, z, r, k) { disc(w, x, y, z, r, k, 0x6f8a9a, .6, 26); if (w.often(40 * k)) w.fx.add(DROP, x + some(r * 1.7), y, z + some(r * 1.7), .3, -6, .2, 1, .06, .06, 6, 0, 0x9fd0dc, .9, 6) },
  fall(p, x, z, size, seconds) { const { w } = p; p.play(seconds + .25, (k, t) => { const u = min(1, t / seconds), out = max(0, (t - seconds) / .25), high = 8; w.fx.strands.span(x + .5 * (1 - u), high, z, x, max(0, high * (1 - u * 1.05)), z, .85 * size * (1 - out), lin(0x7fbccc), 1.1, WATER, 0, x); if (u < 1) tide.trail(w, x, high * (1 - u), z, size) }); w.fx.after(seconds, () => tide.burst(w, x, z, size * 1.1, .6)) },
  breath(w, x, y, z, r) { if (w.often(9)) w.fx.add(DROP, x + some(r * 2), y + some(r), z + some(r * 2), 0, 0, 0, .9, .05, .045, 6, 0, 0x9fd0dc); if (w.often(4)) w.fx.add(BUBBLE, x + some(r * 2), y - r * .3, z + some(r * 2), 0, .5, 0, 1.3, .07, .13, -.1, .3, 0xd8f0f4, .9) },
}

// ---- flame ------------------------------------------------------------------------------------------------------------------
const licks = (w: World, x: number, z: number, r: number, n: number, high = 1) => { const { fx } = w; for (let k = fx.some(n); k > 0; k--) { const a = random() * TAU, d = r * Math.sqrt(random()), s = .5 + random() * .5; fx.add(FIRE, x + cos(a) * d, .1, z + sin(a) * d, some(.6), (2 + random() * 3) * high, some(.6), .4 + random() * .4, .2 * s + .06, .5 * s, -.9, .7, random() < .3 ? 0xffc060 : 0xff7a2c, 1.15, 0, random() * .16) } }
const flame: Matter = {
  arms: DUEL_ARMS.flame, main: 0xff7a2c, pale: 0xffd488, deep: 0x7a2210, dust: 0x6a5a50, leave: 'ash', cord: BURNING, vein: BURNING,
  omen(w, x, z, r, k, much = 1) { const { marks } = w.fx; marks.put(SCORCH, x, z, r * (.4 + .6 * k), [.05, .04, .04], (.3 + .5 * k) * much); marks.put(FLAMES, x, z, r * (.3 + .68 * k), lin(0xff7a2c), (.25 + .75 * k) * much); if (w.often(16 * k * much)) { const a = random() * TAU, d = r * Math.sqrt(random()); w.fx.add(EMBER, x + cos(a) * d, .1, z + sin(a) * d, some(.5), 1.4 + random(), some(.5), .8, .06, .015, -.2, .4, 0xffb050, 1.7) } },
  burst(w, x, z, r, much) { const { fx } = w; fx.wall(x, z, r * .86, 1.1 + r * .28, 0xff8a34, .6, 'blaze', .62 * min(1.2, much)); licks(w, x, z, r * .95, 18 * much, .7 + r * .16); fx.spray(EMBER, x, .3, z, 0xffb050, 14 * much, 5, { size: .08, end: .015, life: 1.1, gravity: 2.4, up: 1.3, power: 1.8 }); puffs(w, x, .5, z, r * .6, 0x4a403a, 5 * much, 2.1, .6, r * .5); fx.flash(x, 1, z, r * 2.4, 0xff8a34, .4, 1.1 * much) },
  chip(w, x, y, z, much) { w.fx.spray(EMBER, x, y, z, 0xffb050, 8 * much, 2.6, { size: .07, end: .015, life: .7, gravity: 3, power: 1.7 }); w.fx.spray(SMOKE, x, y, z, 0x5a5048, 2 * much, .7, { size: .14, end: .4, life: .7, power: .5 }) },
  gather(w, x, y, z, r, rate) { inward(w, EMBER, x, y, z, r, 0xffb050, .09, 1.8, rate * 1.2); inward(w, FIRE, x, y, z, r, 0xff7a2c, .2, 1, rate * .5) },
  trail(w, x, y, z, s) { if (w.often(46)) w.fx.add(FIRE, x, y, z, some(.5), some(.4), some(.5), .34, .18 * s, .36 * s, -.6, 1, 0xff7a2c, 1.1); if (w.often(20)) w.fx.add(SMOKE, x, y, z, some(.3), .4, some(.3), .8, .12 * s, .45 * s, -.1, 1, 0x4a403a, .5) },
  scar(w, x, z, r, s) { const { marks } = w.fx; marks.keep(w.now, s, SCORCH, x, z, r * 1.1, [.05, .04, .04], .85); marks.keep(w.now, s * .4, FLAMES, x, z, r * .85, lin(0xff7a2c), .8) },
  cloud(w, x, y, z, r, k) { disc(w, x, y, z, r, k, 0x5a4640, .6, 26); if (w.often(20 * k)) w.fx.add(EMBER, x + some(r * 1.6), y, z + some(r * 1.6), some(.6), -1, some(.6), 1.2, .08, .02, 2, .2, 0xffb050, 1.8) },
  fall(p, x, z, size, seconds) { drops(p, flame, x, z, size, seconds, { side: 3, scale: 1.05 }) },
  breath(w, x, y, z, r) { if (w.often(12)) w.fx.add(EMBER, x + some(r * 2.2), y + some(r), z + some(r * 2.2), some(.3), .7, some(.3), .9, .055, .015, -.2, .4, 0xffb050, 1.7); if (w.often(3)) w.fx.add(SMOKE, x + some(r), y + r * .5, z + some(r), 0, .7, 0, 1.2, .14, .5, -.1, .5, 0x4a403a, .4) },
}

// ---- storm ------------------------------------------------------------------------------------------------------------------
const VOLT = 0xf2e2a0, arcs = (w: World, x: number, z: number, r: number, n: number, y = .15) => { for (let k = 0; k < n; k++) { const a = random() * TAU, b = a + some(1.2), d = r * (.7 + random() * .5); w.fx.bolt([{ x, y: y + .3, z }, { x: x + cos(a) * d * .5, y: y + random() * .5, z: z + sin(a) * d * .5 }, { x: x + cos(b) * d, y: .08, z: z + sin(b) * d }], VOLT, .13, .16 + random() * .16, { jag: .9, forks: 1, hits: false }) } }
const storm: Matter = {
  arms: DUEL_ARMS.storm, main: VOLT, pale: 0xfffbe0, deep: 0x3f4674, dust: 0x6a6f96, leave: 'light', cord: BOLT, vein: BOLT,
  omen(w, x, z, r, k, much = 1) { const { marks } = w.fx; marks.put(SPLAT, x, z, r * (.4 + .55 * k), lin(0x2c3158), (.25 + .35 * k) * much, { own: .4 }); marks.put(SPIRAL, x, z, r * .95, lin(0xd8c070), (.3 + .4 * k) * much, { turn: w.now * 2 }); if (w.often(7 * k * much)) { const a = random() * TAU, b = a + 1.4 + random() * 2, d = r * .9; w.fx.bolt([{ x: x + cos(a) * d, y: .1, z: z + sin(a) * d }, { x: x + some(r * .5), y: .3 + random() * .4, z: z + some(r * .5) }, { x: x + cos(b) * d, y: .1, z: z + sin(b) * d }], VOLT, .07, .13, { jag: .7, forks: 0, hits: false }) } },
  burst(w, x, z, r, much) { const { fx } = w, dx = some(3); fx.bolt([{ x: x + dx, y: 11, z: z - 2 }, { x: x + dx * .4 + some(.5), y: 5.4, z: z - .8 }, { x, y: .1, z }], VOLT, .2 + .09 * r, .26, { jag: 1.3, forks: 3, hits: false }); arcs(w, x, z, r * 1.2, Math.round(3 + 2 * much)); fx.spray(SPARK, x, .4, z, 0xfff0b8, 14 * much, 7, { size: .05, end: .012, life: .4, gravity: 8, stretch: 5, power: 2, up: .9 }); puffs(w, x, .3, z, r * .7, 0x4a4f74, 5 * much, 1.2, .55, r * .5); fx.glow(x, .8, z, r * .8, 0xf2e2a0, .14, .9); fx.flash(x, 1.4, z, r * 3, 0xe8dcb0, .26, 1.1 * much) },
  chip(w, x, y, z, much) { w.fx.spray(SPARK, x, y, z, 0xfff0b8, 7 * much, 4.5, { size: .045, end: .012, life: .3, gravity: 7, stretch: 5, power: 1.9 }); w.fx.add(CRACKLE, x, y, z, 0, 0, 0, .2, .4 * much, .6 * much, 0, 0, VOLT, 1.3) },
  gather(w, x, y, z, r, rate) { inward(w, SPARK, x, y, z, r, 0xfff0b8, .06, 1.8, rate, .3, 5); inward(w, SMOKE, x, y, z, r, 0x565c86, .2, .5, rate * .5); if (w.often(rate * .1)) { const a = random() * TAU; w.fx.bolt([{ x: x + cos(a) * r, y: max(.1, y + some(r)), z: z + sin(a) * r }, { x, y, z }], VOLT, .07, .12, { jag: .9, forks: 1, hits: false }) } },
  trail(w, x, y, z, s) { if (w.often(40)) w.fx.add(SPARK, x, y, z, some(2), some(2), some(2), .22, .05, .012, 4, .5, 0xfff0b8, 1.8, 4); if (w.often(16)) w.fx.add(CRACKLE, x, y, z, 0, 0, 0, .12, .3 * s, .4 * s, 0, 0, VOLT, 1.2) },
  scar(w, x, z, r, s) { w.fx.scar(x, z, r * .7, s, .7); w.fx.cracks(x, z, r, s * .7, 0xd8c070) },
  cloud(w, x, y, z, r, k) { disc(w, x, y, z, r, k, 0x4a4f74, .72, 34, .7); if (w.often(5 * k)) w.fx.bolt([{ x: x + some(r * 1.6), y, z: z + some(r * 1.6) }, { x: x + some(r * 1.6), y: y - .4, z: z + some(r * 1.6) }], VOLT, .07, .12, { jag: .9, forks: 1, hits: false }) },
  fall(p, x, z, size, seconds) { p.w.fx.after(seconds, () => storm.burst(p.w, x, z, size * 1.1, .7)) },
  breath(w, x, y, z, r) { if (w.often(3)) { const a = random() * TAU, b = a + 1; w.fx.bolt([{ x: x + cos(a) * r, y: y + some(r), z: z + sin(a) * r }, { x: x + cos(b) * r, y: y + some(r), z: z + sin(b) * r }], VOLT, .05, .12, { jag: .8, forks: 0, hits: false }) } if (w.often(4)) w.fx.add(SMOKE, x + some(r * 1.6), y, z + some(r * 1.6), some(.4), .1, some(.4), 1, .16, .5, 0, .5, 0x565c86, .4) },
}

// ---- grove ------------------------------------------------------------------------------------------------------------------
const LEAVES = [0xb89c4a, 0xd0b060, 0x9a7a38, 0xc88a44] as const, leafed = () => LEAVES[Math.floor(random() * 4)]
const grove: Matter = {
  arms: DUEL_ARMS.grove, main: 0xc4a552, pale: 0xeed88a, deep: 0x4a3a1e, dust: 0xa8895c, leave: 'sink', cord: ROPE, vein: ARCANE,
  omen(w, x, z, r, k, much = 1) { w.fx.marks.put(ROOTS, x, z, r * (.35 + .68 * k), [.2, .14, .06], (.5 + .45 * k) * much, { turn: x * .7 }); w.fx.marks.put(RING, x, z, r * .72 * k, lin(0xc4a552), .4 * much, { own: 7, own2: .2 }); if (w.often(10 * k * much)) { const a = random() * TAU, d = r * Math.sqrt(random()); w.fx.add(LEAFLET, x + cos(a) * d, .1, z + sin(a) * d, -sin(a) * 1.4, .9, cos(a) * 1.4, 1.1, .12, .09, -.1, .5, leafed()) } },
  burst(w, x, z, r, much) { const { fx } = w; for (let k = fx.some(18 * much); k > 0; k--) { const a = random() * TAU, v = 1.4 + random() * 3; fx.add(LEAFLET, x + cos(a) * r * .5, .3, z + sin(a) * r * .5, cos(a) * v, 2.4 + random() * 3, sin(a) * v, 1.6 + random(), .17, .13, 1.6, 1, leafed()) } fx.spray(SPLINT, x, .3, z, 0x7a5a34, 10 * much, 5, { size: .24, end: .18, life: 1.1, gravity: 11, up: 1.1, from: r * .4 }); fx.skirt(x, z, r * 1.2, 9 * much, 0xa8895c, .7); fx.flash(x, .8, z, r * 1.9, 0xd8b860, .34, .7 * much); fx.ring(x, z, .3, r * 1.15, 0xeed88a, .5, .6 * much) },
  chip(w, x, y, z, much) { w.fx.spray(SPLINT, x, y, z, 0x7a5a34, 5 * much, 3, { size: .15, end: .12, life: .8, gravity: 10, up: .8 }); for (let k = w.fx.some(4 * much); k > 0; k--) w.fx.add(LEAFLET, x, y, z, some(2.4), 1 + random(), some(2.4), 1.2, .12, .1, 1.4, .8, leafed()) },
  gather(w, x, y, z, r, rate) { inward(w, LEAFLET, x, y, z, r, leafed(), .14, 1, rate); inward(w, EMBER, x, y, z, r, 0xf0d070, .06, 1.4, rate * .6) },
  trail(w, x, y, z, s) { if (w.often(24)) w.fx.add(LEAFLET, x, y, z, some(1), some(.4), some(1), .9, .12 * s, .1 * s, .8, .6, leafed()); if (w.often(12)) w.fx.add(DUST, x, y, z, some(.3), .1, some(.3), .5, .1 * s, .3 * s, 0, 1, 0xa8895c, .5) },
  scar(w, x, z, r, s) { w.fx.marks.keep(w.now, s, ROOTS, x, z, r * 1.1, [.2, .14, .06], .9); w.fx.marks.keep(w.now, s * .5, POOL, x, z, r * .8, lin(0xb89c4a), .22) },
  cloud(w, x, y, z, r, k) { disc(w, x, y, z, r, k, 0x7a6a44, .5, 20); if (w.often(30 * k)) { const a = random() * TAU, d = r * (.4 + random() * .7); w.fx.add(LEAFLET, x + cos(a) * d, y + some(.4), z + sin(a) * d, -sin(a) * 3, -.3, cos(a) * 3, 1.4, .15, .12, .6, .5, leafed()) } },
  fall(p, x, z, size, seconds) { drops(p, grove, x, z, size, seconds, { model: grove.arms.dart, along: true, side: 1.4, scale: 2.1 }) },
  breath(w, x, y, z, r) { if (w.often(6)) w.fx.add(LEAFLET, x + some(r * 2.4), y + random() * r, z + some(r * 2.4), some(.4), 0, some(.4), 2.2, .11, .09, .5, .8, leafed()); if (w.often(3)) w.fx.add(EMBER, x + some(r * 2), y, z + some(r * 2), some(.2), .4, some(.2), 1.4, .05, .02, -.1, .4, 0xf0d070, 1.3) },
}

// ---- venom ------------------------------------------------------------------------------------------------------------------
const venom: Matter = {
  arms: DUEL_ARMS.venom, main: 0x9a749e, pale: 0xd8b46a, deep: 0x3e2a40, dust: 0x8a7282, leave: 'melt', cord: WEB, vein: TOXIN,
  omen(w, x, z, r, k, much = 1) { w.fx.marks.put(VENOM, x, z, r * (.35 + .63 * k), lin(0x5c4a56), (.45 + .5 * k) * much); if (w.often(14 * k * much)) { const a = random() * TAU, d = r * Math.sqrt(random()); w.fx.add(BUBBLE, x + cos(a) * d, .05, z + sin(a) * d, 0, .4, 0, .8, .06, .2, -.1, .3, random() < .5 ? 0xd8b46a : 0xb48cb4, 1) } },
  burst(w, x, z, r, much) { const { fx } = w; for (let k = fx.some(20 * much); k > 0; k--) { const a = random() * TAU, v = r * (.7 + random() * 1.2); fx.add(DROP, x + cos(a) * r * .3, .3, z + sin(a) * r * .3, cos(a) * v, 3 + random() * 4, sin(a) * v, 1.1, .2, .13, 11, .2, random() < .5 ? 0xd8b46a : 0x8a6690, 1.05, 2) } puffs(w, x, .3, z, r * .75, 0x7a6272, 8 * much, .8, .5, r * .62); fx.spray(BUBBLE, x, .4, z, 0xd8b46a, 9 * much, 2, { size: .16, end: .28, life: 1.1, gravity: -.3, up: .9, from: r * .4 }); fx.ring(x, z, .3, r * 1.15, 0xb48cb4, .5, .8 * much); fx.flash(x, .9, z, r * 1.9, 0xb48cb4, .32, .7 * much) },
  chip(w, x, y, z, much) { w.fx.spray(DROP, x, y, z, 0xd8b46a, 6 * much, 2.8, { size: .12, end: .08, life: .8, gravity: 10, up: .8 }); w.fx.spray(BUBBLE, x, y, z, 0xb48cb4, 3 * much, 1, { size: .1, end: .18, life: .8, gravity: -.2 }) },
  gather(w, x, y, z, r, rate) { inward(w, BUBBLE, x, y, z, r, 0xd8b46a, .13, 1, rate * .8); inward(w, WISP, x, y, z, r, 0xa07ca4, .2, .8, rate * .7); inward(w, DROP, x, y, z, r, 0x8a6690, .1, 1, rate * .5) },
  trail(w, x, y, z, s) { if (w.often(30)) w.fx.add(DROP, x, y, z, some(.8), some(.5), some(.8), .6, .1 * s, .07 * s, 7, .2, random() < .5 ? 0xd8b46a : 0x8a6690, 1); if (w.often(18)) w.fx.add(SMOKE, x, y, z, some(.3), .1, some(.3), .7, .1 * s, .38 * s, 0, 1, 0x7a6272, .45) },
  scar(w, x, z, r, s) { w.fx.marks.keep(w.now, s, VENOM, x, z, r * 1.05, lin(0x6a4a6e), .85) },
  cloud(w, x, y, z, r, k) { disc(w, x, y, z, r, k, 0x7a6272, .6, 26); if (w.often(16 * k)) w.fx.add(DROP, x + some(r * 1.6), y, z + some(r * 1.6), 0, -1, 0, 1.2, .1, .1, 9, 0, 0xd8b46a, 1, 2) },
  fall(p, x, z, size, seconds) { drops(p, venom, x, z, size, seconds, { spin: 3, side: 1.2, scale: 1.05 }) },
  breath(w, x, y, z, r) { if (w.often(5)) w.fx.add(BUBBLE, x + some(r * 1.8), y + some(r), z + some(r * 1.8), 0, .4, 0, 1.2, .06, .15, -.1, .3, 0xd8b46a, .9); if (w.often(4)) w.fx.add(SMOKE, x + some(r), y - r * .3, z + some(r), some(.3), -.2, some(.3), 1.2, .14, .5, 0, .6, 0x7a6272, .4) },
}

// ---- void -------------------------------------------------------------------------------------------------------------------
const void_: Matter = {
  arms: DUEL_ARMS.void, main: 0x8a66c8, pale: 0xd0bcf4, deep: 0x140c22, dust: 0x52446e, leave: 'lift', cord: TETHER, vein: SMOKY,
  omen(w, x, z, r, k, much = 1) { w.fx.marks.put(VOID, x, z, r * (.25 + .72 * k), lin(0x4c4292), (.5 + .4 * k) * much); if (w.often(12 * k * much)) { const a = random() * TAU, d = r * (.8 + random() * .3); w.fx.add(WISP, x + cos(a) * d, .2, z + sin(a) * d, -cos(a) * d * 1.4, .1, -sin(a) * d * 1.4, .6, .16, .05, 0, 0, 0xa88ae0, .9) } },
  burst(w, x, z, r, much) { const { fx, now } = w; fx.shell(x, 0, z, r * .95, 0x6a48a8, .55, .75, 'hush', .8 * much); fx.marks.keep(now, .9, VOID, x, z, r * 1.1, lin(0x8a66c8), 1); fx.ring(x, z, r * 1.2, .2, 0xd0bcf4, .2, .9 * much); fx.ring(x, z, .3, r * 1.35, 0xa88ae0, .55, much, .18); for (let k = fx.some(14 * much); k > 0; k--) { const a = random() * TAU, v = 2 + random() * 3.4; fx.add(WISP, x, .5, z, cos(a) * v, 1 + random() * 1.6, sin(a) * v, .9, .3, .06, -.2, 1.6, 0xa88ae0, 1, 0, .14) } fx.spray(SHARD, x, .5, z, 0x5a4290, 9 * much, 4.6, { size: .18, end: .08, life: .9, gravity: 2, up: 1, late: .12 }); fx.flash(x, 1, z, r * 2.2, 0x8a66c8, .4, .9 * much) },
  chip(w, x, y, z, much) { w.fx.spray(SHARD, x, y, z, 0x7a5ab8, 6 * much, 2.8, { size: .12, end: .05, life: .7, gravity: 3 }); w.fx.spray(WISP, x, y, z, 0xa88ae0, 3 * much, 1.2, { size: .18, end: .05, life: .7, power: .9 }) },
  gather(w, x, y, z, r, rate) { inward(w, WISP, x, y, z, r, 0xa88ae0, .22, 1, rate, .5); inward(w, SHARD, x, y, z, r, 0x7a5ab8, .1, 1, rate * .6, .5); inward(w, RUNE, x, y, z, r, 0xd0bcf4, .15, .9, rate * .3, .5) },
  trail(w, x, y, z, s) { if (w.often(34)) w.fx.add(WISP, x, y, z, some(.4), some(.3), some(.4), .5, .22 * s, .05, 0, 1, 0xa88ae0, .9); if (w.often(18)) w.fx.add(SMOKE, x, y, z, some(.2), .1, some(.2), .6, .12 * s, .36 * s, 0, 1, 0x2c2040, .6) },
  scar(w, x, z, r, s) { w.fx.marks.keep(w.now, s * .45, VOID, x, z, r * .8, lin(0x6a48a8), .8); w.fx.marks.keep(w.now, s, SCORCH, x, z, r, [.05, .04, .07], .6) },
  cloud(w, x, y, z, r, k) { disc(w, x, y, z, r, k, 0x3a2c54, .7, 26); w.fx.domes.ball(3, x, y, z, r * .34 * k, lin(0x8a66c8), .8 * k, { high: .5 }); inward(w, WISP, x, y, z, r * 1.4, 0xa88ae0, .2, .9, 20 * k, .4) },
  fall(p, x, z, size, seconds) { drops(p, void_, x, z, size, seconds, { spin: 4, side: .6, scale: 1.2 }) },
  breath(w, x, y, z, r) { if (w.often(7)) w.fx.add(WISP, x + some(r * 2.2), y + some(r), z + some(r * 2.2), 0, .5, 0, 1, .14, .04, -.1, .4, 0xa88ae0, .8); if (w.often(2)) w.fx.add(RUNE, x + some(r * 2), y, z + some(r * 2), 0, .5, 0, 1.2, .13, .1, 0, .4, 0xd0bcf4, .8) },
}

// ---- sun --------------------------------------------------------------------------------------------------------------------
const sun: Matter = {
  arms: DUEL_ARMS.sun, main: 0xf4b23c, pale: 0xfff0c0, deep: 0x9a5c14, dust: 0xe0c48e, leave: 'light', cord: BEAM, vein: ARCANE,
  omen(w, x, z, r, k, much = 1) { w.fx.marks.put(SUNBURST, x, z, r * (.4 + .6 * k), lin(0xf4b23c), (.35 + .55 * k) * much); if (w.often(12 * k * much)) { const a = random() * TAU, d = r * Math.sqrt(random()); w.fx.add(EMBER, x + cos(a) * d, .1, z + sin(a) * d, 0, 1.2 + random(), 0, .9, .07, .02, -.1, .3, 0xffe6a0, 1.6) } },
  burst(w, x, z, r, much) { const { fx, now } = w; fx.domes.keepTube(now, .55, PILLAR, x, 0, z, r * .5, 4.4 + r, lin(0xf4b23c), .32 * much); fx.marks.keep(now, 1, SUNBURST, x, z, r * 1.35, lin(0xffd070), .95 * much, { own2: 0 }); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + random(), d = r * .95; fx.beam(x + cos(a) * r * .3, .2, z + sin(a) * r * .3, x + cos(a) * d, 1.6 + random() * 1.4, z + sin(a) * d, 0xffe6a0, .16, .36) } fx.spray(STAR, x, .7, z, 0xfff0c0, 8 * much, 3.4, { size: .22, end: .05, life: .6, gravity: .6, up: .9, power: 1.3 }); fx.spray(EMBER, x, .4, z, 0xffd070, 14 * much, 4.4, { size: .08, end: .02, life: 1, gravity: 1.4, up: 1.1, power: 1.7 }); fx.flash(x, 1.4, z, r * 2.7, 0xffc860, .4, much) },
  chip(w, x, y, z, much) { w.fx.spray(EMBER, x, y, z, 0xffd070, 7 * much, 2.4, { size: .07, end: .02, life: .7, gravity: 1.4, power: 1.6 }); w.fx.star(x, y, z, .4 * much, 0xfff0c0, .2) },
  gather(w, x, y, z, r, rate) { inward(w, EMBER, x, y, z, r, 0xffd070, .08, 1.7, rate * 1.2); inward(w, STAR, x, y, z, r, 0xfff0c0, .16, 1, rate * .4) },
  trail(w, x, y, z, s) { if (w.often(40)) w.fx.add(EMBER, x, y, z, some(.7), some(.5), some(.7), .5, .08, .02, .6, .6, 0xffd070, 1.7); w.fx.motes.add(GLOW, x, y, z, 0, 0, 0, .06, .3 * s, .3 * s, 0, 0, 0xf4b23c, .7) },
  scar(w, x, z, r, s) { w.fx.marks.keep(w.now, s * .5, SUNBURST, x, z, r, lin(0xf4b23c), .45, { own2: 0 }); w.fx.marks.keep(w.now, s, SCORCH, x, z, r * .8, [.06, .045, .03], .5) },
  cloud(w, x, y, z, r, k) { w.fx.motes.add(GLOW, x, y, z, 0, 0, 0, .06, r * .9 * k, r * .9 * k, 0, 0, 0xffd070, .55); if (w.often(16)) { const a = random() * TAU; w.fx.add(EMBER, x + cos(a) * r, y + some(.3), z + sin(a) * r, -sin(a) * 2, -.4, cos(a) * 2, .9, .08, .02, .5, .4, 0xffe6a0, 1.7) } disc(w, x, y, z, r, k, 0xd8b878, .4, 14) },
  fall(p, x, z, size, seconds) { p.play(seconds, k => { const y = 10 * (1 - k * k); p.w.flying(sun.arms.dart, x, y + .7 * size, z, .02, -1, 0, { size: 1.7 * size, side: 1 }); p.w.fx.strands.span(x, 11, z, x, y, z, .24 * size * k, lin(0xffe6a0), .8, BEAM, 0, .3) }, 0, () => { sun.burst(p.w, x, z, size, .6); p.stand(sun.arms.dart, x, z, { y: .5 * size, lean: Math.PI * .99, size: 1.5 * size, grow: .01, long: 1, leave: 'light' }) }) },
  breath(w, x, y, z, r) { if (w.often(8)) w.fx.add(EMBER, x + some(r * 2.4), y + some(r), z + some(r * 2.4), 0, .5, 0, 1.1, .06, .02, -.1, .3, 0xffe6a0, 1.5) },
}

// ---- blood ------------------------------------------------------------------------------------------------------------------
const CRIMSON = 0xb23a30, cutsAt = (w: World, x: number, y: number, z: number, r: number, n: number) => { for (let k = 0; k < n; k++) { const a = random() * TAU; w.fx.slash(x, y + some(.5), z, r, a, k % 2 ? 2.7 : -2.7, k % 2 ? 0xf0a07c : CRIMSON, { tilt: .55, seconds: .32, late: k * .07, inner: .55, power: 1.2 }) } }
const blood: Matter = {
  arms: DUEL_ARMS.blood, main: CRIMSON, pale: 0xf0a07c, deep: 0x3e0e10, dust: 0x6a4240, leave: 'sink', cord: CHAIN, vein: SMOKY,
  omen(w, x, z, r, k, much = 1) { const { marks } = w.fx; marks.put(SPLAT, x, z, r * (.35 + .6 * k), lin(0x5a1c1a), (.3 + .4 * k) * much, { own: .7 }); marks.put(CIRCLE, x, z, r * .9, lin(0xc85a44), (.3 + .55 * k) * much, { own: 3, turn: w.now * .8 }); if (w.often(9 * k * much)) { const a = random() * TAU, d = r * Math.sqrt(random()); w.fx.add(PETAL, x + cos(a) * d, .1, z + sin(a) * d, some(.6), 1.1, some(.6), 1.1, .1, .07, -.1, .5, CRIMSON) } },
  burst(w, x, z, r, much) { const { fx } = w; cutsAt(w, x, .9, z, r * 1.05, 3); for (let k = fx.some(16 * much); k > 0; k--) { const a = random() * TAU, v = 1.6 + random() * 3.4; fx.add(PETAL, x + cos(a) * r * .3, .5, z + sin(a) * r * .3, cos(a) * v, 2 + random() * 2.4, sin(a) * v, 1.5, .15, .1, 1.5, 1.1, random() < .3 ? 0xd8765c : CRIMSON) } fx.spray(SHARD, x, .4, z, 0x7e2a24, 10 * much, 5.4, { size: .18, end: .08, life: .8, gravity: 9, up: 1 }); puffs(w, x, .3, z, r * .6, 0x4a2a28, 5 * much, 1.1, .5, r * .5); fx.flash(x, 1, z, r * 2.1, 0xd05040, .34, .9 * much) },
  chip(w, x, y, z, much) { w.fx.spray(SHARD, x, y, z, 0x7e2a24, 6 * much, 3, { size: .12, end: .05, life: .7, gravity: 9 }); w.fx.spray(PETAL, x, y, z, CRIMSON, 4 * much, 1.6, { size: .1, end: .07, life: 1.1, gravity: 1 }) },
  gather(w, x, y, z, r, rate) { inward(w, PETAL, x, y, z, r, CRIMSON, .14, 1.1, rate); inward(w, WISP, x, y, z, r, 0xd8765c, .2, .8, rate * .7); inward(w, ASH, x, y, z, r, 0x4a2a28, .12, 1, rate * .4) },
  trail(w, x, y, z, s) { if (w.often(28)) w.fx.add(PETAL, x, y, z, some(.8), some(.4), some(.8), .7, .1 * s, .06 * s, .6, .6, CRIMSON); if (w.often(24)) w.fx.add(WISP, x, y, z, some(.3), .1, some(.3), .4, .2 * s, .05, 0, 1, 0xd8765c, .9) },
  scar(w, x, z, r, s) { w.fx.cracks(x, z, r, s, 0xa03a2c); w.fx.marks.keep(w.now, s * .7, SPLAT, x, z, r * .7, lin(0x4a1a18), .5) },
  cloud(w, x, y, z, r, k) { disc(w, x, y, z, r, k, 0x5a302c, .6, 26); if (w.often(18 * k)) w.fx.add(PETAL, x + some(r * 1.6), y, z + some(r * 1.6), some(.6), -.6, some(.6), 1.6, .12, .08, 1, .4, CRIMSON) },
  fall(p, x, z, size, seconds) { const { w } = p, a = random() * TAU; p.play(seconds, k => { const u = k * k * .4 + k * .6, y = 8 * (1 - u) + .4; w.piece(blood.arms.dart, x + cos(a) * (1 - u), y, z + sin(a) * (1 - u), { yaw: k * 9, pitch: .3, size: 1.9 * size, side: 1 }); blood.trail(w, x + cos(a) * (1 - u), y, z + sin(a) * (1 - u), size) }, 0, () => blood.burst(w, x, z, size * 1.05, .55)) },
  breath(w, x, y, z, r) { if (w.often(6)) w.fx.add(PETAL, x + some(r * 2.2), y + some(r), z + some(r * 2.2), some(.3), -.1, some(.3), 1.6, .09, .06, .4, .6, CRIMSON); if (w.often(5)) w.fx.add(WISP, x + some(r * 2), y - r * .3, z + some(r * 2), 0, .5, 0, .9, .14, .04, -.1, .4, 0xd8765c, .7) },
}

export const MATTER: Readonly<Record<BossAspect, Matter>> = { stone, frost, tide, flame, storm, grove, venom, void: void_, sun, blood }
/** The light wall round a circle that is about to be struck. */
export const brim = (w: World, x: number, z: number, r: number, high: number, tone: Paint, a: number) => w.fx.domes.tube(FENCE, x, 0, z, r, high, lin(tone), a)
