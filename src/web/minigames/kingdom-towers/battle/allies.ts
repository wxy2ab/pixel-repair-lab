// Everybody on our side who has legs, paws or wings: the hero, the garrisons, the bomb rats, the balloons, the guns on tripods.
import type { Balloon, Runner, Unit } from '../../hero-towers/engine'
import { heroGrowthStage } from '../../hero-towers/heroGrowth'
import type { SkillEffect } from '../../hero-towers/hero'
import type { ClipName } from '../art/moves'
import { Actor, blowAt } from '../scene/actor'
import type { Form } from '../scene/cast'
import { ink, type Paint } from '../scene/fx'
import { CIRCLE, POOL } from '../scene/marks'
import { DUST, EMBER, FIRE, GLOW, SMOKE, SPARK, STAR } from '../scene/motes'
import { FLASH, HOLY, RAGING } from '../scene/skin'
import { Track } from '../scene/strands'
import { afflict, type Plight, signsOf } from './afflict'
import type { Fate } from './fallen'
import { clamp, cos, hypot, LOOK, max, min, random, type Shown, sin, some, springy, STRIKE, toward, type World, yawOf } from './world'

const HERO = 1.3, BLUE: readonly [number, number, number] = [.16, .44, .85], GOLDEN: readonly [number, number, number] = [.95, .68, .16]
export class Ally implements Shown {
  x = 0; y = 0; z = 0; tall = 1; wide = .4; seen = false; fresh = true; used = 0; speed = 0; hp: number; lag: number; clips: ClipName[]; blow: ClipName = 'hit'; struck = 9; swings = 0; lastX = 0; lastZ = 0; born = 0; hurtAt = -9; step = 0; share = 1; readonly held: Plight = {}
  readonly actor: Actor
  constructor(readonly u: { id: number; hp: number; maxHp: number; heading: number }, form: Form, readonly model: string, size: number, seed: number) { this.actor = new Actor(form, size, seed); this.actor.yaw = yawOf(u.heading); this.hp = this.lag = u.hp; this.clips = this.blows() }
  blows() { return (['hit', 'hit2', 'hit3'] as ClipName[]).filter(c => this.actor.has(c)) }
}
/** Which motion goes with which kind of spell. */
const CASTS: Partial<Record<SkillEffect['kind'], ClipName>> = { nova: 'hit3', rally: 'shout', summon: 'shout', strike: 'cast', zone: 'cast', line: 'hit2', chain: 'cast', warp: 'channel', mark: 'cast', turret: 'work', overclock: 'cast' }
/** Soldiers of a tower that has taken a specialisation dress like it, where the body has another name than the tower's branch. */
const WEARS: Readonly<Record<string, string>> = { 'skeleton bonemage': 'mage', 'skeleton bonegolem': 'colossus' }
/** Riders with bows have a body of their own. */
const BODIES: Readonly<Record<string, string>> = { 'cavalry:horsearcher': 'horsearcher' }
export class Allies {
  readonly all = new Map<number, Ally>(); private readonly runners = new Map<number, Ally>(); private readonly balloons = new Map<number, { a: Actor; sway: number; x: number; z: number }>(); private readonly posts = new Map<number, { a: Actor; age: number; yaw: number }>(); private tick = 0
  hero!: Ally; private drake: Actor | null = null; private drakeTrails: Track[] = []; private bear: Actor | null = null
  /** What the hero is in the middle of: a spell, a whirl, a cut. */
  private casts = 9; private castLong = .55; private castClip: ClipName = 'cast'; spin = 0; spinWay = 1; private chopT = 9; private riseT = 9; dying = false; private cheer = 0; rage = 0; private dragonY = 0; private stride = 0
  /** Set by whoever knows the heroes' own arts: height in the saddle, somebody else's shape. */
  saddle = 0; hidden = false; lift: ((id: number) => number) | null = null
  constructor(private readonly w: World) {}
  get(id: number) { return id === this.w.engine.hero.unit.id ? this.hero : this.all.get(id) }
  /** The hero swings his weapon, whirls it, or raises it for a spell. */
  cast(kind: SkillEffect['kind'] | 'art', seconds = .6, clip?: ClipName) { this.casts = 0; this.castLong = seconds; this.castClip = clip ?? CASTS[kind as SkillEffect['kind']] ?? 'cast' }
  chop() { this.chopT = 0 }
  celebrate(seconds: number) { this.cheer = max(this.cheer, seconds) }
  /** The hero is somebody else, or wears something else. */
  redress() { this.hero = undefined as unknown as Ally; this.dying = false; this.all.clear() }
  respawn() { this.riseT = 0; this.hero.fresh = true }
  place(out: { x: number; y: number; z: number }) { const p: number[] = [0, 0, 0], { hero } = this; hero.actor.point(this.w.crowd, hero.actor.form.points.glow ? 'glow' : hero.actor.form.points.muzzle ? 'muzzle' : 'tip', p); out.x = p[0]; out.y = p[1]; out.z = p[2]; return out }

  frame() {
    const { w } = this, { engine } = w; this.tick++
    for (const u of engine.units) { if (u.role === 'hero' || u.dead) continue; let s = this.all.get(u.id); if (!s) this.all.set(u.id, s = this.meet(u)); s.used = this.tick; this.soldier(s, u) }
    for (const [id, s] of this.all) if (s.used !== this.tick) { this.all.delete(id); this.leave(s) }
    this.run(engine.runners); this.fly(engine.balloons); this.guns(); this.lead()
  }
  private meet(u: Unit): Ally {
    const { w } = this, tower = u.tower >= 0 ? w.engine.towerById(u.tower) : null, plain = u.model === 'hero' ? 'footman' : u.model, skill = tower?.spec ? plain + ':' + (WEARS[plain + ' ' + tower.spec] ?? tower.spec) : '', own = BODIES[skill] ?? skill, model = u.guise ?? (own && w.roster.has(own) ? plain === 'skeleton' && tower!.spec === 'bonegolem' && u.role !== 'special' ? plain : own : plain), form = w.crowd.form(u.guise ? w.roster.foe(u.guise) : w.roster.troop(model)), s = new Ally(u, form, model, u.scale * LOOK, (u.id * .618034) % 1)
    s.actor.rank = tower ? (tower.spec ? 4 : tower.level - 1) : u.summoned ? 2 : 0; s.x = u.x; s.z = u.z; return s
  }
  private leave(s: Ally) {
    const u = s.u as Unit, { w } = this; if (u.hp > 0 && !u.dead) { w.fx.spray(DUST, s.x, s.y + s.tall * .4, s.z, u.tint ?? 0xe8e0cc, 8, 1.4, { size: .2, end: .7, life: .7, power: .55 }); if (u.summoned) w.fx.soul(s.x, s.y + s.tall * .5, s.z, u.tint ?? 0xd8e4f4, .26); return }
    const foe = w.foes.nearest(s.x, s.z, 2.6), dx = foe ? s.x - foe.x : 0, dz = foe ? s.z - foe.z : 0, l = hypot(dx, dz) || 1, fate: Fate = { style: /skeleton/.test(s.model) ? 'bones' : /golem|treant/.test(s.model) ? 'crumble' : s.model === 'angel' ? 'fade' : 'topple', blow: { dx: dx / l, dz: dz / l, force: foe?.giant ? 1.2 : foe ? .5 : 0, blast: !!foe?.giant }, own: true, heading: u.heading }
    w.fallen.add(s, fate)
  }
  /** What a soldier of ours goes through and what he is doing, common to men, beasts and the hero. */
  private body(s: Ally, u: { x: number; z: number; heading: number; attackT: number; attackAnim: number; interval: number; stunT: number; moving: boolean; hp: number; maxHp: number }, size: number, y: number, target: boolean, over: { clip: ClipName; at: number } | null = null) {
    const { w } = this, { dt, now } = w, a = s.actor; let { x, z } = u
    if (s.fresh || hypot(x - s.x, z - s.z) > 2.6 + dt * 14) { s.x = x; s.y = y; s.z = z; s.fresh = false; s.lastX = x; s.lastZ = z } else { const k = 1 - Math.exp(-dt * 21); s.x += (x - s.x) * k; s.y += (y - s.y) * k; s.z += (z - s.z) * k } x = s.x; z = s.z
    if (dt > 0) { const v = hypot(x - s.lastX, z - s.lastZ) / dt; s.speed += (v - s.speed) * min(1, dt * 10); s.lastX = x; s.lastZ = z }
    a.n[3] = size; s.tall = a.form.tall * size; s.wide = min(a.form.wide, a.form.tall * .8) * size * .72; a.face(yawOf(u.heading), dt, u.moving ? 15 : 20)
    if (u.attackAnim < s.struck - .05) s.swings++; s.struck = u.attackAnim
    const blow = u.stunT > 0 ? 0 : blowAt(target ? u.attackT : 9, min(.34, u.interval * .45), u.attackAnim, .4); if (blow > 0 && blow < .08 && s.clips.length > 1) s.blow = s.clips[(s.u.id + s.swings) % s.clips.length]
    let loop: ClipName = 'idle', rate = .4; if (u.stunT > 0) { loop = 'stun'; rate = .8 } else if (s.speed > .3 && u.moving) { loop = a.has('run') && s.speed / size > 1.45 ? 'run' : 'walk'; rate = s.speed } else if (target && a.has('guard')) loop = 'guard'
    a.tick(now, dt, loop, rate, over ? over.clip : blow > 0 ? s.blow : null, over ? over.at : blow)
    if (u.hp < s.hp - .5 && now - s.hurtAt > .45) { s.hurtAt = now; if (blow === 0) a.once(random() < .4 && a.has('block') ? 'block' : 'hurt', now, .3, true) } s.hp = u.hp; s.lag += (u.hp - s.lag) * min(1, dt * 3.4); if (s.lag < u.hp) s.lag = u.hp
    return blow
  }
  private soldier(s: Ally, u: Unit) {
    const { w } = this, { fx, now, dt } = w, a = s.actor, young = min(1, s.born += dt), target = u.target >= 0 || u.engaged.length > 0, hover = u.model === 'angel' ? .38 + sin(now * 2.4 + u.id) * .06 : 0, size = u.scale * LOOK * (young < .4 ? springy(young / .4) : 1)
    const blow = this.body(s, { ...u, heading: u.heading }, size, hover + (this.lift?.(u.id) ?? 0), target), p = s.held, buffed = w.engine.rallyT > 0
    p.stun = toward(p.stun ?? 0, u.stunT > 0 ? 1 : 0, dt * 8); p.charge = u.chargeT > 0 ? 1 : 0; p.holy = u.model === 'angel' ? .6 : 0; p.cheer = buffed ? 1 : 0
    a.place(s.x, s.y, s.z); if (u.tint && u.model !== 'whitetiger') a.tint(ink(u.tint).p, .34); else a.tint(0, 0); a.side = 0; const going = u.lifeT > 0 && u.lifeT < 2 && sin(now * 18) > .2; a.marks(signsOf(p) | (buffed ? RAGING : 0) | (u.guise ? HOLY : 0), now - s.hurtAt < .08 ? .6 : going ? .5 : 0, 0)
    s.seen = w.crowd.put(a.form, a.n); w.feet.push(s.x, s.z); if (!s.seen) return
    fx.marks.shade(s.x, s.z, max(.3, s.wide * .95), hover ? .22 : .3); afflict(w, s, p, u.id, u.heading, s.speed); this.feet(s)
    if (u.guise) { const q = now * 2; for (let k = 0; k < 3; k++) fx.motes.add(STAR, s.x + cos(q + k * 2.1) * .3, s.y + s.tall + .22, s.z + sin(q + k * 2.1) * .3, 0, 0, 0, .045, .13, .12, 0, 0, 0xffe08a, 1.2) }
    if (blow > .16 && blow < .8) { w.trails.follow('u' + u.id, a, 0xdfeaf6, { power: .5 }); if (a.form.points.tip2) w.trails.follow('v' + u.id, a, 0xdfeaf6, { power: .5, name: '2' }) }
    const share = clamp(u.hp / u.maxHp); if (share < .999) fx.domes.bar(s.x, s.y + s.tall + .16, s.z, min(.62, .32 + s.wide * .32), share, BLUE, { lost: clamp(s.lag / u.maxHp), high: .06 })
  }
  private feet(s: Ally) { const { w } = this; if (s.speed < .4) return; s.step += s.speed * w.dt / (s.tall * .55); if (s.step < 1) return; s.step = 0; if (w.chart.wetAt(s.x, s.z)) w.land.splash(s.x, s.z, w.now, .5); else if (s.speed > 2.2) w.fx.add(DUST, s.x + some(.2), .07, s.z + some(.2), some(.3), .3, some(.3), .55, .09, .3, 0, 1.4, 0xcbb692, .4) }

  // ---- those who run along the roads and fly over them ---------------------------------------------------------
  private run(list: readonly Runner[]) {
    const { w } = this, { fx, now, dt } = w, live = new Set<number>()
    for (const r of list) {
      if (r.dead) continue; live.add(r.id); let s = this.runners.get(r.id); if (!s) this.runners.set(r.id, s = new Ally(r, w.crowd.form(w.roster.troop(r.model)), r.model, 1, (r.id * .618) % 1)); const rat = r.model === 'bombrat', size = (rat ? 1.25 : .95) * LOOK * (.4 + .6 * min(1, r.age * 3)); s.x = s.fresh ? r.x : s.x
      const a = s.actor; this.body(s, { ...r, attackT: r.shotT, attackAnim: r.attackAnim, interval: 1.2, stunT: 0, moving: r.moving }, size, 0, r.target >= 0); if (!rat && r.target >= 0) { const f = w.foes.get(r.target); if (f) a.aim(Math.atan2(f.z - s.z, f.x - s.x), .05, dt, 1.8) } else a.rest(dt)
      a.place(s.x, 0, s.z); if (r.tint) a.tint(ink(r.tint).p, .3); a.marks(0, 0, 0); s.seen = w.crowd.put(a.form, a.n); w.feet.push(s.x, s.z); if (!s.seen) continue; fx.marks.shade(s.x, s.z, max(.26, s.wide), .3); this.feet(s)
      if (rat) { const p = [0, 0, 0]; a.point(w.crowd, 'glow', p); if (w.often(r.target >= 0 ? 34 : 9)) { fx.motes.add(SPARK, p[0], p[1], p[2], some(1.6), 1 + random(), some(1.6), .22, .035, .01, 6, .4, 0xffd890, 1.8, 5) } if (w.often(5)) fx.motes.add(SMOKE, p[0], p[1], p[2], some(.1), .5, some(.1), .8, .05, .22, 0, .6, 0x8a8278, .45); if (r.target >= 0) fx.marks.put(POOL, s.x, s.z, .9, ink(0xffa040).l, .25 + .2 * sin(now * 22)) }
    }
    for (const id of this.runners.keys()) if (!live.has(id)) this.runners.delete(id)
  }
  private fly(list: readonly Balloon[]) {
    const { w } = this, { now, dt } = w, live = new Set<number>()
    for (const b of list) {
      if (b.dead) continue; live.add(b.id); let s = this.balloons.get(b.id); if (!s) { const tower = w.engine.towerById(b.tower), a = new Actor(w.crowd.form(w.roster.troop(tower?.spec && w.roster.has('balloon:' + tower.spec) ? 'balloon:' + tower.spec : 'balloon')), 1.05, (b.id * .618) % 1); a.rank = tower ? (tower.spec ? 4 : tower.level - 1) : 0; a.yaw = yawOf(b.heading); this.balloons.set(b.id, s = { a, sway: 0, x: b.x, z: b.z }) }
      const v = dt > 0 ? hypot(b.x - s.x, b.z - s.z) / dt : 0; s.sway += (clamp(v * .05, 0, .2) - s.sway) * min(1, dt * 3); s.x = b.x; s.z = b.z; const { a } = s, tower = w.engine.towerById(b.tower), still = tower ? w.engine.jammed(tower) : false
      a.face(yawOf(b.heading), dt, 2.4); a.tick(now, dt, 'idle', .3); a.axisX = sin(a.yaw); a.axisZ = -cos(a.yaw); a.tumble = s.sway + sin(now * .9 + b.id) * .03; a.place(b.x, b.y + sin(now * 1.3 + b.id * 2) * .09, b.z); a.over(); a.mood(still ? .8 : 0, 0, 0, 0); a.marks(0); if (w.crowd.put(a.form, a.n)) { w.fx.marks.shade(b.x, b.z, .9, .26); const p = [0, 0, 0]; if (a.form.points.flame && w.often(still ? 0 : 6)) { a.point(w.crowd, 'flame', p); w.fx.motes.add(FIRE, p[0], p[1], p[2], 0, .7, 0, .3, .07, .2, -.5, .5, 0xffa040, 1.3) } }
    }
    for (const id of this.balloons.keys()) if (!live.has(id)) this.balloons.delete(id)
  }
  private guns() {
    const { w } = this, { now, dt, fx } = w, live = new Set<number>()
    for (const p of w.engine.posts) { live.add(p.id); let s = this.posts.get(p.id); if (!s) this.posts.set(p.id, s = { a: new Actor(w.crowd.form(w.roster.troop('gunturret')), 1.25, .3), age: 0, yaw: yawOf(p.aim) }); s.age += dt; const { a } = s; s.yaw = yawOf(p.aim); const since = p.interval - p.cd; a.n[3] = 1.25 * springy(s.age / .4); a.aim(s.yaw, 0, dt, 9); a.tick(now, dt, 'idle', .5, since < .3 ? 'hit' : null, STRIKE + (1 - STRIKE) * since / .3); a.place(p.x, 0, p.z); a.marks(0, p.lifeT < 2 && sin(now * 18) > .2 ? .4 : 0); w.crowd.put(a.form, a.n); fx.marks.shade(p.x, p.z, .7, .34) }
    for (const [id, s] of this.posts) if (!live.has(id)) { this.posts.delete(id); fx.wreck(s.a.n[0], .6, s.a.n[2], 0x8a8f98, 8, .8); fx.spray(SMOKE, s.a.n[0], .5, s.a.n[2], 0x8a8278, 5, 1, { size: .2, end: .8, life: 1, power: .5 }) }
  }

  // ---- the hero -----------------------------------------------------------------------------------------------------
  private lead() {
    const { w } = this, { engine, now, dt, fx } = w, h = engine.hero, u = h.unit; if (!this.hero) { const form = w.crowd.form(w.roster.hero(h.id, w.finery.heroes[h.id])); this.hero = new Ally(u, form, h.id, HERO * u.scale, .37) }
    const s = this.hero, a = s.actor, { marks, motes } = fx; this.casts += dt; this.chopT += dt; this.riseT += dt; this.cheer = max(0, this.cheer - dt); this.spin = max(0, this.spin - dt); a.rank = heroGrowthStage(h.level); a.side = 0
    if (u.dead) { if (!this.dying) { this.dying = true; const foe = w.foes.nearest(s.x, s.z, 3), dx = foe ? s.x - foe.x : 0, dz = foe ? s.z - foe.z : 1, l = hypot(dx, dz) || 1, body = new Ally(u, a.form, s.model, a.n[3], .37); Object.assign(body, { x: s.x, y: s.y, z: s.z, tall: s.tall, wide: s.wide }); body.actor.yaw = a.yaw; body.actor.rank = a.rank; w.fallen.add(body, { style: 'topple', blow: { dx: dx / l, dz: dz / l, force: .3, blast: false }, own: true, heading: u.heading }) } return }
    this.dying = false; const flying = h.dragonT > 0, bear = engine.heroArts?.bear ?? null
    this.dragonY = toward(this.dragonY, flying ? 1 : 0, dt * 2.4); const saddle = this.saddle, y = saddle + (this.lift?.(u.id) ?? 0)
    let over: { clip: ClipName; at: number } | null = null
    if (this.riseT < .9 && a.has('rise')) over = { clip: 'rise', at: this.riseT / .9 }; else if (this.casts < this.castLong && a.has(this.castClip)) over = { clip: this.castClip, at: this.casts / this.castLong }; else if (this.cheer > 0 && !u.moving) over = null; else if (this.chopT < .42) over = { clip: 'hit', at: this.chopT / .42 }
    else if (h.buildT > 0 && a.has('work')) over = null
    const blow = this.body(s, { ...u, moving: u.moving && !flying }, HERO * u.scale, y, u.target >= 0 || u.engaged.length > 0 || h.rangedT > 0, over)
    if (!over && !u.moving && blow === 0) { if (this.cheer > 0 && a.has('cheer')) a.tick(now, 0, 'cheer', 0); else if (h.buildT > 0 && a.has('work')) a.tick(now, dt, 'work', .7) }
    // A whirl: the whole body goes round and the blades draw rings.
    if (this.spin > 0) { a.yaw += dt * 25 * this.spinWay; if (a.has('channel')) a.tick(now, dt, 'channel', 1.4) }
    const p = s.held, color = h.def.color; p.stun = toward(p.stun ?? 0, u.stunT > 0 ? 1 : 0, dt * 8); p.cheer = engine.rallyT > 0 ? 1 : 0; p.shield = engine.heroArts?.bulwark ? .8 : 0
    a.place(s.x, s.y, s.z); a.marks(signsOf(p) | (this.rage > 0 ? RAGING : 0), h.hurtT < .12 ? .5 : 0, 0); a.n[FLASH] = h.hurtT < .12 ? .5 : 0
    if (flying || this.dragonY > .02) this.ride(s, u.heading, blow, flying); else if (bear) this.bruin(s, u.heading, bear, blow); else if (!this.hidden) { s.seen = w.crowd.put(a.form, a.n, true); marks.shade(s.x, s.z, .62, .36) }
    if (this.hidden) return
    // The ring in his own colour under his feet, stronger with every stage of growth.
    const high = flying ? 1.5 : bear ? 1.5 : .78 + a.rank * .07; marks.put(CIRCLE, s.x, s.z, high, ink(color).l, .55 + a.rank * .12, { own: 3 + a.rank, own2: .5 + a.rank * .2 }); if (a.rank && w.often(a.rank * 1.8)) motes.add(EMBER, s.x + some(1), .1, s.z + some(1), 0, .8, 0, 1, .05, .015, -.1, .3, ink(color).p, 1.4)
    w.feet.push(s.x, s.z); if (!flying) { this.feet(s); afflict(w, s, p, u.id, u.heading, s.speed) } this.stride += dt
    if (!flying && !bear && (blow > .14 && blow < .84 || this.spin > 0 || over && over.at > .2 && over.at < .85)) { const tone: Paint = this.rage > 0 ? 0xffb070 : 0xf4f8ff; w.trails.follow('hero', a, tone, { power: this.spin > 0 ? 1.3 : .95, long: this.spin > 0 ? .3 : .17 }); if (a.form.points.tip2) w.trails.follow('hero2', a, tone, { power: this.spin > 0 ? 1.3 : .95, long: this.spin > 0 ? .3 : .17, name: '2' }) }
    const share = clamp(u.hp / u.maxHp), top = flying ? 4.4 : bear ? 3.3 : s.y + s.tall + .24; fx.domes.bar(s.x, top, s.z, .82, share, GOLDEN, { lost: clamp(s.lag / u.maxHp), high: .085, marks: 3 })
  }
  /** On the back of a dragon. */
  private ride(s: Ally, heading: number, blow: number, flying: boolean) {
    const { w } = this, { now, dt, fx } = w; this.drake ??= new Actor(w.crowd.form(w.roster.troop('dragon')), 1.5, .5); const d = this.drake, speed = s.speed, effort = clamp(speed / 5), k = this.dragonY, y = 2.1 * k; d.side = 0; d.rank = s.actor.rank; d.face(yawOf(heading), dt, 9)
    d.tick(now, dt, speed > .6 ? 'run' : 'idle', speed > .6 ? max(4, speed * 1.4) : .9, blow > 0 ? (d.has('hit3') ? 'hit3' : 'hit') : null, blow); d.place(s.x, y + sin(now * 2.6) * .12, s.z); d.marks(0); d.n[3] = 1.5 * (.4 + .6 * k); s.seen = w.crowd.put(d.form, d.n, true); fx.marks.shade(s.x, s.z, 1.9, .3)
    const seat = [0, 0, 0]; d.point(w.crowd, 'seat', seat); const a = s.actor; a.yaw = d.yaw; a.place(seat[0], seat[1] - (d.form.points.seat ? .42 : 0), seat[2]); if (d.form.points.seat) { a.hold(now, a.has('guard') ? 'guard' : 'idle', now * .4 % 1); w.crowd.put(a.form, a.n, true) }
    if (!this.drakeTrails.length) this.drakeTrails = [new Track(3, 18), new Track(3, 18)]; if (speed > 1.5) ['wingtip', 'wingtip2'].forEach((name, i) => { if (!d.form.points[name]) return; const q = [0, 0, 0]; d.point(w.crowd, name, q); this.drakeTrails[i].add(now, q[0], q[1], q[2]); fx.tail(this.drakeTrails[i], 0xf4ead0, .08, .4, 'light', .5 * effort) })
    if (w.often(9)) { const m = [0, 0, 0]; d.point(w.crowd, 'mouth', m); fx.motes.add(EMBER, m[0], m[1], m[2], some(.4), .5, some(.4), .8, .05, .02, -.2, .5, 0xffa040, 1.6) } if (w.often(3)) fx.motes.add(GLOW, s.x + some(1), y + .4, s.z + some(1), 0, .3, 0, .7, .2, .05, 0, .2, 0xffb060, .7);
  }
  /** In the shape of a bear. */
  private bruin(s: Ally, heading: number, bear: { t: number; dur: number; slamT: number; r: number }, blow: number) {
    const { w } = this, { now, dt, fx } = w; this.bear ??= new Actor(w.crowd.form(w.roster.troop('bearform')), 1.95, .5); const b = this.bear, size = 1.95 * (.5 + .5 * springy(clamp((bear.dur - bear.t) / .32))) * (bear.t < .3 ? .6 + bear.t : 1); b.face(yawOf(heading), dt, 11)
    const slam = bear.slamT < .42 && !!w.foes.nearest(s.x, s.z, bear.r); b.n[3] = size; b.tick(now, dt, s.speed > .4 ? 'run' : 'idle', s.speed > .4 ? s.speed : .4, slam ? 'hit3' : blow > 0 ? 'hit' : null, slam ? STRIKE * (1 - bear.slamT / .42) : blow); b.place(s.x, 0, s.z); b.rank = s.actor.rank; b.marks(RAGING * Number(bear.t < 2)); s.seen = w.crowd.put(b.form, b.n, true); s.tall = b.form.tall * size; fx.marks.shade(s.x, s.z, 1.3, .38); if (blow > .2 && blow < .8) w.trails.follow('bear', b, 0xf2d6a0, { power: .9 })
  }
}
