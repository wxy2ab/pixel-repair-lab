// The skills only one hero has: the knight's ride and his shield of oaths, herds, drakes, falcons, gates between two spots of the
// road, threads that share out pain, the dead called to arms. Moments come through cast() and beat(); whatever lasts is drawn from the
// state of the rules, so that a battle that is resumed shows it too.
import { samplePath } from '../../hero-towers/engine'
import type { ArtEvent } from '../../hero-towers/heroArts'
import type { HeroSkillId } from '../../hero-towers/hero'
import { ARMS } from '../art/arms'
import { Actor } from '../scene/actor'
import { SHIELD, SPIN } from '../scene/domes'
import { ink } from '../scene/fx'
import { CIRCLE, POOL, RING, SPIRAL, SUNBURST } from '../scene/marks'
import { DUST, EMBER, GLOW, LEAFLET, NOTE, PLUS, RUNE, SKULL, SMOKE, STAR, WISP } from '../scene/motes'
import { ARCANE, BURNING, TETHER, Track, WINDY } from '../scene/strands'
import type { Shown } from './world'
import { blaze, blessing } from './spells'
import { clamp, cos, hypot, LOOK, max, min, random, sin, some, toward, type World, yawOf } from './world'

const GOLD = 0xffd070, PALE = 0xfff3cf, VIOLET = 0xa98af0, FROST = 0xbfe4fa, FLAME = 0xff8a3a, WIND = 0xcfe4d0, GRAVE = 0x9a80d8, TAU = Math.PI * 2
/** Seconds a lance falls (as in the rules), and how long it stays in the ground after that. */
const FALL = .55, STUCK = 1.7
/** The herd, front to back: how far behind the first one each runs, on which side of the road, what it is and how large. */
const HERD: readonly (readonly [behind: number, side: number, model: string, size: number])[] = [[0, 0, 'boar', 1.3], [.5, -.75, 'wolf', 1.35], [.7, .72, 'boar', 1.15], [1.2, -.12, 'deer', 1.35], [1.7, .85, 'wolf', 1.25], [1.9, -.88, 'boar', 1.2], [2.5, .3, 'boar', 1.25], [2.8, -.52, 'deer', 1.25], [3.3, .8, 'wolf', 1.25], [3.6, -.84, 'wolf', 1.2], [4.1, .05, 'boar', 1.2]]
/** Up quickly at the start and away at the end. */
const swell = (t: number, dur: number, up = .3, down = .5) => min(1, t / up, max(0, dur - t) / down)
interface Band { id: number; drake: boolean; path: number; at: number; from: number; end: number; speed: number; t: number; loose: boolean; live: boolean; herd: Actor[]; a: Actor | null; tracks: Track[] }
interface Lance { x: number; y: number; z: number; by: number; t: number; lean: number; turn: number; hit: boolean }
const road = { x: 0, z: 0, dx: 0, dz: 1 }
export class Arts {
  /** Names something in the player's language: a foe that changes sides, a blow that is given back. */
  words: ((ev: ArtEvent) => string) | null = null
  private readonly bands = new Map<number, Band>(); private readonly lances: Lance[] = []; private pulse = 0; private bolts = 5; private bird: { a: Actor; gone: number; x: number; y: number; z: number; track: Track; pitch: number } | null = null
  private wall: { x: number; z: number; r: number; k: number; since: number; spots: { x: number; z: number; yaw: number }[]; full: number } | null = null; private horse: { a: Actor; k: number } | null = null; private readonly opened = new Map<number, number>(); private readonly risen = new Map<number, number>()
  constructor(private readonly w: World) {}
  private say(ev: ArtEvent, x: number, y: number, z: number) { const t = this.words?.(ev); if (t) this.w.words.say(t, 'ht-art-word', x, y, z, 1.1, { pop: .4 }) }

  // ---- moments ------------------------------------------------------------------------------------------------
  /** The skill is cast; (x, z) is where it lands. */
  cast(id: HeroSkillId, x: number, z: number) {
    const { w } = this, { fx } = w, u = w.engine.hero.unit
    switch (id) {
      case 'starCharge': {
        const sx = u.x, sz = u.z, dx = x - sx, dz = z - sz, d = hypot(dx, dz) || 1
        for (const s of [-1, 1]) fx.streak(GOLD, .42, .46, (k, out) => { out.x = sx + dx * k - dz / d * s * .65; out.y = .5 + .35 * sin(k * 3.14); out.z = sz + dz * k + dx / d * s * .65 }, { tail: .4 })
        fx.skirt(sx, sz, 1.9, 14); fx.ring(sx, sz, .4, 2.3, GOLD, .4); fx.wave('gold', sx, sz, 1.6, .8); this.horse ??= { a: new Actor(w.crowd.form(w.roster.troop('horse')), 1.2, .4), k: 0 }; this.horse.k = max(this.horse.k, .01); break
      }
      case 'oathwall': fx.wave('gold', x, z, 3.2, 1.3); fx.flash(x, 1.3, z, 9, GOLD, .4); blessing(w, x, z, 3, GOLD, 4); w.shake(.14); break
      case 'flashfire': blaze(w, x, z, .9, 14); fx.coil(x, z, 1, 2.2, 0xffe28a, 0xff5a1e, .35, 1.3, .16); fx.ring(x, z, .3, 2, FLAME, .35); break
      case 'emberburst': fx.wave('fire', x, z, 5, 1.6); fx.ring(x, z, .5, 10, 0xff9d3a, .55, .95); fx.ring(x, z, .5, 18, 0xff6a24, .9, .6); fx.coil(x, z, 1.4, 3, 0xffe28a, 0xff4a14, .5, 1.6, .2); fx.flash(x, 1.4, z, 11, 0xffa040, .4, 1.3); w.shake(.12); break
      case 'galeVolley': fx.wave('wind', x, z, 2.8, 1.3); fx.wall(x, z, 1.4, 3.2, WIND, .8, 'twister', .7); fx.spray(LEAFLET, x, .8, z, 0x98a060, 14, 3.4, { size: .13, end: .1, life: 1.6, gravity: .6 }); break
      case 'falcon': fx.coil(x, z, .9, 4, 0xffffff, GOLD, .55, 1.2); fx.feathers(x, 2.3, z, 0xf2e4c4, 9, 2.4); break
      case 'icelock': fx.rune(x, z, 2.5, FROST, .6, { sides: 6, spin: 3.2 }); fx.gather('frost', x, .9, z, 2.4, .4); fx.ring(x, z, 2.6, .3, 0xe6f8ff, .4)
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; fx.streak(FROST, .17, .38, (k, out) => { out.x = x + cos(a + k * 1.4) * 2.4 * (1 - k); out.y = .3 + 1.7 * sin(k * 3.14); out.z = z + sin(a + k * 1.4) * 2.4 * (1 - k) }) } break
      case 'starGate': fx.wave('arcane', x, z, 2, 1.2); fx.coil(x, z, 1.4, 3.2, 0xd9ecff, 0x8a62e0, .7, 1.8, .16); fx.gather('arcane', x, 1.4, z, 1.8, .4); break
      case 'conversion': blessing(w, x, z, 2.3, 0xffe9a6, 6); fx.wave('holy', x, z, 2.4, 1.1); break
      case 'dawnHymn': blessing(w, x, z, 3.2, 0xffe58a, 6.5); for (let k = 0; k < 3; k++) fx.after(k * .16, () => fx.wave('song', x, z, 3.3, 1)); break
      case 'stampede': fx.quake(x, z, 2, 1.2); fx.ring(x, z, .4, 2.8, 0xd9b38c, .5); w.shake(.18); break
      case 'bearForm': fx.wave('earth', x, z, 2.6, 1.3); fx.coil(x, z, 1.7, 3, 0xffe9b0, 0xa8743f, .6, 1.7, .2); fx.spray(LEAFLET, x, 1, z, 0x98a060, 12, 2.6, { size: .13, end: .1, life: 1.5, gravity: 1 }); fx.skirt(x, z, 2, 16); w.shake(.2); break
      case 'drakePatrol': fx.rune(x, z, 2, FLAME, 1, { sides: 7, spin: 2 }); fx.ring(x, z, 2.6, .4, 0xffb04a, .4); fx.gather('fire', x, 2, z, 1.6, .4); break
      case 'skyLances': fx.rune(x, z, 2.1, 0x8fd0f4, 1, { sides: 6, spin: 2 }); fx.coil(x, z, 1.1, 4.8, 0xffffff, 0x6ab4f0, .5, 1.4, .15); fx.gather('storm', x, 2.6, z, 1.6, .4); break
      case 'fateThreads': fx.rune(x, z, 2.9, 0xb890ee, .8, { sides: 9, spin: -2.4 }); fx.ring(x, z, 2.9, .4, 0xe0ccff, .45); fx.gather('shadow', x, 1.9, z, 1.6, .35); break
      case 'deadMarch': fx.wave('shadow', x, z, 4.2, 1.5); fx.rune(x, z, 4, GRAVE, 1.2, { sides: 7, spin: -.6 }); for (let k = 0; k < 9; k++) fx.soul(x + some(6), .2, z + some(6), 0x9fd0b4, .3 + random() * .2, random() * .5); w.shake(.12); break
      default: break
    }
  }
  /** Something one of the skills does after it was cast. */
  beat(ev: ArtEvent) {
    const { w } = this, { fx } = w, { x, z } = ev, y = ev.y ?? 0, r = ev.r ?? 1, u = w.engine.hero.unit, tx = ev.tx ?? x, tz = ev.tz ?? z
    switch (ev.id) {
      case 'starCharge': if (ev.on === 'hit') { const d = hypot(x - u.x, z - u.z) || 1; fx.slash(x, .8, z, 1.2, random() * TAU, 2.6, PALE, { seconds: .2 }); fx.strike(x, .8, z, (x - u.x) / d, (z - u.z) / d, 11, GOLD, 1.4); fx.skirt(x, z, .9, 5); w.foes.nearest(x, z)?.actor.jolt(x - u.x, z - u.z, .6) } else { fx.quake(x, z, 2, 1.1); fx.wave('gold', x, z, 2.7, 1.1); w.shake(.22) } break
      case 'oathwall': {
        // All it took goes out again: the more there was, the wider the light.
        const more = min(1, (ev.n ?? 0) / 900); fx.wave('gold', x, z, r + .9, 1.4 + more); fx.ring(x, z, .6, r + 1, 0xffffff, .45, 1.2); fx.shell(x, 0, z, r * .8, GOLD, .5, .8, 'blast', .8); fx.quake(x, z, r, 1.2 + more); fx.flash(x, 1.2, z, 9 + more * 5, GOLD, .4, 1.4)
        for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; fx.streak(GOLD, .24 + more * .16, .32, (q, out) => { out.x = x + cos(a) * (1 + q * r); out.y = .7 + q * .5; out.z = z + sin(a) * (1 + q * r) }) } this.say(ev, x, 2.8, z); w.shake(.28 + more * .15); break
      }
      case 'flashfire': {
        const h = ev.on === 'step' ? y + .8 : .8; fx.streak(0xff8a34, .5, .14, (k, out) => { out.x = x + (tx - x) * k; out.y = .8 + (h - .8) * k + .35 * sin(k * 3.14); out.z = z + (tz - z) * k }, { kind: BURNING, tail: .8, power: 1.6 })
        if (ev.on === 'step') { const t = random() * TAU; fx.slash(tx, h, tz, 1.4, t, 3.4, 0xffb24a, { seconds: .18, kind: BURNING, power: 1.6 }); fx.slash(tx, h + .2, tz, 1.1, t + 2.4, 2.8, 0xfff0c0, { seconds: .2, tilt: -.4 }); fx.hit('fire', tx, h, tz, .9, false); const d = hypot(tx - x, tz - z) || 1; fx.strike(tx, h, tz, (tx - x) / d, (tz - z) / d, 8, 0xffb04a) } else blaze(w, tx, tz, .8, 10); break
      }
      case 'emberburst': fx.blast(x, y, z, r, { tone: 0xff7a2a, scar: y < 1 }); if (y < 1) fx.ring(x, z, .3, r + .4, 0xffc24a, .35); w.shake(.05); break
      case 'icelock': if (ev.on === 'hit') { fx.wave('frost', x, z, r, 1.3); fx.ring(x, z, .3, r, 0xffffff, .4); w.shake(.08) } else { fx.shatter(x, y + .8, z, 2); for (let k = 0; k < 5; k++) w.debris.toss(ARMS.floe, x + some(.6), y + .5 + random() * .6, z + some(.6), some(5), 3 + random() * 2.5, some(5), { size: .9, ice: .7 }); fx.flash(x, y + .8, z, 5, FROST, .25); if (y < 1) fx.ring(x, z, .3, r + .4, 0xd7f0ff, .35); w.shake(.06) } break
      case 'starGate':
        if (ev.on === 'send') { fx.hit('arcane', x, .9, z, 1, false); fx.streak(0xc8b4ff, .32, .34, (k, out) => { out.x = x + (tx - x) * k; out.y = .9 + sin(k * 3.14) * 3.6; out.z = z + (tz - z) * k }, { tail: .4 }); fx.after(.32, () => { fx.hit('arcane', tx, .7, tz, 1.1, true); fx.ring(tx, tz, .2, 1.5, VIOLET, .35) }) } else { fx.gather('arcane', x, 1.4, z, 1.6, .3); fx.hit('arcane', x, 1.4, z, 1.6, false); fx.hit('arcane', tx, .5, tz, 1, true) } break
      case 'minefield': fx.blast(x, 0, z, r); fx.ring(x, z, .3, r + .3, 0xffb04a, .4); w.shake(.1); break
      case 'conversion': blessing(w, x, z, 1.2, GOLD, 4); fx.coil(x, z, .8, 2.6, 0xffffff, GOLD, .6, 1.6); this.say(ev, x, 2.4, z); break
      case 'dawnHymn': blessing(w, x, z, 1.1, 0xffe58a, 4); fx.feathers(x, 1.6, z, 0xf8f0dc, 7, 1.6); this.say(ev, x, 2.4, z); break
      case 'stampede': if (ev.on === 'hit') { fx.strike(x, .6, z, some(1), some(1), 7, 0xffe2b0, 1.2); fx.skirt(x, z, 1, 5); w.shake(.03) } break
      case 'drakePatrol': if (ev.on === 'hit') { fx.hit('fire', x, y + .7, z, 1, y < .5); fx.flash(x, y + .8, z, 3.6, 0xff9d3a, .25) } break
      case 'bearForm': if (ev.on === 'hit') { fx.quake(x, z, r, 1.3); fx.wave('earth', x, z, r + .2, 1.2); for (const s of [-.3, 0, .3]) fx.slash(x, .9 + s * .6, z, r * .7, yawOf(u.heading), 1.8, 0xf6e2b8, { tilt: .5 + s, seconds: .22 }); w.shake(.2) } else { fx.skirt(x, z, 1.6, 14, 0xd8c8a8); fx.coil(x, z, 1.2, 2.2, 0xffe9b0, 0xa8743f, .45, 1.3) } break
      case 'skyLances': if (ev.on === 'fall') { this.lances.push({ x, y, z, by: ev.by ?? -1, t: 0, lean: .12 + random() * .12, turn: random() * TAU, hit: false }); fx.ring(x, z, 1.7, .3, 0x9fd8f8, FALL) } else { fx.hit('storm', x, y + .8, z, 1.7, y < 1); fx.ring(x, z, .3, 1.9, 0x9fd8f8, .4); if (y < 1) fx.quake(x, z, 1.4, .9); fx.flash(x, y + 1.5, z, 5, 0x8fd0ff, .25); w.foes.get(ev.by ?? -1)?.actor.jolt(some(1), some(1), .5); w.shake(.12) } break
      case 'fateThreads': {
        // The pain runs along the threads. A machine gun would fill the screen with it, so only so many at a time.
        this.pulse = 1; if (this.bolts <= 0) break; this.bolts--; const b = w.foes.get(ev.by ?? -1), high = (b?.y ?? 0) + .9; fx.bolt([{ x, y: .95, z }, { x: tx, y: high, z: tz }], 0xd0a8ff, .13, .18, { forks: 0 }); fx.spray(EMBER, tx, high, tz, 0xd0a8ff, 4, 1.4, { size: .07, life: .5, power: 1.4 }); break
      }
      case 'deadMarch': if (ev.by !== undefined) this.risen.set(ev.by, 0); if (ev.on === 'rise') w.fallen.wake(x, z, 1.6); fx.soul(x, .5, z, 0x9fd0b4, .5); fx.coil(x, z, .7, 2, 0xe6d4ff, GRAVE, .55, 1.4); fx.skirt(x, z, .9, 8, 0x8a7a68); break
      case 'falcon': if (ev.on === 'hit') { fx.slash(x, y + .8, z, 1, random() * TAU, 2.4, PALE, { seconds: .18, tilt: .8 }); fx.strike(x, y + .7, z, some(1), some(1), 10, GOLD, 1.2); fx.feathers(x, y + .9, z, 0xf2e4c4, 5, 2) } else if (ev.on === 'fall') this.say(ev, x, y + 1.2, z); else if (ev.on === 'step') { fx.skirt(x, z, 1.1, 9); fx.quake(x, z, .9, .7); w.shake(.05) } else if (this.bird) this.bird.gone = .001; break
      default: break
    }
  }

  // ---- what lasts ----------------------------------------------------------------------------------------------
  frame() {
    const { w } = this, { fx, now, dt } = w, arts = w.engine.heroArts; w.allies.saddle = 0; if (!arts) return; const { marks, motes } = fx, u = w.engine.hero.unit
    this.bolts = min(5, this.bolts + dt * 22); this.pulse = max(0, this.pulse - dt * 4); this.shield(); this.steed(); this.hunt(); this.herds(); this.spears()
    for (const g of arts.gates) this.gate(g)
    if (this.opened.size > 12) this.opened.clear()
    for (const h of arts.hymns) {
      const k = swell(h.t, h.dur), beat = (h.t / 1.4) % 1; marks.put(SUNBURST, h.x, h.z, h.r, ink(0xffe08a).l, .42 * k, { turn: now * .12 }); marks.put(CIRCLE, h.x, h.z, h.r, ink(0xffdf8a).l, .9 * k, { own: 12, own2: .35 }); marks.put(RING, h.x, h.z, .4 + h.r * beat, ink(0xfff0c0).l, (1 - beat) * .8 * k, { own: 0 })
      if (w.often(9 * k)) { const a = random() * TAU, d = random() * h.r; motes.add(random() < .45 ? NOTE : random() < .5 ? PLUS : EMBER, h.x + cos(a) * d, .3, h.z + sin(a) * d, some(.3), 1, some(.3), 1.5, .16, .13, -.1, .3, 0xffe49a, 1.2) }
    }
    for (const g of arts.graves) {
      const k = swell(g.t, g.dur); marks.put(CIRCLE, g.x, g.z, g.r, ink(GRAVE).l, .9 * k, { own: 7, own2: -.25 }); marks.put(POOL, g.x, g.z, g.r * 1.2, ink(0x5a4690).l, .4 * k)
      if (w.often(9 * k)) { const a = random() * TAU, d = random() * g.r, bony = random() < .16; motes.add(bony ? SKULL : random() < .5 ? WISP : SMOKE, g.x + cos(a) * d, .15, g.z + sin(a) * d, some(.2), .8, some(.2), 1.5, bony ? .16 : .13, bony ? .24 : .34, -.1, .3, bony ? 0xc8d8cc : random() < .5 ? 0x9fd0b4 : 0x4a3a66, .75) } this.count(g.x, .55, g.z, g.r * .62, g.left, 0xc4b0f0, true)
    }
    if (arts.threads) this.threads(arts.threads.ids, arts.threads.t)
    if (arts.gale && !u.dead) { const h = w.allies.hero, k = swell(arts.gale.t, arts.gale.dur); fx.domes.tube(SPIN, h.x, .05, h.z, .85, 1.9, ink(WIND).l, .36 * k, 1.4); if (w.often(13)) { const a = random() * TAU; motes.add(random() < .3 ? LEAFLET : DUST, h.x + cos(a) * .8, .2, h.z + sin(a) * .8, -sin(a) * 3, 1.6, cos(a) * 3, .8, .1, .12, 0, .9, random() < .5 ? 0xb0b478 : 0xe4ecdc, .8) } if (u.moving && w.often(16)) fx.beam(h.x + some(.9), .3 + random() * 1.3, h.z + some(.9), h.x - sin(u.heading) * 1.6 + some(.9), .3 + random() * 1.3, h.z - cos(u.heading) * 1.6 + some(.9), 0xeef6e8, .05, .2, WINDY) }
    for (const [id, age] of this.risen) { const s = w.allies.get(id); if (s && age < .7) { fx.marks.put(CIRCLE, s.x, s.z, .8, ink(GRAVE).l, 1 - age / .7, { own: 5, own2: 1 }) } if (age > .7) this.risen.delete(id); else this.risen.set(id, age + dt) }
  }
  /** How deep one who is being called up still stands in the ground. */
  sunk(id: number) { const age = this.risen.get(id); return age === undefined ? 0 : -(1 - min(1, age / .6)) * 1.3 }
  /** Lights that stand for how many more it can take, in a ring or in an arch overhead. */
  private count(x: number, y: number, z: number, r: number, n: number, tone: number, flat: boolean, turn = 0) { const { motes, now } = { motes: this.w.fx.motes, now: this.w.now }; for (let k = 0; k < n; k++) { const a = flat ? k / n * TAU + now * .4 : Math.PI * (k + .5) / n, q = cos(a) * r; motes.add(STAR, x + (flat ? q : q * cos(turn)), y + (flat ? .06 * sin(now * 3 + k) : sin(a) * r), z + (flat ? sin(a) * r : -q * sin(turn)), 0, 0, 0, .04, .24, .22, 0, 0, tone, 1.4) } }

  private shield() {
    const { w } = this, { fx, now, dt, engine } = w, b = engine.heroArts!.bulwark
    if (b && (!this.wall || this.wall.x !== b.x || this.wall.z !== b.z)) {
      // A shield comes down wherever a road crosses the rim, its face to the enemy; without a road, one stands before the hero.
      const at = b.wall.block.map((d, i) => d == null ? null : samplePath(engine.paths[i], d, { x: 0, z: 0, dx: 0, dz: 1 })).filter(p => p !== null), spots = at.filter((p, i) => at.findIndex(o => hypot(o.x - p.x, o.z - p.z) < .8) === i).map(p => ({ x: p.x, z: p.z, yaw: Math.atan2(-p.dz, -p.dx) })); if (!spots.length) spots.push({ x: b.x, z: b.z + b.r, yaw: Math.PI / 2 }); this.wall = { x: b.x, z: b.z, r: b.r, k: 0, since: 0, spots, full: 0 }
    }
    const s = this.wall; if (!s) return; if (b) { s.k = min(1, b.t / .22); if (s.since < .2 && b.t >= .2) { for (const p of s.spots) { fx.quake(p.x, p.z, 1.3); fx.strike(p.x, .3, p.z, 0, 0, 10, GOLD) } w.shake(.16) } s.since = b.t; s.full = clamp((b.stored + max(0, b.wall.maxHp - b.wall.hp)) / 900) } else { s.k -= dt * 5; if (s.k <= 0) { this.wall = null; return } }
    // The more it has taken, the hotter it glows, and shortly before it breaks it flickers.
    const last = b && b.dur - b.t < 1.2 ? .55 + .45 * Math.abs(sin(now * 12)) : 1, k = s.k, hot = ink(GOLD).l.map((v, i) => v + ([1, .36, .12][i] - v) * s.full * .75) as [number, number, number], grow = b ? .7 + .3 * k : 1.5 - .5 * k, drop = b ? max(0, 1 - b.t / .2) : 0, model = w.roster.thing('oathshield')
    fx.domes.ball(SHIELD, s.x, 0, s.z, s.r * grow, hot, (.62 + s.full * .3) * last * k, { high: .8 }); fx.marks.put(CIRCLE, s.x, s.z, s.r, hot, .85 * k, { own: 10, own2: .2 }); fx.marks.put(POOL, s.x, s.z, s.r * 1.25, hot, .25 * k * last)
    for (const p of s.spots) { w.piece(model, p.x, drop * drop * 7 - (b ? 0 : (1 - k) * .6), p.z, { yaw: p.yaw, size: 1.3 * (b ? 1 : k), flash: s.full * .2 }); fx.marks.shade(p.x, p.z, .9, .3) }
  }
  /** The knight's horse, only there for the ride. */
  private steed() {
    const { w } = this, h = this.horse, { fx, now, dt } = w; if (!h || h.k <= 0) return; const ride = w.engine.heroArts!.ride, u = w.engine.hero.unit; h.k = toward(h.k, ride ? 1 : 0, dt * (ride ? 9 : 4.5)); if (h.k <= 0) { fx.hit('gold', h.a.n[0], .8, h.a.n[2], 1.1, true); return }
    const { a } = h, size = 1.25 * LOOK * min(1, h.k * 2.5); if (ride) a.yaw = yawOf(u.heading); a.n[3] = size; a.tick(now, dt, 'run', 9); if (ride) a.place(w.allies.hero.x, 0, w.allies.hero.z); a.marks(0); w.crowd.put(a.form, a.n, true); const seat = [0, .9, 0]; if (a.form.points.seat) a.point(w.crowd, 'seat', seat); w.allies.saddle = max(.2, seat[1] - .55) * min(1, h.k * 2.5); if (ride) { fx.skirt(a.n[0], a.n[2], .8, 2); if (w.often(40)) fx.motes.add(EMBER, a.n[0] + some(.8), .2 + random(), a.n[2] + some(.8), 0, .6, 0, .7, .08, .02, 0, .4, GOLD, 1.6) }
  }
  /** A stone ring that opens towards those who come up the road, and the pool of light where they are thrown out again. */
  private gate(g: NonNullable<World['engine']['heroArts']>['gates'][number]) {
    const { w } = this, { fx, now } = w, k = swell(g.t, g.dur, .3, .3), size = 1.35 * (.25 + .75 * k), yaw = yawOf(g.rot + Math.PI), { marks, domes, motes, strands } = fx, tone = ink(0x8a6ae0).l, c = cos(yaw), s = sin(yaw); if (!this.opened.has(g.id)) this.opened.set(g.id, now)
    w.piece(w.roster.thing('stargate'), g.x, 0, g.z, { yaw, size, squash: .4 + .6 * k }); marks.shade(g.x, g.z, 1.6, .32)
    // Arms of light that turn in the ring.
    for (let i = 0; i < 5; i++) { const a = now * 2.6 + i * TAU / 5, pts: number[] = []; for (let q = 0; q <= 6; q++) { const r = size * .82 * q / 6; pts.push(r) } let px = g.x, py = 1.2 * size, pz = g.z; for (let q = 1; q <= 4; q++) { const r = pts[q] * 1.5, t = a - q * .4, nx = g.x - s * cos(t) * r, ny = 1.2 * size + sin(t) * r, nz = g.z + c * cos(t) * r; strands.span(px, py, pz, nx, ny, nz, .3 * k, tone, .9 * k, ARCANE, 0, i * .2); px = nx; py = ny; pz = nz } }
    motes.add(GLOW, g.x, 1.2 * size, g.z, 0, 0, 0, .04, size * 1.7, size * 1.7, 0, 0, 0x8468e0, .8 * k); marks.put(SPIRAL, g.out.x, g.out.z, 1.5 * k, tone, .95 * k, { own: -1 }); marks.put(CIRCLE, g.out.x, g.out.z, 1.7, tone, .8 * k, { own: 6, own2: -1.2 }); domes.tube(SPIN, g.out.x, .05, g.out.z, 1.1 * k, 1.1, tone, .4 * k, -1); this.count(g.x, 1.75 * k, g.z, 1.75, g.left, 0xffe08a, false, g.rot)
    if (w.often(12)) motes.add(random() < .3 ? RUNE : EMBER, g.out.x + some(1.8), .1, g.out.z + some(1.8), 0, 1.7 + random(), 0, .9, .1, .03, 0, .2, 0xb9a4f8, 1.4)
  }
  /** One knot over their heads and a thread down to each of them. */
  private threads(ids: readonly number[], left: number) {
    const { w } = this, { fx, now } = w, ends = ids.map(id => w.foes.get(id)).filter(b => !!b && !b.e.dead) as Shown[]; if (ends.length < 2) return; let x = 0, y = 0, z = 0; for (const b of ends) { x += b.x / ends.length; z += b.z / ends.length; y = max(y, b.y + b.tall) } y += .9 + sin(now * 2.4) * .12
    const blink = left < 1 ? .4 + .6 * Math.abs(sin(now * 12)) : 1, tone = ink(0xa070ec).l, wide = .09 + this.pulse * .1; for (const [k, b] of ends.entries()) { const chest = b.y + b.tall * .7; fx.strands.span(x, y, z, b.x, chest, b.z, wide, tone, (1 + this.pulse) * blink, TETHER, .12, k * .17); fx.motes.add(STAR, b.x, chest, b.z, 0, 0, 0, .04, .34 + this.pulse * .3, .3, 0, 0, 0xdcc4ff, 1.4 * blink); fx.marks.put(CIRCLE, b.x, b.z, max(.5, b.wide), tone, .6 * blink, { own: 4, own2: 1 }) } fx.motes.add(GLOW, x, y, z, 0, 0, 0, .04, .8 + this.pulse, .8, 0, 0, 0xc8a0ff, 1.4 * blink); fx.motes.add(STAR, x, y, z, 0, 0, 0, .04, .7 + this.pulse * .6, .6, 0, 0, 0xf0e4ff, 1.6 * blink)
  }
  private hunt() {
    const { w } = this, { fx, now, dt } = w, f = w.engine.heroArts!.falcon; if (f && !this.bird) this.bird = { a: new Actor(w.crowd.form(w.roster.troop('falcon')), 1.9, .5), gone: 0, x: f.x, y: f.y, z: f.z, track: new Track(3, 18), pitch: 0 }; const v = this.bird; if (!v) return
    const { a } = v, ox = v.x, oy = v.y, oz = v.z; if (f) { v.gone = 0; const k = 1 - Math.exp(-dt * 22); v.x += (f.x - v.x) * k; v.y += (f.y - v.y) * k; v.z += (f.z - v.z) * k } else { v.gone += dt; v.x += cos(a.yaw) * dt * 6; v.z += sin(a.yaw) * dt * 6; v.y += dt * 6; if (v.gone > 1.2) { this.bird = null; return } }
    const dive = !!f?.dive, dx = v.x - ox, dy = v.y - oy, dz = v.z - oz, flat = hypot(dx, dz); if (flat > .002) { a.face(Math.atan2(dz, dx), dt, 14); v.pitch += (Math.atan2(dy, flat) - v.pitch) * min(1, dt * 12) } a.tick(now, dt, dive && a.has('air') ? 'air' : 'run', dive ? 1 : 5); a.axisX = sin(a.yaw); a.axisZ = -cos(a.yaw); a.tumble = v.pitch; a.place(v.x, v.y + .25, v.z); a.over(); a.marks(0); w.crowd.put(a.form, a.n, true); fx.marks.shade(v.x, v.z, .6, .22)
    if (dt > 0) v.track.add(now, v.x, v.y + .3, v.z); fx.tail(v.track, dive ? 0xffe09a : 0xf0f0e4, dive ? .3 : .12, dive ? .35 : .28, dive ? 'light' : 'wind', dive ? 1.3 : .5)
  }

  // ---- what runs or flies up the road -----------------------------------------------------------------------------
  private herds() {
    const { w } = this, { fx, now, dt, engine } = w, step = w.step
    for (const b of this.bands.values()) b.live = false
    for (const r of engine.heroArts!.runs) { let b = this.bands.get(r.id); if (!b) this.bands.set(r.id, b = { id: r.id, drake: r.drake, path: r.path, at: r.at, from: r.at + r.speed * step, end: r.end, speed: r.speed, t: 0, loose: false, live: true, herd: [], a: null, tracks: [new Track(3, 16), new Track(3, 16)] }); b.at = r.at; b.live = true }
    for (const b of this.bands.values()) {
      b.t += step; if (!b.live) { b.loose = true; b.at -= b.speed * step } if (b.loose && b.at < b.end - (b.drake ? 9 : 5.5)) { this.bands.delete(b.id); continue } if (b.drake) { this.drake(b); continue }
      const path = engine.paths[b.path]; if (!b.herd.length) b.herd = HERD.map(([, , model, size], k) => new Actor(w.crowd.form(w.roster.troop(model)), size * LOOK, (k * .31 + .1) % 1))
      HERD.forEach(([behind, side, , size], k) => {
        // Each bursts out of the dust where the herd was called, and runs on into it at the end.
        const d = b.at + behind, seen = min(1, (b.from + .3 - d) / .9 + (d <= b.from - .6 ? 1 : 0), (d - (b.end - 1.6)) / 1.2); if (seen <= .02 || d < 0) return; const s = samplePath(path, d, road), a = b.herd[k], x = s.x - s.dz * side, z = s.z + s.dx * side, wild = sin(b.t * 3 + k) * .1; a.yaw = Math.atan2(-s.dz, -s.dx) + wild; a.n[3] = size * LOOK * max(.05, seen); a.tick(now, dt, 'run', b.speed * 1.1); a.place(x, 0, z); a.marks(0); w.crowd.put(a.form, a.n); fx.marks.shade(x, z, a.form.wide * .6 * size, .3); if (w.often(6)) fx.add(DUST, x, .12, z, s.dx * 1.4 + some(.8), .7, s.dz * 1.4 + some(.8), .9, .2, .85, 0, .9, 0xcbb692, .5)
      }); if (!b.loose) w.shake(.03)
    }
  }
  private drake(b: Band) {
    const { w } = this, { fx, now, dt } = w; b.a ??= new Actor(w.crowd.form(w.roster.troop('herodrake')), 1.5, .4); const { a } = b, s = samplePath(w.engine.paths[b.path], max(0, b.at), road), over = max(0, -b.at), away = max(0, b.end - b.at), come = max(0, 1 - b.t / .32)
    // It drops out of the sky at the start and pulls up at the end; before the road begins it flies straight on.
    const x = s.x - s.dx * over, z = s.z - s.dz * over, y = 2.4 + come * come * 6 + away * away * .09; a.yaw = Math.atan2(-s.dz, -s.dx); a.tick(now, dt, come > 0 && a.has('air') ? 'air' : 'run', 8); a.axisX = sin(a.yaw); a.axisZ = -cos(a.yaw); a.tumble = come > 0 ? -.5 * come : min(.7, away * .12); a.place(x, y, z); a.over(); a.marks(0); w.crowd.put(a.form, a.n, true); fx.marks.shade(x, z, 1.5, .28)
    ;['wingtip', 'wingtip2'].forEach((name, k) => { if (!a.form.points[name] || dt <= 0) return; const p = [0, 0, 0]; a.point(w.crowd, name, p); b.tracks[k].add(now, p[0], p[1], p[2]); fx.tail(b.tracks[k], 0xf4e0c0, .09, .32, 'light', .7) }); if (dt <= 0 || b.loose || come > .6) return
    // A stream of fire from the jaws to the road a little way ahead, and the road goes on burning behind it.
    if (w.often(24)) { const p = [x, y, z]; if (a.form.points.mouth) a.point(w.crowd, 'mouth', p); const tx = x - s.dx * 2.8, tz = z - s.dz * 2.8; fx.jet(p[0], p[1], p[2], tx, .2, tz, 10, 0xff8a30, 1.4); fx.after(.12, () => blaze(w, tx, tz, 1.1, 7)); fx.after(.55, () => blaze(w, tx, tz, 1, 4)); if (random() < .3) fx.scar(tx, tz, .9, 5, .5) }
  }
  private spears() {
    const { w } = this, { fx, dt } = w, model = w.roster.thing('skylance')
    for (let k = this.lances.length - 1; k >= 0; k--) {
      const l = this.lances[k], foe = w.foes.get(l.by); l.t += w.step; if (foe && !foe.e.dead && l.t < FALL + STUCK) { l.x = foe.x; l.z = foe.z; l.y += (max(0, foe.y) - l.y) * min(1, dt * 14) } else if (l.t > FALL) l.y = max(0, l.y - dt * 9)
      const gone = clamp((l.t - FALL - STUCK) / .35); if (gone >= 1) { this.lances.splice(k, 1); continue } const q = min(1, l.t / FALL), high = 15 * (1 - q * q), x = l.x + sin(l.turn) * (1 - q) * 1.2, z = l.z + cos(l.turn) * (1 - q) * 1.2, shiver = l.t > FALL ? sin(l.t * 70) * .06 * max(0, 1 - (l.t - FALL) / .3) : 0
      w.piece(model, x, l.y + high - gone * 1.4, z, { yaw: l.turn, pitch: l.lean + shiver, size: 1.5 * (1 - gone * .6), flash: q < 1 ? .5 : .1 }); if (q < 1) fx.strands.span(x, l.y + high + 2, z, x + sin(l.turn) * .5, l.y + high + 6, z + cos(l.turn) * .5, .34, ink(0x8fd0ff).l, 1.3, ARCANE, 0, .3); else if (w.often(10)) fx.motes.add(EMBER, x + some(.4), l.y + 1 + random(), z + some(.4), some(1), some(1), some(1), .3, .07, .02, 0, 1, 0xbfe6ff, 1.6)
    }
  }
}
