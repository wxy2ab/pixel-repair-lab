// Enemies with a trick of their own: the picture of the moment they use it (`tricksShown.ts`), how they hold themselves and what goes on
// around them while it lasts (`tricksWorn.ts`), and the word that says what it was.
import type { BattleView } from '../../hero-towers/battleView'
import { ENEMIES } from '../../hero-towers/enemies'
import type { Enemy } from '../../hero-towers/engine'
import type { TrickShow } from '../../hero-towers/trickArts'
import { DROP, DUST, HOOP } from '../scene/motes'
import type { Handlers } from './events'
import type { Extra } from './extra'
import type { Foe, Guise } from './foes'
import { Kit, MORE, type Trick } from './tricksKit'
import { type Moment, SHOWS } from './tricksShown'
import { Worn } from './tricksWorn'
import { cos, hypot, max, random, sin, some, type World } from './world'

/** Moments that need no name: one sees them, or there would be too many of them. */
const QUIET = new Set<TrickShow>(['halt', 'chip', 'land', 'ping', 'appear', 'burst', 'hatch', 'beneath', 'coins', 'clang', 'plate', 'takeoff', 'front', 'bell', 'open', 'lost', 'fuse', 'windup', 'bees', 'lay', 'moth', 'feed', 'gather', 'boom'])
/** Moments in which the enemy is in trouble, or pays. */
const CHANCE = new Set<TrickShow>(['topple', 'crack', 'bellbreak', 'return', 'coins', 'halt'])
export class Tricks implements Extra {
  texts: Partial<BattleView> | null = null
  readonly on: Handlers = { trick: ev => this.show(ev) }
  readonly also: Handlers = { kill: ev => { if (ev.kind === 'cloudsheep' || ev.kind === 'cloudling') this.cloud(ev.x, ev.z, ev.kind === 'cloudling' ? .5 : 1) } }
  private readonly kit: Kit; private readonly worn: Worn; private readonly said = new Map<string, number>(); private last = -9; private readonly silent: number[] = []
  constructor(private readonly w: World) { this.kit = new Kit(w); this.worn = new Worn(this.kit) }
  guise(en: Enemy, f: Foe): Guise | null { return this.worn.guise(en, f) }
  frame() { this.worn.frame(); this.towers(); this.kit.tidy() }
  soon(wave: number) {
    const { w } = this, out: (() => unknown)[] = [], known = new Set<string>()
    for (const g of w.engine.waveAt(wave)?.groups ?? []) { if (known.has(g.kind) || !ENEMIES[g.kind]?.trick) continue; known.add(g.kind); for (const name of MORE[g.kind] ?? []) out.push(() => { if (w.roster.has(name)) w.crowd.warm([w.roster.foe(name)], 1) }) }
    return out
  }

  // ---- the moment -----------------------------------------------------------------------------------------------------------
  private show(ev: Trick) {
    const { w, kit } = this, { fx, now } = w, f = w.foes.get(ev.by), m = kit.look(ev.by), prey = ev.show === 'eat' && ev.to !== undefined ? w.foes.get(ev.to) : undefined; m.said(ev.show, now)
    // Whoever is called back stands up from where he lay. Of whoever is eaten, or has crept out of his shell, nothing is left to lie about.
    if (ev.show === 'raise') w.fallen.wake(ev.tx, ev.tz, 1.1); if (prey) w.foes.all.delete(ev.to!); if (ev.show === 'hatch' || ev.show === 'moth') w.foes.all.delete(ev.by)
    this.name(ev, f); const near = w.near(ev.x, ev.y, ev.z, 5) || w.near(ev.tx, 0, ev.tz, 4); if (!near) return
    const heading = f?.e.heading ?? 0, tall = f?.tall ?? 1.75, y = f ? f.y : ev.y, { x, z, tx, tz } = ev, far = hypot(tx - x, tz - z), away = far > .06, dx = away ? (tx - x) / far : sin(heading), dz = away ? (tz - z) / far : cos(heading)
    const o: Moment = { kit, w, fx, now, ev, f, prey, m, x, y, z, mid: y + tall * .5, tall, wide: f?.wide ?? 1, dx, dz, yaw: Math.atan2(dz, dx), tx, tz, far, way: ev.by % 2 ? 1 : -1 }; SHOWS[ev.show](o)
  }
  /** The name of what has just been done, over whoever did it. The same name is not called out again and again. */
  private name(ev: Trick, f: Foe | undefined) {
    const { w } = this, { now } = w; if (QUIET.has(ev.show) || now - this.last < .28) return; const key = ev.kind + ev.show; if (now - (this.said.get(key) ?? -9) < 3.2) return
    const text = this.texts?.trickText?.(ev); if (!text) return; this.said.set(key, now); this.last = now; const there = ev.show === 'flag' || ev.show === 'baton'
    w.words.say(text, CHANCE.has(ev.show) ? 'ht-trick ht-chance' : 'ht-trick ht-named', there ? ev.tx : ev.x, (there ? 1.75 : max(0, f ? f.y : ev.y) + (f?.tall ?? 1.75)) + .8, there ? ev.tz : ev.z, 1.35)
  }
  /** A cloud that has been struck is only a cloud: it bursts into wool, and what it has carried rains down. */
  private cloud(x: number, z: number, big: number) {
    const { w } = this, { fx } = w; let y = 1.6; for (const f of w.foes.all.values()) if (f.e.dead && f.e.def.flying && hypot(f.e.x - x, f.e.z - z) < .1) { y = f.y; break } if (!w.near(x, y, z, 3)) return; fx.add(HOOP, x, y - .1, z, 0, 0, 0, .34, .4 * big, 1.25 * big, 0, 0, 0xf4f1ea, .6)
    for (let k = fx.some(20 * big); k > 0; k--) { const a = random() * 6.28, v = .6 + random() * 1.7; fx.add(DUST, x + cos(a) * .25 * big, y - .1 + some(.4) * big, z + sin(a) * .25 * big, cos(a) * v, some(.7), sin(a) * v, .7 + random() * .5, .26 * big, .7 * big, -.05, 2, 0xffffff, .9) } fx.spray(DROP, x, y + .1, z, 0xb4cbdc, 14 * big, 1.1, { size: .06, end: .05, life: .8, gravity: 9 })
  }
  /** A tower that falls silent says why, once. */
  private towers() {
    const { w } = this, { now, engine } = w
    for (const t of engine.towers) {
      if (!t || !(t.hushT > 0 || t.dimT > 0)) continue; const before = this.silent[t.pad] ?? -99; this.silent[t.pad] = now; if (now - before < 5) continue
      const how = t.dimT > 0 ? 'stare' : engine.enemies.some(e => !e.dead && e.def.trick?.kind === 'stitch' && e.trick?.by === t.id) ? 'stitch' : 'hush', text = this.texts?.towerText?.(how); if (text) w.words.say(text, 'ht-trick ht-harm', t.x, w.towers.tallAt(t.pad) + 1.1, t.z, 1.5)
    }
  }
}
