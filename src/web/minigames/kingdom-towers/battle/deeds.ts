// What the armies do besides fighting: officers who cry orders and cast, troops that drop from the sky, the change of guard between two
// hosts, war drums, and the crow that spies out the player's towers.
import { ENEMIES } from '../../hero-towers/enemies'
import type { GameEvent } from '../../hero-towers/engine'
import { HOSTS, standing } from '../../hero-towers/hosts'
import { TOWERS } from '../../hero-towers/towers'
import { WAR_ORDERS } from '../../hero-towers/warOrders'
import type { BattleView } from '../../hero-towers/battleView'
import { FIELD } from '../art/field'
import { SHIELD } from '../scene/domes'
import { ink } from '../scene/fx'
import { GEAR, RING, SPIRAL } from '../scene/marks'
import { EMBER, FIRE, GLOW, LEAFLET, PLUME, RISE, RUNE, SHARD, SMOKE, SPARK, STAR, WISP } from '../scene/motes'
import { LIGHTLINE, WINDY } from '../scene/strands'
import type { Extra } from './extra'
import type { Handlers } from './events'
import { clamp, cos, hypot, LOOK, max, min, random, sin, some, springy, type World } from './world'

type Of<T extends GameEvent['t']> = Extract<GameEvent, { t: T }>
type Tactic = Of<'tactic'>
const GOLD = 0xf0c060, PALE = 0xfff0cf, STEEL = 0xb9c4d2, VIOLET = 0xb494e0, SKYBLUE = 0x9cc8dc, BLOOD = 0xd05a3a, CLEAN = 0xcfe2dc
const TONE: Record<Tactic['kind'], number> = { focus: GOLD, warcry: BLOOD, bastion: STEEL, purge: CLEAN, veil: VIOLET, march: SKYBLUE, poison: 0xa8a05a, shock: 0x9fc4ec, arcane: VIOLET }
/** Height of the ships, seconds of their flight, metres a second. */
const SKY = 7.6, FLIGHT = 5.2, SPEED = 9
/** The crow comes, looks and goes; how high and how wide it circles. */
const COME = 1.5, STARES = 2.9, GO = 1.7, HIGH = 4.7, WIDE = 1.75
interface Ship { x: number; z: number; dx: number; dz: number; t: number; boss: boolean }
interface Jumper { kind: string; x: number; z: number; t: number; dur: number; spin: number; sway: number }
interface Spent { x: number; z: number; t: number; turn: number; size: number }
interface Flight { fromX: number; fromZ: number; x: number; z: number; t: number; start: number; gold: number; looked: number }

export class Deeds implements Extra {
  /** What the page calls things; set by the view. */
  texts: Pick<BattleView, 'actText'> | null = null
  private readonly ships: Ship[] = []; private readonly jumpers: Jumper[] = []; private readonly spent: Spent[] = []; private readonly crows: Flight[] = []; private spoke = 0
  constructor(private readonly w: World) {}
  readonly on: Handlers = {
    tactic: ev => this.tactic(ev), spoil: ev => this.tactic({ t: 'tactic', kind: 'purge', stage: 'interrupt', by: ev.by, x: ev.x, y: ev.y, z: ev.z, r: 1.6, targets: [] }),
    dropship: ev => { this.ships.push({ x: ev.x, z: ev.z, dx: ev.dx, dz: ev.dz, t: 0, boss: ev.boss }) }, airdrop: ev => { this.jumpers.push({ kind: ev.kind, x: ev.x, z: ev.z, t: 0, dur: ev.dur, spin: random() * 6.28, sway: random() * 6.28 }) }, landed: ev => this.landed(ev),
    truce: ev => this.truce(ev), order: ev => this.order(ev), drill: ev => this.drill(ev), scout: ev => { const [p] = this.w.engine.paths[0].pts; this.crows.push({ fromX: p.x, fromZ: p.z, x: ev.x, z: ev.z, t: 0, start: Math.atan2(p.x - ev.x, p.z - ev.z), gold: ev.gold, looked: 0 }) },
  }
  soon(wave: number) { const { w } = this, def = w.engine.waveAt(wave); return def?.groups.some(g => ENEMIES[g.kind]?.flying) || w.engine.level.acts ? [() => w.crowd.warm([FIELD.chute], 1), () => w.crowd.warm([FIELD.torch], 1)] : [] }

  // ---- officers -----------------------------------------------------------------------------------------------------
  private tactic(ev: Tactic) {
    const { w } = this, { fx } = w, { x, z, r, kind, stage } = ev, by = w.foes.get(ev.by), high = (by?.y ?? ev.y) + (by?.tall ?? 1.4), mid = high * .6, tone = TONE[kind]
    if (stage === 'windup') { fx.gather(kind === 'warcry' ? 'blood' : kind === 'bastion' ? 'steel' : kind === 'march' ? 'wind' : kind === 'focus' ? 'gold' : kind === 'purge' ? 'holy' : 'shadow', x, high + .2, z, .8, .8); return }
    if (stage === 'resist') { this.resist(ev, mid); return }
    if (stage === 'interrupt') {
      // The spell slips out of his hands: the circle falls apart and drops as splinters.
      w.signs.echo(ev.by, kind, true); fx.ring(x, z, r, .2, 0xd8d2c6, .3, .7); fx.spray(SHARD, x, high, z, tone, 10, 3.2, { size: .12, end: .08, life: .8, gravity: 9, up: .5 }); fx.spray(SMOKE, x, high, z, 0x6a645e, 4, .8, { size: .18, end: .5, life: .8, power: .5 }); fx.star(x, high, z, .5, PALE, .16); return
    }
    w.signs.echo(ev.by, kind, false); const own = [...new Set([ev.by, ...ev.targets])]
    const each = (work: (x: number, y: number, z: number, f: { tall: number; wide: number }, k: number) => void) => { let n = 0; for (const id of own) { const f = w.foes.get(id); if (f && n < 9) { const k = n++; fx.after(k * .05, () => work(f.x, f.y, f.z, f, k)) } } }
    switch (kind) {
      case 'focus': // He holds his breath: lines of sight close in on one spot, and an eye of light opens.
        for (let k = 0; k < 4; k++) { const a = k * 1.571 + .4; fx.streak(GOLD, .05, .32, (u, o) => { const d = (1 - u) * 1.5; o.x = x + cos(a) * d; o.y = high - .1; o.z = z + sin(a) * d }, { kind: LIGHTLINE, tail: .3, head: false }) }
        fx.after(.26, () => { fx.star(x, high, z, .8, GOLD, .28); fx.ring(x, z, 1, .3, GOLD, .3, .8) }); break
      case 'warcry': // The roar runs over the ground as a wave of dust, and their eyes begin to burn.
        fx.wave('blood', x, z, r, .8); fx.shell(x, high * .7, z, r * .8, 0xe08a5a, .4, 1, 'wave', .5); fx.skirt(x, z, r * .7, 14); w.shake(.05); each((a, y, b, f) => { fx.spray(FIRE, a, y + f.tall * .7, b, 0xe8713a, 5, 1.2, { size: .16, end: .05, life: .5, gravity: -2, up: .8, power: 1.2 }); fx.ring(a, b, .2, f.wide + .4, BLOOD, .35, .7) }); break
      case 'bastion': // Plates of iron fold round them, one after another.
        each((a, y, b, f) => { for (let k = 0; k < 6; k++) { const q = k / 6 * 6.28; fx.streak(STEEL, .1, .3, (u, o) => { const d = f.wide + 1.1 * (1 - u); o.x = a + cos(q + u) * d; o.y = y + f.tall * (.25 + .5 * (k % 2)); o.z = b + sin(q + u) * d }, { kind: LIGHTLINE, tail: .25, late: k * .03 }) } fx.after(.3, () => { fx.shell(a, y, b, f.wide + .4, STEEL, .5, f.tall / (f.wide + .4), 'globe', .55); fx.spray(SPARK, a, y + f.tall * .6, b, PALE, 8, 3, { size: .04, life: .3, gravity: 6, stretch: 4, power: 1.6 }); fx.rune(a, b, f.wide + .5, STEEL, .5, { sides: 6 }) }) }); break
      case 'purge': // A clean wind takes the burning, the poison and the ice off them.
        fx.wave('holy', x, z, r, .7); fx.ring(x, z, .3, r, CLEAN, .55, .9); fx.after(.12, () => fx.ring(x, z, .3, r * .9, CLEAN, .5, .5)); each((a, y, b, f) => { fx.coil(a, b, f.wide + .25, f.tall + .3, CLEAN, 0xffffff, .6, 1.3, .07, y); fx.rise(a, b, f.wide + .2, CLEAN, 7, 0, 1, GLOW); fx.spray(LEAFLET, a, y + .4, b, 0xb8b48a, 3, 1.4, { size: .1, end: .06, life: .9, gravity: -.6 }) }); break
      case 'veil': // Cloth of shadow falls over them.
        each((a, y, b, f) => { fx.shell(a, y, b, f.wide + .5, VIOLET, .8, (f.tall + .3) / (f.wide + .5), 'hush', .6); fx.wall(a, b, f.wide + .35, f.tall + .4, VIOLET, .8, 'spin', .45); fx.spray(RUNE, a, y + f.tall, b, VIOLET, 4, .7, { size: .15, end: .13, life: 1, gravity: -.4 }) }); fx.ring(x, z, .3, r, VIOLET, .6, .7); break
      case 'march': { // Wind takes them from behind.
        const h = by?.e.heading ?? 0; fx.wave('wind', x, z, r, .7); each((a, y, b, f) => { const dx = sin(h), dz = cos(h); for (let k = 0; k < 3; k++) { const s = (k - 1) * .3; fx.streak(SKYBLUE, .06, .42, (u, o) => { const d = -1.5 + u * 2.6; o.x = a + dx * d - dz * s; o.y = y + f.tall * (.3 + .25 * k); o.z = b + dz * d + dx * s }, { kind: WINDY, tail: .35, late: k * .05, head: false }) } fx.skirt(a - dx * .5, b - dz * .5, .4, 3) }); break
      }
    }
    // A thread of light runs from the one who gave the order to those who carry it out.
    if (by) for (const id of ev.targets.slice(0, 6)) if (id !== ev.by) { const f = w.foes.get(id); if (f) { const fx0 = by.x, fy = high, fz = by.z; fx.streak(tone, .05, .24, (u, o) => { o.x = fx0 + (f.x - fx0) * u; o.y = fy + (f.y + f.tall * .7 - fy) * u + sin(u * 3.14) * .6; o.z = fz + (f.z - fz) * u }, { tail: .4 }) } }
  }
  /** Something has bounced off: a short clear sign on the side it came from. */
  private resist(ev: Tactic, mid: number) {
    const { fx } = this.w, { x, z, kind } = ev, tone = TONE[kind], f = this.w.foes.get(ev.by), wide = f?.wide ?? .4, y = ev.y > .3 ? ev.y : mid
    if (kind === 'bastion') { fx.spray(SPARK, x, y, z, PALE, 5, 3.4, { size: .035, life: .25, gravity: 7, stretch: 4, power: 1.7 }); fx.shell(x, y - .3, z, wide + .3, STEEL, .22, 1.3, 'globe', .6) }
    else if (kind === 'poison') { fx.spray(WISP, x, y, z, tone, 4, 1.4, { size: .16, end: .3, life: .6, gravity: -.6, power: .6 }); fx.ring(x, z, .2, wide + .4, tone, .25, .5) }
    else if (kind === 'shock') { for (let k = 0; k < 3; k++) { const a = random() * 6.28; fx.bolt([{ x, y, z }, { x: x + cos(a) * .5, y: y - .5, z: z + sin(a) * .5 }, { x: x + cos(a) * .8, y: .05, z: z + sin(a) * .8 }], tone, .05, .16, { forks: 0, hits: false }) } }
    else { fx.shell(x, y - .4, z, wide + .35, VIOLET, .3, 1.3, 'hush', .7); fx.spray(RUNE, x, y, z, VIOLET, 2, 1.2, { size: .13, end: .1, life: .5 }) }
    this.w.signs.echo(ev.by, kind, false)
  }

  // ---- from the sky ---------------------------------------------------------------------------------------------------
  private landed(ev: Of<'landed'>) {
    const { fx, land, now } = this.w; let best = -1, near = 1; this.jumpers.forEach((j, k) => { const d = hypot(j.x - ev.x, j.z - ev.z); if (d < near) { near = d; best = k } }); const j = best >= 0 ? this.jumpers.splice(best, 1)[0] : null
    this.spent.push({ x: ev.x, z: ev.z, t: 0, turn: j?.spin ?? 0, size: this.cloth(ev.kind) }); fx.skirt(ev.x, ev.z, .8, 9); land.stir(ev.x, ev.z, 1.2, .8, now); fx.ring(ev.x, ev.z, .2, 1, 0xd8c49a, .35, .5)
  }
  private cloth(kind: string) { return .72 + (ENEMIES[kind]?.scale ?? 1) * .34 }
  private flying() {
    // Whoever looks from close by would have the ships right before his eyes: they pass above him then, and only their shadows show.
    const { w } = this, { fx, now, dt } = w, eye = w.eye.at.y, above = clamp((15.5 - eye) / 2.5) * max(0, eye + 2.6 - SKY)
    for (let k = this.ships.length - 1; k >= 0; k--) {
      // Over the landing ground halfway through its flight; at the end it climbs away.
      const s = this.ships[k]; s.t += dt; if (s.t > FLIGHT) { this.ships.splice(k, 1); continue }
      const along = (s.t - FLIGHT * .42) * SPEED, x = s.x + s.dx * along, z = s.z + s.dz * along, y = SKY + above + sin(now * 1.4) * .2 + max(0, s.t - FLIGHT * .6) ** 2 * 1.2, size = (s.boss ? 1.05 : .85) * min(1, s.t * 2.5, (FLIGHT - s.t) * 2.5)
      w.piece(w.roster.thing('dropship'), x, y, z, { yaw: Math.atan2(s.dz, s.dx), roll: sin(now * 1.1) * .05, pitch: .04 + max(0, s.t - FLIGHT * .6) * .06, size, when: now, side: 1, rank: s.boss ? 3 : 1 }); fx.marks.shade(x, z, 3, .3); w.land.stir(x, z, 3.5, .5 * dt * 10, now)
      if (w.often(12)) fx.motes.add(SMOKE, x - s.dx * 2.4, y + 1.8, z - s.dz * 2.4, some(.4), .4, some(.4), 1.3, .3, 1.1, -.1, .5, 0x77706a, .45)
    }
    for (const j of this.jumpers) {
      j.t = min(j.dur, j.t + dt); const u = j.t / j.dur, falls = min(1, u / .18), open = clamp((u - .12) / .14), y = max(0, SKY - .4 - falls * 1.6 - max(0, u - .18) / .82 * (SKY - 2)), swing = sin(now * 2.4 + j.sway) * .2 * open * (1 - u * .5), x = j.x + sin(now * 1.7 + j.sway) * .35 * (1 - u), z = j.z + cos(now * 1.5 + j.sway) * .35 * (1 - u), def = ENEMIES[j.kind]; if (!def) continue
      const size = def.scale * LOOK, form = w.piece(w.roster.foe(def.chapterModels?.[0] ?? def.model), x, y, z, { yaw: j.spin + now * .4 * (1 - u), roll: swing, size, clip: 'air', when: now + j.sway, side: 1 }), tall = (form?.tall ?? 1.4) * size, wide = this.cloth(j.kind)
      if (open > 0) w.piece(FIELD.chute, x - swing * tall * .6, y + tall * .78, z, { yaw: j.spin, roll: swing * 1.3, pitch: swing * .5, size: wide * (.35 + .65 * springy(open)), squash: 1.4 - .4 * open, side: 1, when: now })
      fx.marks.shade(j.x, j.z, .5 + u * .5, .16 + u * .2); fx.marks.put(RING, j.x, j.z, .95 - u * .35, [.86, .42, .26], .35 + u * .4, { own: 8, own2: 1.2 })
    }
    for (let k = this.spent.length - 1; k >= 0; k--) {
      // The empty cloth sinks over its man, spreads out and is blown away.
      const c = this.spent[k]; c.t += dt; const u = c.t / 1.5; if (u >= 1) { this.spent.splice(k, 1); continue } const off = u * u
      w.piece(FIELD.chute, c.x + off * 1.6, max(.02, (1 - u) ** 2 * .6 - .3), c.z - off * 1.1, { yaw: c.turn + off, roll: .9 * u, pitch: -.5 * u, size: c.size * (1 + u * .15) * (1 - max(0, u - .7) * 3), squash: max(.16, 1 - u * 1.1), side: 1, when: now })
    }
  }

  // ---- hosts, drums and orders -------------------------------------------------------------------------------------------
  private truce(ev: Of<'truce'>) {
    // The new host raises its colours where it will come from.
    const { w } = this, { fx } = w, { color } = HOSTS[ev.host], tone = parseInt(color.slice(1), 16)
    for (const path of w.engine.paths) { const [p] = path.pts, { x, z } = p; for (const late of [0, .4, .8]) fx.after(late, () => fx.ring(x, z, .5, 4.4, tone, 1.1, .8)); fx.pillar(x, z, 1.5, 7, tone, 2.4, .3); fx.rise(x, z, 2.2, tone, 24, .2, 1.6); fx.coil(x, z, 1.8, 5, tone, PALE, 1.8, 2, .16); fx.after(.3, () => fx.rune(x, z, 2.6, tone, 1.6, { sides: 6 })) }
  }
  private order(ev: Of<'order'>) {
    const { w } = this, { fx } = w, t = w.towers.at(ev.x, ev.z), pad = t?.pad ?? -1, top = pad >= 0 ? w.towers.tallAt(pad) : 3, wide = w.place.wideAt(pad), tone = parseInt(TOWERS[ev.kind].color.slice(1), 16)
    // Three beats of the drum, and what the crew has gathered goes off at once.
    for (const [late, r] of [[0, 2.2], [.1, 3.2], [.2, 4.4]] as const) fx.after(late, () => fx.ring(ev.x, ev.z, .6, r, tone, .6, .9)); fx.wave('gold', ev.x, ev.z, 2.6, .8); fx.coil(ev.x, ev.z, 1.45 * wide, top + 1.2, tone, PALE, .9, 2.2, .2); fx.rise(ev.x, ev.z, 1.5 * wide, tone, 22, .8, 1.6); fx.pillar(ev.x, ev.z, 1.1 * wide, top + 3, tone, .8, .3)
    fx.after(.16, () => { fx.star(ev.x, top + .3, ev.z, 1.8, PALE, .4); fx.spray(STAR, ev.x, top + .3, ev.z, tone, 12, 3, { size: .16, end: .05, life: .9, gravity: 3, up: .8, power: 1.3 }) }); if (t) w.towers.shine(t); w.shake(.12)
    const word = this.texts?.actText?.(ev); if (word) w.words.say(word, 'ht-order-word', ev.x, top + 1.7, ev.z, 1.5)
  }
  private drill(ev: Of<'drill'>) {
    const { w } = this, { fx, now } = w, { color } = HOSTS[ev.host], tone = parseInt(color.slice(1), 16)
    // The blow rings off a raised shield, or goes through a gap that was not there a moment ago.
    if (ev.way === 'hide') { fx.domes.keepBall(now, .28, SHIELD, ev.x, max(0, ev.y - .6), ev.z, .62, ink(tone).l, .8, 1.3); fx.spray(SPARK, ev.x, ev.y, ev.z, PALE, 5, 3.4, { size: .035, life: .22, gravity: 7, stretch: 4, power: 1.6 }) }
    else { fx.spray(WISP, ev.x, ev.y, ev.z, tone, 4, 2.2, { size: .2, end: .06, life: .35, gravity: 0, power: .7 }); fx.ring(ev.x, ev.z, .5, .2, tone, .2, .5) }
    if (now < this.spoke) return; this.spoke = now + 1.6; const word = this.texts?.actText?.(ev); if (word) w.words.say(word, 'ht-trick', ev.x, ev.y + .9, ev.z, .8)
  }
  private field() {
    const { w } = this, { engine: e, fx, now } = w, { marks } = fx, { acts } = e.level
    // A faint ring in the colours of the host he marches with. In a dense crowd the rings lie on top of each other, so each gets fainter.
    if (acts) { const much = .17 * min(1, 40 / max(1, w.foes.all.size)); for (const f of w.foes.all.values()) if (f.e.host && f.seen && !f.e.dead) marks.put(RING, f.x, f.z, max(.34, f.wide * .62), ink(parseInt(HOSTS[f.e.host].color.slice(1), 16)).l, much, {}) }
    if (!acts && !e.drums) return; const now_ = e.act(), act = acts?.[now_], calm = !!e.truce || e.phase === 'prep', over = e.phase === 'won' || e.phase === 'lost'; if (over) return
    for (const s of w.towers.all.values()) {
      const { t } = s; if (t.neutral) continue; const how = act && standing(act.host, t.kind), fit = t.fitted >= 0 && t.fitted === now_, top = w.towers.tallAt(s.pad)
      // During the change of guard every tower says whether it will serve; in battle only those that do not, and those made to measure.
      if (how === 'blunt' || how === 'answer' && (calm || fit)) w.signs.crests.put(how === 'blunt' ? 'act blunt' : fit ? 'act fit' : 'act answer', s.x, top + .7 + (calm ? sin(now * 3 + t.id) * .08 : 0), s.z, calm ? 30 : 22, { up: 8 })
      const left = e.drums?.get(t.kind); if (left === undefined || t.buildT > 0) continue
      // Eight torches round its foot are lit one by one while the drums beat; when all burn, the order can be given.
      const share = 1 - left / WAR_ORDERS[t.kind].cd, lit = Math.floor(share * 8 + 1e-6), ready = left <= 0, r = 1.42 * w.place.wideAt(s.pad), tone = ink(parseInt(TOWERS[t.kind].color.slice(1), 16))
      for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + .39, x = s.x + cos(a) * r, z = s.z + sin(a) * r, on = k < lit; w.piece(FIELD.torch, x, .02, z, { yaw: a, rank: ready ? 2 : on ? 1 : 0, size: ready ? 1.18 + sin(now * 7 + k) * .05 : 1, seed: k / 8 }); if (!on) continue; if (w.often(ready ? 9 : 6)) fx.motes.add(FIRE, x + some(.03), .6, z + some(.03), some(.1), .6, some(.1), .34, ready ? .1 : .07, ready ? .19 : .13, -.6, .6, 0xff9034, 1.1); if (w.often(ready ? 1.1 : .5)) fx.motes.add(EMBER, x, .7, z, some(.3), .8, some(.3), .8, .05, .02, -.3, .5, 0xffa84a, 1.5) }
      if (ready) { marks.put(GEAR, s.x, s.z, r + .35, tone.l, .32 + .14 * sin(now * 4), { turn: now * .5 }); if (w.often(2)) { const a = random() * 6.28; fx.motes.add(RISE, s.x + cos(a) * r, .4, s.z + sin(a) * r, 0, .9, 0, .9, .1, .13, 0, .3, tone.p, 1) } }
      else if (lit > 0) marks.put(RING, s.x, s.z, r + .3, tone.l, .16, { own: 8, own2: .1 })
    }
  }

  // ---- the crow --------------------------------------------------------------------------------------------------------------
  /** Where it is after so many seconds. That is why the next wave brings the right troops. */
  private path(f: Flight, t: number, out: number[]) {
    const ex = f.x + sin(f.start) * WIDE, ez = f.z + cos(f.start) * WIDE; if (t < COME) { const k = 1 - (1 - t / COME) ** 2; out[0] = f.fromX + (ex - f.fromX) * k; out[1] = HIGH + 2.4 * (1 - k); out[2] = f.fromZ + (ez - f.fromZ) * k; return }
    const turn = f.start + min(1, (t - COME) / STARES) * Math.PI * 4, x = f.x + sin(turn) * WIDE, z = f.z + cos(turn) * WIDE; if (t < COME + STARES) { out[0] = x; out[1] = HIGH + sin((t - COME) * 2.2) * .25; out[2] = z; return }
    const k = clamp((t - COME - STARES) / GO) ** 1.6; out[0] = x + (f.fromX - x) * k; out[1] = HIGH + 4.5 * k; out[2] = z + (f.fromZ - z) * k
  }
  private spies() {
    const { w } = this, { fx, now, dt } = w, a = this.here, b = this.next
    for (let k = this.crows.length - 1; k >= 0; k--) {
      const f = this.crows[k]; f.t += dt; if (f.t >= COME + STARES + GO) { this.crows.splice(k, 1); continue } this.path(f, f.t, a); this.path(f, f.t + .06, b)
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], stares = f.t > COME && f.t < COME + STARES, top = this.roof(f.x, f.z), y = max(a[1], top + 1.4)
      w.piece(w.roster.foe('crow'), a[0], y, a[2], { yaw: Math.atan2(dz, dx), pitch: Math.atan2(dy, hypot(dx, dz) || 1) * .8, roll: stares ? .42 : 0, size: 1.7, clip: stares ? 'idle' : 'run', when: now, side: 1, bits: 0 }); fx.marks.shade(a[0], a[2], .5, .2)
      // It stares: a beam of its look wanders over the tower.
      if (stares) { fx.strands.span(a[0], y, a[2], f.x, top * .7, f.z, .06, [.95, .62, .3], .5 + .2 * sin(now * 9), LIGHTLINE, 0, k * .3); fx.marks.put(SPIRAL, f.x, f.z, 1.7, [.9, .5, .24], .35, { turn: now }) }
      const looks = Math.floor(max(0, f.t - COME) / .95) + 1; if (stares && looks > f.looked) { f.looked = looks; fx.ring(f.x, f.z, 1.9, .5, f.gold ? 0xf0c860 : 0xd8644a, .6, .8); if (f.gold && looks === 2) { fx.coins(f.x, top, f.z, 12); w.words.say('+' + f.gold, 'ht-gold ht-big', f.x, top + .6, f.z, 1.8) } }
      if (w.often(2.4)) fx.motes.add(PLUME, a[0], y, a[2], some(.6), -.4, some(.6), 1.8, .16, .13, .5, 1, 0x2c2a34, .9)
    }
  }
  private readonly here = [0, 0, 0]; private readonly next = [0, 0, 0]
  private roof(x: number, z: number) { const s = this.w.towers.at(x, z); return s ? this.w.towers.tallAt(s.pad) : 2 }

  frame() { this.flying(); this.field(); this.spies() }
}
