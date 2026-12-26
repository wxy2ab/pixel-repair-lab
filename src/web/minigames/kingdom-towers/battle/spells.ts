// The effects that the rules call by name, and the greater pieces that several skills share. Each is made of the same ingredients as
// everything else: marks on the ground, light, motes and ribbons.
import { ARMS } from '../art/arms'
import { type Paint, type School, SCHOOLS } from '../scene/fx'
import { RING, ROOTS, WARN } from '../scene/marks'
import { BUBBLE, CHIP, EMBER, FIRE, LEAFLET, RUNE, SPARK } from '../scene/motes'
import { cos, max, min, random, sin, some, type World } from './world'

const TAU = Math.PI * 2
/** A burning rock out of the sky. It says nothing about the harm it does: the rules tell that when it lands. */
export function meteor(w: World, x: number, z: number, seconds: number, size = 1) {
  const { fx } = w
  fx.marks.keep(fx.now, seconds, WARN, x, z, 2 * size, [1, .34, .1], .8, { share: .2 })
  w.debris.lob(ARMS.meteor, [x - 6.5, 14.5, z - 4.4], [x, .3, z], seconds, 0, { size: 2 * size, spin: 5, trail: 'fire' })
  fx.streak(0xffb24a, 1.1 * size, seconds, (k, out) => { out.x = x - 6.5 * (1 - k); out.y = 14.5 - 14.2 * k; out.z = z - 4.4 * (1 - k) }, { kind: 3, tail: .3, power: 1.4 })
}
/** Fire breaks out of the ground and stands for a moment. */
export function blaze(w: World, x: number, z: number, r: number, n = 12) {
  const { fx } = w
  for (let k = fx.some(n); k > 0; k--) { const a = random() * TAU, d = Math.sqrt(random()) * r; fx.add(FIRE, x + cos(a) * d, .08, z + sin(a) * d, some(.3), 1.2 + random() * 1.5, some(.3), .4 + random() * .4, .16, .6, -.9, .7, 0xff8a34, 1.25, 0, random() * .16) }
  for (let k = fx.some(n * .7); k > 0; k--) { const a = random() * TAU, d = random() * r; fx.add(EMBER, x + cos(a) * d, .2, z + sin(a) * d, some(1), 2 + random() * 2, some(1), .9, .06, .015, -.2, .6, 0xffb050, 1.8) }
}
/** Lightning out of the clouds: the bolt, the ground it lights, stones and a burnt spot. */
export function thunderbolt(w: World, x: number, y: number, z: number, size = 1, tone: Paint = 0x9cd4ff) {
  const { fx } = w, dx = some(3), dz = -1.2 - random() * 1.6
  fx.bolt([{ x: x + dx, y: 12, z: z + dz }, { x: x + dx * .4 + some(.6), y: 6, z: z + dz * .4 }, { x, y: max(.15, y), z }], tone, .34 * size, .26, { jag: 1.2, forks: 3 })
  fx.hit('storm', x, max(.35, y), z, 1.2 * size, y < 1); fx.flash(x, max(1, y), z, 6 * size, tone, .22, 1.2); fx.spray(CHIP, x, .12, z, 0x8a7a68, 5, 3, { size: .08, life: .8, gravity: 10, up: .9 }); if (y < 1) fx.scar(x, z, .9 * size, 7, .7)
}
/** Roots shoot out of the ground and close over whoever stands there. */
export function roots(w: World, x: number, z: number, r: number, seconds = 1.6) {
  const { fx } = w
  fx.marks.keep(fx.now, seconds + .5, ROOTS, x, z, r * 1.15, [.23, .17, .08], .95, { turn: random() * TAU }); fx.skirt(x, z, r, 7, 0xa89068)
  const many = min(18, Math.round(7 + r * 4)); fx.run(seconds, (k, f) => {
    const up = min(1, k * 6) * min(1, (1 - k) * 5)
    for (let i = 0; i < many; i++) { const a = i * 2.4, d = r * (.25 + .72 * ((i * .618) % 1)), px = x + cos(a) * d, pz = z + sin(a) * d, high = (.35 + .5 * ((i * .37) % 1)) * up; f.strands.span(px, 0, pz, px - cos(a) * d * .42, high * 1.5, pz - sin(a) * d * .42, (.034 + .02 * ((i * .73) % 1)) * up, i % 3 ? [.17, .125, .055] : [.14, .145, .055], 1, 9, -.32, i * .13) }
  }); fx.spray(LEAFLET, x, .4, z, 0x98a060, 5 + r * 3, 1.8, { size: .12, end: .09, life: 1.4, gravity: 1.4, from: r * .6 })
}
/** Thorny shoots dart out of a tower, twined about one another, hold somebody for a moment and slip back. */
export function vine(w: World, from: { x: number; y: number; z: number }, to: () => { x: number; y: number; z: number }, seconds = .62) {
  const { fx } = w, seed = random(), at = new Float32Array(16 * 3), twine = (u: number, s: number, reach: number, b: { x: number; y: number; z: number }, flat: number, sx: number, sz: number) => { const turn = u * flat * 2.1 + s * 2.1 + seed * 6, off = .05 + .1 * sin(u * Math.PI), side = cos(turn) * off; return [from.x + (b.x - from.x) * u + sx * side, from.y + (b.y - from.y) * u + sin(turn) * off + sin(u * Math.PI) * flat * .07 * (1.4 - reach), from.z + (b.z - from.z) * u + sz * side] as const }
  fx.run(seconds, (k, f) => {
    const b = to(), dx = b.x - from.x, dz = b.z - from.z, flat = Math.hypot(dx, dz) || 1, sx = -dz / flat, sz = dx / flat, reach = min(1, k * 5) * min(1, (1 - k) * 4), wide = .5 + .5 * reach
    for (let s = 0; s < 3; s++) { for (let i = 0; i < 16; i++) { const [x, y, z] = twine(i / 15 * reach, s, reach, b, flat, sx, sz); at[i * 3] = x; at[i * 3 + 1] = y; at[i * 3 + 2] = z } f.strands.line(at, 16, (.042 - s * .009) * wide, .014, s === 1 ? [.15, .15, .05] : [.15, .1, .045], 1, 9, seed + s * .3) }
    for (let i = 1; i < 12; i++) { const u = i / 12; if (u > reach) break; const [x, y, z] = twine(u, i % 3, reach, b, flat, sx, sz), a = i * 2.4 + seed; f.strands.span(x, y, z, x + sx * cos(a) * .15 + dx / flat * .06, y + sin(a) * .13 + .04, z + sz * cos(a) * .15 + dz / flat * .06, .02, [.3, .22, .12], 1, 9, 0, .2) }
  }); const b = to(); for (let i = 0; i < 5; i++) { const u = .2 + i * .17; fx.spray(LEAFLET, from.x + (b.x - from.x) * u, from.y + (b.y - from.y) * u, from.z + (b.z - from.z) * u, 0x98a060, 1, .8, { size: .12, end: .09, life: 1.2, gravity: 1.6, late: u * .14 }) }
}
/** A circle of light with a pillar in it: blessings of every kind. */
export function blessing(w: World, x: number, z: number, r: number, tone: Paint = 0xffe08a, high = 3.4) { const { fx } = w; fx.pillar(x, z, r * .55, high, tone, .9, .26); fx.rune(x, z, r, tone, 1, { sides: 8, spin: .6 }); fx.rise(x, z, r, tone, 16, 0, 1.2); fx.flash(x, 1, z, r * 2.6, tone, .4, .7) }

/** What the rules mean by the name of an effect. */
export function named(w: World, name: string, x: number, y: number, z: number, r: number, color?: Paint, level = 1) {
  const { fx } = w, low = y < 1, much = .85 + level * .08
  switch (name) {
    case 'arrows': fx.volley(x, z, r, 26, .7, 0xf0dcae, (px, pz) => fx.strike(px, .12, pz, some(1), some(1), 2, 0xe8d09a, .7)); break
    case 'blast': fx.ring(x, z, r * .9, r, 0xffa050, .5, .8); fx.gather('fire', x, .6, z, 1, .4); break
    case 'flamepillar': fx.ring(x, z, r * .9, r, 0xff8a3a, .5, .8); fx.gather('fire', x, .4, z, 1.2, .4); break
    case 'meteor': meteor(w, x, z, .6); break
    case 'poison': fx.hit('venom', x, .4, z, .8 + r * .5, true); fx.spray(BUBBLE, x, .15, z, 0xb4ac5c, 9 * r, .8, { size: .1, end: .16, life: 1.2, gravity: -.9, from: r * .7 }); break
    case 'fire': blaze(w, x, z, r, 14 * much); fx.flash(x, .6, z, r * 2.6, 0xff9238, .35); break
    case 'arcane': fx.hit('arcane', x, y + .8, z, 1.3 * much, false); break
    case 'portal': case 'lock': fx.hit('arcane', x, y + .5, z, .8, false); fx.add(RUNE, x, y + 1, z, 0, .5, 0, .8, .3, .42, 0, .4, 0xb49cf4, 1.1); break
    case 'roots': roots(w, x, z, r); break
    case 'darkblast': fx.wave('shadow', x, z, r, .8 + r * .15); fx.hit('shadow', x, max(.9, y), z, 1 + r * .3, false); break
    case 'lightning': thunderbolt(w, x, y, z, much); w.shake(.05); break
    case 'impact': fx.blast(x, y, z, 1.2, { scar: low, dust: 0xb8a888 }); break
    case 'frostnova': fx.wave('frost', x, z, r, 1.1); break
    case 'earthspike': fx.hit('earth', x, .3, z, 1.5, true); fx.quake(x, z, .9); for (let k = 0; k < 3; k++) w.debris.toss(ARMS.stone, x, .2, z, some(3), 3.5 + random() * 2, some(3), { size: 1.1 }); break
    case 'explosion': fx.blast(x, 0, z, r, { big: true }); fx.wave('fire', x, z, r * 1.25, 1); w.shake(.3); break
    case 'skyDive': fx.wave('wind', x, z, r, 1.1); fx.skirt(x, z, r, 14); fx.hit('wind', x, .6, z, 1.6, true); break
    case 'cinderfall': blaze(w, x, z, r, 16); fx.ring(x, z, r, .3, 0xff7a3a, .3); break
    case 'fireburst': fx.blast(x, 0, z, r, { tone: 0xff7a2a }); blaze(w, x, z, r * .85, 14); break
    case 'soul': w.fallen.wake(x, z); fx.soul(x, .4, z, 0xb8d8c4, .5); fx.coil(x, z, .45, 1.7, 0x9fd0b4, 0xe4f4e8, .7, 1.6, .09); fx.marks.keep(fx.now, .9, RING, x, z, .8, [.4, .75, .56], .8, { own: 6 }); break
    case 'heal': fx.heal(x, .4, z, 1, 6); break
    case 'arrowhit': fx.skirt(x, z, r, 18); fx.spray(SPARK, x, .15, z, 0xffe6b0, 12, 3.4, { size: .035, life: .3, gravity: 8, stretch: 4, from: r * .6, power: 1.4 }); fx.wreck(x, .15, z, 0x9a7a4a, 6, .7); fx.ring(x, z, .3, r, 0xf0dcae, .4); break
    case 'holy': fx.wave('holy', x, z, r, 1.2); blessing(w, x, z, r, 0xffe28a, 5); for (const u of w.engine.units) if (!u.dead && (u.x - x) ** 2 + (u.z - z) ** 2 < (r + .5) ** 2) fx.heal(u.x, .5, u.z, 1, 5); break
    case 'slash': for (const k of [0, 1]) fx.slash(x, .7 + k * .35, z, .9 * max(1, r * .6), random() * TAU, 2.6, color ?? 0xf6eed8, { tilt: some(1), seconds: .2, late: k * .06 }); fx.strike(x, .8, z, some(1), some(1), 9); break
    case 'quake': fx.quake(x, z, r, much); fx.ring(x, z, .3, r, 0xd9b38c, .5); w.shake(.12); break
    case 'overdrive': fx.hit('fire', x, 1.6, z, .8, false); fx.spray(SPARK, x, 1.6, z, 0xffd070, 14, 4, { size: .04, life: .4, gravity: 8, stretch: 5, power: 1.8 }); break
    case 'summon': fx.gather('shadow', x, .5, z, 1.3, .35); fx.rune(x, z, 1.1, 0xa98ae0, .8, { spin: 1.6 }); fx.skirt(x, z, .9, 7); break
    case 'poof': fx.skirt(x, z, .6, 8, 0xd8ccb4); break
    default: fx.blast(x, y, z, r, { scar: low })
  }
}
/** A hit by something of a given nature, the way a circle of it looks: small shots small, great ones wide. */
export function burst(w: World, school: School, x: number, z: number, r: number, level = 1) { const { fx } = w; fx.wave(school, x, z, r, .75 + level * .1); fx.hit(school, x, .55, z, .8 + r * .35 + level * .06, true); if (level >= 4) fx.star(x, .9, z, 1.1, SCHOOLS[school][1], .26) }
