// What somebody is going through, for everybody to see: flames, poison, frost, roots and chains, dizziness, broken armour, haste, rage,
// shields. Several of them can be on the same body at the same time, so each has a place of its own: frost and roots stay at the feet,
// fire and poison on the body, stars and marks over the head.
import { ARMS } from '../art/arms'
import { SHIELD } from '../scene/domes'
import { ink, type Paint } from '../scene/fx'
import { CHEVRON, CIRCLE, FROST, POOL, ROOTS, VENOM } from '../scene/marks'
import { ASH, BUBBLE, CHIP, DROP, DUST, EMBER, FIRE, FLAKE, GLOW, NOTE, PLUS, RISE, SINK, SMOKE, SPARK, STAR, ZED } from '../scene/motes'
import { DIMMED, GHOSTLY, GILDED, HASTE, HEXED, HOLY, MARKED, MENDING, RAGING, SHOCKED, SHREDDED, VEILED, WARDED, WET } from '../scene/skin'
import { CHAIN, ROPE, WEB } from '../scene/strands'
import { cos, max, min, random, type Shown, sin, some, type World } from './world'

/** All of it from 0 to 1. What is left out is not there. */
export interface Plight {
  burn?: number; venom?: number; ice?: number; stone?: number
  /** Held at the feet, and by what. */
  held?: number; by?: 'roots' | 'chains' | 'web' | 'sand'
  stun?: number; shock?: number; asleep?: number
  /** Marked as prey, its armour broken, its resistance to spells broken. */
  mark?: number; shred?: number; bare?: number
  haste?: number; rage?: number; focus?: number; heal?: number; cheer?: number; brace?: number; ward?: number; shield?: number; weary?: number; hex?: number; veil?: number; ghost?: number; fog?: number; holy?: number; gilded?: number; dim?: number; wet?: number; charge?: number
}
const FLAME = 0xff8432, FLAMES: readonly Paint[] = [0xff8432, 0xff9c3a, 0xffb84e]
const pick = <T>(of: readonly T[]) => of[Math.floor(random() * of.length)]

/** The signs the skin itself takes on. */
export function signsOf(p: Plight) {
  let bits = 0
  if (p.haste) bits |= HASTE; if (p.ward || p.brace) bits |= WARDED; if (p.gilded) bits |= GILDED; if (p.mark) bits |= MARKED; if (p.heal) bits |= MENDING; if (p.hex) bits |= HEXED; if (p.rage) bits |= RAGING; if (p.shock) bits |= SHOCKED
  if (p.shred) bits |= SHREDDED; if (p.holy) bits |= HOLY; if (p.dim) bits |= DIMMED; if (p.veil) bits |= VEILED; if (p.ghost) bits |= GHOSTLY; if (p.wet) bits |= WET
  return bits
}
/** How many small ones are in trouble, this frame and the last. A whole crowd in flames would drown in them, so the more there are, the
    fewer and fainter signs each one of them gets. */
const crowd = { at: -1, now: 0, last: 0 }
/** Draws everything around the body. `heading` is where it goes, `id` keeps two bodies from doing the same at the same time. */
export function afflict(w: World, b: Shown, p: Plight, id: number, heading: number, speed: number) {
  const { fx, now } = w, { x, y, z, tall, wide } = b, r = max(.28, wide), big = min(2.6, .55 + tall * .45), { motes, marks, domes, strands } = fx, own = id * .618 % 1
  const body = (h0 = .1, h1 = .9): [number, number, number] => { const a = random() * 6.28, d = r * (.35 + random() * .55); return [x + cos(a) * d, y + tall * (h0 + random() * (h1 - h0)), z + sin(a) * d] }
  // Somebody with a pike is tall, but no giant.
  const bulky = tall * wide > 1.05
  if (crowd.at !== now) { crowd.last = now - crowd.at > .2 ? 0 : crowd.now; crowd.at = now; crowd.now = 0 }
  if (!bulky && w.dt && (p.burn || p.venom || p.stun || p.mark || p.shred || p.bare || p.rage || p.heal || p.cheer || p.hex)) crowd.now++
  const room = bulky ? 1 : min(1, 45 / max(1, crowd.last)), often = (times: number) => w.often(times * room ** .7)
  if (p.burn) {
    // Flames lick up all over; a little light falls on the road under it.
    if (often((6 + 9 * p.burn) * big)) { const [px, py, pz] = body(.05, .8), s = (.12 + random() * .1) * big ** .6; motes.add(FIRE, px, py, pz, some(.25), .9 + random() * 1.1, some(.25), .32 + random() * .3, s * .55, s * 1.6, -1, .8, pick(FLAMES) as number, 1.25) }
    if (often(3 * p.burn * big)) { const [px, py, pz] = body(.4, 1); motes.add(EMBER, px, py, pz, some(.8), 1.5 + random(), some(.8), .9, .05, .018, -.5, .8, 0xffb254, 1.7) }
    if (often(1.6 * big)) { const [px, py, pz] = body(.8, 1); motes.add(SMOKE, px, py, pz, some(.3), 1 + random() * .5, some(.3), 1.1, .13 * big, .5 * big, -.15, .8, 0x4a423c, .42) }
    marks.put(POOL, x, z, r * 2 + .3, ink(FLAME).l, (.3 + .12 * sin(now * 13 + id * 5)) * p.burn)
  }
  if (p.venom) {
    marks.put(VENOM, x, z, r * 1.35 + .2, ink(0x8a7a34).l, .5 * p.venom, { turn: own * 6 })
    if (often((3 + 6 * p.venom) * big)) { const [px, py, pz] = body(.3, 1); motes.add(BUBBLE, px, py, pz, some(.12), .4 + random() * .5, some(.12), .8, .035, .085 * big ** .5, -.2, .3, 0xb6a03c, 1) }
    if (often((1 + 3 * p.venom) * big)) { const [px, py, pz] = body(.4, .8); motes.add(DROP, px, py, pz, 0, -.2, 0, .5, .045, .03, 6, .1, 0x8a6a9a, 1) }
  }
  if (p.ice) {
    marks.put(FROST, x, z, r * 1.5 + .25, [.8, .95, 1.1], .75 * p.ice, { turn: own * 6 })
    if (often((2 + 4 * p.ice) * big)) { const [px, py, pz] = body(.1, 1.1); motes.add(random() < .6 ? FLAKE : DUST, px, py, pz, some(.3), -.25, some(.3), 1.1, .06, random() < .6 ? .05 : .3, 0, .6, 0xe4f2fb, .6) }
    // Frozen to the spot: ice has grown up around the feet.
    if (p.ice > .85) for (let k = 0; k < (bulky ? 6 : 3); k++) { const a = own * 6.28 + k * 6.28 / (bulky ? 6 : 3); w.piece(ARMS.crystals, x + cos(a) * r * .8, y - .04, z + sin(a) * r * .8, { yaw: a, size: tall * .42 * (.8 + (k * .37 + own) % .4), seed: (k * .23 + own) % 1 }) }
  }
  if (p.held) {
    const by = p.by ?? 'roots', grow = min(1, p.held * 3)
    if (by === 'roots') {
      marks.put(ROOTS, x, z, r * 1.7 + .25, [.12, .085, .035], .95 * grow, { turn: own * 6 })
      // They break out of the ground around him, close in and wind up his legs, thinner and thinner, with thorns on them.
      const points = new Float32Array(33), many = bulky ? 6 : 3, thick = .05 * big ** .5
      for (let v = 0; v < many; v++) {
        const from = own * 6.28 + v * 6.28 / many, lean = .5 + .3 * sin(own * 40 + v * 2.3), high = tall * (.42 + .24 * ((own * 7 + v * .618) % 1))
        for (let s = 0; s < 11; s++) { const u = s / 10 * grow, a = from + u * (2.2 + 2.6 * lean) + .16 * sin(u * 13 + v), d = r * (.92 + 1.15 * max(0, 1 - u * 2.6) ** 1.6 - u * .12), px = x + cos(a) * d, py = y + max(0, u - .14) * 1.16 * high, pz = z + sin(a) * d; points[s * 3] = px; points[s * 3 + 1] = py; points[s * 3 + 2] = pz; if (s > 2 && s % 2 && grow > .9) strands.span(px, py, pz, px + cos(a + .9) * thick * 2.6, py + thick * 1.5, pz + sin(a + .9) * thick * 2.6, thick * .3, [.3, .23, .13], 1, ROPE, 0, .2) }
        strands.line(points, 11, thick * (v % 2 ? .8 : 1.1), thick * .2, v % 3 === 1 ? [.13, .135, .05] : [.16, .115, .052], 1, ROPE, own + v)
      }
      if (often(1.2)) { const [px, py, pz] = body(.1, .6); fx.add(CHIP, px, py, pz, some(.6), .6, some(.6), .8, .05, .04, 6, .5, 0x7a6038) }
    } else if (by === 'chains') {
      for (let k = 0; k < 3; k++) { const a = own * 6.28 + k * 2.094, d = r * 2.1 + .45; strands.span(x + cos(a) * d, .04, z + sin(a) * d, x + cos(a) * r * .5, y + tall * .5 * grow, z + sin(a) * r * .5, .075, [.2, .19, .24], 1, CHAIN, .05 + .03 * sin(now * 14 + k), own); w.piece(ARMS.nail, x + cos(a) * d, .16, z + sin(a) * d, { yaw: a, pitch: -1.15, size: 1.1 }) }
    } else if (by === 'web') {
      marks.put(ROOTS, x, z, r * 1.8 + .2, [.75, .74, .7], .55 * grow, { turn: own * 6 })
      for (let k = 0; k < 5; k++) { const a = own * 6.28 + k * 1.257, d = r * 1.9 + .3; strands.span(x + cos(a) * d, .03, z + sin(a) * d, x, y + tall * (.4 + k * .07), z, .13, [.8, .8, .76], .7, WEB, .02, own + k) }
    } else if (often(9)) { const a = random() * 6.28; motes.add(DUST, x + cos(a) * r * 1.4, .1, z + sin(a) * r * 1.4, -sin(a) * 1.3, .2, cos(a) * 1.3, .6, .12, .3, 0, 1, 0xd2b884, .55) }
  }
  const top = y + tall
  if (p.stun && own < room * 2) {
    const d = .2 + r * .62, many = bulky ? 5 : room === 1 ? 3 : room > .6 ? 2 : 1, s = big ** .4 * (.7 + .3 * room)
    for (let k = 0; k < many; k++) { const a = now * 4.6 + own * 6 + k * 6.28 / many; motes.add(STAR, x + cos(a) * d, top + .14 + sin(a * 2 + own) * .05, z + sin(a) * d * .8, 0, 0, 0, .045, .19 * s, .17 * s, 0, 0, 0xffe08a, .8 + .55 * room) }
  }
  if (p.shock && often(9 * big)) { const [px, py, pz] = body(.1, 1), a = random() * 6.28; strands.bolt(px, py, pz, px + cos(a) * r, max(.03, py - random() * tall * .6), pz + sin(a) * r, .045, ink(0x9fd8ff).l, 1.2, now, random(), 1.2, 0) }
  if (p.asleep && often(1.3)) motes.add(ZED, x + .15, top + .1, z, .25, .5, 0, 1.5, .1, .22, -.05, .2, 0xcfd8ee, 1)
  if (p.mark) { marks.put(CIRCLE, x, z, r * 1.5 + .3, ink(0xe0523a).l, .85 * p.mark * room ** .5, { own: 4, own2: 1.6, turn: own }); if (often(1.4)) motes.add(SINK, x, top + .55, z, 0, -.35, 0, .7, .2, .17, 0, 0, 0xff7a55, 1.2) }
  if (p.shred && often(1.6 + p.shred * 2)) { const [px, py, pz] = body(.3, .9); motes.add(CHIP, px, py, pz, some(1.6), 1.2 + random(), some(1.6), .7, .055, .04, 10, .4, 0xa8a49c, 1); if (random() < .4) motes.add(SINK, px, py + .3, pz, 0, -.7, 0, .7, .1, .11, 0, .3, 0xe08a4a, 1) }
  if (p.bare && often(1.8)) { const [px, py, pz] = body(.4, 1); motes.add(SINK, px, py, pz, 0, -.6, 0, .8, .1, .12, 0, .3, 0xb07ae0, 1.1) }
  if (p.haste && speed > .3 && often(9 * big)) { const [px, py, pz] = body(.1, .8), v = 1.2 + speed; motes.add(SPARK, px, py, pz, -sin(heading) * v, .05, -cos(heading) * v, .2, .035, .01, 0, .5, 0xffe2a0, 1.1, 9) }
  if (p.charge && often(26 * big)) { const s = .2 * big; motes.add(DUST, x - sin(heading) * r + some(r), .12, z - cos(heading) * r + some(r), -sin(heading) * 1.4, .7, -cos(heading) * 1.4, .7, s, s * 2.6, -.1, 2, 0xc9b38e, .55) }
  if (p.rage) { if (often(5 * big)) { const [px, py, pz] = body(.6, 1); motes.add(EMBER, px, py, pz, some(.5), 1.2, some(.5), .7, .06, .02, -.6, .6, 0xff6a3a, 1.6) } if (often(2.2 * big)) { const a = random() * 6.28; motes.add(SMOKE, x + cos(a) * r * .3, top - .1, z + sin(a) * r * .3, cos(a) * .6, 1, sin(a) * .6, .6, .1, .36, 0, 1.4, 0xe8d8d0, .4) } }
  if (p.focus && often(4)) motes.add(GLOW, x + sin(heading) * r * .5, top - tall * .16, z + cos(heading) * r * .5, 0, 0, 0, .25, .17, .1, 0, 0, 0xff9a4a, 1.2)
  if (p.heal && often(3.5 * big)) { const [px, py, pz] = body(.3, 1); motes.add(PLUS, px, py, pz, 0, .8, 0, .9, .1, .14, -.1, .3, 0xb8d890, 1.1) }
  if (p.cheer && often(1.6)) motes.add(NOTE, x + some(r), top, z, some(.4), .7, 0, .9, .13, .1, 0, .4, 0xf0cf7a, 1)
  if (p.cheer && often(2.4)) motes.add(RISE, x + some(r * 1.6), y + random() * tall * .7, z + some(r * 1.6), 0, .9, 0, .7, .1, .13, 0, .4, 0xf0c060, 1)
  if (p.brace) marks.put(CHEVRON, x, z, r * 1.3 + .25, ink(0x7fa8d8).l, .5 * p.brace, { turn: -heading, share: now * .7 % 1 })
  if (p.shield) domes.ball(SHIELD, x, y + tall * .48, z, max(r * 1.25, tall * .62), ink(0x86c8f0).l, .55 * p.shield, { high: 1, own })
  if (p.weary && often(2.2)) motes.add(DROP, x + some(r), top - tall * .08, z + some(r * .5), some(.8), .9, some(.8), .6, .075 * big ** .5, .05, 5, .3, 0x9ccbe8, 1)
  if (p.hex && often(4)) { const [px, py, pz] = body(.4, 1.1); motes.add(SMOKE, px, py, pz, some(.3), .5, some(.3), .9, .09, .32, -.2, .8, 0x4a3066, .55) }
  if (p.fog && often(10)) { const a = random() * 6.28, d = r * 1.6; motes.add(SMOKE, x + cos(a) * d, y + random() * tall, z + sin(a) * d, some(.3), .15, some(.3), 1.2, .3, .75, 0, .6, 0xaeb4bc, .4) }
  if (p.ghost && often(3)) { const [px, , pz] = body(); motes.add(ASH, px, y + tall * .2, pz, some(.2), .6, some(.2), 1, .08, .03, -.2, .4, 0x9ab4e0, 1.2) }
  if (p.gilded && often(3)) { const [px, py, pz] = body(.2, 1); motes.add(STAR, px, py, pz, 0, .1, 0, .4, .14, .03, 0, 0, 0xffe39a, 1.2) }
  if (p.holy && often(5)) { const [px, py, pz] = body(.2, 1); motes.add(EMBER, px, py, pz, 0, .8, 0, 1, .06, .02, -.2, .3, 0xffe8a8, 1.4) }
}
