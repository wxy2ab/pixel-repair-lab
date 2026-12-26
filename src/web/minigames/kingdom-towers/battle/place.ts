// What stands on the ground and belongs to somebody: the castle, the footings the towers are built upon, walls the hero raises, sealed
// caves, trees and rocks that are cut down for gold, and what an earthquake does to all of it.
import type { Barrier, PadJam, PadState } from '../../hero-towers/engine'
import type { BarrierKind } from '../../hero-towers/hero'
import { ARMS } from '../art/arms'
import type { TowerKin } from '../art/kin'
import type { ClipName } from '../art/moves'
import { Actor } from '../scene/actor'
import { CRACKS, RING, WARN } from '../scene/marks'
import { DUST, FIRE, GLOW, LEAFLET, SMOKE, SPARK } from '../scene/motes'
import { FLASH, SHINING, TURN } from '../scene/skin'
import { breathe } from './breath'
import { type Emergence, Gates } from './gates'
import { FLOOR, PAD_WIDE, rankOf } from './towers'
import { clamp, cos, hypot, max, min, random, sin, some, springy, type World, yawOf } from './world'
import { times } from '../art/moves'
import { about } from '../scene/actor'

const WALLS: Record<BarrierKind, number> = { barricade: 0x8a6238, spikes: 0x7a5a3a, stonewall: 0x9a8f80, archwall: 0x9a8f80, cannonwall: 0x9a8f80, fortress: 0x9a8f80 } as Record<BarrierKind, number>
interface Fell { t: number; dir: number; shake: number; down: boolean; kind: string }
interface Wall { a: Actor; b: Barrier; age: number; hp: number; hit: number; kind: BarrierKind; aims: boolean; x: number; z: number }
export class Place {
  readonly gates: Gates; private readonly pads: { was: PadState; kind: '' | 'rise' | 'repair' | 'sink'; t: number; wide: number; a: Actor; ruin: Actor; turn: number }[]
  private castle!: { kin: TowerKin; a: Actor; crew: { a: Actor; c: TowerKin['crew'][number]; seed: number }[]; level: number; grown: number; from: number }; private castleHit = 0; private castleHurt = 0; private readonly wings: Actor[] = []; private readonly lost: number
  private readonly walls = new Map<number, Wall>(); private readonly nodes = new Map<number, Fell>(); private readonly caves: { a: Actor; shake: number; open: boolean; x: number; z: number }[]; private readonly stumps: { x: number; z: number; r: number; seed: number }[] = []; private readonly quakes: { x: number; z: number; r: number; seed: number }[] = []
  /** How hard the ground has cracked where a road used to be. */
  private readonly broken = new Set<number>()
  constructor(private readonly w: World) {
    const { engine, roster, crowd } = w, { map } = engine.level, pad = roster.thing('pad'), ruin = roster.thing('ruinpad')
    this.gates = new Gates(w); this.lost = engine.maxLives
    this.pads = map.pads.map((p, k) => { const turn = ((k * 2.39) % 1) * .4 - .2, a = new Actor(crowd.form(pad), 1, (k * .37) % 1), r = new Actor(crowd.form(ruin), 1, (k * .53) % 1); a.yaw = yawOf(turn); r.yaw = yawOf(turn * 7); const t = engine.towers[k]; return { was: engine.padState[k], kind: '' as const, t: 0, wide: t ? PAD_WIDE[rankOf(t)] : 1, a, ruin: r, turn } })
    this.caves = map.caves.map((c, k) => { const a = new Actor(crowd.form(roster.thing('cave:sealed')), 1, .4); a.yaw = yawOf(c.rot); return { a, shake: 0, open: !!engine.caveOpen[k], x: c.x, z: c.z } })
    const { castle } = map.scene, wing = (name: string, k: number, x: number, z: number, rot: number) => { const a = new Actor(crowd.form(roster.thing(name)), 1, (k * .37 + .1) % 1); a.yaw = yawOf(rot); a.place(x, 0, z); this.wings.push(a) }
    castle.walls.forEach((g, k) => wing('greatwall', k, g.x, g.z, g.rot)); castle.towers.forEach((g, k) => wing('walltower', k, g.x, g.z, castle.rot))
    this.build(engine.castleLevel)
    for (const node of engine.nodes) if (!node.alive && node.decor >= 0) { w.country.hide(node.decor); if (node.kind === 'wood') this.stump(node.x, node.z, node.r) }
    for (const [k, d] of map.detours.entries()) if (engine.live[d.alt]) this.rend(k)
  }
  emerge(path: number, dist: number, lateral: number, tall: number, flyer: boolean, giant: boolean): Emergence | null { return this.gates.emerge(path, dist, lateral, tall, flyer, giant) }
  arrive(path: number, big: boolean) { this.gates.arrive(path, big) }
  /** How wide the footing of a pad is drawn just now. */
  wideAt(pad: number) { return this.pads[pad]?.wide ?? 1 }

  // ---- the castle -------------------------------------------------------------------------------------------
  /** On the title page it is a castle for giants. */
  private get big() { return this.w.grand ** 1.6 }
  private build(level: number) {
    const { w } = this, { castle } = w.engine.level.map.scene, kin = w.roster.castle(castle.style, clamp(level, 1, 4) as 1, w.finery.castle), a = new Actor(w.crowd.form(kin.model), this.big, .4), old = this.castle; a.yaw = yawOf(castle.rot)
    this.castle = { kin, a, level, grown: old ? 0 : 1, from: old ? clamp(old.a.form.tall / a.form.tall, .6, 1) : 1, crew: kin.crew.map((c, k) => { const h = new Actor(w.crowd.form(c.model), (c.size ?? 1) * this.big, (k * .29 + .1) % 1); h.yaw = a.yaw + (c.yaw ?? 0); h.rank = level - 1; return { a: h, c, seed: (k * .37) % 1 } }) }
  }
  redress() { this.build(this.w.engine.castleLevel); this.castle.grown = 1 }
  hitCastle(lives: number) { this.castleHit = min(1, .5 + lives * .1); this.castleHurt = 1 }
  /** Where the gate is, and how high the building. */
  get keep() { const { x, z, rot } = this.w.engine.level.map.scene.castle; return { x, z, rot, tall: this.castle.a.form.tall } }
  castleSpot(name: string, out: number[]) { const gun = this.castle.crew.find(h => h.c.does === 'gun'); return (gun ?? this.castle).a.point(this.w.crowd, name, out) }
  private drawCastle() {
    const { w, big } = this, { engine, now, dt, fx } = w, { castle: site } = engine.level.map.scene, c = this.castle, { a, kin } = c
    if (engine.castleLevel > c.level) { this.build(engine.castleLevel); const top = this.castle.a.form.tall; fx.wave('gold', site.x, site.z, 4.2); fx.coil(site.x, site.z, 3.2, top, 0xffd98a, 0xfff2cc, 1.1, 1.4, .22); fx.rise(site.x, site.z, 3.6, 0xffd98a, 26, 2, 1.8); fx.skirt(site.x, site.z, 3.6, 18); fx.after(.5, () => fx.hit('gold', site.x, top, site.z, 1.8, false)); w.shake(.12); return }
    c.grown = min(1, c.grown + dt * 1.6); this.castleHit = max(0, this.castleHit - dt * 1.3); this.castleHurt = max(0, this.castleHurt - dt * 2.2); const since = engine.castleShotT, turned = clamp(1 - (since - 1.2) / .6), aim = yawOf(engine.castleAimAngle); let d = (aim - a.yaw) * 1; d -= Math.round(d / 6.28319) * 6.28319
    if (kin.aims) a.n[14] += (d * turned - a.n[14]) * min(1, dt * 8); a.tick(now, dt, 'idle', kin.round ? 1 / kin.round : .2, c.level > 1 && since < .55 ? 'hit' : null, .45 + .55 * since / .55)
    a.squash = c.from + (1 - c.from) * springy(c.grown); a.place(site.x + sin(now * 60) * this.castleHit * .1, 0, site.z + cos(now * 47) * this.castleHit * .06); a.marks(c.grown < 1 ? SHINING : 0, 0); a.n[FLASH] = c.grown < 1 ? c.grown : this.castleHurt * .35; w.crowd.put(a.form, a.n, true); fx.marks.shade(site.x, site.z, a.form.wide * 1.05, .38); breathe(w, a, { tone: 0xffcf80, size: 1.5, much: 1 })
    for (const wing of this.wings) { wing.marks(0); wing.tick(now, dt, 'idle', .2); wing.n[0] = wing.n[0]; w.crowd.put(wing.form, wing.n); breathe(w, wing, { size: 1.3 }) }
    for (const h of c.crew) {
      if (h.c.does === 'gun') { const cc = cos(a.yaw), ss = sin(a.yaw), x = site.x + (h.c.at[0] * cc - h.c.at[2] * ss) * big, z = site.z + (h.c.at[0] * ss + h.c.at[2] * cc) * big; h.a.face(since < 2.2 ? aim : a.yaw, dt, 9); h.a.tick(now, dt, 'idle', .2, since < .55 ? 'hit' : null, .45 + .55 * since / .55); h.a.place(x, h.c.at[1] * a.squash * big, z); h.a.marks(0); w.crowd.put(h.a.form, h.a.n); continue }
      const yaw = h.c.rides ? a.yaw + a.n[14] : a.yaw, cc = cos(yaw), ss = sin(yaw), x = site.x + (h.c.at[0] * cc - h.c.at[2] * ss) * big, z = site.z + (h.c.at[0] * ss + h.c.at[2] * cc) * big, foe = w.foes.nearest(x, z, 11); h.a.face(foe ? Math.atan2(foe.z - z, foe.x - x) : a.yaw + (h.c.yaw ?? 0) + sin(now * .3 + h.seed * 9) * .4, dt, 4)
      let loop: ClipName = 'idle'; if (engine.phase === 'won') loop = 'cheer'; else if (h.c.does === 'work') loop = 'work'; else if (foe) loop = 'guard'; h.a.tick(now, dt, loop, .45); h.a.place(x, h.c.at[1] * (a.n[22] || 1) * big, z); h.a.marks(0); w.crowd.put(h.a.form, h.a.n)
    }
    // The more of its lives are gone, the worse it looks: first smoke from the roofs, then flames from the windows.
    const left = engine.lives / max(1, this.lost); if (left < .75) { const bad = clamp((.75 - left) / .75), top = a.form.tall; if (w.often(3 + bad * 10)) fx.motes.add(SMOKE, site.x + some(2.6), top * (.45 + random() * .4), site.z + some(2.2), .3 + some(.3), 1.1 + random() * .5, some(.3), 2.4 + random(), .3, 1.5, -.1, .5, bad > .5 ? 0x3e3834 : 0x6a625a, .5); if (left < .45 && w.often(18 * bad)) { const q = Math.floor(random() * 4) * 1.57 + .6; fx.motes.add(FIRE, site.x + cos(q) * a.form.wide * .5 + some(.4), top * (.25 + .2 * (Math.floor(random() * 2))), site.z + sin(q) * a.form.wide * .5 + some(.4), some(.2), 1.2 + random() * .8, some(.2), .5, .16, .55, -.7, .7, 0xff8834, 1.25) } }
  }

  // ---- footings ----------------------------------------------------------------------------------------------
  private drawPads() {
    const { w } = this, { engine, fx, now, dt, crowd } = w, { map } = engine.level, { marks } = fx, doomed = engine.doomedPads(), beat = .5 + .5 * sin(now * 6)
    this.pads.forEach((s, k) => {
      const p = map.pads[k], state = engine.padState[k], t = engine.towers[k]
      if (state !== s.was) {
        const was = s.was; s.was = state; s.t = 0
        if (state === 'open') { s.kind = was === 'hidden' ? 'rise' : 'repair'; if (was === 'hidden') { fx.quake(p.x, p.z, 1.7); fx.ring(p.x, p.z, .4, 2.5, 0xa8dcee, .6); w.shake(.08) } else { fx.wreck(p.x, .5, p.z, 0xa89a86, 9, .8); fx.coil(p.x, p.z, 1.2, 1.6, 0xffe6a8, 0xffffff, .6); fx.ring(p.x, p.z, .4, 2, 0xfff2c0, .45); fx.skirt(p.x, p.z, 1.3, 9) } }
        else if (state === 'hidden') { s.kind = 'sink'; s.t = .3; fx.wave('arcane', p.x, p.z, 1.8) } else if (state === 'gone') { s.kind = 'sink'; fx.quake(p.x, p.z, 2.1, 1.3); fx.ring(p.x, p.z, .3, 2.8, 0x8a7054, .7, .8); w.shake(.22); for (let i = 0; i < 6; i++) w.debris.toss(ARMS.brick, p.x + some(1.4), .5, p.z + some(1.4), some(4), 4 + random() * 3, some(4), { size: 1.5 }) }
      }
      s.t += dt; let size = 1, y = 0; if (s.kind === 'sink') { const u = min(1, s.t / 1.1); size = 1 - u * .35; y = -u * 1.5 + sin(now * 50) * .03 * (1 - u); if (w.often(20)) fx.motes.add(DUST, p.x + some(2.2), .1, p.z + some(2.2), 0, 1.1, 0, .8, .2, .8, 0, .8, 0x9a8468, .55); if (u >= 1) s.kind = '' } else if (s.kind) { const u = min(1, s.t / (s.kind === 'rise' ? .9 : .45)); size = springy(u); y = s.kind === 'rise' ? -(1 - u) * .7 : 0; if (u >= 1) s.kind = '' }
      s.wide += ((t ? PAD_WIDE[rankOf(t)] : 1) - s.wide) * min(1, dt * 6)
      if (state === 'open' || s.kind === 'sink') { s.a.n[3] = size * s.wide * w.grand; s.a.squash = 1 / s.wide / w.grand; s.a.place(p.x, y, p.z); s.a.hold(now, 'idle', 0); s.a.rank = t ? 0 : 1; s.a.marks(0); crowd.put(s.a.form, s.a.n); if (!t) { marks.shade(p.x, p.z, 1.35, .3); this.bare(k, p.x, p.z) } }
      else if (state === 'ruined') { s.ruin.place(p.x, 0, p.z); s.ruin.hold(now, 'idle', 0); s.ruin.marks(0); crowd.put(s.ruin.form, s.ruin.n); marks.shade(p.x, p.z, 1.3, .28); w.words.tag('ruin ' + k, 'ht-jam ht-jam-ruined', '⚒ ' + engine.level.repairCost, p.x, 1.2, p.z) }
      const jam = engine.jamOf(k); if (jam) { if (!t) w.towers.jam(k, p.x, p.z, null, jam as PadJam); w.words.tag('jam ' + k, 'ht-jam ht-jam-' + jam.mode, GLYPH[jam.mode] + ' ' + (jam.mode === 'seal' ? jam.cost : jam.left), p.x, t ? w.towers.tallAt(k) * .8 : 1.4, p.z) }
    })
    for (const k of doomed.collapse) if (engine.padState[k] !== 'gone') { const p = map.pads[k]; marks.put(WARN, p.x, p.z, 1.6 + beat * .2, [.95, .3, .16], .8, { share: now * .7 % 1 }); if (w.often(4)) fx.motes.add(DUST, p.x + some(1.8), .1, p.z + some(1.8), 0, .8, 0, .7, .14, .5, 0, .8, 0x9a8468, .5) }
    for (const k of doomed.rise) { const p = map.pads[k]; marks.put(RING, p.x, p.z, 1.45 + beat * .3, [.45, .78, .9], .5 + beat * .4, { own: 12, own2: 1 }) }
  }
  /** An empty footing waits for its tower: a faint shimmer runs along its rim. */
  private bare(k: number, x: number, z: number) { const { w } = this; if (w.often(.5)) { const a = random() * 6.28; w.fx.motes.add(GLOW, x + cos(a) * .95, FLOOR + .1, z + sin(a) * .95, 0, .3, 0, .9, .1, .02, 0, .2, 0xffe2a0, .8) } }

  // ---- walls ----------------------------------------------------------------------------------------------------
  wall(id: number) { return this.walls.get(id) }
  private drawWalls() {
    const { w } = this, { engine, crowd, fx, now, dt } = w, live = new Set<number>()
    for (const b of engine.barriers) {
      const stele = b.wonder === 'stele'; if (b.wonder && b.wonder !== 'rampart' && !stele) continue; live.add(b.id); let s = this.walls.get(b.id)
      if (!s) { const model = stele ? w.roster.foe('stelebearer:stele') : w.roster.thing(b.kind), a = new Actor(crowd.form(model), stele ? 1.7 : 1, (b.id * .37) % 1); a.yaw = yawOf(b.rot); if (stele) a.side = 1; this.walls.set(b.id, s = { a, b, age: 0, hp: b.hp, hit: 0, kind: b.kind, aims: b.aims.length > 0, x: b.x, z: b.z }); if (!stele) { fx.skirt(b.x, b.z, 1.5, 12); fx.wreck(b.x, .4, b.z, WALLS[b.kind], 6, .6) } }
      const { a } = s, share = b.kind === 'spikes' ? 1 : clamp(b.hp / b.maxHp); s.age += dt; if (b.hp < s.hp - .5) { s.hit = 1; if (b.kind === 'spikes') fx.spray(SPARK, b.x + some(1), .4, b.z + some(1), 0xffd9a0, 5, 3, { size: .035, life: .25, gravity: 8, stretch: 4, power: 1.5 }) } s.hp = b.hp; s.hit = max(0, s.hit - dt * 5)
      // It loses its pieces one by one: what a model draws from rank 1, 2 and 3 on falls off first.
      a.rank = share > .75 ? 3 : share > .5 ? 2 : share > .25 ? 1 : 0; if (b.aims.length) { let d = yawOf(b.aims[0]) - a.yaw - a.n[14]; d -= Math.round(d / 6.28319) * 6.28319; a.n[14] += d * min(1, dt * 9) } const reload = b.cds[0] ?? 9, long = b.kind === 'archwall' ? .75 : 2.1, since = long - reload
      a.tick(now, dt, 'idle', .3, b.aims.length && since >= 0 && since < .4 ? 'hit' : null, .45 + .55 * since / .4); a.squash = springy(s.age / .45); a.place(b.x + sin(now * 60) * s.hit * .04 + (share < .5 ? sin(now * 40) * .008 : 0), 0, b.z); a.marks(0); a.n[FLASH] = s.hit * .4; crowd.put(a.form, a.n); fx.marks.shade(b.x, b.z, a.form.wide * .8, .32); breathe(w, a, {})
      if (share < .5 && b.kind !== 'spikes' && w.often(2.5)) fx.motes.add(SMOKE, b.x + some(1.6), .9, b.z + some(1), .1, .6, 0, 1.4, .14, .6, 0, .5, 0x8a8074, .4)
      if (b.kind !== 'spikes' && share < .999) fx.domes.bar(b.x, a.form.tall + .35, b.z, .85, share, [.72, .5, .26], { high: .075 })
    }
    for (const [id, s] of this.walls) if (!live.has(id)) { this.walls.delete(id); this.crumble(s) }
  }
  private crumble(s: Wall) { const { w } = this, stone = s.kind !== 'barricade' && s.kind !== 'spikes', tall = s.a.form.tall; w.fx.wreck(s.x, .7, s.z, WALLS[s.kind], 16, 1); w.fx.skirt(s.x, s.z, 2, 16); w.shake(.1); for (let k = 0; k < (stone ? 12 : 9); k++) w.debris.toss(stone ? ARMS.brick : ARMS.plank, s.x + some(1.8), .3 + random() * tall, s.z + some(1.2), some(4.5), 2.5 + random() * 3.5, some(4.5), { size: stone ? 1.5 : 1, life: 3 + random() }) }

  // ---- what can be cut down ------------------------------------------------------------------------------------
  chop(id: number) { const node = this.w.engine.nodes[id], { fx } = this.w; if (!node) return; this.nodes.set(id, { t: 0, dir: 0, shake: .34, down: false, kind: node.kind }); const y = node.kind === 'wood' ? .75 : .5; if (node.kind === 'wood') { fx.wreck(node.x, y, node.z, 0xc09a62, 5, .5); fx.spray(LEAFLET, node.x, node.h * .75, node.z, 0x8a9a54, 5, 1, { size: .12, end: .1, life: 1.6, gravity: 1.2, from: .5 }) } else { fx.strike(node.x, y, node.z, some(2), some(2), 7, node.kind === 'crystal' ? 0xc8b0ff : 0xffe2b0, 1); fx.spray(2 + 3, node.x, y, node.z, node.kind === 'crystal' ? 0xb8a0ec : 0x94897a, 5, 3, { size: .1, life: .9, gravity: 10, up: .8 }) } }
  harvest(id: number) {
    const { w } = this, node = w.engine.nodes[id], hero = w.engine.hero.unit; if (!node) return
    const dir = Math.atan2(node.z - hero.z, node.x - hero.x); this.nodes.set(id, { t: 0, dir, shake: 0, down: true, kind: node.kind }); if (node.kind !== 'wood') { w.fx.hit(node.kind === 'crystal' ? 'arcane' : 'earth', node.x, .5, node.z, 1.4); for (let k = 0; k < 5; k++) w.debris.toss(node.kind === 'crystal' ? ARMS.floe : ARMS.stone, node.x, .5, node.z, some(4), 3 + random() * 2.5, some(4), { size: 1.2, tint: node.kind === 'crystal' ? 0xb8a0ec : undefined }) }
  }
  private stump(x: number, z: number, r: number) { this.stumps.push({ x, z, r, seed: random() }) }
  private drawNodes() {
    const { w } = this, { engine, fx, now, dt, country, crowd } = w, h = engine.hero, aim = h.harvest >= 0 ? engine.nodes[h.harvest] : null; if (aim?.alive && !h.unit.dead) fx.marks.put(RING, aim.x, aim.z, aim.r + .5, [1, .72, .24], .7 + .25 * sin(now * 6), { own: 10, own2: .8 })
    for (const [id, s] of this.nodes) {
      const node = engine.nodes[id], item = node && node.decor >= 0 ? country.of(node.decor) : null; s.t += dt; if (!node) { this.nodes.delete(id); continue }
      if (!item) { if (s.t > 1) this.nodes.delete(id); continue }
      country.hide(node.decor); const n = this.copy.slice() as Float32Array; n.set(item.n); let end = false
      if (!s.down) { s.shake -= dt; const lean = sin(now * 48) * .07 * max(0, s.shake / .34), q = times(about(cos(id), sin(id), lean), [n[TURN], n[TURN + 1], n[TURN + 2], n[TURN + 3]]); for (let k = 0; k < 4; k++) n[TURN + k] = q[k]; if (s.shake <= 0) { this.nodes.delete(id); if (node.alive) country.hide(node.decor, false); continue } }
      else if (s.kind === 'wood') {
        // It leans over, faster and faster, strikes the ground, and sinks away. A stump stays behind.
        const u = min(1, s.t / .85), sink = clamp((s.t - 1.4) / .7), q = times(about(sin(s.dir), -cos(s.dir), u * u * 1.5), [n[TURN], n[TURN + 1], n[TURN + 2], n[TURN + 3]]); for (let k = 0; k < 4; k++) n[TURN + k] = q[k]; n[1] -= sink * .8
        if (s.t >= .85 && s.t - dt < .85) { const x = node.x + cos(s.dir) * node.h * .6, z = node.z + sin(s.dir) * node.h * .6; fx.skirt(x, z, 1.4, 12); fx.spray(LEAFLET, x, .7, z, 0x8a9a54, 20, 2.6, { size: .13, end: .1, life: 1.8, gravity: 1.6, from: .8 }); w.shake(.06); this.stump(node.x, node.z, node.r) } end = s.t > 2.1
      } else { const u = min(1, s.t / .4); n[3] *= 1 - u; end = u >= 1 }
      if (end) { this.nodes.delete(id); continue } crowd.put(crowd.form(item.form.model), n)
    }
    const stump = country.kinds('stump')[0]; if (stump) for (const s of this.stumps) w.piece(stump, s.x, 0, s.z, { yaw: s.seed * 6, size: .7 + s.r * .4, seed: s.seed }); for (const node of engine.nodes) if (node.decor < 0 && node.alive) w.piece(ARMS.boulder, node.x, 0, node.z, { yaw: node.id * 1.7, size: 1.35 * springy(min(1, (this.fresh.get(node.id) ?? this.born(node.id)) / .4)), seed: node.id * .27 % 1 })
    for (const [id, t] of this.fresh) this.fresh.set(id, t + dt)
  }
  private readonly copy = new Float32Array(32); private readonly fresh = new Map<number, number>(); private born(id: number) { this.fresh.set(id, 0); return 0 }

  // ---- when the earth moves --------------------------------------------------------------------------------------
  rumble(x: number, z: number) { let best = this.caves[0], d = 1e9; for (const c of this.caves) { const q = hypot(c.x - x, c.z - z); if (q < d) { d = q; best = c } } if (best) best.shake = 3; this.w.fx.skirt(x, z, 2.4, 14) }
  cave(k: number) { const { w } = this, c = this.caves[k]; if (!c) return; c.open = true; c.a.become(w.crowd.form(w.roster.thing('cave'))); const { x, z } = c, f = c.a.yaw; w.fx.blast(x + cos(f) * .8, .9, z + sin(f) * .8, 3.4, { big: true }); for (let i = 0; i < 22; i++) w.debris.toss(ARMS.boulder, x + cos(f), .4 + random() * 1.8, z + sin(f), cos(f) * (3 + random() * 6) + some(5), 3 + random() * 5, sin(f) * (3 + random() * 6) + some(5), { size: .35 + random() * .5, life: 3.5, trail: i % 4 ? undefined : 'smoke' }); w.shake(.45); this.reroute() }
  private reroute() { const { w } = this, { engine } = w, closed = new Set<number>(); engine.live.forEach((on, k) => { if (!on) closed.add(k) }); for (const [k, d] of engine.level.map.detours.entries()) if (!this.broken.has(k)) closed.add(d.alt); w.land.reroute(closed) }
  quake(k: number, rocks: readonly { x: number; z: number }[]) {
    const { w } = this, { fx } = w, { map } = w.engine.level; w.shake(.9); const d = map.detours[k], base = d ? map.paths[d.base] : null, x = base ? base[Math.floor((d.from + d.to) / 2)].x : map.width / 2, z = base ? base[Math.floor((d.from + d.to) / 2)].z : map.height / 2
    for (let i = 0; i < 6; i++) fx.after(i * .1, () => { const p = base ? base[min(base.length - 1, d.from + Math.floor((d.to - d.from) * i / 5))] : { x: x + some(10), z: z + some(8) }; fx.quake(p.x, p.z, 2.4, 1.4); w.land.crack(p.x, p.z, 2, 1) })
    rocks.forEach((r, i) => fx.after(.3 + i * .18, () => w.debris.lob(ARMS.boulder, [r.x - 2, 11, r.z - 1.2], [r.x, .2, r.z], .38, 0, { size: 1.4, trail: 'smoke', land: () => { fx.quake(r.x, r.z, 1.6, 1.2); w.shake(.2) } }))); if (d) this.rend(k)
  }
  /** A stretch of the old road lies in pieces from now on. */
  private rend(k: number) { const { map } = this.w.engine.level, d = map.detours[k], base = map.paths[d.base]; this.broken.add(k); for (let i = d.from + 1; i < d.to; i += 3) { const p = base[min(base.length - 1, i)]; this.quakes.push({ x: p.x + some(.5), z: p.z + some(.5), r: .7 + random() * .6, seed: random() }) } this.reroute() }
  private drawEarth() {
    const { w } = this, { fx, now, dt } = w; for (const q of this.quakes) { fx.marks.put(CRACKS, q.x, q.z, q.r * 2.1, [.05, .035, .03], .9, { turn: q.seed * 6 }); w.piece(ARMS.boulder, q.x, -.12, q.z, { yaw: q.seed * 6, size: q.r, seed: q.seed }) }
    for (const c of this.caves) { c.shake = max(0, c.shake - dt); const s = c.shake > 0 ? .05 : 0; c.a.tick(now, dt, 'idle', .2); c.a.place(c.x + sin(now * 47) * s, 0, c.z + cos(now * 39) * s * .6); c.a.marks(0); w.crowd.put(c.a.form, c.a.n); fx.marks.shade(c.x, c.z, c.a.form.wide * .85, .34); breathe(w, c.a, {}); if (s && w.often(14)) fx.motes.add(DUST, c.x + some(2), 1.4 * random(), c.z + some(2), 0, .8, 0, 1, .2, .9, 0, .8, 0xa08c70, .55) }
  }
  frame() { this.drawEarth(); this.gates.frame(); this.drawCastle(); this.drawPads(); this.drawWalls(); this.drawNodes() }
}
export const GLYPH: Record<string, string> = { rubble: '⛏', seal: '🔒', ice: '❄' }
