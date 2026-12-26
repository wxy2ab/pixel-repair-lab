// Whatever is on its way through the air, from the barrel or the bow that sent it to the body it is meant for: arrows that stay sticking
// in whom they hit, shells that smoke, rockets on their tail of fire, spells with little moons around them.
import type { Projectile, Tower } from '../../hero-towers/engine'
import type { TowerKind } from '../../hero-towers/types'
import { ARMS } from '../art/arms'
import type { Model } from '../scene/cast'
import { ink, type Paint, type School, SCHOOLS } from '../scene/fx'
import { BONE, CHIP, CRACKLE, EMBER, FIRE, FLAKE, GLOW, LEAFLET, SMOKE, SPARK, STAR, STONE, WISP } from '../scene/motes'
import { Track } from '../scene/strands'
import type { Foe } from './foes'
import { clamp, cos, hypot, max, min, random, sin, some, type World } from './world'

/** Of what stuff a tower's magic is made. */
export function schoolOf(kind: TowerKind | undefined, spec: string | null | undefined, element = 0): School {
  switch (kind) {
    case 'elemental': return spec === 'pyro' ? 'fire' : spec === 'cryo' ? 'frost' : spec === 'tempest' ? 'storm' : spec === 'geo' ? 'earth' : spec === 'void' ? 'shadow' : (['fire', 'frost', 'storm', 'earth', 'shadow'] as const)[element] ?? 'arcane'
    case 'mage': return spec === 'shadow' ? 'shadow' : spec === 'chrono' ? 'frost' : 'arcane'
    case 'necro': return 'shadow'; case 'fire': return 'fire'; case 'lightning': return 'storm'; case 'quake': return 'earth'; case 'elves': case 'binding': return 'nature'
    case 'archer': case 'watchtower': case 'outriders': return spec === 'venom' ? 'venom' : spec === 'firebow' ? 'fire' : 'steel'
    case 'sentinel': return 'arcane'; case 'cannon': case 'bomb': case 'rocket': case 'balloon': case 'ratnest': return 'fire'
    default: return 'steel'
  }
}
/** Every storey makes its shots a little larger. */
export const shotSize = (level = 1) => [1, 1, 1.12, 1.25, 1.38, 1.52][clamp(level, 0, 5)]
type Tail = 'fire' | 'smoke' | 'magic' | 'light' | 'wind'
interface Look { arm?: Model; tail: Tail; wide: number; long: number; tone?: Paint; power?: number; size?: number; /** A light of its own instead of a body. */ orb?: number; spin?: boolean; sticks?: boolean }
const LOOKS: Record<Projectile['style'], Look> = {
  arrow: { arm: ARMS.arrow, tail: 'light', wide: .05, long: .13, tone: 0xf0dcae, power: .8, sticks: true, size: 1.15 }, elfArrow: { arm: ARMS.elfArrow, tail: 'light', wide: .07, long: .2, tone: 0xe4d68a, power: 1, sticks: true, size: 1.2 }, rider: { arm: ARMS.rider, tail: 'light', wide: .05, long: .12, tone: 0xf0cf9c, power: .8, sticks: true, size: 1.2 },
  bolt: { arm: ARMS.bolt, tail: 'wind', wide: .17, long: .2, tone: 0xcfe0f2, power: .95 }, cannon: { arm: ARMS.cannon, tail: 'smoke', wide: .13, long: .5, tone: 0xb8b0a4, power: .55, size: 1.15 }, bomb: { arm: ARMS.bomb, tail: 'smoke', wide: .13, long: .55, tone: 0x8f867a, power: .5, spin: true }, rocket: { arm: ARMS.rocket, tail: 'fire', wide: .2, long: .42, tone: 0xff8a34, power: 1.3 }, balloon: { arm: ARMS.balloon, tail: 'wind', wide: .1, long: .2, tone: 0xe8e0d4, power: .5 },
  boneBolt: { arm: ARMS.boneBolt, tail: 'magic', wide: .15, long: .3, tone: 0x9fd0b4, power: 1, spin: true, size: 1.2 }, magic: { tail: 'magic', wide: .2, long: .34, orb: .3 }, element: { tail: 'magic', wide: .21, long: .36, orb: .32 }, hero: { tail: 'magic', wide: .18, long: .3, orb: .27 }, dragon: { tail: 'fire', wide: .4, long: .5, tone: 0xff8a34, orb: .5, power: 1.3 },
} as Record<Projectile['style'], Look>
interface Flight { p: Projectile; look: Look; x: number; y: number; z: number; px: number; py: number; pz: number; dx: number; dy: number; dz: number; offX: number; offY: number; offZ: number; leadX: number; leadY: number; leadZ: number; track: Track; size: number; tone: Paint; school: School; hits: number; used: number; splash: boolean; seed: number; rank: number }
interface Stuck { f: Foe; model: Model; bone: number; at: readonly [number, number, number]; dx: number; dy: number; dz: number; yaw: number; until: number; size: number; seed: number }
export class Shots {
  private readonly all = new Map<number, Flight>(); private readonly stuck: Stuck[] = []; private tick = 0; private readonly out = { x: 0, y: 0, z: 0 }; private readonly pos = [0, 0, 0]
  constructor(private readonly w: World) {}
  clear() { this.all.clear(); this.stuck.length = 0 }
  /** The colour a tower's shots have: its own, or the one of its specialisation. */
  toneOf(t: Tower | null | undefined): Paint | undefined { const s = t ? this.w.towers.get(t.pad) : undefined; return s?.tone }
  private leave(p: Projectile): Flight {
    const { w } = this, { out } = this, s = p.tower ? w.towers.get(p.tower.pad) : undefined, u = p.unit ? w.allies.get(p.unit.id) : undefined, look = LOOKS[p.style] ?? LOOKS.magic; out.x = p.sx; out.y = p.sy; out.z = p.sz
    if (s && p.tower && p.t < .2) w.towers.muzzle(s, out); else if (u && p.unit) { const { points } = u.actor.form; if (points.muzzle || points.tip) { u.actor.point(w.crowd, points.muzzle ? 'muzzle' : 'tip', this.pos); [out.x, out.y, out.z] = this.pos } }
    const owner = p.tower ?? (p.unit && p.unit.tower >= 0 ? w.engine.towerById(p.unit.tower) : null), school = p.style === 'dragon' ? 'fire' : p.style === 'hero' ? HEROIC[w.engine.hero.id] ?? 'arcane' : schoolOf(owner?.kind, owner?.spec, p.element)
    const tone = look.tone ?? (p.style === 'hero' ? w.engine.hero.def.color : SCHOOLS[school][0]), level = p.towerLevel ?? 1
    return { p, look, x: out.x, y: out.y, z: out.z, px: out.x, py: out.y, pz: out.z, dx: p.tx - p.sx, dy: p.ty - p.sy, dz: p.tz - p.sz, offX: out.x - p.sx, offY: out.y - p.sy, offZ: out.z - p.sz, leadX: 0, leadY: 0, leadZ: 0, track: new Track(3, 16), size: shotSize(level), tone, school, hits: 0, used: 0, splash: !!p.stats?.splash || p.style === 'dragon', seed: random(), rank: level }
  }
  frame() {
    const { w } = this, { now } = w; this.tick++
    for (const p of w.engine.projectiles) { let f = this.all.get(p.id); if (!f) this.all.set(p.id, f = this.leave(p)); f.used = this.tick; this.fly(f, p) }
    for (const [id, f] of this.all) if (f.used !== this.tick) { this.all.delete(id); this.land(f) }
    for (let k = this.stuck.length - 1; k >= 0; k--) {
      const s = this.stuck[k], { f } = s; if (now > s.until || f.e.dead || !f.seen) { if (now > s.until || f.e.dead) this.stuck.splice(k, 1); continue }
      const a = f.actor; w.crowd.spot(a.form, a.n, s.bone, s.at, this.pos); const turn = a.yaw - s.yaw, c = cos(turn), q = sin(turn); w.flying(s.model, this.pos[0], this.pos[1], this.pos[2], s.dx * c - s.dz * q, s.dy, s.dx * q + s.dz * c, { size: s.size * min(1, (s.until - now) * 3), seed: s.seed })
    }
  }
  private fly(f: Flight, p: Projectile) {
    const { w } = this, { fx, dt, now } = w, { look } = f
    // From the barrel that is drawn over to the way the rules know, and at last to the body that is drawn.
    const gone = p.motion === 'ballistic' ? min(1, p.t / max(.01, p.dur)) : min(1, hypot(p.x - p.sx, p.z - p.sz) / max(1, p.motion === 'homing' ? hypot(p.tx - p.sx, p.tz - p.sz) : 6)), left = 1 - gone
    if (p.motion === 'homing') { const foe = w.foes.get(p.target); if (foe) { w.foes.surface(foe, p.sx, p.sz, this.out, .55 + (f.seed - .5) * .3); f.leadX = this.out.x - p.tx; f.leadY = this.out.y - p.ty; f.leadZ = this.out.z - p.tz } }
    const x = p.x + f.offX * left + f.leadX * gone, y = p.y + f.offY * left + f.leadY * gone, z = p.z + f.offZ * left + f.leadZ * gone, mx = x - f.x, my = y - f.y, mz = z - f.z
    if (mx * mx + my * my + mz * mz > 1e-5) { f.dx = mx; f.dy = my; f.dz = mz } f.px = f.x; f.py = f.y; f.pz = f.z; f.x = x; f.y = y; f.z = z; if (dt > 0) f.track.add(now, x, y, z); if (!w.near(x, y, z, 1)) return
    const size = f.size * (look.size ?? 1), power = (look.power ?? 1.1) * (.8 + f.rank * .1); fx.tail(f.track, f.tone, look.wide * f.size, look.long * (.85 + f.rank * .08), look.tail, power, f.seed)
    if (look.arm) { if (look.spin) w.piece(look.arm, x, y, z, { yaw: now * 5 + f.seed * 6, pitch: now * 9, size, seed: f.seed }); else w.flying(look.arm, x, y, z, f.dx, f.dy, f.dz, { size, seed: f.seed, tint: look.arm === ARMS.rocket ? ink(f.tone).p : undefined }) }
    if (look.orb) this.orb(f, x, y, z, look.orb * f.size)
    // What they shed on the way.
    const { motes } = fx
    switch (p.style) {
      case 'rocket': if (w.often(38)) motes.add(SMOKE, x - f.dx * .5, y, z - f.dz * .5, some(.3), some(.3), some(.3), .9 + random() * .5, .1 * size, .46 * size, -.1, .8, random() < .5 ? 0xb8b0a6 : 0x8a8278, .5); if (w.often(26)) motes.add(EMBER, x, y, z, some(1), some(1), some(1), .5, .05, .015, 2, 1, 0xffb050, 1.6); break
      case 'bomb': if (w.often(30)) motes.add(SPARK, x, y + .3, z, some(1.4), .8, some(1.4), .25, .035, .01, 6, .5, 0xffd890, 1.7, 4); break
      case 'cannon': if (w.often(12)) motes.add(SMOKE, x, y, z, some(.2), .2, some(.2), .6, .1 * size, .3 * size, 0, 1, 0xa8a096, .4); break
      case 'arrow': case 'elfArrow': case 'rider': if (f.school === 'venom' && w.often(16)) motes.add(EMBER, x, y, z, some(.3), -.3, some(.3), .5, .05, .02, 2, .5, SCHOOLS.venom[0], 1.2); if (f.school === 'fire' && w.often(34)) motes.add(FIRE, x, y, z, some(.3), .3, some(.3), .25, .07, .18, -.4, 1, 0xff9038, 1.2); break
      case 'bolt': if (f.rank >= 4 && w.often(18)) motes.add(SPARK, x, y, z, some(1), some(1), some(1), .25, .03, .01, 2, .6, 0xd8e8ff, 1.4, 4)
    }
    if (p.hits.length > f.hits) { f.hits = p.hits.length; const l = hypot(f.dx, f.dz) || 1; fx.strike(x, y, z, f.dx / l, f.dz / l, 9, 0xdfeaff, 1.25); fx.hit('blood', x, y, z, 1, false) }
  }
  /** A light with a core, a halo and, from the third storey on, little moons that run around it. */
  private orb(f: Flight, x: number, y: number, z: number, r: number) {
    const { w } = this, { fx, now } = w, { motes } = fx, tone = ink(f.tone).p, pale = ink(SCHOOLS[f.school][1]).p; motes.add(GLOW, x, y, z, 0, 0, 0, .035, r * 2.3, r * 2.3, 0, 0, tone, 1.1); motes.add(GLOW, x, y, z, 0, 0, 0, .035, r * .95, r * .95, 0, 0, pale, 1.7); motes.add(STAR, x, y, z, 0, 0, 0, .035, r * 1.7 * (1 + .2 * sin(now * 30 + f.seed * 9)), r, 0, 0, pale, 1)
    for (let k = 0; k < max(0, f.rank - 2); k++) { const a = now * 13 + f.seed * 6 + k * 6.28 / max(1, f.rank - 2), l = hypot(f.dx, f.dz) || 1, sx = -f.dz / l, sz = f.dx / l; motes.add(GLOW, x + sx * cos(a) * r * 1.35, y + sin(a) * r * 1.35, z + sz * cos(a) * r * 1.35, 0, 0, 0, .12, r * .6, r * .1, 0, 0, pale, 1.3) }
    if (!w.often(24)) return; const v = .7
    switch (f.school) {
      case 'fire': motes.add(FIRE, x, y, z, some(v), some(v) + .4, some(v), .35, r * .5, r * 1.1, -.5, 1, 0xff8a34, 1.2); break; case 'frost': motes.add(FLAKE, x, y, z, some(v), some(v), some(v), .7, .09, .05, .8, .6, 0xeaf6ff, .9); break; case 'storm': motes.add(CRACKLE, x + some(r), y + some(r), z + some(r), 0, 0, 0, .12, r * 1.3, r * 1.6, 0, 0, tone, 1.2); break
      case 'earth': motes.add(random() < .5 ? CHIP : STONE, x, y, z, some(v), some(v), some(v), .7, .08, .05, 7, .4, 0x9a8468); break; case 'nature': motes.add(LEAFLET, x, y, z, some(v), some(v), some(v), .9, .1, .08, 1, .6, 0x8aa060); break; case 'shadow': motes.add(random() < .5 ? SMOKE : WISP, x, y, z, some(.4), .2, some(.4), .7, .12, .3, 0, .6, random() < .5 ? 0x3a2a52 : tone, .7); break
      default: motes.add(EMBER, x, y, z, some(v), some(v), some(v), .5, .06, .02, 0, 1, tone, 1.5)
    }
  }
  /** It has arrived, or its target was gone. What bursts in a circle is told by the rules themselves. */
  private land(f: Flight) {
    const { w } = this, { fx } = w, { p, look } = f, foe = w.foes.get(p.target), l = hypot(f.dx, f.dy, f.dz) || 1, dx = f.dx / l, dy = f.dy / l, dz = f.dz / l, size = .75 * f.size; if (f.splash || p.motion === 'ballistic') return
    if (look.sticks) {
      fx.strike(f.x, f.y, f.z, dx, dz, 3, 0xf4e0b0, .7 * f.size); if (f.school === 'venom' || f.school === 'fire') fx.hit(f.school, f.x, f.y, f.z, .5 * f.size, false); else if (w.often(400)) fx.hit('blood', f.x, f.y, f.z, .7, false)
      if (foe && this.stuck.length < 90) { const mine = this.stuck.filter(s => s.f === foe).length; if (mine < (foe.giant ? 12 : 3)) { const r = foe.actor.form.wide * .22, h = foe.actor.form.tall; this.stuck.push({ f: foe, model: look.arm!, bone: foe.actor.form.tape.rig.bones > 1 ? 1 : 0, at: [some(r), h * (.04 + random() * .14), some(r * 1.4)], dx, dy: dy - .1, dz, yaw: foe.actor.yaw, until: w.now + 2.4 + random() * 2, size: (look.size ?? 1) * f.size * .9, seed: f.seed }) } }
      else if (!foe && f.y < 1) { fx.spray(CHIP, f.x, .1, f.z, 0xb09a74, 3, 1.4, { size: .06, life: .6, gravity: 9 }) } return
    }
    if (p.style === 'bolt') { fx.strike(f.x, f.y, f.z, dx, dz, 10, 0xdfeaff, 1.4); if (foe) foe.actor.jolt(dx, dz, .35); return }
    if (p.style === 'boneBolt') { fx.spray(BONE, f.x, f.y, f.z, 0xe2d9c0, 4, 2.4, { size: .12, end: .1, life: .9, gravity: 9 }); fx.hit('shadow', f.x, f.y, f.z, size * .8, false); return }
    fx.hit(f.school, f.x, f.y, f.z, size * 1.15, f.y < .7); if (f.rank >= 4) fx.star(f.x, f.y, f.z, .8 * size, SCHOOLS[f.school][1], .22); if (foe) foe.actor.jolt(dx, dz, .14)
  }
}
export const HEROIC: Readonly<Record<string, School>> = { knight: 'gold', ranger: 'nature', sorceress: 'storm', engineer: 'fire', priestess: 'holy', beastcaller: 'nature', flameblade: 'fire', dragonlord: 'wind', shadowlord: 'shadow' }
