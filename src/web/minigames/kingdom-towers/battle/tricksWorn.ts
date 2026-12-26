// What one can see of a trick while it lasts: how somebody holds himself, what he carries, and what goes on around him. A ball is a ball
// as long as it rolls, stolen gold shines in the sack until the thief falls, and a bell with three hits left has three lights round it.
import { type Enemy, samplePath } from '../../hero-towers/engine'
import { ARMS } from '../art/arms'
import { BUBBLE_, HUSH } from '../scene/domes'
import { ink } from '../scene/fx'
import { CIRCLE, FROST, GEAR, POOL, REACH, RING, RIPPLE, SPLAT, SWEEP, VENOM, WARN } from '../scene/marks'
import { ASH, BONE, BUBBLE, CHIP, CRACKLE, CROWN, DROP, DUST, EMBER, FLAKE, GLOW, HOOP, RUNE, SMOKE, SPARK, SPLINT, STAR, WISP } from '../scene/motes'
import { BEAM, CHAIN, LIGHTLINE, ROPE, TETHER, WEB } from '../scene/strands'
import { breathe } from './breath'
import type { Foe, Guise } from './foes'
import { HUE, hump, type Kit, type Look, type Spot } from './tricksKit'
import { clamp, cos, hypot, LOOK, max, min, random, sin, some, toward } from './world'

type RGB = readonly [number, number, number]
const l = (c: number): RGB => ink(c).l as RGB
/** Colours of circles and threads, taken once. */
const C = { gold: l(HUE.gold), brass: l(HUE.brass), amber: l(HUE.ember), crimson: l(HUE.crimson), violet: l(HUE.violet), spirit: l(HUE.spirit), steel: l(HUE.steel), silk: l(HUE.silk), ice: l(HUE.frost), mauve: l(HUE.mauve), aqua: l(HUE.aqua), bronze: l(HUE.bronze), bone: l(HUE.bone), mist: [.78, .82, .9] as RGB, miasma: [.62, .54, .28] as RGB, slime: [.95, .82, .66] as RGB, iron: [.2, .19, .23] as RGB, thread: [.5, .13, .1] as RGB, web: [.84, .82, .74] as RGB, wool: [.42, .28, .4] as RGB, trail: [.75, .68, .54] as RGB, volt: [.95, .82, .5] as RGB, copper: [.62, .42, .36] as RGB, straw: [.86, .76, .52] as RGB, guard: [.82, .64, .34] as RGB, gaze: [.92, .74, .42] as RGB, leather: [.12, .08, .05] as RGB, wind: [.8, .84, .82] as RGB, snowy: [.88, .94, .98] as RGB, icy: [.8, .92, 1] as RGB, wax: [.84, .78, .62] as RGB }
const RED = ink(HUE.crimson).p, HOT = ink(0xffb060).p, GILT = ink(HUE.gold).p, PURPLE = ink(HUE.violet).p, FROSTY = ink(HUE.frost).p, METAL = ink(0x8fa0b4).p, DEAD = ink(0x8a8078).p, PALE = ink(HUE.spirit).p, FLAME = ink(0xffa040).p
/** Those who go about in somebody else's figure. */
const BORROWED: Partial<Record<string, string>> = { nestdoll2: 'nestdoll:mid', nestdoll3: 'nestdoll:small', broodegg: 'eggmother:egg', strawman: 'strawcloak:dummy', rayling: 'rayling', cloudling: 'cloudling' }
/** Places of the horses before a chariot, by how many are left: metres ahead and to the side. */
const TEAM: readonly (readonly (readonly [number, number])[])[] = [[], [[1.45, 0]], [[1.4, -.28], [1.4, .28]], [[1.45, 0], [1.35, -.5], [1.35, .5]]]
/** Both sides of a trail behind somebody. */
const PAIR = [1, -1] as const, NEAR = [.17, -.17] as const, BLADES = [.18, -.18] as const, SIDES = [.25, -.25] as const, WIDE = [.45, -.45] as const, THREE = [0, 1, 2] as const
/** Somebody who only lies there can be seen by everybody, though nobody can hit him. */
const LYING = { veil: 0 }
const PLATES = ['platebearer', 'platebearer:two', 'platebearer:one', 'platebearer:bare'] as const
interface Knot { kind: string; x: number; z: number }

export class Worn {
  private readonly g: Guise = {}; private readonly p: Spot = [0, 0, 0]; private readonly q: Spot = [0, 0, 0]; private readonly knots: Knot[] = []; private many = 0; private slimy = -9
  constructor(private readonly kit: Kit) {}

  // ---- how he holds himself -------------------------------------------------------------------------------------------
  /** Another body, if it has been forged. */
  private as(name: string) { if (!this.kit.model(name)) return false; this.g.model = name; return true }
  /** Something is about to come out: it rocks, ever faster. */
  private hatching(id: number, left: number, whole: number) { const { g } = this, { now } = this.kit.w, k = 1 - clamp(left / whole); g.roll = sin(now * 27 + id) * .13 * k * k + .0001; g.size = (g.size ?? 1) * (1 + .1 * k + Math.abs(sin(now * (4 + 9 * k))) * .05 * k) }
  guise(en: Enemy, f: Foe): Guise | null {
    const { kit, g } = this, { w } = kit, s = en.trick, trick = en.def.trick, other = BORROWED[en.kind]
    if (!s && !other && !en.ghost) return null
    const { now, dt } = w, m = kit.look(en.id), side = en.id % 2 ? 1 : -1, size = en.def.scale * LOOK
    g.model = g.clip = g.tone = g.rate = undefined; g.y = g.pitch = g.roll = g.turn = g.sink = g.aside = 0; g.size = g.high = 1; g.hidden = false; g.much = .6; g.plight = undefined
    if (other && this.as(other)) g.size = clamp(en.def.height / max(.1, w.crowd.form(w.roster.foe(other)).tall * en.def.scale), .5, 2)
    if (s && trick) switch (trick.kind) {
      case 'powder': if (s.on) { const k = 1 - clamp(s.t / trick.fuse); g.tone = HOT; g.much = .3 + .6 * Math.abs(sin(s.t * (9 + 22 * k))); g.size = 1 + .2 * k; g.high = 1 + .06 * sin(now * 40) } break
      case 'pack': if (s.n > 1) { g.tone = RED; g.much = min(.2, s.n * .025) } break
      case 'roll':
        if (trick.grow) { g.pitch = s.a > .1 && en.moving ? .1 : 0; break }
        if (m.body) m.body = s.a > .1; else m.body = s.a > .28; if (m.body) { m.rolled += f.speed * dt; if (!this.as('boulderer:ball')) { g.pitch = m.rolled / (.55 * size) % 6.2832; g.high = .75; g.sink = .1 } g.y = max(0, sin(m.rolled * 2.1)) * .1 * s.a } else if (m.since('halt', now) < .3) g.high = 1 - .2 * hump(m.since('halt', now) / .3)
        break
      case 'spur': if (s.t > 0) { g.pitch = .13; g.tone = trick.by === 'magic' ? GILT : HOT; g.much = .2 + .14 * sin(now * 19) } break
      case 'leap':
        if (en.def.flying) { if (s.air > 0) g.pitch = .42; break }
        if (s.air > 0) { this.as('leaper:leap'); g.y = en.y * 1.15; g.pitch = -.55 + 1.1 * (1 - s.air / trick.dur) } else if (m.since('land', now) < .2) g.high = 1 - .3 * hump(m.since('land', now) / .2); else if (s.t < .25 && s.t > 0) g.high = 1 - .18 * (1 - s.t / .25)
        break
      case 'shut': if (s.on) { if (!this.as('shutshell:shut')) g.high = .7; const t = m.since('ping', now); if (t < .25) g.roll = sin(now * 46) * .08 * (1 - t * 4) + .0001 } else if (m.since('open', now) < .25) g.high = 1 + .16 * hump(m.since('open', now) * 4); break
      case 'thief': if (m.since('steal', now) < .5) g.pitch = -.18 * hump(m.since('steal', now) * 2); break
      case 'dodge': {
        const t = trick.by === 'shot' ? m.since('sway', now) : m.since('gulp', now)
        if (trick.by === 'shot') { if (t < .45) { g.roll = side * .85 * hump(t / .45); g.aside = side * .5 * hump(t / .45) } else if (s.t > 0) { g.roll = sin(now * 9 + en.id) * .24; g.aside = sin(now * 5 + en.id) * .12 } } else { if (s.t > 0) this.as('spelltoad:full'); if (t < .4) { g.size = 1 + .24 * hump(t / .4); g.tone = PURPLE; g.much = .5 * (1 - t / .4) } else if (s.t > 0) g.high = 1 + .05 * sin(now * 7) } break
      }
      case 'shed':
        if (en.kind === 'platebearer') { const n = min(3, s.n); if (n > 0) { let k: number = n; while (k > 0 && !this.as(PLATES[k])) k-- } if (m.since('shed', now) < .3) g.high = 1 - .12 * hump(m.since('shed', now) / .3) }
        else if (en.kind === 'twinhead') { if (s.n > 0) this.as('twinhead:one'); if (m.since('shed', now) < .5) g.roll = side * .35 * hump(m.since('shed', now) * 2) } else if (m.since('shed', now) < .5) g.roll = side * .16 * hump(m.since('shed', now) * 2)
        break
      case 'brood': if (m.since('lay', now) < .4) g.high = 1 - .14 * hump(m.since('lay', now) / .4); break
      case 'hatch': this.hatching(en.id, s.t, trick.t); break
      case 'twin': {
        if (s.b === 1) this.as('bladetwin:other'); if (s.on) { const t = min(1, m.since('fall', now) / .3, s.t / .4), lies = max(0, t); g.roll = side * 1.5 * lies + .0001; g.y = -.3 * size * lies; g.tone = DEAD; g.much = .5 * lies; g.clip = 'idle'; g.rate = .1; g.plight = LYING } else if (m.since('rise', now) < .5) { g.tone = GILT; g.much = .8 * (1 - m.since('rise', now) * 2) }
        break
      }
      case 'melt': g.high = .56 + .44 * en.hp / en.maxHp; break
      case 'ram': if (m.since('ram', now) < .3) g.pitch = .1 * hump(m.since('ram', now) / .3); else if ((en.blockUnit >= 0 || en.blockBarrier >= 0) && s.t < .7) g.pitch = -.07 * (1 - max(0, s.t) / .7); break
      case 'mourn': if (trick.might) { g.tone = RED; g.much = min(.5, s.n * .06); g.size = 1 + s.n * .016 } else if (trick.grow) g.size = 1 + s.b * .4; else if (m.since('feed', now) < .5) g.size = 1 + .14 * hump(m.since('feed', now) * 2); break
      case 'rewind': { const t = m.since('rewind', now); if (t < .8) { g.tone = GILT; g.much = .8 * (1 - t / .8); g.turn = -(1 - t / .8) * 6.3 } break }
      case 'barge': if (!s.on) { this.as('airbarge:empty'); g.pitch = -.07; g.y = .35 * clamp(m.since('drop', now) * 1.5) } break
      case 'swoop': if (!en.def.flying) { const t = m.since('stoop', now); if (en.y > .25 && t < 1) { g.y = en.y; g.pitch = .8 } else this.as('swooper:stand') } else if (m.since('takeoff', now) < .35) g.pitch = -.45; break
      case 'glow': if (m.since('glow', now) < .5) { g.size = 1 + .16 * hump(m.since('glow', now) * 2); g.tone = PALE; g.much = .7 * (1 - m.since('glow', now) * 2) } break
      case 'skate': if (en.slowT > 0 && en.slowF < .95) { g.pitch = .2; g.tone = FROSTY; g.much = .3 } g.roll = 0; break
      case 'phase': { const gilt = s.t < .8 && sin(now * 26) > .2 ? !s.on : s.on; g.tone = gilt ? GILT : PURPLE; g.much = .26 + .05 * sin(now * 3); break }
      case 'devour': { const wind = s.wind > 0 ? 1 - s.wind / .45 : 0, t = m.since('eat', now); g.size = 1 + s.b * .5 + (t < .45 ? .1 * hump(t / .45) : 0); if (wind > 0) { g.pitch = -.2 * hump(wind); g.high = 1 + .12 * hump(wind) } else if (t < .45) g.high = 1 - .1 * hump(t / .45); break }
      case 'hook': if (s.wind > 0) g.turn = -.75 * hump(min(.5, (1 - s.wind / .4) * .5)); else if (m.since('hook', now) < .3) g.turn = .85 * (1 - m.since('hook', now) / .3); break
      case 'wreck': if (s.wind > 0) { g.pitch = .15; g.turn = sin(now * 18) * .16 } break
      case 'cocoon': if (s.on) { if (!this.as('silkworm:cocoon')) { g.high = 1.25; g.tone = ink(HUE.silk).p; g.much = .85 } this.hatching(en.id, s.t, trick.t); const t = m.since('spin', now); if (t < .4) g.size = (g.size ?? 1) * (.55 + .45 * t / .4) } break
      case 'stilts': if (!s.on) { const t = m.since('topple', now), k = clamp(t / .36); if (!this.as('stiltman:short')) g.sink = .42; if (k < 1) { g.y = 1.255 * size * (1 - k * k); g.roll = side * .7 * hump(k) } else if (t < .6) g.high = 1 - .2 * hump((t - .36) / .24) } break
      case 'loot': { const t = m.since('coins', now); if (t < .3) { g.high = 1 + .22 * hump(t / .3); g.y = .25 * hump(t / .3) } break }
      case 'lives': { const t = m.since('up', now); if (t < .5) { g.y = hump(t * 2) * .95; g.turn = t * 12.57; g.tone = PALE; g.much = .7 * (1 - t * 2) } break }
      case 'phoenix': if (s.on) { const t = m.since('ash', now), h = max(0, m.high * (1 - (t / .34) ** 2)); if (!this.as('emberchick:egg')) { g.high = .7; g.tone = FLAME; g.much = .5 } if (t < .34) g.y = h; this.hatching(en.id, s.t, trick.t) } else { m.high = f.y; const t = m.since('reborn', now); if (t < .6) { g.tone = HOT; g.much = 1 - t / .6; g.pitch = -.5 * (1 - t / .6) } } break
      case 'flock': if (s.on) { g.size = 1.45; g.tone = GILT; g.much = .42 } else if (s.t > 0) { g.roll = sin(now * 8 + en.id * 2.1) * .7; g.y = sin(now * 5 + en.id) * .25 } break
      case 'swap': { const t = m.since('swap', now); if (t < .5) { g.turn = (1 - t * 2) * 12; g.high = .4 + 1.2 * t } break }
      case 'split': { const t = m.since('split', now); g.size = (1 - s.b * .06) * (t < .35 ? 1 + .16 * hump(t / .35) : 1); break }
      case 'anvil': { const t = m.since('crack', now); if (t < .45) { g.tone = HOT; g.much = .9 * (1 - t / .45) } else if (s.a > .01) { g.tone = METAL; g.much = s.a / trick.most * .85 } if (m.since('clang', now) < .12) g.high = .97; break }
      case 'wheel': if (s.on) { m.rolled += f.speed * dt; if (!this.as('shieldroller:wheel')) { g.pitch = m.rolled / (.52 * size) % 6.2832; g.high = .75 } else { const { rig } = w.crowd.form(w.roster.foe('shieldroller:wheel')).model; if (!rig.clips.walk) g.pitch = m.rolled / (rig.middle * size) % 6.2832 } } else if (m.since('halt', now) < .3) g.high = 1 - .16 * hump(m.since('halt', now) / .3); break
      case 'gust': m.k = toward(m.k, s.on ? 1 : .15, dt * 1.7); g.pitch = .05 * m.k + .012 * sin(now * 9) * m.k; break
      case 'climb': {
        if (en.id % trick.of) break; let up = 0; for (const u of w.engine.units) if (!u.dead) { const d = hypot(u.x - en.x, u.z - en.z); if (d < .9) up = max(up, (1 - d / .9) * 1.85) }
        for (const b of w.engine.barriers) { const at = b.kind === 'spikes' ? null : b.block[en.path]; if (at != null) up = max(up, min(1, 1.5 - Math.abs(at - en.dist)) * 2.1) }
        const was = m.k; m.k += (up - m.k) * min(1, dt * 11); if (m.k < .01) m.k = 0; g.y = m.k; if (dt > 0) g.pitch = clamp((was - m.k) / dt * .22, -1, 1); break
      }
      case 'nullify': if (m.since('null', now) < .4) g.pitch = .35 * hump(m.since('null', now) / .4); break
      case 'sweep': if (m.since('sweep', now) < .42) { const k = m.since('sweep', now) / .42; g.turn = -6.283 * k * k * (3 - 2 * k) } break
      case 'echo': if (s.a > 0) { g.tone = HOT; g.much = .24 + .2 * sin(now * 9); g.aside = sin(now * 31) * .03 } break
      case 'star': if (s.on) { g.tone = GILT; g.much = .3 } break
      case 'sham': if (en.kind === 'mirage') { g.tone = PURPLE; g.much = .55 + .15 * sin(now * 6 + en.id) } else { g.roll = sin(now * 5 + en.id) * .06 + (s.t < .4 ? (1 - s.t / .4) * side * 1.2 : 0) } break
      default: break
    }
    if (en.ghost) { g.y = (g.y ?? 0) + .16 + .09 * sin(now * 3 + en.id) } if (g.pitch) g.roll = 0; else g.pitch = undefined; return g
  }

  // ---- what goes on around him ------------------------------------------------------------------------------------------
  /** How far something reaches. Those who walk close together share one circle. */
  private reach(kind: string, f: Foe, r: number, rgb: RGB, a = .36) {
    const { x, z } = f; for (let k = 0; k < this.many; k++) { const o = this.knots[k]; if (o.kind === kind && hypot(o.x - x, o.z - z) < r * .7) return false }
    let o = this.knots[this.many]; if (!o) this.knots.push(o = { kind, x, z }); o.kind = kind; o.x = x; o.z = z; this.many++; this.kit.w.fx.marks.put(REACH, x, z, r, rgb, a, {}); return true
  }
  /** So many of something are left: strokes round his feet that can be counted from above. */
  private tally(f: Foe, n: number, r: number, rgb: RGB, a = .8) { if (n > 0) this.kit.w.fx.marks.put(RING, f.x, f.z, r, rgb, a, { own: n, own2: .35 }) }
  /** The time that is left closes round him. */
  private closing(f: Foe, left: number, whole: number, r: number, rgb: RGB) { const k = clamp(left / whole); this.kit.w.fx.marks.put(RING, f.x, f.z, .5 + r * k, rgb, .85, { own: 9, own2: .8 }) }
  frame() {
    this.many = 0; const { w } = this.kit; for (const f of w.foes.all.values()) {
      const { e } = f; if (e.dead || !e.trick && !e.plate && !e.ghost) continue
      if (e.trick?.links.length && f.seen) this.chains(f); if (!w.near(f.x, f.y, f.z, 4)) continue
      if (e.plate > 0) this.plated(f); if (e.ghost && w.often(4)) w.fx.add(WISP, f.x + some(.5), f.y + f.tall * random(), f.z + some(.5), 0, .6, 0, .9, .1, .2, 0, .5, HUE.spirit, .5)
      if (e.trick && e.def.trick) this.wear(f, this.kit.look(e.id))
    }
    this.slime()
  }
  private wear(f: Foe, m: Look) {
    const { kit, p, q } = this, { w } = kit, { fx, now } = w, { marks, motes, strands, domes } = fx, { e, x, y, z, tall, wide, actor: a } = f, s = e.trick!, trick = e.def.trick!, yaw = a.yaw, dx = cos(yaw), dz = sin(yaw), size = a.n[3], near = w.eye.distance < 32
    const moved = hypot(x - m.x, z - m.z); m.x = x; m.z = z; if (moved < 1) m.far += moved
    switch (trick.kind) {
      case 'powder':
        if (!s.on) { breathe(w, a, { size: .45, much: 1.4 }); break }
        marks.put(WARN, x, z, trick.r, C.crimson, .85, { share: 1 - clamp(s.t / trick.fuse) }); a.point(w.crowd, 'spark', p); if (w.often(46)) motes.add(SPARK, p[0], p[1], p[2], some(3), 2.2 + random(), some(3), .3, .05, .02, 6, .3, ink(0xffcf70).p, 1.7, 3); motes.add(GLOW, p[0], p[1], p[2], 0, 0, 0, .04, .45 + .12 * sin(now * 50), .4, 0, 0, FLAME, 1); break
      case 'pack': {
        // The more of them there are, the more each of them dares.
        const bold = min(1, (s.n - 1) / 5); if (bold <= 0) { m.k = 0; break } if (s.n > m.k + 1 && kit.often('howl', .5)) marks.keep(now, .6, RIPPLE, x, z, 1.7, C.crimson, .8); m.k = s.n
        if (!e.moving) break; if (w.often(5 + 8 * bold)) fx.add(DUST, x - dx * .5 + some(.4), .12, z - dz * .5 + some(.4), -dx, .5, -dz, .65, .15, .5, 0, 1.2, HUE.dust, .55); for (const k of NEAR) strands.span(x - dz * k, y + tall * .6, z + dx * k, x - dx * (.7 + bold) - dz * k, y + tall * .52, z - dz * (.7 + bold) + dx * k, .07, C.crimson, .35 + .75 * bold, LIGHTLINE, 0, k + .5); break
      }
      case 'roll': {
        const fast = s.a > .3 && e.moving, snow = !!trick.grow
        if (snow) { const ball = kit.model('snowroll:ball'), k = 1 + s.b * .95, r = .5 * k * size; m.rolled += moved < 1 ? moved : 0; kit.at(f, .42, 0, 0, p); p[0] += dx * r; p[2] += dz * r; if (ball) kit.ball(ball, p[0], 0, p[2], yaw, m.rolled / r, { size: r / this.half('snowroll:ball'), side: 1 }); else w.piece(ARMS.boulder, p[0], r, p[2], { yaw, pitch: -m.rolled / r, size: r / .3, tint: 0xf0f6fa, much: .95 }); marks.shade(p[0], p[2], r, .34)
          if (m.far > .55 && e.moving) { m.far = 0; marks.keep(now, 4, FROST, x + dx * r, z + dz * r, r * 1.1, C.snowy, .42, { turn: yaw, long: 1.3 }) } if (fast && w.often(12)) motes.add(FLAKE, p[0] + some(r), .2, p[2] + some(r), some(1.4), 1.2, some(1.4), .8, .09, .07, 3, .5, FROSTY, 1); break }
        if (m.body && e.moving) { if (w.often(8 + 15 * s.a)) fx.add(DUST, x - dx * .5 + some(.7), .15, z - dz * .5 + some(.7), -dx * 1.2, .9, -dz * 1.2, .7, .22, .75, 0, 1.2, 0xb4a488, .6); if (w.often(6 * s.a)) fx.add(CHIP, x - dx * .4 + some(.5), .2, z - dz * .4 + some(.5), -dx * 1.6 + some(1), 2.4, -dz * 1.6 + some(1), .7, .08, .07, 9, .3, 0x8a7c68, 1); if (fast) for (const k of WIDE) strands.span(x - dz * k, .3, z + dx * k, x - dx * (1 + s.a) - dz * k * 1.5, .35, z - dz * (1 + s.a) + dx * k * 1.5, .06, C.trail, .7 * s.a, LIGHTLINE, 0, k + .5) } break
      }
      case 'spur':
        if (s.t <= 0) break; if (trick.by === 'magic') { a.point(w.crowd, 'glow', p); if (w.often(16)) strands.bolt(p[0] - dz * .4, p[1], p[2] + dx * .4, p[0] + dz * .4, p[1] + some(.2), p[2] - dx * .4, .05, C.volt, 1.3, now, random(), 1.5, 0); if (w.often(12)) motes.add(CRACKLE, x + some(wide), y + tall * random(), z + some(wide), 0, 0, 0, .1, .22, .3, 0, 0, GILT, 1.2) }
        if (w.often(20)) motes.add(EMBER, x - dx * .4 + some(.3), y + .1 + random() * tall * .4, z - dz * .4 + some(.3), -dx * 2, .4, -dz * 2, .5, .09, .03, 0, .6, trick.by === 'magic' ? GILT : HOT, 1.2); for (const k of SIDES) strands.span(x - dz * k, y + tall * .5, z + dx * k, x - dx * 1.5 - dz * k, y + tall * .45, z - dz * 1.5 + dx * k, .05, C.brass, .8 * min(1, s.t * 3), LIGHTLINE, 0, k + .5); break
      case 'leap': if (e.def.flying) { if (s.air > 0) for (let k = 1; k < 4; k++) motes.add(GLOW, x - dx * k * .35, y + .3, z - dz * k * .35, 0, 0, 0, .05, .3 - k * .06, .2, 0, 0, ink(HUE.aqua).p, .5) } else if (s.air > 0 && w.often(14)) motes.add(DROP, x + some(.4), y, z + some(.4), 0, -.5, 0, .4, .05, .04, 8, 0, ink(0xa89a78).p, .9); break
      case 'fog': {
        breathe(w, a, { tone: 0xf4e2a4, size: 1.1, much: 1.5 }); if (e.stunT > 0) break; const { r } = trick; if (!this.reach(e.kind, f, r, C.mist, .4)) break
        // A bank of mist that goes where he goes.
        domes.ball(BUBBLE_, x, 0, z, r, C.mist, .13, { high: .42, own: e.id * .3 % 1 }); marks.put(POOL, x, z, r * 1.1, C.mist, .2); if (w.often(11)) { const b = random() * 6.28, d = Math.sqrt(random()) * r * .92; motes.add(DUST, x + cos(b) * d, .35 + random() * .7, z + sin(b) * d, sin(now + e.id) * .3 + dx * .3, .08, dz * .3, 2.4, .7, 1.7, 0, .2, ink(0xe2e8f0).p, .3) } break
      }
      case 'thief': {
        // What he has taken looks out of the sack.
        if (s.n <= 0) break; kit.at(f, -.24, .8, .02, p); if (a.form.points.glow) a.point(w.crowd, 'glow', p); if (near) for (let k = 0; k < min(3, s.n) * 2; k++) w.piece(ARMS.coin, p[0] + sin(k * 2.4) * .13 * size, p[1] + .05 * size * (k % 3) + .02 * sin(now * 13 + k), p[2] + cos(k * 2.4) * .13 * size, { yaw: k * 1.9, pitch: .7 + k * .5, size: .9 }); motes.add(GLOW, p[0], p[1], p[2], 0, 0, 0, .04, .3 + s.n * .06, .3, 0, 0, GILT, .4)
        if (w.often(1.4 * s.n)) fx.star(p[0] + some(.3), p[1] + some(.25), p[2] + some(.3), .3, 0xfff0c0, .18); if (e.moving && w.often(.45 * s.n)) w.debris.toss(ARMS.coin, p[0], p[1], p[2], -dx + some(1), 1.6, -dz + some(1), { size: .9, life: 1.6, bounce: .5 }); break
      }
      case 'decoy': if (e.veiled && e.moving && w.often(10)) motes.add(SPLINT, x - dx * .3 + some(.3), .3 + random() * .6, z - dz * .3 + some(.3), some(.6), .6, some(.6), .8, .11, .09, 3, .6, ink(HUE.straw).p, 1); break
      case 'front': if (e.stunT <= 0) marks.put(SWEEP, x + dx * .1, z + dz * .1, 1.15 * size / LOOK, C.steel, .34, { own: yaw, own2: Math.acos(trick.cone) }); break
      case 'dodge': if (s.t <= 0) break; if (trick.by === 'shot') { if (w.often(3)) fx.add(BUBBLE, x + some(.3), y + tall, z + some(.3), some(.3), .6, some(.3), .9, .06, .1, 0, .5, 0xf0dcb8, .85); if (w.often(1.6)) fx.star(x + some(.6), y + tall + .1, z + some(.6), .24, 0xf0dcb0, .3) } else { motes.add(GLOW, x, y + tall * .4, z, 0, 0, 0, .04, .75 + .08 * sin(now * 7), .7, 0, 0, PURPLE, .5); if (w.often(4)) fx.add(RUNE, x + dx * .3, y + tall * .8, z + dz * .3, some(.5), .7, some(.5), .8, .1, .14, 0, .4, HUE.violet, .9); this.closing(f, s.t, trick.cd, .5, C.violet) } break
      case 'shed': {
        if (e.kind !== 'chariot') break; const horse = kit.model('chariot:horse'), left = trick.at.length - s.n; if (!horse) break; m.rolled += moved < 1 ? moved : 0; let k = 0
        for (const [ahead, aside] of TEAM[clamp(left, 0, 3)]) { kit.at(f, ahead, 0, aside, p); const gait = horse.rig.clips.run ? 'run' : 'walk', stride = max(.3, gait === 'run' ? horse.rig.runs : horse.rig.stride) * size; w.piece(horse, p[0], y, p[2], { yaw, size, side: 1, rank: e.grade, seed: (e.id * .37 + k * .4) % 1, clip: f.speed > .15 ? gait : 'idle', when: f.speed > .15 ? m.rolled / stride + k * .31 : now * .4 + k * .3, ice: f.held.ice ?? 0, burn: f.held.burn ?? 0, venom: f.held.venom ?? 0, stone: f.held.stone ?? 0, flash: min(.5, e.flash * 5) }); marks.shade(p[0], p[2], .5, .3)
          // The traces: two straps from the collar to the cart.
          kit.at(f, .35, .5, aside * .5, q); if (near) strands.span(p[0] - dx * .1, y + .78 * size, p[2] - dz * .1, q[0], q[1], q[2], .03, C.leather, 1, ROPE, .08, .2); k++; if (e.moving && w.often(2.5)) fx.add(DUST, p[0] + some(.4), .1, p[2] + some(.4), -dx * .6, .45, -dz * .6, .7, .14, .5, 0, 1, HUE.dust, .5) } break
      }
      case 'hatch': this.closing(f, s.t, trick.t, .45, C.slime); if (s.t < 1 && w.often(6)) fx.add(CHIP, x + some(.3), .4, z + some(.3), some(.8), 1.4, some(.8), .5, .06, .05, 8, 0, 0xece4c8, 1); break
      case 'twin': {
        const mate = s.b === 1 ? w.foes.get(s.by) : undefined; if (s.on) { this.closing(f, s.t, trick.t, 1, C.crimson); if (w.often(5)) fx.add(WISP, x + some(.5), .3, z + some(.5), 0, .9, 0, .9, .1, .2, 0, .4, HUE.crimson, .6) }
        // A red thread holds the pair together, whatever happens to one of them.
        if (mate && !mate.e.dead && hypot(mate.x - x, mate.z - z) < 10) { const hot = s.on || mate.e.trick?.on; strands.span(x, y + (s.on ? .25 : tall * .45), z, mate.x, mate.y + (mate.e.trick?.on ? .25 : mate.tall * .45), mate.z, .028, C.thread, 1, ROPE, .22, e.id * .1 % 1); if (hot) strands.span(x, y + (s.on ? .25 : tall * .45), z, mate.x, mate.y + (mate.e.trick?.on ? .25 : mate.tall * .45), mate.z, .1, C.crimson, .45 + .35 * sin(now * 8), TETHER, .22, now) } break
      }
      case 'umbrella': if (e.stunT <= 0) this.reach(e.kind, f, trick.r, C.steel, .36); break
      case 'melt': {
        breathe(w, a, { size: .8, much: 1.3 }); if (!a.form.points.flame && w.often(14)) motes.add(EMBER, x + some(.1), y + tall, z + some(.1), 0, 1.1, 0, .4, .16, .05, -.3, .4, FLAME, 1.2)
        if (m.far > .75) { m.far = 0; marks.keep(now, 4, SPLAT, x + some(.2), z + some(.2), .2 + random() * .12, C.wax, .75, { turn: random() * 6 }) } if (w.often(3)) motes.add(DROP, x + some(.4), y + tall * .5, z + some(.4), 0, 0, 0, .6, .055, .045, 6, 0, ink(0xe8dcb8).p, 1); break
      }
      case 'ram': {
        const ram = kit.model('ramcrew:ram'); if (!ram) break; const held = e.blockUnit >= 0 || e.blockBarrier >= 0, t = m.since('ram', now), slide = t < .3 ? .34 * hump(t / .3) : held && s.t < .7 ? -.32 * (1 - max(0, s.t) / .7) : e.blockBarrier >= 0 && e.attackAnim < .3 ? .34 * hump(e.attackAnim / .3) : .03 * sin(m.far * 4); const { box } = w.crowd.form(ram), low = box[2] > .2 ? 0 : .62; kit.at(f, slide, low, 0, p); w.piece(ram, p[0], p[1], p[2], { yaw, size, side: 1, rank: e.grade, seed: a.n[29], roll: slide * .05, burn: f.held.burn ?? 0, ice: f.held.ice ?? 0, venom: f.held.venom ?? 0, stone: f.held.stone ?? 0, flash: min(.5, e.flash * 5) }); break
      }
      case 'mourn': {
        if (trick.might && s.n) { this.tally(f, s.n, .85 + .1 * size, C.crimson, .85); a.point(w.crowd, 'tip', p); if (w.often(3 + s.n * 2)) motes.add(EMBER, p[0], p[1], p[2], some(.2), .7, some(.2), .6, .06 + s.n * .008, .03, -.2, .4, RED, 1.3); if (s.n > 3 && w.often(s.n)) motes.add(EMBER, x + some(wide), y + .1, z + some(wide), 0, 1.1, 0, .8, .08, .03, -.1, .3, RED, 1) }
        // Bones that go round him, one for everybody he has picked up.
        else if (trick.grow && s.n) { this.tally(f, s.n, .95 * size / LOOK * (a.n[3] / size) + .1, C.bone, .6); if (near) for (let k = 0; k < min(8, s.n); k++) { const b = now * .9 + k * 6.283 / min(8, s.n); motes.add(BONE, x + cos(b) * wide * .95, y + tall * .52 + .05 * sin(now * 3 + k), z + sin(b) * wide * .95, 0, 0, 0, .035, .17, .17, 0, 0, ink(HUE.bone).p, 1) } } break
      }
      case 'rewind': if (!s.on && w.often(4)) motes.add(EMBER, x - dx * .2 + some(.2), y + tall * .7, z - dz * .2 + some(.2), 0, -.3, 0, .8, .045, .03, 1.2, .3, GILT, .9); break
      case 'flag': if (s.on) this.banner(f, trick.r); break
      case 'slime': this.slimy = now + trick.life + 1; if (w.often(2.5)) fx.add(BUBBLE, x - dx * .6 + some(.6), .08, z - dz * .6 + some(.6), 0, .2, 0, .9, .05, .11, 0, .3, 0xdcd0a0, .7); break
      case 'raise': {
        // As many lights as he can still call back.
        this.reach(e.kind, f, trick.r, C.spirit, .36); const left = trick.most - s.n; a.point(w.crowd, 'tip', p); if (!a.form.points.tip) p[1] = y + tall; for (let k = 0; k < min(8, left); k++) { const b = now * 1.1 + k * 6.283 / trick.most, r = .55 + .06 * sin(now * 2 + k); motes.add(GLOW, x + cos(b) * r, p[1] - .15 + .08 * sin(now * 3 + k * 1.7), z + sin(b) * r, 0, 0, 0, .04, .17, .16, 0, 0, PALE, .95) } if (w.often(3)) fx.soul(x + some(1.4), .1, z + some(1.4), HUE.spirit, .2); break
      }
      case 'barge': breathe(w, a, { size: .9 }); if (w.often(s.on ? 2.4 : 1)) { kit.at(f, -.66, .3, 0, p); if (a.form.points.smoke) a.point(w.crowd, 'smoke', p); fx.add(SMOKE, p[0], p[1], p[2], -dx * .4, .45, -dz * .4, 1.3, .1, .45, -.05, .5, 0x8a837a, .45) } break
      case 'queen': for (let k = 0; k < 3; k++) { const b = now * (3.4 + k * .7) + k * 2.1; motes.add(SPARK, x + cos(b) * wide * (1 + .2 * k), y + tall * .5 + sin(b * 1.7) * .3, z + sin(b) * wide * (1 + .2 * k), 0, 0, 0, .05, .055, .05, 0, 0, GILT, 1.1) } break
      case 'swoop': if (!e.def.flying && w.often(1.2)) fx.feathers(x, y + tall * .6, z, 0xa89070, 1, .7); break
      case 'glow': this.reach(e.kind, f, trick.r, C.aqua, .32); marks.put(POOL, x, z, 1.5, C.aqua, .3 + .08 * sin(now * 2.4 + e.id)); if (w.often(5)) motes.add(EMBER, x + some(.6), y - .1, z + some(.6), some(.1), -.5, some(.1), 1.1, .07, .03, 0, .2, ink(HUE.aqua).p, 1.1); break
      case 'skate': {
        const quick = e.slowT > 0 && e.slowF < .95; if (e.moving && m.far > (quick ? .4 : .7)) { m.far = 0; marks.keep(now, quick ? 2.4 : 1.1, FROST, x, z, quick ? .6 : .32, C.icy, quick ? .55 : .3, { turn: yaw, long: 2 }) } if (quick) { if (w.often(16)) motes.add(FLAKE, x - dx * .3 + some(.3), .12, z - dz * .3 + some(.3), -dx * 1.4 + some(.6), .9, -dz * 1.4 + some(.6), .7, .08, .05, 2, .6, FROSTY, 1); for (const k of BLADES) strands.span(x - dz * k, .07, z + dx * k, x - dx * 1.7 - dz * k, .05, z - dz * 1.7 + dx * k, .06, C.ice, .8, LIGHTLINE, 0, k + .4) } break
      }
      case 'hush': {
        // Words go up in smoke near it.
        if (e.stunT > 0) break; if (this.reach(e.kind, f, trick.r, C.violet, .34)) { if (kit.often('hush' + e.id, 1.6)) marks.keep(now, 1.6, RIPPLE, x, z, trick.r, C.violet, .5); domes.ball(HUSH, x, y + tall * .5, z, tall * .72 + .05 * sin(now * 2), C.violet, .16, { own: e.id * .3 % 1 }) } if (w.often(3)) { const b = random() * 6.28, r = 1 + random() * 2; fx.add(RUNE, x + cos(b) * r, .4 + random(), z + sin(b) * r, -cos(b) * .7, .3, -sin(b) * .7, 1.2, .17, .05, 0, .2, HUE.violet, .8) } break
      }
      case 'stitch': case 'stare': this.bound(f, s.by, trick.kind === 'stare'); break
      case 'phase': {
        const disc = kit.model('twofold:disc'), gilt = s.t < .8 && sin(now * 26) > .2 ? !s.on : s.on, tone = gilt ? HUE.gold : HUE.violet; kit.at(f, -.42, .95, 0, p); if (disc) kit.put(disc, p[0], p[1], p[2], { yaw, roll: now * (s.on ? 2 : -2), size: size * 1.15, tint: tone, much: .5 }); marks.put(CIRCLE, x, z, .85, gilt ? C.gold : C.violet, .5, { own: 2, own2: s.on ? .8 : -.8 }); if (w.often(3)) motes.add(EMBER, x + some(.8), y + .1, z + some(.8), 0, .8, 0, 1, .08, .03, 0, .3, gilt ? GILT : PURPLE, 1.1); break
      }
      case 'devour': if (s.wind > 0) break; if (w.often(.7)) fx.add(DROP, x + dx * wide * .4, y + tall * .62, z + dz * wide * .4, 0, 0, 0, .7, .05, .05, 6, 0, 0xd8d0c0, .8); break
      case 'hook': if (s.wind > 0) { const b = now * 15; a.point(w.crowd, 'tip', p); for (let k = 0; k < 6; k++) { const c = b - k * .5, d = b - (k + 1) * .5; strands.span(x + cos(c) * 1, y + tall + .1, z + sin(c) * 1, x + cos(d) * 1, y + tall + .1, z + sin(d) * 1, .04, C.iron, 1, CHAIN, 0, k * .1) } } break
      case 'magnet': {
        if (e.stunT > 0) break; if (this.reach(e.kind, f, trick.r, C.copper, .34) && kit.often('pull' + e.id, 1.1)) marks.keep(now, .9, RIPPLE, x, z, trick.r * .9, C.copper, .4); a.point(w.crowd, 'glow', p); if (!a.form.points.glow) p[1] = y + tall * .9
        // Filings hang in the air along lines nobody else can see.
        if (near) for (let k = 0; k < 6; k++) { const b = now * .7 + k * 1.047, r = .75 + .2 * sin(now * 1.7 + k * 2); motes.add(CHIP, p[0] + cos(b) * r, p[1] + sin(b * 2 + k) * .28, p[2] + sin(b) * r, 0, 0, 0, .035, .06, .06, 0, 0, ink(0x4c4a54).p, 1) } if (w.often(3)) motes.add(CRACKLE, p[0] + some(.5), p[1] + some(.3), p[2] + some(.5), 0, 0, 0, .1, .2, .28, 0, 0, ink(random() < .5 ? 0xd08470 : 0x90a8c8).p, 1.1); break
      }
      case 'scape': this.reach(e.kind, f, trick.r, C.straw, .22); if (w.often(2)) fx.add(EMBER, x + some(.5), y + tall, z + some(.5), 0, .5, 0, 1, .06, .03, 0, .3, 0xf0dca4, .9); break
      case 'cocoon': if (s.on) { this.closing(f, s.t, trick.t, 1.1, C.silk); if (near) for (let k = 0; k < 6; k++) { const b = k * 1.047 + e.id; strands.span(x + cos(b) * wide * .3, y + tall * (.45 + .25 * (k % 2)), z + sin(b) * wide * .3, x + cos(b) * (wide * .5 + .75), .03, z + sin(b) * (wide * .5 + .75), .022, C.web, 1, WEB, .05, k * .17) } if (s.t < 1.2) motes.add(GLOW, x, y + tall * .5, z, 0, 0, 0, .04, .9 * (1 - s.t / 1.2) + .1, .5, 0, 0, ink(0xf6e4b8).p, .7) } break
      case 'guard': this.reach(e.kind, f, trick.r, C.guard, .34); break
      case 'loot': if (w.often(4)) fx.star(x + some(.8), y + tall * random(), z + some(.8), .3, 0xfff0c0, .18); break
      case 'lives': { const left = trick.count - s.n; for (let k = 0; k < left; k++) { const b = now * 1.6 + k * 6.283 / trick.count; motes.add(WISP, x + cos(b) * .42, y + tall + .1 + .05 * sin(now * 4 + k), z + sin(b) * .42, 0, 0, 0, .04, .2, .2, 0, 0, PALE, .8) } break }
      case 'bell': {
        // The bell hangs round him and rings when it is struck. One stroke on the ground for every hit it can still take.
        if (s.n <= 0) break; const bell = kit.model('bellmonk:bell'), t = m.since('bell', now), ding = t < .3 ? 1 - t / .3 : 0; if (bell) w.piece(bell, x, y + .02, z, { yaw, size, side: 1, roll: sin(now * 44) * .05 * ding, flash: ding * .4, gone: .06 + .22 * (1 - s.n / trick.hits), way: 3 }); else domes.ball(BUBBLE_, x, 0, z, .8 * size, C.bronze, .3 + ding * .3, { high: 1.5 }); this.tally(f, s.n, .92 * size, C.gold, .85); break
      }
      case 'wreck': if (s.wind > 0) { const t = w.engine.towers.find(o => o?.id === s.by); if (t) { a.point(w.crowd, 'tip', p); strands.span(p[0], p[1], p[2], t.x + (x - t.x) * .3, 1.1, t.z + (z - t.z) * .3, .05, C.amber, .6 + .4 * sin(now * 30), LIGHTLINE, 0, .3); marks.put(GEAR, x, z, .8, C.brass, .5, { own2: -3 }) } } break
      case 'phoenix': if (s.on) { this.closing(f, s.t, trick.t, 1, C.amber); marks.put(POOL, x, z, 1.4, C.amber, .4 + .1 * sin(now * 9)); if (w.often(12)) motes.add(EMBER, x + some(.6), .1, z + some(.6), some(.2), 1.3, some(.2), .7, .12, .03, -.3, .4, FLAME, 1.2); if (w.often(4)) fx.ashes(x + some(.5), .2, z + some(.5), 1); breathe(w, a, { size: .7 }) } else { breathe(w, a, { size: .7, much: 1 }); if (w.often(5)) motes.add(EMBER, x - dx * .3, y + .2, z - dz * .3, -dx * .5 + some(.2), .1, -dz * .5 + some(.2), .8, .09, .03, .2, .4, FLAME, 1.1) } break
      case 'flock': if (s.on) { motes.add(CROWN, x, y + tall + .22 + .03 * sin(now * 4), z, 0, 0, 0, .04, .2, .2, 0, 0, GILT, 1); if (w.often(9)) motes.add(EMBER, x - dx * .3, y + .1, z - dz * .3, -dx * .7, 0, -dz * .7, .6, .08, .02, 0, .3, GILT, 1) } break
      case 'split': if (s.n > 0) { for (let k = 0; k < s.n; k++) motes.add(GLOW, x + dz * (k - .5) * .35, y + .15, z - dx * (k - .5) * .35, 0, 0, 0, .04, .22 + .05 * sin(now * 9 + k), .2, 0, 0, ink(HUE.storm).p, .9); if (w.often(2 * s.n)) motes.add(CRACKLE, x + some(.8), y + .2, z + some(.8), 0, 0, 0, .1, .3, .4, 0, 0, ink(HUE.storm).p, 1.2) } break
      case 'anvil': if (s.a > .02) { this.tally(f, max(1, Math.round(s.a / trick.most * 10)), .95 * size, C.steel, .75); if (s.a > trick.most * .6 && w.often(2)) fx.star(x + some(wide), y + tall * random(), z + some(wide), .4, 0xe4ecf4, .18) } break
      case 'plague': {
        // What he swings gets into everybody's lungs: the men in his cloud cough.
        const { r } = trick; if (this.reach(e.kind, f, r, C.miasma, .42)) { marks.put(VENOM, x, z, r * .95, C.miasma, .42, { turn: e.id }); if (w.often(16)) { const b = random() * 6.28, d = Math.sqrt(random()) * r * .85; motes.add(SMOKE, x + cos(b) * d, .2, z + sin(b) * d, some(.2), .4, some(.2), 1.8, .35, 1.15, -.05, .4, ink(0xa8924e).p, .46) } }
        a.point(w.crowd, 'glow', p); if (w.often(7)) motes.add(SMOKE, p[0], p[1], p[2], some(.2), .3, some(.2), 1, .1, .4, -.1, .4, ink(0xc0a860).p, .5)
        for (const u of w.allies.all.values()) { if (u.u.hp <= 0 || hypot(u.x - x, u.z - z) > r) continue; if (w.often(2.5)) motes.add(SMOKE, u.x + some(.2), u.y + u.tall * .85, u.z + some(.2), some(.3), .4, some(.3), .7, .08, .34, 0, .5, ink(0xb8a058).p, .7); if (w.often(1.2)) u.actor.jolt(some(1), some(1), .22) } break
      }
      case 'wheel': if (s.on && e.moving) { if (w.often(11)) fx.add(DUST, x - dx * .5, .12, z - dz * .5, -dx * 1.4 + some(.4), .8, -dz * 1.4 + some(.4), .6, .14, .5, 0, 1.2, HUE.dust, .55); if (w.often(9)) motes.add(SPARK, x - dx * .2, .06, z - dz * .2, -dx * 3 + some(1), 1 + random(), -dz * 3 + some(1), .3, .04, .02, 6, .2, HOT, 1.5, 3) } break
      case 'gust': {
        const sail = kit.model('sailcart:sail'), full = max(.15, m.k); if (sail) { kit.at(f, 0, 0, 0, p); w.piece(sail, p[0], p[1], p[2], { yaw, size, side: 1, rank: e.grade, seed: a.n[29], squash: .86 + .14 * full, roll: (1 - full) * .06 * sin(now * 3), pitch: -.05 * full + .02 * sin(now * 13), aim: 0, ice: f.held.ice ?? 0, burn: f.held.burn ?? 0, venom: f.held.venom ?? 0, stone: f.held.stone ?? 0, flash: min(.5, e.flash * 5) }) }
        if (s.on) for (let k = 0; k < 3; k++) { const u = (now * .9 + k * .33 + e.id * .1) % 1, o = u * 5 - 3, b = (k - 1) * .6, h = .7 + k * .5; strands.span(x + dx * o - dz * b, h, z + dz * o + dx * b, x + dx * (o - 1.4) - dz * b, h + .06, z + dz * (o - 1.4) + dx * b, .08, C.wind, hump(u) * .6, LIGHTLINE, 0, k * .3) } break
      }
      case 'baton': if (w.often(1.5)) { a.point(w.crowd, 'wrist', p); fx.star(p[0], p[1], p[2], .3, 0xffdc9c, .2) } break
      case 'nullify': if (e.moving && w.often(5)) motes.add(ASH, x - dx * .3 + some(.4), .1, z - dz * .3 + some(.4), 0, .5, 0, 1, .08, .04, -.2, .6, ink(0x7a7688).p, 1); break
      case 'echo': if (s.a > 0) { if (kit.often('echo' + e.id, .55)) { fx.add(HOOP, x, y + tall * .55, z, 0, 0, 0, .55, .3, 1.15, 0, 0, 0xe8b878, .8); marks.keep(now, .55, RIPPLE, x, z, 1.1, C.amber, .4) } } break
      case 'star': {
        const ready = s.t <= 0; if (!ready && !s.on) break; if (s.on && !this.reach(e.kind, f, trick.r, C.gold, .5)) break
        // Several guards side by side open one ring between them.
        const ring = kit.model('astralguard:ring'), grown = s.on ? 1.25 + 1.1 * min(1, m.since('ring', now) * 4) : 1.25, turn = now * (s.on ? 4 : 1.3); if (ring) kit.put(ring, x, y + .62 * size, z, { yaw: turn, size: size * grown, flash: s.on ? .25 : 0 }); else for (let k = 0; k < 7; k++) { const b = turn + k * .8976, r = .7 * size * grown; motes.add(STAR, x + cos(b) * r, y + .62 * size, z + sin(b) * r, 0, 0, 0, .04, .26, .26, 0, 0, ink(0xffeab0).p, 1.2) } if (w.often(s.on ? 9 : 2)) fx.star(x + some(1.6), y + tall * random(), z + some(1.6), .34, 0xfff0c0, .25); break
      }
      case 'sham': if (e.kind === 'mirage') { if (w.often(4)) fx.add(WISP, x - dx * .3, y + tall * random(), z - dz * .3, some(.3), .3, some(.3), .7, .1, .2, 0, .4, HUE.violet, .5) } else if (w.often(2)) motes.add(SPLINT, x + some(.4), y + tall * .7, z + some(.4), some(.4), .2, some(.4), .8, .09, .08, 3, .3, ink(HUE.straw).p, 1); break
      default: break
    }
  }
  private readonly halves = new Map<string, number>()
  /** Half the height of something round. */
  private half(name: string) { let r = this.halves.get(name); if (r === undefined) { const model = this.kit.model(name), box = model ? this.kit.w.crowd.form(model).box : null; this.halves.set(name, r = box ? max(.05, (box[3] - box[2]) / 2) : .5) } return r }
  /** The flag of the regiment stands on his back, and whoever is within its reach stands straighter. */
  private banner(f: Foe, r: number) {
    const { kit, p } = this, { w } = kit, { now } = w, { e, actor: a } = f, flag = kit.model('flagheir:flag'), size = a.n[3]; if (flag) {
      // Its foot stands in the boot on his hip, and the cloth is above everybody's heads.
      const hold = w.crowd.form(flag).points.hold; if (a.form.points.flag) { a.point(w.crowd, 'flag', p); if (hold) p[1] -= hold[1][1] * size } else kit.at(f, -.16, w.crowd.form(flag).box[2] < -.05 ? .55 : .2, -.12, p)
      w.piece(flag, p[0], p[1], p[2], { yaw: a.yaw + .1 * sin(now * 2.3), roll: .07 * sin(now * 3.2 + e.id), pitch: -.06, size, side: 1, rank: e.grade, seed: a.n[29] })
    }
    this.reach(e.kind, f, r, C.gold, .38); if (w.often(4)) w.fx.lift(f.x + some(r), .2, f.z + some(r), HUE.gold, 1, .3)
  }
  /** Links from one prisoner to the next. Two who hold on to each other share one chain; it glows when it passes a blow on. */
  private chains(f: Foe) {
    const { kit } = this, { w } = kit, { fx, now } = w, { e } = f, hot = kit.look(e.id).since('share', now)
    for (const id of e.trick!.links) { const o = w.foes.get(id); if (!o || o.e.dead || o.e.trick?.links.includes(e.id) && id < e.id) continue; const y0 = f.y + f.tall * .78, y1 = o.y + o.tall * .78; fx.strands.span(f.x, y0, f.z, o.x, y1, o.z, .075, C.iron, 1, CHAIN, .3, .2); const lit = max(0, 1 - min(hot, kit.look(id).since('share', now)) / .35); if (lit > 0) fx.strands.span(f.x, y0, f.z, o.x, y1, o.z, .18, C.brass, lit * 1.4, LIGHTLINE, .3, now) }
  }
  /** Steel riveted to somebody's chest and back. It stops one blow and falls off. */
  private plated(f: Foe) {
    const { kit, p } = this, plate = kit.model('rivetsmith:plate'); if (!plate) return; const { box } = kit.w.crowd.form(plate), across = max(.1, box[1] - box[0], box[3] - box[2], box[5] - box[4]), big = clamp(f.wide * .62 / across, .7, 2.4)
    for (const s of PAIR) { kit.at(f, 0, 0, 0, p); const { yaw } = f.actor, r = f.wide * .42; kit.put(plate, p[0] + cos(yaw) * r * s, f.y + f.tall * .52, p[2] + sin(yaw) * r * s, { yaw: s > 0 ? yaw : yaw + Math.PI, pitch: box[3] - box[2] < (box[1] - box[0]) * .6 ? -1.35 : .12, size: big, side: 1 }) }
  }
  /** Threads that hold a tower's shadow, or two cold eyes that never leave it. */
  private bound(f: Foe, id: number, stare: boolean) {
    const { kit, p } = this, { w } = kit, { fx, now } = w, { strands, marks, motes } = fx, t = id >= 0 ? w.engine.towers.find(o => o?.id === id) : undefined; if (!t) return; const s = w.towers.of(t.id), wide = s?.wide ?? 1, { x, y, z } = f
    if (stare) {
      const high = (s?.tall ?? 2.4) * .82, l_ = hypot(t.x - x, t.z - z) || 1, ax = -(t.z - z) / l_, az = (t.x - x) / l_, pulse = .5 + .12 * sin(now * 5); a_(f, 'glow', p, w); for (const k of PAIR) { strands.span(p[0] + ax * .09 * k, p[1], p[2] + az * .09 * k, t.x + ax * wide * .55 * k, high, t.z + az * wide * .55 * k, .16, C.gaze, pulse, BEAM, 0, k * .3 + .4); motes.add(GLOW, p[0] + ax * .09 * k, p[1], p[2] + az * .09 * k, 0, 0, 0, .04, .24, .22, 0, 0, HOT, 1) }
      // Whoever is looked at like that looks at nothing else.
      motes.add(HOOP, t.x, high, t.z, 0, 0, 0, .04, wide * (1.05 + .08 * sin(now * 6)), wide * 1.05, 0, 0, ink(0xe8c078).p, .45); marks.put(RING, t.x, t.z, wide * 1.35, C.guard, .6, { own: 3, own2: 1 }); if (w.often(1.5)) fx.feathers(x, y, z, 0x8a7c70, 1, .6); return
    }
    a_(f, 'tip', p, w); marks.shade(t.x, t.z, wide * 1.5, .5); marks.put(RING, t.x, t.z, wide * 1.18, C.mauve, .8, { own: 14, own2: 0 })
    for (const k of THREE) { const b = k * 2.09 + sin(now * .5 + k) * .35, r = wide * 1.18, cx = t.x + cos(b) * r, cz = t.z + sin(b) * r; strands.span(p[0], p[1], p[2], cx, .1, cz, .022, C.wool, 1, ROPE, .06 + .05 * sin(now * 4 + k), k * .3); w.flying(ARMS.nail, cx, .28, cz, cos(b) * .5, -1, sin(b) * .5, { size: 1.3 }) } if (w.often(2)) fx.star(p[0], p[1], p[2], .36, 0xf0dcec, .2)
  }
  /** Where the snail has been the road stays wet for a while. */
  private slime() {
    const { w } = this.kit, { fx, now, engine } = w; if (this.slimy < now) return; const time = engine.time, road = engine.tricks?.slime; if (!road) return
    for (let i = 0; i < road.length; i++) { const wet = road[i], path = engine.paths[i]; for (let at = 0; at < wet.length; at++) { const until = wet[at]; if (until <= time) continue; const k = min(1, (until - time) / 1.4), o = samplePath(path, at + .5, this.spot), aside = sin(at * 1.9) * .24, x = o.x - o.dz * aside, z = o.z + o.dx * aside, r = (.95 + .18 * sin(at * 2.7)) * (.5 + .5 * k); if (!w.near(x, 0, z, 1.5)) continue; fx.marks.put(SPLAT, x, z, r, C.slime, .5 * k, { turn: at * 2.3 }); if (w.often(.35)) fx.star(x + some(r), .08, z + some(r), .3, 0xf6eccc, .3) } }
  }
  private readonly spot = { x: 0, z: 0, dx: 0, dz: 1 }
}
/** A mark on his body, or the top of it. */
const a_ = (f: Foe, name: string, out: Spot, w: Kit['w']) => { if (f.actor.form.points[name]) f.actor.point(w.crowd, name, out); else { out[0] = f.x; out[1] = f.y + f.tall * .8; out[2] = f.z } }
