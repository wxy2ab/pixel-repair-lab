// Our towers: they rise out of a scaffold, look where the enemy is, draw back when they fire, and carry their crews. Whatever is done to
// one can be seen on it: ice that has grown up its walls, chains with a lock, a heap of boulders, hexed heads that hang down.
import { type PadJam, type Tower } from '../../hero-towers/engine'
import type { TowerKind } from '../../hero-towers/types'
import { TOWERS } from '../../hero-towers/towers'
import { ARMS } from '../art/arms'
import type { Crew, TowerKin } from '../art/kin'
import type { ClipName } from '../art/moves'
import { Actor, blowAt } from '../scene/actor'
import { HUSH } from '../scene/domes'
import { ink, type Paint } from '../scene/fx'
import { CIRCLE, FROST, POOL } from '../scene/marks'
import { DROP, DUST, EMBER, FLAKE, NOTE, RISE, SMOKE, STAR, WISP } from '../scene/motes'
import { DIMMED, FLASH, HASTE, HEXED, RAGING, SHINING, SNOWY } from '../scene/skin'
import { breathe } from './breath'
import { clamp, cos, ease, hypot, max, min, random, sin, some, springy, toward, type World, yawOf } from './world'

/** Towers stand on the footing of their pad. */
export const FLOOR = .25
/** Metres a pad is drawn wider under a taller tower: level 1 to 4, and specialised. */
export const PAD_WIDE = [1.04, 1.09, 1.14, 1.2, 1.28]
export const rankOf = (t: Tower) => (t.spec ? 5 : t.level) - 1
interface Hand { a: Actor; c: Crew; seed: number; mood: number }
export interface TowerSight { t: Tower; pad: number; kin: TowerKin; a: Actor; crew: Hand[]; key: string; x: number; z: number; tall: number; wide: number; base: number; aim: number; age: number; from: number; fired: number; shook: number; tone: Paint; shine: number; ice: number; iceHit: number; droop: number; brave: number; snow: number; pitch: number; seen: boolean; pushX: number; pushZ: number; push: number }
const at = [0, 0, 0]
const AIM: Partial<Record<TowerKind, number>> = { cannon: .22, bomb: .55, rocket: .6, ballista: .18, archer: .3, elves: .3, watchtower: .3 }
export class Towers {
  readonly all = new Map<number, TowerSight>(); private readonly facing: number[]
  constructor(private readonly w: World) {
    const { map } = w.engine.level
    // Doors look towards the road they guard.
    this.facing = map.pads.map(p => { let best = 1e9, yaw = 0; for (const path of map.paths) for (const q of path) { const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < best) { best = d; yaw = Math.atan2(q.z - p.z, q.x - p.x) } } return yaw })
  }
  get(pad: number) { return this.all.get(pad) }
  at(x: number, z: number) { for (const s of this.all.values()) if (hypot(s.x - x, s.z - z) < .6) return s; return null }
  /** Where the tower stands that this battle calls by its number. */
  of(id: number) { for (const s of this.all.values()) if (s.t.id === id) return s; return null }
  tallAt(pad: number) { const s = this.all.get(pad); return s ? FLOOR + s.tall : 0 }
  /** Where a shot leaves it. Several barrels take turns. */
  muzzle(s: TowerSight, out: { x: number; y: number; z: number }) {
    const { points } = s.a.form; const names = ['muzzle', 'muzzle2', 'muzzle3', 'muzzle4'].filter(n => points[n]), shooters = s.crew.filter(h => h.c.does === 'shoot' || h.c.does === 'cast')
    if (names.length) s.a.point(this.w.crowd, names[s.fired % names.length], at); else if (shooters.length) { const h = shooters[s.fired % shooters.length]; h.a.point(this.w.crowd, h.a.form.points.muzzle ? 'muzzle' : 'tip', at) } else s.a.point(this.w.crowd, points.glow ? 'glow' : points.top ? 'top' : 'none', at)
    out.x = at[0]; out.y = at[1]; out.z = at[2]; return out
  }
  /** It is struck, and trembles away from the blow. */
  strike(s: TowerSight, dx: number, dz: number, much: number) { const l = hypot(dx, dz) || 1; s.pushX = dx / l; s.pushZ = dz / l; s.push = min(1, s.push + much) }
  shine(s: TowerSight) { s.shine = 1 }
  /** They are built anew, in whatever they wear now. */
  redress() { this.all.clear() }

  private raise(t: Tower, pad: number, old: TowerSight | undefined, key: string): TowerSight {
    const { w } = this, rank = rankOf(t), kin = w.roster.tower(t.kind, (rank + 1) as 1, t.spec, t.neutral ? undefined : w.finery.towers[t.kind]), form = w.crowd.form(kin.model), a = old?.kin.model === kin.model ? old.a : new Actor(form, 1, (pad * .618034) % 1), base = old?.base ?? this.facing[pad] ?? 0; a.yaw = kin.round ? base : base
    const spec = t.spec ? TOWERS[t.kind].specs.find(s => s.id === t.spec) : null, tone = spec?.color ?? TOWERS[t.kind].color
    const crew = kin.crew.map((c, k): Hand => { const h = new Actor(w.crowd.form(c.model), (c.size ?? 1) * w.grand, (pad * .37 + k * .29 + .11) % 1); h.yaw = base + (c.yaw ?? 0); h.rank = rank; return { a: h, c, seed: (k * .37 + pad * .21) % 1, mood: 0 } })
    return { t, pad, kin, a, crew, key, x: t.x, z: t.z, tall: form.tall * w.grand, wide: min(1.5, form.wide) * w.grand, base, aim: old?.aim ?? base, age: old && old.t.id === t.id ? 0 : t.buildT > 0 ? 0 : 9, from: old && old.t.id === t.id ? clamp(old.tall / form.tall, .5, 1.2) : .2, fired: 0, shook: 0, tone, shine: old && old.t.id === t.id ? 1 : 0, ice: 0, iceHit: 0, droop: 0, brave: 0, snow: old?.snow ?? 0, pitch: 0, seen: false, pushX: 1, pushZ: 0, push: 0 }
  }
  frame() {
    const { w } = this, { engine } = w
    engine.towers.forEach((t, pad) => { let s = this.all.get(pad); if (!t) { if (s) this.all.delete(pad); return } const key = `${t.id} ${rankOf(t)} ${t.spec}`; if (!s || s.key !== key) this.all.set(pad, s = this.raise(t, pad, s, key)); this.draw(s, t) })
  }
  private draw(s: TowerSight, t: Tower) {
    const { w } = this, { dt, now, fx, engine, crowd } = w, { a, kin } = s, { marks } = fx, jam = engine.jamOf(s.pad), building = t.buildT > 0, off = t.disabledT > 0 || !!engine.jammed(t), frozen = jam?.mode === 'ice', target = t.target >= 0 ? w.foes.get(t.target) : undefined
    s.age += dt; s.tall = a.form.tall * w.grand; s.wide = min(1.5, a.form.wide) * w.grand
    // Rises out of its scaffold; a higher storey springs up from the old size.
    const works = max(.01, t.works || .01), done = building ? 1 - t.buildT / works : 1, grown = building ? (t.level === 1 && !t.spec ? .12 + .88 * ease(done) : 1) : s.from + (1 - s.from) * springy(s.age / .42), size = w.grand
    // Where it looks.
    const idle = s.base + sin(now * .35 + s.pad * 2) * .7, want = off ? s.aim : t.target >= 0 && t.aim !== undefined ? yawOf(t.aim) : idle, turnBy = want - s.aim, d = turnBy - Math.round(turnBy / 6.28319) * 6.28319; s.aim += d * min(1, dt * (t.target >= 0 ? 10 : 1.6))
    if (target) { const far = hypot(target.x - s.x, target.z - s.z), rise = target.y + target.tall * .5 - (FLOOR + s.tall * .8); s.pitch += (clamp(Math.atan2(rise, far), -.8, .8) - s.pitch) * min(1, dt * 8) } else s.pitch += ((AIM[t.kind] ?? 0) - s.pitch) * min(1, dt * 3)
    if (kin.aims) { let turn = s.aim - a.yaw; turn -= Math.round(turn / 6.28319) * 6.28319; a.n[14] = turn; a.n[15] = kin.tilt ? s.pitch * kin.tilt : 0 }
    s.droop = toward(s.droop, off && !frozen ? 1 : 0, dt * 4); s.brave = toward(s.brave, t.buffT > 0 ? 1 : 0, dt * 3); s.shine = max(0, s.shine - dt * 1.15); s.push *= Math.exp(-dt * 6); s.iceHit = max(0, s.iceHit - dt * 5)
    // What it does: draws before a shot, throws itself back at it.
    const windup = kin.windup ?? .3, blow = building || off ? 0 : blowAt(t.cooldown > 0 || t.target >= 0 ? t.cooldown : 9, t.target >= 0 ? windup : 0, t.fireAnim, .5); if (t.fireAnim < s.shook - .02) s.fired++; s.shook = t.fireAnim
    const pace = (kin.round ? 1 / kin.round : .22) * (frozen ? 0 : off ? .15 : 1 + s.brave * 1.3); a.tick(now, dt, off && !frozen && a.has('stun') ? 'stun' : 'idle', pace, blow > 0 ? 'hit' : null, blow)
    a.rank = t.spec ? this.trained(t) : 0; a.side = 0; if (s.push > .01) a.jolt(s.pushX, s.pushZ, s.push * .12)
    const top = FLOOR - (building && t.level === 1 && !t.spec ? (1 - ease(done)) * s.tall * .82 : 0), tremble = building ? sin(now * 47 + s.pad) * .006 : jam?.mode === 'seal' ? sin(now * 23) * .004 : 0
    a.n[3] = size; a.squash = building ? 1 : grown; a.place(s.x + tremble, top, s.z)
    // Snow lies on it where it snows; ice closes over it when somebody freezes it.
    s.snow = toward(s.snow, w.light.weather.x > .3 ? 1 : 0, dt * .1); s.ice = toward(s.ice, frozen ? .55 + .45 * (jam!.left / max(1, jam!.total)) : 0, dt * (frozen ? 3 : 2.4))
    let bits = 0; if (s.brave > .3) bits |= HASTE; if (t.disabledT > 0) bits |= HEXED; if (t.dimT > 0) bits |= DIMMED; if (s.shine > 0) bits |= SHINING; if (s.snow > .5) bits |= SNOWY; if (t.kind === 'fire' && t.buffT > 0) bits |= RAGING
    a.mood(s.ice, 0, 0, 0); a.marks(bits, s.shine > 0 ? 1 - s.shine : 0, 0); a.n[FLASH] = s.shine > 0 ? 1 - s.shine : 0; if (off && !frozen) a.wash(.82, .78, .86); else a.n[31] = 0
    s.seen = crowd.put(a.form, a.n); marks.shade(s.x, s.z, max(1, s.wide) * 1.25, .34); if (!s.seen && !w.near(s.x, 2, s.z, 3)) return
    this.men(s, t, { off, frozen, building, blow, target: !!target }); if (building) this.works(s, t, done); if (!building && !off) breathe(w, a, { tone: s.tone, size: .8 + s.tall * .1, much: 1 + s.brave })
    this.moods(s, t); if (jam) this.jam(s.pad, s.x, s.z, s, jam)
  }
  /** 1 as soon as it is specialised, 2 with half of its skills trained, 3 with nearly all of them. */
  private trained(t: Tower) { const spec = TOWERS[t.kind].specs.find(s => s.id === t.spec); if (!spec) return 1; let all = 0, got = 0; for (const s of spec.skills) { all += 3; got += min(3, t.ranks[s.id] ?? 0) } return got >= all * .85 ? 3 : got >= all * .42 ? 2 : 1 }
  private men(s: TowerSight, t: Tower, { off, frozen, building, blow, target }: { off: boolean; frozen: boolean; building: boolean; blow: number; target: boolean }) {
    const { w } = this, { now, dt, crowd } = w, { a } = s; if (building) return
    for (const h of s.crew) {
      const { c } = h, m = h.a, yaw = c.rides && s.kin.aims ? s.aim : s.kin.round ? s.base : a.yaw, cc = cos(yaw), ss = sin(yaw), x = s.x + (c.at[0] * cc - c.at[2] * ss) * w.grand, z = s.z + (c.at[0] * ss + c.at[2] * cc) * w.grand
      const free = !c.rides && (c.does === 'shoot' || c.does === 'cast' || c.does === 'watch'), look = target && !off ? (free ? s.aim : yaw + (c.yaw ?? 0)) : yaw + (c.yaw ?? 0) + sin(now * .4 + h.seed * 9) * .35; if (!frozen) m.face(look, dt, 7)
      let loop: ClipName = 'idle', rate = .4 + h.seed * .1, over: ClipName | null = null, when = 0
      if (off && !frozen) { loop = 'stun'; rate = .6 } else if (s.brave > .3 && !target) loop = 'cheer'; else if (c.does === 'work' || c.does === 'load' && blow === 0 && t.cooldown > .2 && target) { loop = m.has('work') ? 'work' : 'idle'; rate = .8 + s.brave * .7 } else if (target && m.has('guard')) loop = 'guard'
      if ((c.does === 'shoot' || c.does === 'cast') && blow > 0) { over = c.does === 'cast' && m.has('cast') ? 'cast' : 'hit'; when = blow }
      m.tick(now, frozen ? 0 : dt, loop, rate, over, when); if (free && target && !off) m.aim(m.yaw, clamp(s.pitch, -.6, .5) * .8, dt)
      m.place(x, FLOOR + c.at[1] * w.grand * (a.n[22] || 1), z); m.mood(frozen ? min(1, s.ice * 1.2) : 0, 0, 0, 0); m.marks(t.dimT > 0 ? DIMMED : s.brave > .3 ? HASTE : 0); crowd.put(m.form, m.n)
    }
  }
  /** A building site: poles and planks around it, dust, blows of the hammer. */
  private works(s: TowerSight, t: Tower, done: number) {
    const { w } = this, { fx } = w, fade = done > .86 ? (1 - done) / .14 : min(1, done * 9), high = max(1, Math.ceil(s.tall * .62)), wide = max(.86, s.wide * .92)
    for (let k = 0; k < high; k++) if (done * (high + .6) > k * .55) w.piece(ARMS.scaffold, s.x, FLOOR + k * .98 - (1 - fade) * .5, s.z, { yaw: s.base + k * Math.PI / 2, size: wide * (.4 + .6 * fade), squash: 1 / wide })
    if (w.often(9)) { const a = random() * 6.28; fx.motes.add(DUST, s.x + cos(a) * wide, .3 + random() * s.tall * done, s.z + sin(a) * wide, some(.4), .3, some(.4), .7, .12, .4, 0, 1, 0xd2bc94, .5) }
    if (w.often(5)) { const a = random() * 6.28, y = .4 + random() * s.tall * done; fx.star(s.x + cos(a) * wide * .8, y, s.z + sin(a) * wide * .8, .22, 0xffe0a0, .12) }
  }
  /** Spells and orders that lie upon it. */
  private moods(s: TowerSight, t: Tower) {
    const { w } = this, { now, fx } = w, { marks, motes, domes } = fx, top = FLOOR + s.tall
    if (t.disabledT > 0) {
      // Hexed: a circle of signs, violet smoke, and heavy heads.
      marks.put(CIRCLE, s.x, s.z, 1.5, ink(0x9a6ae0).l, .8 * min(1, t.disabledT * 2), { own: 6, own2: -.9 }); if (w.often(7)) { const a = random() * 6.28; motes.add(SMOKE, s.x + cos(a) * .8, .4 + random() * s.tall, s.z + sin(a) * .8, some(.3), .5, some(.3), 1.2, .16, .6, -.1, .8, 0x4a3566, .6) } if (w.often(1.6)) motes.add(WISP, s.x + some(1), top, s.z + some(1), 0, .5, 0, 1.1, .2, .06, -.2, .4, 0xb48cff, .9)
      for (let k = 0; k < 3; k++) { const q = now * 1.7 + k * 2.09; motes.add(STAR, s.x + cos(q) * .62, top + .28, s.z + sin(q) * .5, 0, 0, 0, .045, .22, .2, 0, 0, 0xc8a8ff, 1.2) }
    }
    if (t.hushT > 0) { domes.ball(HUSH, s.x, FLOOR + s.tall * .5, s.z, max(1.25, s.tall * .62), [.55, .58, .66], .4, { high: 1, own: .4 }); if (w.often(1.4)) motes.add(NOTE, s.x + some(1.6), top, s.z + some(1.6), 0, -.6, 0, 1.1, .15, .08, .2, .3, 0x9aa0ac, .9) }
    if (t.dimT > 0 && w.often(8)) { const a = random() * 6.28; motes.add(SMOKE, s.x + cos(a) * .9, top - random() * .9, s.z + sin(a) * .9, some(.25), .05, some(.25), 1.6, .34, .85, 0, .4, 0xaeb6c0, .5) }
    if (t.buffT > 0) {
      // A war order: a pennant on top, steam from every joint, sparks around the footing.
      w.piece(ARMS.pennant, s.x, top - .22, s.z, { yaw: s.base + .4, size: 1.05 * springy((t.buffT > 0 ? s.brave : 0)), when: now * .5 % 1, tint: ink(s.tone).p }); marks.put(CIRCLE, s.x, s.z, 1.42, ink(0xf0b050).l, .5, { own: 8, own2: 1.8 })
      if (w.often(5)) motes.add(RISE, s.x + some(1.7), .4 + random() * .8, s.z + some(1.7), 0, 1.3, 0, .8, .13, .17, 0, .3, 0xf4c468, 1.1); if (w.often(4)) { const a = random() * 6.28; motes.add(DUST, s.x + cos(a) * s.wide * .7, FLOOR + s.tall * (.4 + random() * .4), s.z + sin(a) * s.wide * .7, cos(a) * 1.4, .5, sin(a) * 1.4, .6, .08, .38, 0, 1.8, 0xf0f0ea, .5) }
    }
  }

  // ---- what bosses and rivals have thrown upon a pad -----------------------------------------------------------
  private readonly chips = new Map<number, { hit: number; seen: number; mode: string; since: number }>()
  chip(pad: number) { const c = this.chips.get(pad); if (c) c.hit = 1; const s = this.all.get(pad); if (s) s.iceHit = 1 }
  jam(pad: number, x: number, z: number, s: TowerSight | null, jam: PadJam | { mode: 'ice'; left: number; total: number; cost: number }) {
    const { w } = this, { fx, now, dt } = w, { marks, motes, strands } = fx; let c = this.chips.get(pad); if (!c || c.mode !== jam.mode || w.now - c.seen > .3) this.chips.set(pad, c = { hit: 0, seen: now, mode: jam.mode, since: now }); c.seen = now; c.hit = max(0, c.hit - dt * 5)
    const came = min(1, (now - c.since) * 3.2), tall = s ? s.tall : 1.1, wide = s ? max(.8, s.wide) : .9, shake = c.hit > 0 ? sin(c.hit * 40) * .05 * c.hit : 0, share = jam.left / max(1, jam.total)
    if (jam.mode === 'rubble') {
      // As many boulders as it still takes blows; the outer ones go first. Where a tower stands they lie against its walls, with splinters and planks between them.
      for (let k = 0; k < jam.left; k++) {
        const a = k * 2.4 + pad; let r: number, y: number, size: number
        if (s) { const upper = k < 3 && jam.left > 2; r = wide * (upper ? .8 : 1.02 + (k % 3) * .1); y = upper ? .72 : .1 + (k % 2) * .14; size = upper ? .98 : 1.12 + (k * 7 % 5) * .08 } else { const inner = k < 3; r = inner ? .32 * (k ? 1 : 0) : .82 + (k % 3) * .17; y = inner ? .5 + (k === 0 ? .52 : 0) : .12 + (k % 2) * .2; size = inner ? 1.02 : .68 + (k * 7 % 5) * .06 }
        w.piece(ARMS.boulder, x + cos(a) * r + shake, y - .15 + (1 - came) * 1.4, z + sin(a) * r, { yaw: a * 3, pitch: k * .8, size: size * (.4 + .6 * came), seed: (k * .27 + pad * .13) % 1 })
        for (let q = 0; q < 2; q++) { const b = a + .5 + q * .42, far = r + .3 + q * .16; w.piece(q && k % 2 ? ARMS.plank : ARMS.brick, x + cos(b) * far, .07 + (s ? .02 : 0), z + sin(b) * far, { yaw: b * 5, roll: .18 * (q ? 1 : -1), pitch: .1, size: 1.05 * came, seed: (k * .31 + q * .4) % 1 }) }
      }
      marks.shade(x, z, 1.7, .4); if (w.often(1.2)) motes.add(DUST, x + some(1.4), .7, z + some(1.4), 0, .3, 0, 1.2, .14, .5, 0, .5, 0xbfa680, .4)
    } else if (jam.mode === 'ice') {
      // Crystals have grown up its walls: as many as it still takes blows, breaking off one after the other. Icicles hang from its eaves.
      const many = max(jam.total, 6), left = Math.ceil(many * share); marks.put(FROST, x, z, 2.1 * came, [.8, .95, 1.1], .95, { turn: pad }); w.fx.marks.put(POOL, x, z, 2.4, [.35, .6, .85], .3)
      for (let k = 0; k < left; k++) { const a = k * 2.399 + pad, ring = k % 3, r = wide * (ring === 2 ? .52 : .86) + shake * (k % 2 ? 1 : -1), y = ring === 2 ? tall * .38 : ring === 1 ? tall * .12 : -.05; w.piece(ARMS.crystals, x + cos(a) * r, FLOOR + y - .1, z + sin(a) * r, { yaw: a, size: (ring === 2 ? tall * .34 : tall * .46) * came * (.86 + (k * 7 % 5) * .07), seed: (k * .23 + pad * .17) % 1 }) }
      if (s) for (let k = 0; k < 7; k++) { const a = k * .8976 + pad; w.piece(ARMS.icicle, x + cos(a) * wide * .72, FLOOR + tall * .72, z + sin(a) * wide * .72, { yaw: a, size: 1.25 * came * (.7 + share * .3), seed: (k * .31 + pad * .2) % 1 }) }
      if (w.often(7)) { const a = random() * 6.28; motes.add(random() < .7 ? FLAKE : DUST, x + cos(a) * wide * 1.2, FLOOR + random() * tall, z + sin(a) * wide * 1.2, some(.2), -.3, some(.2), 1.5, .07, random() < .7 ? .05 : .45, 0, .5, 0xe8f5fc, .6) } if (share < .7 && w.often(3 * (1 - share))) motes.add(DROP, x + some(wide * 1.6), FLOOR + tall * .5, z + some(wide * 1.6), 0, -.3, 0, .8, .05, .04, 6, .1, 0xbfe4f4, 1)
    } else {
      // Sealed: heavy chains round about, a lock with a burning eye, and signs that crawl over the ground.
      const rings = max(2, Math.round(tall / 1.15)), beat = .5 + .5 * sin(now * 3)
      for (let k = 0; k < rings; k++) { const u = k / max(1, rings - 1), y = FLOOR + tall * (.16 + .54 * u); w.piece(ARMS.chain, x + shake, y + (1 - came) * 1.6, z, { yaw: now * (k % 2 ? .05 : -.05) + k, pitch: (k % 2 ? .13 : -.13) + shake, size: (s ? wide * (.94 - .2 * u) : wide) * (2 - came), seed: .3 }) }
      for (let k = 0; k < 3; k++) { const a = pad + k * 2.094; strands.span(x + cos(a) * wide * .72, FLOOR + tall * .66, z + sin(a) * wide * .72, x + cos(a) * 1.75, .05, z + sin(a) * 1.75, .09, [.2, .18, .26], 1, 10, .06 + .02 * sin(now * 5 + k), .2); w.piece(ARMS.nail, x + cos(a) * 1.75, .2, z + sin(a) * 1.75, { yaw: a, pitch: -1.2, size: 1.3 }) }
      const face = Math.atan2(w.eye.at.z - z, w.eye.at.x - x); w.piece(ARMS.lock, x + cos(face) * wide * .98, FLOOR + tall * .44, z + sin(face) * wide * .98, { yaw: face, size: 1.35 * came, when: now * .3 % 1 }); marks.put(CIRCLE, x, z, 1.85, ink(0xa070f0).l, .6 + .35 * beat, { own: 5, own2: .7 }); marks.put(CIRCLE, x, z, 1.3, ink(0xd0a8ff).l, .5, { own: 3, own2: -1.2 })
      if (w.often(6)) { const a = random() * 6.28; motes.add(EMBER, x + cos(a) * 1.5, .1, z + sin(a) * 1.5, 0, 1.3, 0, .9, .07, .02, -.2, .3, 0xb884ff, 1.5) }
    }
  }
}
