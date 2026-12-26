// The famous rivals and what they do to our plans: arrows that end in somebody else's shield, a pole that stays behind, mirrors that
// throw spells back. The rules decide what happens; here one can see how it is done.
import type { BattleView } from '../../hero-towers/battleView'
import { ENEMIES } from '../../hero-towers/enemies'
import type { GameEvent } from '../../hero-towers/engine'
import type { RivalShow } from '../../hero-towers/rivalArts'
import type { TowerKind } from '../../hero-towers/types'
import { ARMS } from '../art/arms'
import type { Model } from '../scene/cast'
import { ink } from '../scene/fx'
import { CRACKS, POOL, REACH, RING, RIPPLE, ROOTS, SHOCK, SPIRAL, SPLAT, SUNBURST } from '../scene/marks'
import { CHIP, CRACKLE, DUST, FIRE, GLOW, HOOP, NOTE, PETAL, PLUS, RUNE, SMOKE, SPARK, STAR, WISP } from '../scene/motes'
import { LIGHTLINE, ROPE, WINDY } from '../scene/strands'
import { WAVE } from '../scene/domes'
import { breathe } from './breath'
import type { Extra } from './extra'
import type { Handlers } from './events'
import type { Foe, Guise } from './foes'
import { clamp, cos, hypot, LOOK, max, min, random, sin, some, toward, type World, type Xyz, yawOf } from './world'

type Rival = Extract<GameEvent, { t: 'rival' }>
type Spot = [number, number, number]
const BRASS = 0xffd9a0, SOIL = 0x8a6c4a, DAMP = 0x5a4634, STORM = 0xa9c6ee, NIGHT = 0x39425c, SILK = 0xe2e6ea, GLASS = 0xbfd8e8, VIOLET = 0xa58ad8, STEEL = 0x9db4d0, GOLD = 0xe8c46a, BONE = 0xe4dcc4, HOT = 0xff9a48, PAPER = 0xe6dcc2, PALE = 0xdfe6da
/** What a puppet is proof against: weapons, spells, pure force. */
const TEMPERED = [undefined, 'puppet:steel', 'puppet:spell', 'puppet:gold'] as const, TEMPER = [0, STEEL, VIOLET, GOLD]
/** What flies out of a tower and may have to turn back. */
export const SHOT: Partial<Record<TowerKind, Model>> = { archer: ARMS.arrow, elves: ARMS.elfArrow, ballista: ARMS.bolt, outriders: ARMS.rider, cannon: ARMS.cannon, bomb: ARMS.bomb, rocket: ARMS.rocket, watchtower: ARMS.nail }
/** Second looks and loose parts, to be forged before anybody waits for them. */
const MORE: Record<string, readonly string[]> = { vaulter: ['vaulter:bare', 'vaulter:pole'], harpooner: ['harpooner:bare'], sapper: ['sapper:mound'], puppet: ['puppet:steel', 'puppet:spell', 'puppet:gold'], exorcist: ['exorcist:slip'], mirrormage: ['mirrormage:dark', 'mirrormage:shard'], kite: ['kite:3', 'kite:2', 'kite:1', 'kite:sheet'], swordsaint: ['swordsaint:calm'] }
/** What works in the player's favour is written in another colour. */
const CHANCE = new Set<RivalShow>(['unearth', 'crack', 'sheathe']), BLOWS = ['hit', 'hit2', 'hit3'] as const
const HASTY: readonly [number, number, number] = [.8, .82, .8]
/** Whoever is going into the ground is not hidden yet: earth covers him, not a veil. */
const EARTHY = { veil: 0 }
const REEL = 1.15, STICKS = 5.5, hump = (k: number) => sin(clamp(k) * Math.PI)

/** What has to be remembered about one of them. */
class Past {
  seen = 0; sink = 0; show: RivalShow | '' = ''; at = -9; rolled = -9; next = 0; x = 0; z = 0; far = 0
  /** Until when something sticks in his shield, and what it is. */
  readonly stuck = new Float64Array(8); readonly what: (Model | null)[] = [null, null, null, null, null, null, null, null]
}
interface Pole { x: number; z: number; yaw: number; by: number; free: number; lean: number }
interface Heap { x: number; z: number; from: number; size: number; turn: number }
interface Knot { r: number; x: number; z: number }

export class Rivals implements Extra {
  /** What the page calls things; set by the view. */
  texts: Partial<BattleView> | null = null
  private readonly pasts = new Map<number, Past>(); private readonly said = new Map<string, number>(); private readonly poles: Pole[] = []; private readonly heaps: Heap[] = []; private readonly knots: Knot[] = []; private many = 0; private tick = 0
  private readonly g: Guise = {}; private readonly p: Spot = [0, 0, 0]; private readonly q: Spot = [0, 0, 0]
  constructor(private readonly w: World) {}
  readonly on: Handlers = { rival: ev => this.rival(ev) }
  soon(wave: number) { const { w } = this, out: (() => unknown)[] = []; for (const g of w.engine.waveAt(wave)?.groups ?? []) if (ENEMIES[g.kind]?.art) for (const name of MORE[g.kind] ?? []) out.push(() => { if (w.roster.has(name)) w.crowd.warm([w.roster.foe(name)], 1) }); return out }
  private past(id: number) { let m = this.pasts.get(id); if (!m) this.pasts.set(id, m = new Past()); m.seen = this.tick; return m }

  // ---- how he holds himself -------------------------------------------------------------------------------------------
  guise(en: Foe['e']): Guise | null {
    const s = en.rival, art = en.def.art; if (!s || !art) return null
    const { now, dt } = this.w, { g } = this, m = this.past(en.id), since = now - m.at, side = en.id % 2 ? 1 : -1
    g.model = g.clip = g.tone = undefined; g.y = g.pitch = g.roll = g.turn = g.sink = 0; g.size = g.high = 1; g.hidden = false; g.much = .6; g.plight = undefined
    switch (art.kind) {
      case 'vault':
        // Feet first over the top. The pole is let go there, so he lands with empty hands.
        if (s.leapT > 0) { const k = 1 - s.leapT / art.dur; g.y = en.y; g.pitch = k < .55 ? -1.15 * hump(k / .75) : -.95 + 1.4 * (k - .55) / .45; g.model = 'vaulter:bare' } else if (!s.on) { g.model = 'vaulter:bare'; if (m.show === 'land' && since < .24) g.high = 1 - .24 * hump(since / .24) }
        break
      case 'burrow':
        m.sink = toward(m.sink, s.on ? 1 : 0, dt / (s.on ? .34 : .22)); g.sink = m.sink * 1.12; g.pitch = m.sink * (1 - m.sink) * 2.6; g.hidden = m.sink > .97; g.plight = EARTHY
        if (!s.on && since < .5) { g.y = hump(since / .5) * (m.show === 'unearth' ? 1.3 : .55); if (m.show === 'unearth') g.pitch = since / .5 * 6.283 }
        break
      case 'softfist': if (m.show === 'yield' && since < .4) g.turn = side * 1.25 * hump(since / .4); break
      case 'unmoved': if (m.show === 'throw' && since < .55) g.turn = -1.2 * sin(since / .55 * 6.283); break
      case 'ironhide': if (m.show === 'plink' && since < .16) g.high = 1 - .05 * hump(since / .16); break
      // One turn about himself, and the arrow is gone.
      case 'ironwing': if (now - m.rolled < .46) { const k = (now - m.rolled) / .46; g.roll = side * k * k * (3 - 2 * k) * 6.283 } break
      case 'spellmoth': if (m.show === 'devour' && since < .34) g.size = 1 + .15 * hump(since / .34); break
      case 'ratcatcher': if ((m.show === 'snatch' || m.show === 'defuse') && since < .42) { g.pitch = .5 * hump(since / .42); g.y = m.show === 'snatch' ? .35 * hump(since / .42) : 0 } break
      case 'harpoon': if (m.show === 'harpoon' && since < REEL) g.model = 'harpooner:bare'; break
      case 'firebath': if (en.burnT > 0) { g.tone = ink(HOT).p; g.much = .2 + .1 * sin(now * 9 + en.id) } break
      case 'temper':
        g.model = TEMPERED[s.n]; if (s.n > 0 && since < .55 && m.show === 'temper') { g.tone = ink(TEMPER[s.n]).p; g.much = .8 * (1 - since / .55); g.size = 1 + .1 * hump(since / .55) }
        else if (s.n === 0 && s.t > 0 && s.a > 0) { const share = clamp(s.a / (en.maxHp * art.learn)); g.tone = ink(TEMPER[s.t] || STEEL).p; g.much = share * (.34 + .12 * sin(now * (4 + share * 12))) }
        break
      case 'kite': {
        const share = s.n / max(1, s.a); if (share <= .75) g.model = share > .5 ? 'kite:3' : share > .25 ? 'kite:2' : 'kite:1'
        if (m.show === 'lift' && since < .8) { g.y = .75 * hump(since / .8); g.roll = side * .5 * sin(since * 13) * (1 - since / .8) } else if (m.show === 'tear' && since < .3) g.roll = side * .35 * hump(since / .3); break
      }
      case 'testudo': if (m.show === 'deflect' && since < .18) g.high = 1 - .04 * hump(since / .18); break
      // Before the glass goes blind it flickers.
      case 'mirror': if (!s.on || s.t < 1 && sin(now * 24) > .35) g.model = 'mirrormage:dark'; break
      case 'flawless': if (!s.on) g.model = 'swordsaint:calm'; break
      default: return null
    }
    if (!g.pitch) g.pitch = undefined; return g
  }

  // ---- what stays with him ----------------------------------------------------------------------------------------------
  frame() {
    const { w } = this; this.tick++; this.many = 0
    for (const f of w.foes.all.values()) { if (!f.e.rival || f.e.dead) continue; const m = this.past(f.e.id); this.stand(f, m) }
    this.lying(); if (this.tick % 120 === 0) for (const [id, m] of this.pasts) if (this.tick - m.seen > 60) this.pasts.delete(id)
  }
  /** How far an art reaches. Those who walk close together share one circle. */
  private reach(x: number, z: number, r: number, rgb: readonly [number, number, number], a: number) {
    for (let k = 0; k < this.many; k++) { const o = this.knots[k]; if (o.r === r && hypot(o.x - x, o.z - z) < r * .7) return }
    let o = this.knots[this.many]; if (!o) this.knots.push(o = { r, x, z }); o.r = r; o.x = x; o.z = z; this.many++; this.w.fx.marks.put(REACH, x, z, r, rgb, a, {})
  }
  private stand(f: Foe, m: Past) {
    const { w, p, q } = this, { fx, now, dt } = w, { marks, motes, strands } = fx, { e, x, y, z, tall, wide, actor: a } = f, s = e.rival!, art = e.def.art!, dx = sin(e.heading), dz = cos(e.heading), moved = hypot(x - m.x, z - m.z); m.x = x; m.z = z
    if (art.kind === 'burrow') { this.dig(f, m, moved); return }
    if (!w.near(x, y, z, 3) || w.foes.get(e.id)?.seen === false) return
    switch (art.kind) {
      case 'pavise': {
        if (e.stunT <= 0) this.reach(x, z, art.r, [.72, .58, .34], .34)
        // Whatever he has caught stays where it struck, until he has time to pull it out.
        let any = false; for (let k = 0; k < 8; k++) { const left = m.stuck[k] - now; if (left <= 0) continue
          if (!any) { any = true; a.point(w.crowd, 'guard', p); a.point(w.crowd, 'ahead', q); q[0] = p[0] - q[0]; q[1] = p[1] - q[1]; q[2] = p[2] - q[2]; const l = hypot(q[0], q[1], q[2]) || 1; q[0] /= l; q[1] /= l; q[2] /= l }
          a.point(w.crowd, 'stick' + (k + 1), p); const vx = q[0] + sin(k * 7.3) * .28, vy = q[1] - .16 + cos(k * 4.1) * .12, vz = q[2] + sin(k * 3.7) * .28, l = hypot(vx, vy, vz); w.flying(m.what[k], p[0] - vx / l * .3, p[1] - vy / l * .3, p[2] - vz / l * .3, vx, vy, vz, { size: 1.05, seed: k * .19 % 1, gone: left < .5 ? 1 - left * 2 : 0 }) }
        break
      }
      case 'vault':
        // Still flying along after he has landed.
        if (s.t > 0 && s.leapT <= 0 && e.moving) { const fade = min(1, s.t * 2); for (let k = -1; k <= 1; k++) strands.span(x - dx * .3 - dz * k * .22, y + tall * (.35 + .18 * (k + 1)), z - dz * .3 + dx * k * .22, x - dx * (1.3 + .3 * sin(now * 13 + k)) - dz * k * .2, y + tall * (.33 + .18 * (k + 1)), z - dz * (1.3 + .3 * sin(now * 13 + k)) + dx * k * .2, .045, HASTY, .7 * fade, LIGHTLINE, 0, k * .3 + .4) }
        break
      case 'rod': {
        this.reach(x, z, art.r, [.44, .56, .78], .3); if (s.n <= 0) break
        // Every bolt he has swallowed burns on in one of his bulbs. With six he gives them back.
        for (let k = 1; k <= min(6, s.n); k++) { a.point(w.crowd, 'stud' + k, p); motes.add(GLOW, p[0], p[1], p[2], 0, 0, 0, .04, .2 + .04 * sin(now * 13 + k * 2), .2, 0, 0, STORM, .95) }
        if (w.often(2 + s.n * 2.2)) { a.point(w.crowd, 'rod', p); a.point(w.crowd, 'stud' + (1 + Math.floor(random() * s.n)), q); strands.bolt(p[0], p[1], p[2], q[0], q[1], q[2], .05, ink(STORM).l, 1.3, now, random(), 1.4, 0); motes.add(CRACKLE, p[0], p[1], p[2], 0, 0, 0, .1, .26, .34, 0, 0, STORM, 1.3) }
        if (s.n >= 5 && w.often(14)) motes.add(CRACKLE, x + some(wide), y + random() * tall, z + some(wide), 0, 0, 0, .09, .2, .28, 0, 0, STORM, 1.3); if (s.n >= 5) marks.put(SHOCK, x, z, .9 + .1 * sin(now * 21), ink(STORM).l, .5); break
      }
      case 'veil': if (e.veiled) { marks.shade(x, z, .75, .34); if (w.often(7)) motes.add(SMOKE, x - dx * .3 + some(.4), y + .12 + random() * .5, z - dz * .3 + some(.4), some(.2), .14, some(.2), 1.3, .16, .55, 0, .8, NIGHT, .5) } else if (w.often(3)) motes.add(SMOKE, x + some(.3), y + tall * .5, z + some(.3), 0, .5, 0, .6, .1, .3, 0, .8, NIGHT, .35); break
      case 'unmoved': if (e.blockUnit >= 0 || e.rootT > 0) marks.put(ROOTS, x, z, 1.05, [.3, .24, .17], .8, { turn: e.id }); break
      case 'firebath': {
        const hot = e.burnT > 0; breathe(w, a, { size: hot ? 1.25 : .75, much: hot ? 1.8 : .55 }); if (hot) { marks.put(POOL, x, z, 1.5, ink(HOT).l, .4 + .08 * sin(now * 11)); if (w.often(3)) fx.add(PLUS, x + some(.8), y + tall * .7, z + some(.8), 0, .8, 0, .8, .11, .14, -.1, .3, 0xf0b468, 1.1); if (e.moving && w.often(16)) fx.add(FIRE, x - dx * .5 + some(.3), .12, z - dz * .5 + some(.3), some(.2), .7, some(.2), .5, .1, .26, -.4, .8, HOT, 1) }
        break
      }
      case 'temper': if (s.n === 0 && s.a > 0 && s.t > 0) { const share = clamp(s.a / (e.maxHp * art.learn)); if (w.often(3 + share * 9)) { const b = random() * 6.28; fx.add(SPARK, x + cos(b) * 1.1, y + random() * tall, z + sin(b) * 1.1, -cos(b) * 2, .3, -sin(b) * 2, .45, .05, .1, 0, .2, TEMPER[s.t] || STEEL, 1.3) } } else if (s.n > 0 && w.often(1.6)) fx.star(x + some(wide), y + tall * (.4 + random() * .5), z + some(wide), .3, TEMPER[s.n], .18); break
      case 'kite': {
        // The string he has torn himself away with. It still looks for a hand.
        a.point(w.crowd, 'string', p); const long = 1.5 + .2 * sin(now * 2 + e.id); strands.span(p[0], p[1], p[2], p[0] - dx * long + dz * .3 * sin(now * 2.6 + e.id), max(.06, p[1] - 1.7), p[2] - dz * long - dx * .3 * sin(now * 2.6 + e.id), .016, [.62, .55, .4], 1, ROPE, -.3, .3); break
      }
      case 'ironwing': if (w.often(1.5)) fx.star(x + some(wide * 1.4), y + tall * .7, z + some(wide * 1.4), .34, 0xe6eef4, .16); break
      case 'spellmoth': if (w.often(9)) fx.add(random() < .3 ? STAR : DUST, x + some(.9), y + .1, z + some(.9), some(.2) - dx * .3, -.35, some(.2) - dz * .3, 1.2, .05, random() < .3 ? .02 : .16, .12, .5, random() < .5 ? VIOLET : 0xc9b48c, .7); break
      case 'mirror': {
        if (s.on) { this.reach(x, z, art.r, [.6, .74, .84], .42); marks.put(SUNBURST, x + dx * .9, z + dz * .9, 1.05, ink(GLASS).l, .3 + .06 * sin(now * 5), { turn: now * .4 }) }
        // Splinters of the first mirror go round him. When it goes blind they hang low and turn no more.
        const awake = s.on ? min(1, (now - (m.show === 'mirror' ? m.at : -9)) * 2.4) : max(0, 1 - (now - m.at) * 2.6), shard = w.roster.foe('mirrormage:shard'); if (w.eye.distance < 44) for (let k = 0; k < 5; k++) { const b = m.far + k * 1.2566, r = .72 + .36 * awake, high = .22 + awake * (tall * .52 + .12 * sin(now * 2.1 + k * 1.7)); w.piece(shard, x + cos(b) * r, y + high, z + sin(b) * r, { yaw: b, roll: (1 - awake) * 1.2 + .2 * sin(now * 1.3 + k), size: .72, seed: k * .2, bits: 0, tint: awake < .5 ? 0x5a636e : undefined, much: .55 }) }
        m.far += dt * (.35 + 1.5 * awake); break
      }
      case 'requiem': if (s.t < .7 && s.t > 0 && w.often(6)) { a.point(w.crowd, 'bell', p); fx.add(NOTE, p[0], p[1], p[2], some(1), .6, some(1), .8, .12, .08, 0, .8, BONE, .9) } break
      case 'testudo': if (e.moving && w.often(5)) { const k = random() < .5 ? 1 : -1; fx.add(DUST, x + dz * k * .6 - dx * .5, .1, z - dx * k * .6 - dz * .5, some(.3) - dx * .3, .35, some(.3) - dz * .3, 1, .16, .5, 0, 1, 0xcbb692, .5) } break
      case 'flawless':
        if (s.on) {
          // Even the air keeps a sword's length away from him.
          marks.put(SPIRAL, x, z, 1.2, ink(SILK).l, .26, { turn: -now * 1.6 }); if (w.often(4)) { const b = random() * 6.28; fx.add(PETAL, x + cos(b) * 1.1, .15 + random() * tall * .7, z + sin(b) * 1.1, -sin(b) * 1.9, .35, cos(b) * 1.9, 1, .075, .06, 0, .6, 0xe8dcd4, .9) } if (w.often(1.1)) { a.point(w.crowd, 'tip', p); fx.star(p[0], p[1], p[2], .42, 0xf2f6f8, .2) }
        } else { marks.put(RING, x, z, .95 + .08 * sin(now * 6), ink(0xe0a050).l, .7, { own: 6, own2: .7 }); if (w.often(4)) fx.lift(x, y + .3, z, 0xe8b060, 1, .5) }
        break
      default: break
    }
  }
  /** Down below: a hill of earth that wanders along the road, and the furrow it leaves. */
  private dig(f: Foe, m: Past, moved: number) {
    const { w } = this, { fx, now } = w, { x, z, e } = f; if (m.sink <= .02) return; const mound = w.roster.foe('sapper:mound')
    if (m.sink > .5 && (m.far += moved) > .5) { m.far = 0; if (this.heaps.length < 40) this.heaps.push({ x: x + some(.12), z: z + some(.12), from: now, size: .5 + random() * .2, turn: random() * 6.28 }) }
    if (!w.near(x, 0, z, 2)) return
    w.piece(mound, x, -.26 * (1 - m.sink) - .02, z, { yaw: yawOf(e.heading), roll: .07 * sin(now * 17 + e.id), pitch: .06 * sin(now * 13), size: LOOK * (.55 + .32 * m.sink), squash: 1 + .1 * sin(now * 19 + e.id) }); w.fx.marks.shade(x, z, .8, .3)
    if (w.often(16)) { const b = e.heading + Math.PI + some(1.4); fx.add(CHIP, x + sin(b) * .3, .3, z + cos(b) * .3, sin(b) * (1 + random()), 2 + random() * 1.8, cos(b) * (1 + random()), .9, .09, .07, 9, .3, random() < .5 ? SOIL : DAMP, 1) } if (w.often(4)) fx.add(DUST, x + some(.4), .25, z + some(.4), some(.4), .5, some(.4), .8, .14, .45, 0, 1.2, 0xb79c78, .5)
  }
  /** Poles that stand without anybody, and earth that settles again. */
  private lying() {
    const { w } = this, { now, dt } = w, pole = w.roster.foe('vaulter:pole')
    for (let k = this.poles.length - 1; k >= 0; k--) {
      const o = this.poles[k], f = w.foes.get(o.by), fx_ = cos(o.yaw), fz = sin(o.yaw), leap = f?.e.rival?.leapT ?? 0, dur = f?.e.def.art?.kind === 'vault' ? f.e.def.art.dur : 1
      if (o.free < 0) { if (f && leap > 0 && 1 - leap / dur < .56) o.lean = Math.atan2((o.x - f.x) * fx_ + (o.z - f.z) * fz, max(.3, f.y + f.tall * .62)); else { o.free = now; w.fx.skirt(o.x, o.z, .35, 4) } }
      const t = o.free < 0 ? 0 : now - o.free; if (t > 3.4) { this.poles.splice(k, 1); continue }
      // Slowly at first, then all at once; it bounces a little before it lies.
      if (o.free >= 0 && t < .75) { o.lean += dt * (.5 + t * 7); if (o.lean > 1.52) { o.lean = 1.52; if (t < .7) { w.fx.skirt(o.x - fx_ * 1.4, o.z - fz * 1.4, .5, 5); o.free = now - .75 } } } else if (o.free >= 0 && o.lean < 1.52) o.lean = min(1.52, o.lean + dt * 6)
      w.piece(pole, o.x, .03, o.z, { yaw: o.yaw, pitch: o.lean, size: LOOK, side: 1, gone: t > 2.8 ? (t - 2.8) / .6 : 0 })
    }
    const mound = w.roster.foe('sapper:mound'); for (let k = this.heaps.length - 1; k >= 0; k--) { const h = this.heaps[k], t = (now - h.from) / 2.4; if (t >= 1) { this.heaps.splice(k, 1); continue } if (w.near(h.x, 0, h.z)) w.piece(mound, h.x, -.34 * t * h.size, h.z, { yaw: h.turn, size: LOOK * .8 * h.size, squash: 1 - t * .6 }) }
  }

  // ---- what they do ---------------------------------------------------------------------------------------------------------
  private spot(f: Foe | undefined, name: string, ev: Rival, high = 1): Spot { if (!f) return [ev.x, ev.y + high, ev.z]; const p: Spot = [0, 0, 0]; f.actor.point(this.w.crowd, name, p); return p }
  /** Where the shot came from: the nearest tower of its kind. */
  private whence(ev: Rival): Xyz { let best = { x: ev.x + some(4), y: 3, z: ev.z + some(4) }, d = 1e9; for (const s of this.w.towers.all.values()) { const q = hypot(s.x - ev.x, s.z - ev.z); if (s.t.kind === ev.tower && q < d) { d = q; best = { x: s.x, y: this.w.towers.tallAt(s.pad) * .85, z: s.z } } } return best }
  private say(ev: Rival, f: Foe | undefined) {
    const { w } = this, key = ev.kind + ev.show; if ((this.said.get(key) ?? -9) > w.now - 2.6) return; const word = this.texts?.rivalText?.(ev, f?.e); if (!word) return
    this.said.set(key, w.now); w.words.say(word, CHANCE.has(ev.show) ? 'ht-trick ht-chance' : 'ht-trick', f?.x ?? ev.x, (f ? max(0, f.y) + f.tall : ev.y + 1.7) + .6, f?.z ?? ev.z, 1.15)
  }
  /** Something bounces off and spins away over the ground. */
  private off(ev: Rival, x: number, y: number, z: number, from: Xyz, up = 3, size = 1) {
    const { w } = this, model = ev.tower && SHOT[ev.tower]; const dx = from.x - x, dz = from.z - z, l = hypot(dx, dz) || 1, side = some(3); if (model) w.debris.toss(model, x, y, z, dx / l * 1.8 - dz / l * side, up + random(), dz / l * 1.8 + dx / l * side, { size, life: 1.5, spin: 16 })
    w.fx.strike(x, y, z, dx / l, dz / l, 7, BRASS, 1)
  }
  private rival(ev: Rival) {
    const { w } = this, { fx, now } = w, { marks, domes } = fx, f = w.foes.get(ev.by), m = f ? this.past(ev.by) : new Past(), x = f?.x ?? ev.x, z = f?.z ?? ev.z, y = max(0, f?.y ?? ev.y), tall = f?.tall ?? 1.7, mid = y + tall * .55, heading = f?.e.heading ?? 0, dx = sin(heading), dz = cos(heading), far = hypot(ev.tx - ev.x, ev.tz - ev.z), act = f?.actor
    this.say(ev, f); m.show = ev.show; m.at = now
    switch (ev.show) {
      case 'block': {
        // The arrow was meant for somebody else. It swerves, and ends in the wood.
        let k = 0; for (let i = 1; i < 8; i++) if (m.stuck[i] < m.stuck[k]) k = i; m.stuck[k] = now + .11; m.what[k] = (ev.tower && SHOT[ev.tower]) ?? ARMS.arrow
        const to = this.spot(f, 'stick' + (k + 1), ev), g = this.spot(f, 'guard', ev), from = this.whence(ev), l = hypot(from.x - to[0], from.z - to[2]) || 1, other = far > .3, start: Spot = other ? [ev.tx + (from.x - ev.tx) / l * .5, 1.75, ev.tz + (from.z - ev.tz) / l * .5] : [to[0] + (from.x - to[0]) / l * 1.5, to[1] + .8, to[2] + (from.z - to[2]) / l * 1.5]
        if (other) fx.streak(0xf0e2c0, .07, .2, (u, o) => { o.x = start[0] + (to[0] - start[0]) * u; o.y = start[1] + (to[1] - start[1]) * u + .5 * hump(u); o.z = start[2] + (to[2] - start[2]) * u }, { kind: LIGHTLINE, tail: .5, head: false })
        w.debris.lob(m.what[k], start, to, other ? .15 : .09, other ? .5 : .05, { along: true, size: 1.05, land: (a, b, c) => { m.stuck[k] = now + STICKS; fx.spray(CHIP, a, b, c, 0xb58f5c, 5, 2.2, { size: .06, life: .6, gravity: 9 }); fx.ring(a, c, .1, .6, 0xe6cc98, .2, .6); act?.jolt(g[0] - from.x, g[2] - from.z, .14) } }); break
      }
      case 'vault': {
        const yaw = yawOf(heading), along = 2.05; this.poles.push({ x: x + dx * along, z: z + dz * along, yaw, by: ev.by, free: -1, lean: 1 }); if (this.poles.length > 24) this.poles.shift()
        act?.once('leap', now, .85); fx.skirt(x, z, .7, 9); fx.skirt(x + dx * along, z + dz * along, .4, 5); w.land.stir(x, z, .8, .5, now); fx.streak(SILK, .08, .85, (u, o) => { const a = f && f.e.rival!.leapT > 0 ? f : null; o.x = a ? a.x : x + dx * 4.6 * u; o.z = a ? a.z : z + dz * 4.6 * u; o.y = (a ? a.y : 0) + tall * .5 }, { kind: LIGHTLINE, tail: .4, head: false, power: .7 }); break
      }
      case 'land': fx.skirt(x, z, 1, 12); fx.ring(x, z, .2, 1.1, 0xd8c8a4, .3, .7); w.land.stir(x, z, 1, .6, now); w.shake(.03); break
      case 'plink': {
        // Clang. A hoop of sound, a spark, and the shot lies in the grass.
        const from = this.whence(ev), l = hypot(from.x - x, from.z - z) || 1, a = x + (from.x - x) / l * (f?.wide ?? 1) * .5, c = z + (from.z - z) / l * (f?.wide ?? 1) * .5, b = y + tall * .72; this.off(ev, a, b, c, from, 3.4); fx.add(HOOP, a, b, c, 0, 0, 0, .3, .14, .75, 0, 0, 0xd4dbe2, .9); fx.add(HOOP, a, b, c, 0, 0, 0, .34, .08, .5, 0, 0, BRASS, .8, 0, .06); fx.star(a, b, c, .7, BRASS, .16); break
      }
      case 'yield': {
        // It comes, is led half round him as if on silk, and flies on where it hurts nobody.
        const from = this.whence(ev), b0 = Math.atan2(from.z - z, from.x - x), way = ev.by % 2 ? 1 : -1, r = .85, high = y + tall * .6; act?.once('cast', now, .5, true)
        for (let k = 0; k < 2; k++) fx.streak(k ? 0xc9d6dc : SILK, .1 - k * .03, .42, (u, o) => { const b = b0 + way * min(1, u * 1.4) * 3, d = u < .72 ? r * (1.7 - .7 * min(1, u * 3)) : r + (u - .72) * 9; o.x = x + cos(b) * d; o.y = high + .22 * k - u * .5 + .16 * hump(u * 2); o.z = z + sin(b) * d }, { kind: LIGHTLINE, tail: .5, late: k * .05, head: false, power: .75 })
        const b1 = b0 + way * 3, model = ev.tower && SHOT[ev.tower]; if (model) fx.after(.3, () => w.debris.toss(model, x + cos(b1) * r, high, z + sin(b1) * r, cos(b1) * 6, 1, sin(b1) * 6, { size: .95, life: 1.3, spin: 3 })); marks.keep(now, .6, SPIRAL, x, z, 1.25, ink(SILK).l, .55, { turn: b0 }); fx.skirt(x, z, .8, 5, 0xd8d8d0, .35); break
      }
      case 'ground': case 'discharge': this.storm(ev, f, x, z, mid); break
      case 'reveal':
        // Somebody has torn the shadow off him.
        for (let k = fx.some(9); k > 0; k--) { const b = random() * 6.28; fx.add(SMOKE, x + cos(b) * .2, y + tall * random(), z + sin(b) * .2, cos(b) * 2, .7, sin(b) * 2, .9, .2, .6, 0, 2.2, NIGHT, .8) } fx.ring(x, z, .2, 1.3, 0x8a93b4, .35, .8); fx.star(x + dx * .2, y + tall * .86, z + dz * .2, .75, 0xc9d2ea, .3); break
      case 'snatch': {
        const rat = w.roster.troop('bombrat'), cage = this.spot(f, 'cage', ev); act?.once('hit2', now, .45); fx.skirt(ev.tx, ev.tz, .6, 7); fx.slash(ev.tx, .35, ev.tz, .7, yawOf(heading) + 1, 2.2, 0xeadfca, { seconds: .2 })
        w.debris.lob(rat, [ev.tx, .3, ev.tz], cage, .42, 1.1, { size: .8, spin: 11, land: (a, b, c) => { fx.spray(SPARK, a, b, c, BRASS, 6, 2, { size: .04, life: .35, stretch: 3 }); fx.add(HOOP, a, b, c, 0, 0, 0, .25, .1, .5, 0, 0, 0xc8ccd0, .8) } }); break
      }
      case 'defuse': {
        // Claws find it before a foot does.
        act?.once('hit3', now, .5); const back = this.spot(f, 'cage', ev); marks.keep(now, 5, SPLAT, ev.tx, ev.tz, .55, [.17, .12, .08], .8); fx.spray(CHIP, ev.tx, .1, ev.tz, SOIL, 12, 3, { size: .09, life: .9, gravity: 9, up: 1 }); fx.skirt(ev.tx, ev.tz, .5, 6, 0xb79c78); w.debris.lob(ARMS.mine, [ev.tx, .1, ev.tz], [back[0], back[1] + .2, back[2]], .5, 1.3, { size: .9, spin: 8, land: (a, b, c) => { fx.spray(SMOKE, a, b, c, 0x8a8278, 3, .5, { size: .1, end: .3, life: .6, power: .5 }); fx.star(a, b, c, .4, BRASS, .15) } }); break
      }
      case 'throw': this.hurl(ev, f, x, z, mid, heading); break
      case 'harpoon': this.harpoon(ev, f, m); break
      case 'dive': fx.skirt(x, z, .9, 12, 0xb79c78); this.earth(x, z, 12, 3.6, 4); marks.keep(now, 6, SPLAT, x, z, .85, [.16, .11, .075], .85); break
      case 'surface': this.earth(x, z, 16, 4.6, 6); fx.skirt(x, z, 1.1, 12, 0xb79c78); marks.keep(now, 7, SPLAT, x, z, .95, [.16, .11, .075], .9); marks.keep(now, 5, CRACKS, x, z, 1.4, ink(DAMP).l, .7); w.land.stir(x, z, 1.1, .6, now); break
      case 'unearth': // The shock below throws him out like a cork.
        this.earth(x, z, 26, 6.4, 10); fx.quake(x, z, 1.6, 1.1); fx.ring(x, z, .3, 2, 0xe0c890, .4); marks.keep(now, 8, SPLAT, x, z, 1.15, [.16, .11, .075], .95); marks.keep(now, 7, CRACKS, x, z, 1.9, ink(DAMP).l, .9); w.debris.toss(ARMS.plank, x, .6, z, some(3), 5, some(3), { size: .9 }); w.shake(.1); break
      case 'bathe': {
        // He drinks it. The flames run towards him instead of away.
        for (let k = fx.some(16); k > 0; k--) { const b = random() * 6.28, r = 1.1 + random() * .6; fx.add(FIRE, x + cos(b) * r, .15 + random() * .5, z + sin(b) * r, -cos(b) * r * 2.6, .5, -sin(b) * r * 2.6, .4, .24, .06, 0, .1, HOT, 1.25, 0, random() * .18) } fx.ring(x, z, 1.7, .3, HOT, .38, .9)
        fx.after(.3, () => { fx.glow(x, mid, z, 1, HOT, .25, 1.1); for (let k = fx.some(5); k > 0; k--) fx.add(PLUS, x + some(.9), mid + some(.4), z + some(.9), 0, .9, 0, .9, .12, .16, -.1, .3, 0xf4bc70, 1.15) }); fx.flash(x, mid, z, 3, HOT, .3, .6); break
      }
      case 'temper': {
        // What has hurt him most grows over him as a second skin.
        const sort = f?.e.rival?.n ?? 1, tone = TEMPER[sort] || STEEL; fx.ring(x, z, 1.8, .35, tone, .35); fx.coil(x, z, .7, tall * 1.15, tone, SILK, .7, 2, .1); for (let k = 0; k < 6; k++) { const b = k * 1.047; fx.streak(tone, .12, .26, (u, o) => { const r = 1.7 * (1 - u); o.x = x + cos(b) * r; o.y = y + tall * (.2 + .13 * k); o.z = z + sin(b) * r }, { kind: LIGHTLINE, tail: .4, late: k * .025, head: false }) }
        fx.after(.3, () => { fx.strike(x, mid, z, dx, dz, 9, tone, 1.1); fx.star(x, y + tall * .8, z, 1, tone, .3); domes.keepBall(fx.now, .4, WAVE, x, mid, z, tall * .75, ink(tone).l, .5, 1, 0) }); break
      }
      case 'crack': {
        const last = m.far || STEEL; fx.shatter(x, mid, z, .7); fx.spray(CHIP, x, mid, z, last, 18, 4.4, { size: .13, end: .1, life: 1.2, gravity: 10, up: .7 }); for (let k = 0; k < 4; k++) w.debris.toss(ARMS.brick, x, mid, z, some(5), 2.5 + random() * 2, some(5), { size: .5, tint: last, much: .85, life: 1.4 }); fx.ring(x, z, .25, 1.5, 0xf0c078, .35); act?.jolt(-dx, -dz, .4); break
      }
      case 'tear': {
        const from = this.whence(ev), l = hypot(from.x - x, from.z - z) || 1, a = (x - from.x) / l, c = (z - from.z) / l; w.debris.toss(w.roster.foe('kite:sheet'), x, y + .2, z, a * 1.6 + some(1.4), 1.2, c * 1.6 + some(1.4), { size: LOOK * .8, gravity: 1.5, spin: 5, life: 2.8, bounce: .05, side: 1, tint: m.next++ % 2 ? 0x8f9cab : 0xd8ccb2, much: .3 }); fx.petals(x, y + .15, z, PAPER, 6); fx.spray(CHIP, x, y + .1, z, 0xb4503c, 3, 1.6, { size: .07, life: 1.5, gravity: 1.5, drag: 2 }); break
      }
      case 'lift': fx.wave('wind', x, z, 1.5, .8); fx.coil(x, z, .7, max(1, y), 0xd6dee0, SILK, .7, 1.6, .1, .1); fx.spray(DUST, x, .4, z, 0xd8d2c4, 6, 1.6, { size: .2, end: .6, life: .8, up: 1.2, power: .45 }); break
      case 'mirror': fx.star(x + dx * .4, mid, z + dz * .4, 1.3, 0xe8f2f8, .4); fx.ring(x, z, .4, 2.2, GLASS, .5); fx.shell(x, mid, z, 1.3, GLASS, .45, 1, 'globe', .5); fx.flash(x, mid, z, 3.2, GLASS, .3, .5); break
      case 'dim': fx.spray(SPARK, x, mid, z, 0x8f9aa6, 10, 1.4, { size: .05, life: .9, gravity: 5, stretch: 2 }); fx.ring(x, z, 1.3, .3, 0x707a88, .4, .6); fx.spray(DUST, x, y + .3, z, 0x8a919c, 5, .8, { size: .2, end: .5, life: .8, power: .5 }); break
      case 'reflect': this.reflect(ev, f); break
      case 'deflect': {
        // It lands on the roof, rolls down over the shields, and goes off beside the road, if at all.
        const from = this.whence(ev), k = random() < .5 ? 1 : -1, high = y + tall * .9, model = (ev.tower && SHOT[ev.tower]) ?? ARMS.stone; fx.strike(x, high, z, from.x - x, from.z - z, 8, BRASS, 1.1); fx.add(HOOP, x, high, z, 0, 0, 0, .3, .2, 1, 0, 0, BRASS, .8); w.debris.lob(model, [x, high, z], [x + dz * k * .75, y + tall * .5, z - dx * k * .75], .2, .1, { size: .95, spin: 9, land: (a, b, c) => { w.debris.toss(model, a, b, c, dz * k * 2.4, .6, -dx * k * 2.4, { size: .95, life: 1.4, spin: 14, trail: 'smoke', bounce: .45 }); fx.strike(a, b, c, dz * k, -dx * k, 4, BRASS, .7) } }); act?.jolt(x - from.x, z - from.z, .05); break
      }
      case 'toll': this.toll(ev, f); break
      case 'parry': {
        const from = this.whence({ ...ev, tower: ev.tower }), a = far > .3 ? { x: ev.tx, y: 2.4, z: ev.tz } : from, l = hypot(a.x - x, a.z - z) || 1, ux = (a.x - x) / l, uz = (a.z - z) / l, yaw = Math.atan2(uz, ux), k = m.next++, model = (ev.tower && SHOT[ev.tower]) ?? null
        // A single stroke, and the two halves of whatever it was fall to his left and to his right.
        act?.once(BLOWS[k % 3], now, .3, true); fx.slash(x + ux * .35, mid + .1, z + uz * .35, 1.15, yaw, 2.5, 0xeef4f6, { tilt: k % 2 ? .75 : -.75, seconds: .22, power: 1.5, inner: .68 }); fx.strike(x + ux, mid + .2, z + uz, ux, uz, 6, 0xf4ead0, 1); fx.star(x + ux * .9, mid + .2, z + uz * .9, .7, 0xffffff, .14)
        for (const s of [1, -1]) if (model) w.debris.toss(model, x + ux * .7, mid + .2, z + uz * .7, -uz * s * 3 - ux * 1.2, 1.6, ux * s * 3 - uz * 1.2, { size: .55, life: 1.1, spin: 14 }); else fx.spray(STAR, x + ux * .8, mid + .2, z + uz * .8, s > 0 ? 0xd4c4f0 : 0xf4dcb0, 4, 2.6, { size: .12, life: .4, dir: [-uz * s, .3, ux * s] }); break
      }
      case 'draw': { const p = this.spot(f, 'glow', ev); act?.once('cast', now, .45, true); fx.star(p[0], p[1], p[2], 1.3, 0xf4f8fa, .4); fx.ring(x, z, .3, 1.7, SILK, .4, .8); fx.wall(x, z, 1.1, 1.5, SILK, .55, 'spin', .35); for (let k = fx.some(9); k > 0; k--) { const b = random() * 6.28; fx.add(PETAL, x + cos(b) * .9, .1, z + sin(b) * .9, -sin(b) * 2.4, 1.5, cos(b) * 2.4, 1.3, .085, .07, .5, .9, 0xe8d6ce, 1) } break }
      case 'sheathe': { const p = this.spot(f, 'scabbard', ev); fx.star(p[0], p[1], p[2], .8, 0xffe0a8, .3); fx.ring(x, z, 1.7, .5, 0xe8b060, .45, .9); fx.skirt(x, z, .8, 8, 0xd8d2c4, .4); for (let k = fx.some(7); k > 0; k--) fx.add(PETAL, x + some(2.4), 1.4 + random(), z + some(2.4), some(.3), -.5, some(.3), 1.8, .08, .07, .25, .5, 0xe0cfc4, .9); break }
      case 'glance': {
        const from = this.whence(ev), l = hypot(from.x - x, from.z - z) || 1; if (now - m.rolled > .6) m.rolled = now; this.off(ev, x + (from.x - x) / l * .3, y + tall * .4, z + (from.z - z) / l * .3, from, 1.6, .9); fx.add(HOOP, x, y + tall * .4, z, 0, 0, 0, .24, .12, .6, 0, 0, 0xd4dbe2, .8); break
      }
      case 'devour': {
        // The spell comes apart into its letters, and the letters go down its throat.
        const p = this.spot(f, 'mouth', ev, .3), from = this.whence(ev), tone = w.towers.at(from.x, from.z)?.tone ?? VIOLET
        for (let k = fx.some(11); k > 0; k--) { const t = .28 + random() * .22, r = .9 + random() * .7, a = Math.atan2(from.z - p[2], from.x - p[0]) + some(2), ax = cos(a) * r, az = sin(a) * r, ay = some(1.1); fx.add(k % 3 ? RUNE : STAR, p[0] + ax, p[1] + ay, p[2] + az, -ax / t, -ay / t, -az / t, t, .17, .05, 0, 0, k % 2 ? tone : VIOLET, 1.25, 0, random() * .12) }
        fx.after(.4, () => { if (f && !f.e.dead) { fx.glow(f.x, f.y + f.tall * .4, f.z, .8, VIOLET, .3, 1.1); fx.add(WISP, f.x, f.y + f.tall, f.z, 0, .5, 0, .8, .1, .2, 0, .5, 0xc9b8e8, .6) } }); break
      }
      default: break
    }
    if (ev.show === 'temper') m.far = TEMPER[f?.e.rival?.n ?? 1] || STEEL
  }
  private earth(x: number, z: number, n: number, up: number, stones: number) {
    const { w } = this, { fx } = w; fx.spray(CHIP, x, .1, z, SOIL, n, up, { size: .12, end: .09, life: 1, gravity: 10, up: 1.4, from: .3 }); fx.spray(CHIP, x, .1, z, DAMP, n * .6, up * .8, { size: .14, end: .1, life: 1, gravity: 10, up: 1.4, from: .3 })
    for (let k = fx.some(stones); k > 0; k--) w.debris.toss(ARMS.stone, x + some(.6), .15, z + some(.6), some(up), up * (.7 + random() * .5), some(up), { size: .55 + random() * .45, tint: SOIL, much: .7, life: 1.6 })
  }
  /** He is the tallest thing about, so the lightning comes to him. When he is full it goes home, all at once. */
  private storm(ev: Rival, f: Foe | undefined, x: number, z: number, mid: number) {
    const { w } = this, { fx, now } = w, rod = this.spot(f, 'rod', ev, 2), top: Xyz = { x: rod[0], y: rod[1], z: rod[2] }, s = w.towers.at(ev.tx, ev.tz), roof: Xyz = { x: ev.tx, y: s ? w.towers.tallAt(s.pad) * .86 : 2.4, z: ev.tz }
    if (ev.show === 'ground') { const from = s ? w.towers.muzzle(s, { x: 0, y: 0, z: 0 }) : roof; fx.bolt([from, top], STORM, .15, .22, { forks: 1 }); fx.glow(top.x, top.y, top.z, .9, STORM, .2, 1.3); fx.bolt([top, { x: x + some(.4), y: .05, z: z + some(.4) }], STORM, .07, .16, { forks: 0, hits: false }); fx.marks.keep(now, .5, SHOCK, x, z, 1.15, ink(STORM).l, .7); fx.spray(SPARK, top.x, top.y, top.z, 0xd8e6fa, 6, 2.6, { size: .04, life: .35, stretch: 3 }); return }
    f?.actor.once('cast', now, .6); fx.gather('storm', top.x, top.y, top.z, 1, .12); fx.shell(x, mid, z, 1.5, STORM, .4, 1, 'wave', .7)
    fx.after(.1, () => { fx.bolt([top, roof], STORM, .34, .34, { forks: 3 }); fx.bolt([top, roof], 0xf2f6ff, .13, .26, { jag: 1.6, forks: 0 }); fx.hit('storm', roof.x, roof.y, roof.z, 1.7, false); fx.flash(roof.x, roof.y, roof.z, 6, STORM, .3, .9); fx.wall(ev.tx, ev.tz, 1.2, 2.2, STORM, .6, 'fence', .5); fx.marks.keep(fx.now, .9, SHOCK, ev.tx, ev.tz, 1.9, ink(STORM).l, .9); if (s) w.towers.strike(s, ev.tx - x, ev.tz - z, .9); fx.spray(SMOKE, top.x, top.y, top.z, 0x9a948c, 5, .7, { size: .14, end: .5, life: 1.1, power: .5 }); w.shake(.1) })
  }
  /** Whoever holds him is taken by the belt and set down somewhere else. */
  private hurl(ev: Rival, f: Foe | undefined, x: number, z: number, mid: number, heading: number) {
    const { w } = this, { fx, now } = w, yaw = yawOf(heading), man = [...w.allies.all.values()].reduce<{ d: number; u: typeof w.allies.all extends Map<number, infer U> ? U : never } | null>((best, u) => { const d = hypot(u.x - ev.tx, u.z - ev.tz); return d < 1.4 && (!best || d < best.d) ? { d, u } : best }, null)?.u, l = hypot(ev.tx - x, ev.tz - z) || 1, ux = (ev.tx - x) / l, uz = (ev.tz - z) / l
    f?.actor.once('hit3', now, .6); fx.slash(x, mid, z, 1.5, yaw, 3.6, 0xe6d8bc, { seconds: .34, tilt: .15, inner: .62, power: 1.1, kind: WINDY }); fx.streak(0xe8dcc0, .22, .45, (u, o) => { const b = Math.atan2(uz, ux) - 2.6 * (1 - u), r = 1.1 + .4 * u; o.x = x + cos(b) * r; o.y = mid + 1.3 * hump(u); o.z = z + sin(b) * r }, { kind: WINDY, tail: .5, head: false, power: .9 })
    fx.after(.4, () => { fx.skirt(ev.tx, ev.tz, 1.1, 13); fx.cracks(ev.tx, ev.tz, 1, 5); fx.spray(STAR, ev.tx, 1.1, ev.tz, 0xf0dca0, 4, 1.2, { size: .16, life: .6 }); if (man) man.actor.jolt(ux, uz, .7); w.shake(.05) }); fx.marks.keep(now, .7, CRACKS, x, z, 1.1, ink(DAMP).l, .8)
  }
  /** Out on its rope, a jerk, and home again over the ground with whatever is left. */
  private harpoon(ev: Rival, f: Foe | undefined, m: Past) {
    const { w } = this, { fx, now } = w, from = this.spot(f, 'tip', ev), high = ev.tower === 'balloon' ? 3 : 1.1, { tx, tz } = ev, hand: Spot = [from[0], from[1], from[2]], spear = ARMS.harpoon, rope: readonly [number, number, number] = [.42, .34, .2]; f?.actor.once('hit', now, .5); m.at = now
    fx.streak(SILK, .07, .2, (u, o) => { o.x = from[0] + (tx - from[0]) * u; o.y = from[1] + (high - from[1]) * u; o.z = from[2] + (tz - from[2]) * u }, { kind: LIGHTLINE, tail: .6, head: false }); fx.after(.2, () => { fx.strike(tx, high, tz, tx - from[0], tz - from[2], 9, BRASS, 1.2); fx.star(tx, high, tz, .9, 0xffecc8, .2); fx.ring(tx, tz, .2, 1.1, 0xe8d0a0, .3, .7) })
    fx.run(REEL, u => {
      if (f && !f.e.dead) f.actor.point(w.crowd, 'tip', hand); const t = u * REEL, out = clamp(t / .2), back = clamp((t - .42) / (REEL - .46)), e = back * back, a = out * (1 - e), x = hand[0] + (tx - hand[0]) * a, z = hand[2] + (tz - hand[2]) * a, y = back > 0 ? max(.16, high * (1 - back * 2.6)) * (1 - e) + hand[1] * e : from[1] + (high - from[1]) * out, dx = tx - hand[0], dy = high - hand[1], dz = tz - hand[2], l = hypot(dx, dy, dz) || 1
      // Taut while it holds, slack on the way home.
      fx.strands.span(hand[0], hand[1], hand[2], x, y, z, .034, rope, 1, ROPE, back > 0 ? .25 : out < 1 ? .3 * (1 - out) : .02 * sin(t * 90), .3); w.flying(spear, x - dx / l * .3, y, z - dz / l * .3, dx, back > .1 ? dy * .1 : dy, dz, { size: 1.15 }); if (back > .15 && w.often(20)) fx.add(DUST, x, .1, z, some(.4), .3, some(.4), .6, .1, .3, 0, 1, 0xcbb692, .5)
    })
  }
  /** What was thrown at the glass goes home by the way it came. */
  private reflect(ev: Rival, f: Foe | undefined) {
    const { w } = this, { fx } = w, p = this.spot(f, 'mirror', ev), s = w.towers.at(ev.tx, ev.tz), roof: Spot = [ev.tx, s ? w.towers.tallAt(s.pad) * .8 : 2.2, ev.tz], tone = s?.tone ?? VIOLET, side = some(1.2), l = hypot(roof[0] - p[0], roof[2] - p[2]) || 1
    fx.star(p[0], p[1], p[2], 1.2, 0xf2f8fc, .22); fx.ring(p[0], p[2], .2, 1, GLASS, .25, .8); fx.flash(p[0], p[1], p[2], 3, GLASS, .2, .6); fx.add(HOOP, p[0], p[1], p[2], 0, 0, 0, .28, .2, .9, 0, 0, GLASS, 1)
    fx.streak(tone, .3, .3, (u, o) => { const b = side * hump(u); o.x = p[0] + (roof[0] - p[0]) * u - (roof[2] - p[2]) / l * b; o.y = p[1] + (roof[1] - p[1]) * u + .9 * hump(u); o.z = p[2] + (roof[2] - p[2]) * u + (roof[0] - p[0]) / l * b }, { tail: .4, power: 1.5, land: () => { fx.hit('arcane', roof[0], roof[1], roof[2], 1.25, false); fx.spray(STAR, roof[0], roof[1], roof[2], GLASS, 6, 2, { size: .16, life: .5 }); fx.rune(ev.tx, ev.tz, 1.5, tone, .8); if (s) w.towers.strike(s, ev.tx - p[0], ev.tz - p[2], .55) } })
  }
  /** The bell remembers his name, and whoever hears his name has to go home. */
  private toll(ev: Rival, f: Foe | undefined) {
    const { w } = this, { fx, now } = w, p = this.spot(f, 'bell', ev, 1.6), slip = w.roster.foe('exorcist:slip'), { tx, tz } = ev; f?.actor.once('cast', now, .7)
    for (let k = 0; k < 3; k++) { fx.domes.keepBall(now, .6, WAVE, p[0], p[1], p[2], .7 + k * .55, ink(BONE).l, .42 - k * .08, 1, k * .11); fx.marks.keep(now, .9, RIPPLE, p[0], p[2], 1.2 + k * 1.1, ink(BONE).l, .5 - k * .1, {}, k * .12) } fx.star(p[0], p[1], p[2], .8, 0xf6e4b0, .22); fx.add(NOTE, p[0], p[1], p[2], some(1), 1, some(1), 1, .18, .12, 0, .6, BONE, 1)
    // Four words on paper fly over, circle him and lift him out of the world.
    fx.run(1.5, u => { for (let k = 0; k < 4; k++) { const fly = clamp(u * 4.2 - k * .16), b = k * 1.571 + u * 9, r = .75 * (1 - clamp((u - .62) / .38) * .75), up = clamp((u - .5) / .5), cx = tx + cos(b) * r, cz = tz + sin(b) * r, cy = .8 + up * up * 2.6 + .1 * sin(u * 20 + k); w.piece(slip, p[0] + (cx - p[0]) * fly, p[1] + (cy - p[1]) * fly + .5 * hump(fly) * (fly < 1 ? 1 : 0), p[2] + (cz - p[2]) * fly, { yaw: fly < 1 ? Math.atan2(tz - p[2], tx - p[0]) + u * 14 : b, roll: .15 * sin(u * 17 + k), size: 1.15, gone: clamp((u - .84) / .16) }) } })
    fx.after(.5, () => { fx.pillar(tx, tz, .6, 3.6, PALE, .9, .4); fx.soul(tx, .8, tz, PALE, .6); fx.soul(tx + .2, .5, tz, PALE, .35, .15); fx.rune(tx, tz, 1.05, BONE, 1, { sides: 8, spin: -.7 }); fx.rise(tx, tz, .8, PALE, 14, .1, 1.3) }); fx.streak(BONE, .08, .3, (u, o) => { o.x = p[0] + (tx - p[0]) * u; o.y = p[1] + (.9 - p[1]) * u + .4 * hump(u); o.z = p[2] + (tz - p[2]) * u }, { kind: LIGHTLINE, tail: .5, head: false })
  }
}
