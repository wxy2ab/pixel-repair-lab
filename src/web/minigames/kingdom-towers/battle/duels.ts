// The duels with the great bosses. The rules tell when a boss draws breath for a spell, when he speaks it, when somebody breaks it and
// when he changes his shape; what one sees of it is made up here. Every spell is told the same way: the ground shows where it will strike
// and how soon, he himself gathers his power in the open, and the blow comes in the very moment the circles are full.
import { ASCEND_SECONDS, type BossAspect, type BossCast, type BossDuel, type BossEvent, bossProfile } from '../../hero-towers/bossDuels'
import { samplePath } from '../../hero-towers/engine'
import { ENEMIES } from '../../hero-towers/enemies'
import type { Model } from '../scene/cast'
import { ink } from '../scene/fx'
import { CIRCLE, RING, RIPPLE, SWEEP, WARN } from '../scene/marks'
import { GLOW, STAR } from '../scene/motes'
import { ARCANE, TETHER, WINDY } from '../scene/strands'
import { ARTS, hold, seals, type Show, slam, thicket } from './duelsArts'
import { fitOf, type Fit, handsOf, wardrobe, wear } from './duelsMantle'
import { brim, MATTER, type Matter } from './duelsMatter'
import { fract, type Held, Props, type Spot } from './duelsProps'
import type { Handlers } from './events'
import type { Extra } from './extra'
import { type Foe, giantOf, type Guise } from './foes'
import { clamp, cos, ease, hypot, max, min, random, sin, some, springy, type World } from './world'

type Enemy = Foe['e']
type Rgb = readonly [number, number, number]
const TAU = Math.PI * 2, DANGER: Rgb = [1, .27, .02], CALL: Rgb = ink(0xa88ad8).l, WHITE: Rgb = [1.15, 1.05, .92], ICE = 0xd6ecf4
/** So many seconds after a boss begins to change, his new shape breaks out of him. */
const BURST = .55, DAZED = .85
/** What the picture remembers about one boss. */
interface Life { readonly m: Matter; readonly aspect: BossAspect; readonly tier: number; readonly lord: boolean; fit: Fit | null; model: string; opened: number; dazed: number; fell: number; from: number; plates: number; print: number; path: Spot[]; used: number; readonly worn: Held[]; hands: Spot[] }
/** Giants throw giant things. */
const grand = (f: Foe | undefined, tier: number) => clamp(f ? max(f.tall, (f.giant?.w ?? 0) * .82) / 4.4 : .7 + .35 * tier, .9, 1.95)
interface Spell extends Show { cast: BossCast; used: number }
const SUPPORT: ReadonlySet<string> = new Set(['summon', 'ward', 'haste'])
const at = { x: 0, z: 0, dx: 0, dz: 1 }

export class Duels implements Extra {
  readonly on: Handlers = { duel: ev => this.event(ev) }
  private readonly p: Props; private readonly lives = new Map<number, Life>(); private readonly spells = new Map<number, Spell>(); private readonly rushing = new Map<number, Spell>(); private readonly look: Guise = {}; private tick = 0
  constructor(private readonly w: World) { this.p = new Props(w) }
  redress() { this.p.clear(); this.lives.clear(); this.spells.clear(); this.rushing.clear() }
  soon(wave: number) {
    const { w } = this, out: (() => unknown)[] = [], kinds = new Set((w.engine.waveAt(wave)?.groups ?? []).map(g => g.kind))
    for (const kind of kinds) { const profile = bossProfile(kind); if (!profile) continue; const { arms } = MATTER[profile.aspect], near: Model[] = [...arms.spikes, arms.lump, arms.dart, arms.rib, arms.plate, arms.seal]; if (!profile.chapter) near.push(...wardrobe(profile.aspect)); for (const stage of [1, 0] as const) for (const m of near) out.push(() => w.crowd.warm([m], stage)); const second = ENEMIES[kind]?.chapterModels?.[1]; if (second) for (const stage of [1, 0] as const) out.push(() => w.crowd.warm([w.roster.foe(second)], stage)) }
    return out
  }

  private life(f: Foe): Life {
    const { e } = f; let life = this.lives.get(e.id); if (life) return life
    const { profile, phase: shape, ascendT } = e.duel!, aspect = profile.aspect; life = { m: MATTER[aspect], aspect, tier: e.def.boss ?? 1, lord: !!e.def.chapterModels, fit: null, model: '', opened: shape === 2 && ascendT <= 0 ? -9 : 1e9, dazed: -9, fell: -9, from: this.w.now, plates: 0, print: -9, path: [], used: this.tick, worn: [], hands: [] }
    this.lives.set(e.id, life); return life
  }

  // ---- how his body differs ---------------------------------------------------------------------------------------------------
  guise(en: Enemy, f: Foe): Guise | null {
    const d = en.duel; if (!d) return null
    const { w, look: g } = this, { now } = w, life = this.life(f), reduced = w.fx.reduced; g.model = g.clip = g.rate = g.y = g.pitch = g.roll = g.high = g.tone = g.much = undefined; let some_ = false
    // A lord of a chapter does not put anything on: he becomes somebody else.
    const second = en.def.chapterModels?.[1]; if (second && d.phase === 2 && d.ascendT < ASCEND_SECONDS - BURST) { g.model = second; some_ = true; if (f.model !== second) f.giant = giantOf(w.crowd.form(w.roster.foe(second)), en.def) }
    const daze = now - life.dazed; if (daze < DAZED) { some_ = true; if (f.actor.has('stun')) { g.clip = 'stun'; g.rate = 1.1 } if (!reduced) g.pitch = .26 * Math.exp(-daze * 3.4) * cos(daze * 8) }
    if (d.ascendT > 0) { some_ = true; const t = ASCEND_SECONDS - d.ascendT, k = clamp(t / BURST), rise = (.25 + .16 * life.tier) * (en.def.flying ? .5 : 1); g.y = t < BURST ? rise * ease(k) : rise * max(0, 1 - ((t - BURST) / .2) ** 2); if (!reduced) g.roll = t < BURST ? sin(now * 57) * .035 * k : .001; g.high = t < BURST ? 1 + .05 * k : 1 + .1 * sin(clamp((t - BURST) / .5) * Math.PI) * (1 - (t - BURST)); }
    const fell = now - life.fell; if (fell < .13) { some_ = true; g.y = 3.2 * (1 - (fell / .13) ** 2) }
    // Before a slam he leaves the ground for a moment.
    const { cast } = d; if (cast && !en.def.flying && (cast.skill.art === 'crush' || cast.skill.art === 'nova') && cast.remaining < .5) { some_ = true; const left = cast.remaining; g.y = (.22 + .14 * life.tier) * (left > .13 ? ease((.5 - left) / .37) : (left / .13) ** 2) }
    if (cast?.skill.art === 'blink') { some_ = true; const k = 1 - cast.remaining / cast.duration; g.tone = life.m.main; g.much = (reduced ? .4 : .45 + .3 * sin(now * (9 + 20 * k))) * k }
    return some_ ? g : null
  }

  // ---- in every frame ---------------------------------------------------------------------------------------------------------
  frame() {
    const { w } = this; this.tick++
    for (const f of w.foes.all.values()) { const { e } = f; if (e.duel && !e.dead) this.attend(f, e, e.duel) }
    for (const [id, life] of this.lives) if (life.used < this.tick - 2) { this.lives.delete(id); this.spells.delete(id); this.rushing.delete(id) }
    this.p.frame()
  }
  private attend(f: Foe, e: Enemy, d: BossDuel) {
    const { w, p } = this, { now } = w, life = this.life(f), { m } = life; life.used = this.tick
    if (!life.fit || life.model !== f.model) { life.model = f.model; life.fit = fitOf(f.actor.form, f.model) }
    const { cast } = d; let k = 0
    if (cast) { let s = this.spells.get(e.id); if (!s || s.cast !== cast) this.spells.set(e.id, s = this.begin(f, e, d, cast)); const guess = s.left - w.dt; s.left = max(0, Math.abs(cast.remaining - guess) > .1 ? cast.remaining : guess + (cast.remaining - guess) * .3); s.k = k = clamp(1 - s.left / cast.duration); s.spin += w.dt * (.6 + 5 * k * k); s.used = this.tick; this.where(s, f, life); if (w.dt > 0 || w.near(s.x, 1, s.z, 6)) this.prepare(s, cast, life) } else if (this.spells.has(e.id)) this.spells.delete(e.id)
    if (d.rush) this.dash(f, life)
    if (d.ascendT > 0) this.change(f, life, ASCEND_SECONDS - d.ascendT)
    else if (d.phase === 2 && life.opened > now) life.opened = now - 9
    if (d.phase === 2 && now >= life.opened && f.seen) {
      const open = clamp((now - life.opened) / .6), hero = w.allies.hero; if (!life.lord) wear(p, f, life.fit, life.aspect, life.tier, open, k, hero?.seen ? hero : null, life.worn)
      else { if (!e.def.flying) m.omen(w, f.x, f.z, .8 + f.wide * .7, .6 * open, .6); m.breath(w, f.x, f.y + f.tall * .6, f.z, f.wide * .7) }
    }
    // Bosses who have sworn to stand together are tied to each other by a faint thread.
    const { bond } = d; if (bond?.member.role === 'leader') for (const o of w.foes.all.values()) if (o !== f && !o.e.dead && o.e.duel?.bond?.wave === bond.wave) { const theirs = o.e.duel.cast; if (theirs?.partners?.includes(e.id)) { if (SUPPORT.has(theirs.skill.art)) this.tie(o, f, this.life(o).m, 1); else this.tie(f, o, this.life(o).m, 1) } else if (cast?.partners?.includes(o.e.id) && SUPPORT.has(cast.skill.art)) this.tie(f, o, m, 1); else this.tie(o, f, m, cast?.partners?.includes(o.e.id) ? 1 : .3) }
  }
  /** What ties two bosses together bows over their heads, so that no body hides it. When both work one spell, power runs from the helper to the one who speaks it; protection and haste run the other way. */
  private tie(from: Foe, to: Foe, m: Matter, much: number) {
    const { fx, now } = this.w, size = min(grand(from, from.e.def.boss ?? 1), grand(to, to.e.def.boss ?? 1)), ay = from.y + from.tall * .86, by = to.y + to.tall * .86, bow = .5 + .13 * hypot(from.x - to.x, from.z - to.z), tone = ink(m.main).l
    fx.strands.span(from.x, ay, from.z, to.x, by, to.z, (.07 + .1 * much) * size, tone, .5 + .7 * much, TETHER, -bow, .3); if (much < .5) return
    fx.strands.span(from.x, ay, from.z, to.x, by, to.z, .34 * size, tone, 1, ARCANE, -bow, .7)
    for (let j = 0; j < 4; j++) { const u = fract(now * .9 + j / 4); fx.motes.add(STAR, from.x + (to.x - from.x) * u, ay + (by - ay) * u + bow * 4 * u * (1 - u), from.z + (to.z - from.z) * u, 0, 0, 0, .05, .42 * size, .42 * size, 0, 0, m.pale, 1.2) } fx.marks.put(CIRCLE, from.x, from.z, .8 + from.wide * .5, tone, .8, { own: 5, turn: -now })
  }
  /** Where he is and what he holds. */
  private where(s: Spell, f: Foe, life: Life) { s.x = f.x; s.y = f.y; s.z = f.z; s.tall = f.tall; s.wide = f.wide; s.yaw = f.actor.yaw; s.dist = f.e.dist; s.ex = f.e.x; s.ez = f.e.z; life.hands = life.fit ? handsOf(this.p, f, life.fit) : []; s.hands.length = 0; s.hands.push(...life.hands) }
  private begin(f: Foe, e: Enemy, d: BossDuel, cast: BossCast): Spell {
    const { aspect } = d.profile; this.life(f).plates = -1
    return { id: e.id, f, cast, used: this.tick, art: cast.skill.art, aspect, m: MATTER[aspect], tier: e.def.boss ?? 1, phase: d.phase, seed: random(), big: grand(f, e.def.boss ?? 1), zones: cast.zones, pads: cast.pads ?? [], roads: cast.roads ?? [], partners: cast.partners ?? [], land: cast.land, path: e.path, support: SUPPORT.has(cast.skill.art), siege: cast.skill === d.profile.siege, k: 0, left: cast.remaining, spin: random() * 6, x: f.x, y: f.y, z: f.z, tall: f.tall, wide: f.wide, yaw: f.actor.yaw, dist: e.dist, ex: e.x, ez: e.z, hands: [], held: [] }
  }

  // ---- while he prepares ------------------------------------------------------------------------------------------------------
  private prepare(s: Spell, cast: BossCast, life: Life) {
    const { w, p } = this, { fx, now } = w, { marks, motes } = fx, { m, k, tier } = s, closing = s.left < .25, u = 1 - s.left / .25, main = ink(m.main).l; s.held.length = 0
    // First everything that belongs to the ground, then the signs, so that nothing covers them.
    // (Red under the violet of a helping spell, or violet on a red warning, would add up to pink: there his own colour is held back.)
    const warm = s.support && (s.aspect === 'blood' || s.aspect === 'flame'), under = s.zones.some(z => hypot(z.x - s.x, z.z - s.z) < z.r + .45 + s.wide * .37), dim = under && (warm || !s.support && (s.aspect === 'void' || s.aspect === 'venom')) ? warm ? .16 : .4 : 1
    for (const z of s.zones) m.omen(w, z.x, z.z, z.r, k, warm ? .22 : 1)
    for (const [i, z] of s.zones.entries()) {
      if (s.support) { marks.put(RING, z.x, z.z, z.r, CALL, 1.2, { own: 12, own2: .2 }); marks.put(CIRCLE, z.x, z.z, z.r * .9, CALL, .35 + .5 * k, { own: 6, turn: now * .4 + i }); marks.put(RIPPLE, z.x, z.z, z.r, CALL, .9, { share: k }) }
      else marks.put(WARN, z.x, z.z, z.r, DANGER, 1 + .35 * k, { share: k })
      if (closing) { marks.put(RING, z.x, z.z, z.r * (1.4 - .4 * u), s.support ? CALL : WHITE, 1.7 * u); if (!fx.reduced || u > .5) brim(w, z.x, z.z, z.r, .35 + .95 * u, s.support ? 0xa88ad8 : 0xff6a30, .7 * u) }
    }
    ARTS[s.art].gather(p, s)
    if (s.pads.length) { if (s.art === 'silence' || s.siege) seals(p, s, DANGER); else this.brackets(s) }
    // He himself: a circle under him that turns faster and faster, and all his power runs together in his hands.
    const r = .75 + s.wide * .62; marks.put(CIRCLE, s.x, s.z, r, main, (.55 + .75 * k) * dim, { own: 3 + tier, turn: s.spin }); marks.put(RING, s.x, s.z, r * 1.2, main, (.4 + .5 * k) * dim, { own: 9 + tier * 3, own2: -.3 - k }); m.gather(w, s.x, s.y + s.tall * .55, s.z, s.wide + 1.3, 26 * (.35 + k))
    for (const [x, y, z] of s.hands) { const big = (.22 + .1 * tier) * (.35 + k); motes.add(GLOW, x, y, z, 0, 0, 0, .05, big * 1.6, big * 1.6, 0, 0, m.main, .75); motes.add(STAR, x, y, z, 0, 0, 0, .05, big * .9, big * .9, 0, 0, m.pale, .5 + .8 * k); m.gather(w, x, y, z, .8, 9 * k); if (k > .5) m.trail(w, x, y, z, .6) }
    this.guard(s, cast, life)
    for (const id of s.partners) { const o = w.foes.get(id); if (o && s.f && !(s.f.e.duel?.bond?.member.role === 'leader' || o.e.duel?.bond?.member.role === 'leader')) this.tie(o, s.f, m, 1) }
  }
  /** Shards of his own kind guard his spell. Each good hit breaks some of them; when the last is gone, so is the spell. */
  private guard(s: Spell, cast: BossCast, life: Life) {
    const { w, p } = this, { m, tier } = s, broken = clamp(cast.broken / max(1, cast.threshold)), n = 5 + 2 * tier, left = Math.ceil(n * (1 - broken) - .001), d = s.wide * .62 + .42, size = .42 * s.big, y = s.y + s.tall * .42
    const spot = (j: number): Spot => { const a = j / n * TAU - s.spin * .35; return [s.x + cos(a) * d, y + sin(a * 2 + w.now * 2) * .08, s.z + sin(a) * d] }
    if (life.plates >= 0 && left < life.plates) for (let j = left; j < life.plates; j++) { const [x, q, z] = spot(j); m.chip(w, x, q, z, 1.4); w.fx.spray(STAR, x, q, z, ICE, 3, 2, { size: .16, end: .04, life: .35 }); w.fx.ring(s.x, s.z, .5, d + .7, ICE, .3, .7); w.debris.toss(m.arms.plate, x, q, z, (x - s.x) * 3, 2.4, (z - s.z) * 3, { size: size * .8, life: .9, spin: 9, side: 1 }) }
    life.plates = left; for (let j = 0; j < left; j++) { const [x, q, z] = spot(j), come = springy((s.k - .03 - .16 * j / n) / .1), a = Math.atan2(z - s.z, x - s.x); hold(p, s, m.arms.plate, x, q - size * .4, z, { yaw: a, pitch: .12, size: size * come }) }
    if (broken > .01) { w.fx.marks.put(SWEEP, s.x, s.z, d + .55, ink(ICE).l, .75, { own: -Math.PI / 2, own2: Math.PI * broken }); w.fx.marks.put(RING, s.x, s.z, d + .58, ink(ICE).l, .6) }
  }
  /** Towers that will be struck from above: four brackets round the foot and arrows that point down on the roof. */
  private brackets(s: Spell) {
    const { w } = this, { marks } = w.fx, { now } = w
    for (const pad of s.pads) { const spot = w.engine.level.map.pads[pad]; if (!spot) continue; const top = w.engine.towers[pad] ? w.towers.tallAt(pad) : .4; marks.put(RING, spot.x, spot.z, 1.3 - .16 * s.k, DANGER, 1.3, { own: 4, own2: .3 }); for (let j = 0; j < 3; j++) { const a = now * .9 + j / 3 * TAU, y = top + .9 + .25 * sin(now * 5) - .4 * s.k; w.flying(s.m.arms.dart, spot.x + cos(a) * .55, y, spot.z + sin(a) * .55, -cos(a) * .3, -1, -sin(a) * .3, { size: .6 * s.big * springy(s.k * 8), side: 1 }) } }
  }

  // ---- what the rules report --------------------------------------------------------------------------------------------------
  private event(ev: BossEvent) {
    const { w } = this, f = w.foes.get(ev.by)
    switch (ev.stage) {
      case 'enter': this.enter(ev); break
      case 'windup': { const m = MATTER[ev.aspect]; w.fx.ring(ev.x, ev.z, 2.6 + ev.tier * .5, .4, m.pale, .4, .9); m.chip(w, ev.x, ev.y + 1, ev.z, 1); break }
      case 'release': this.release(ev, f); break
      case 'impact': this.impact(ev, f); break
      case 'interrupt': this.interrupt(ev, f); break
      case 'transform': this.spells.delete(ev.by); this.rushing.delete(ev.by); break
      case 'death': this.death(ev, f); break
    }
  }
  /** A spell whose beginning nobody has seen: a view that has only just been made, or a very fast battle. */
  private spell(ev: BossEvent, f: Foe | undefined): Spell { const s = this.spells.get(ev.by); if (s) return s; const e = f?.e; return { id: ev.by, f, cast: null as unknown as BossCast, used: 0, art: ev.art, aspect: ev.aspect, m: MATTER[ev.aspect], tier: ev.tier, phase: ev.phase, seed: random(), big: grand(f, ev.tier), zones: ev.zones, pads: [], roads: [], partners: ev.partners ?? [], path: e?.path ?? 0, support: SUPPORT.has(ev.art), siege: false, k: 1, left: 0, spin: 0, x: f?.x ?? ev.x, y: f?.y ?? 0, z: f?.z ?? ev.z, tall: f?.tall ?? 2, wide: f?.wide ?? 1, yaw: f?.actor.yaw ?? 0, dist: e?.dist ?? 0, ex: ev.x, ez: ev.z, hands: [[f?.x ?? ev.x, 1.4, f?.z ?? ev.z]], held: [] } }
  private release(ev: BossEvent, f: Foe | undefined) {
    const { w, p } = this, { fx } = w, s = this.spell(ev, f), { m, tier } = s; this.spells.delete(ev.by); w.signs?.echo(ev.by, 'boss ' + ev.art, false); s.k = 1; s.left = 0
    fx.flash(s.x, s.y + s.tall * .6, s.z, 2.4 + tier, m.main, .3, .9); for (const [x, y, z] of s.hands) { fx.spray(STAR, x, y, z, m.pale, 4, 3, { size: .2, end: .04, life: .35, power: 1.2 }); m.chip(w, x, y, z, .7) }
    // The shards that guarded his spell fly off as light.
    const n = max(0, this.lives.get(ev.by)?.plates ?? 0), d = s.wide * .62 + .42, size = .42 * s.big, all = 5 + 2 * tier; if (n) p.play(.3, k => { for (let j = 0; j < n; j++) { const a = j / all * TAU - s.spin * .35, e = d + 1.5 * ease(k); w.piece(m.arms.plate, s.x + cos(a) * e, s.y + s.tall * .42 - size * .4 + k * .5, s.z + sin(a) * e, { yaw: a, pitch: .12 + k, size: size * (1 - .5 * k), gone: k, way: 3, side: 1 }) } })
    if (s.siege) { fx.ring(s.x, s.z, .4, 2.6 + s.wide, m.pale, .4, 1); return }
    ARTS[s.art].blow(p, s); if (s.art === 'charge') this.rushing.set(ev.by, s); if (s.art === 'blink') { const life = this.lives.get(ev.by); if (life) life.fell = w.now }
  }
  /** The end of a dash. */
  private impact(ev: BossEvent, f: Foe | undefined) { const s = this.rushing.get(ev.by) ?? this.spell(ev, f), does = ARTS[s.art].land; this.rushing.delete(ev.by); if (f) { s.x = f.e.x; s.z = f.e.z; s.dist = f.e.dist } if (does) does(this.p, s); else for (const z of ev.zones) slam(this.p, s, z.x, z.z, z.r) }
  private interrupt(ev: BossEvent, f: Foe | undefined) {
    const { w, p } = this, { fx } = w, s = this.spell(ev, f), { m } = s, life = this.lives.get(ev.by), y = s.y + s.tall * .55; this.spells.delete(ev.by); w.signs?.echo(ev.by, 'boss ' + ev.art, true); p.drop(s.held, (x, q, z) => m.chip(w, x, q, z, .8)); s.held.length = 0
    for (const z of ev.zones) { fx.ring(z.x, z.z, z.r, .15, ICE, .42, 1.3); fx.rune(z.x, z.z, z.r * .8, ICE, .4, { sides: 5, spin: -4 }); m.chip(w, z.x, .2, z.z, 1) }
    for (const pad of s.pads) { const q = w.engine.level.map.pads[pad]; if (q) fx.shatter(q.x, w.towers.tallAt(pad) + .6, q.z, 1.2) }
    fx.shatter(s.x, y, s.z, 1.3 + .4 * s.tier); fx.ring(s.x, s.z, .3, 2.4 + s.wide, ICE, .45, 1.4); fx.flash(s.x, y, s.z, 4 + s.tier, ICE, .3, 1); for (const h of s.hands) { fx.star(h[0], h[1], h[2], .9, ICE, .3); m.chip(w, h[0], h[1], h[2], 1.4) }
    for (let j = 0; j < 5; j++) { const a = j / 5 * TAU + random(); fx.bolt([{ x: s.x + cos(a) * s.wide * .3, y: y + some(.4), z: s.z + sin(a) * s.wide * .3 }, { x: s.x + cos(a) * (s.wide * .5 + 1.3), y: y + some(1.4), z: s.z + sin(a) * (s.wide * .5 + 1.3) }], ICE, .08, .2, { jag: 1, forks: 0, hits: false }) }
    w.shake(.12 + .05 * s.tier); if (life) { life.dazed = w.now; life.plates = 0 } if (f) f.actor.jolt(-cos(f.actor.yaw), -sin(f.actor.yaw), .3)
  }

  // ---- his great moments ------------------------------------------------------------------------------------------------------
  /** A dash leaves his own shapes behind, and the road is torn up. */
  private dash(f: Foe, life: Life) {
    const { w, p } = this, { m, tier } = life; if (w.dt <= 0 || !f.seen) return; const { yaw } = f.actor, dx = cos(yaw), dz = sin(yaw); m.trail(w, f.x + some(f.wide * .5), .3 + random() * f.tall * .7, f.z + some(f.wide * .5), 1); m.trail(w, f.x + some(f.wide * .5), .3 + random() * f.tall * .5, f.z + some(f.wide * .5), 1)
    if (w.now - life.print > .3) { const path: Spot[] = life.path = [], high = f.tall, wide = f.wide * .42; p.play(.8, k => this.wake(path, high, wide, m, k < .5 ? 1 : 2 - 2 * k)) } life.path.push([f.x, f.y, f.z]); if (w.now - life.print < .075) return; life.print = w.now
    if (!f.e.def.flying) for (const q of [-1, 1]) p.stand(m.arms.spikes[q > 0 ? 1 : 0], f.x - dz * q * f.wide * .5 + some(.2), f.z + dx * q * f.wide * .5 + some(.2), { yaw: yaw + q * 1.1, lean: .6, size: (.42 + .1 * tier) * (.8 + random() * .4), late: .05, long: 1.1 + random() * .4, leave: m.leave }); w.fx.skirt(f.x, f.z, f.wide * .6, 4)
  }
  /** Long strokes of his own kind hang in the air where he came through. */
  private wake(path: readonly Spot[], high: number, wide: number, m: Matter, fade: number) {
    const { strands } = this.w.fx, n = path.length; if (n < 2) return; const step = max(1, Math.floor(n / 6))
    for (let j = 0; j < 7; j++) { const h = high * (.12 + .13 * j), o = wide * sin(j * 2.4), tone = ink(j % 2 ? m.pale : m.main).l; for (let k = 0; k < n - 1; k += step) { const a = path[k], b = path[min(n - 1, k + step)], l = hypot(b[0] - a[0], b[2] - a[2]) || 1, ox = -(b[2] - a[2]) / l * o, oz = (b[0] - a[0]) / l * o; strands.span(a[0] + ox, a[1] + h, a[2] + oz, b[0] + ox, b[1] + h, b[2] + oz, .16 + .1 * high * .3, tone, fade * (.25 + .75 * k / n), j % 3 ? WINDY : m.vein, 0, j * .13) } }
  }
  /** He draws everything in, trembles, and breaks out of his old shape. */
  private change(f: Foe, life: Life, t: number) {
    const { w, p } = this, { fx, now } = w, { marks, motes } = fx, { m, tier } = life, big = f.wide * .6 + 1.1, y = f.y + f.tall * .5, k = clamp(t / BURST)
    if (t < BURST) {
      m.gather(w, f.x, y, f.z, big + 2.6, 90); m.omen(w, f.x, f.z, big + .9, k); marks.put(CIRCLE, f.x, f.z, big * (1.5 - .5 * k), ink(m.main).l, 1.4 * k, { own: 5 + tier, turn: now * (2 + 9 * k) }); marks.put(CIRCLE, f.x, f.z, big * (2.3 - 1.3 * k), ink(m.pale).l, k, { own: 3, turn: -now * (2 + 6 * k) }); motes.add(GLOW, f.x, y, f.z, 0, 0, 0, .05, big * (.5 + .9 * k), big * (.5 + .9 * k), 0, 0, m.main, .5 * k)
      const n = 7 + tier; for (let j = 0; j < n; j++) { const a = j / n * TAU + now * (1.5 + 5 * k), d = big * (2.1 - 1.4 * k); w.piece(m.arms.lump, f.x + cos(a) * d, .3 + (f.tall * .7) * k * (.4 + .6 * fract(j * .618)), f.z + sin(a) * d, { size: (.2 + .05 * tier) * springy(k * 4), yaw: a, pitch: now * 5 + j, side: 1 }) }
      return
    }
    if (life.opened <= now) return; life.opened = now; f.actor.once('shout', now, .95)
    m.burst(w, f.x, f.z, big, 1.5); fx.pillar(f.x, f.z, big * .7, 6 + tier * 1.6, m.main, .8, .5); fx.shell(f.x, 0, f.z, big * 1.7, m.main, .55, .5, 'wave', 1); fx.flash(f.x, y, f.z, 7 + tier * 2, m.main, .5, 1.4); fx.star(f.x, y, f.z, 2.4 + tier * .6, m.pale, .35); for (let j = 0; j < 3; j++) fx.ring(f.x, f.z, .4, big * (1.6 + j * .8), j % 2 ? m.main : m.pale, .5 + j * .14, 1.4 - j * .25, j * .07); w.shake(.22 + .12 * tier); w.land.stir(f.x, f.z, big * 2.2, 1, now)
    if (!f.e.def.flying) { thicket(p, m, f.x, f.z, big * 1.6, { rings: 2, start: .72, size: .8 + .2 * tier, lean: .7, long: 1.5 }); m.scar(w, f.x, f.z, big * 1.5, 8) } for (let j = 0; j < 10; j++) { const a = j / 10 * TAU; m.chip(w, f.x + cos(a) * f.wide * .4, y + some(f.tall * .3), f.z + sin(a) * f.wide * .4, .9) }
    if (life.lord || tier > 2) for (let j = 0; j < 6; j++) { const a = j / 6 * TAU + .3, d = big * 2.1; fx.pillar(f.x + cos(a) * d, f.z + sin(a) * d, .34, 4.4, m.pale, .55, .42, .1 + j * .04) }
  }
  /** The higher his rank, the more the land knows that he is coming. */
  private enter(ev: BossEvent) {
    const { w, p } = this, { fx } = w, { x, z, tier } = ev, m = MATTER[ev.aspect], path = w.engine.paths[w.engine.enemies.find(e => e.id === ev.by)?.path ?? 0]
    m.burst(w, x, z, .9 + tier * .35, .6 + .25 * tier); fx.ring(x, z, .3, 2.2 + tier, m.pale, .6, 1.2); fx.rune(x, z, 1.3 + tier * .5, m.main, 1.4, { sides: 3 + tier, spin: 1.4 }); m.scar(w, x, z, 1 + tier * .4, 6); if (tier < 2) return
    fx.coil(x, z, .9 + tier * .3, 3 + tier * .9, m.main, m.pale, 1.1, 2, .22, 0); w.shake(.12 * tier); if (ev.y < 1) thicket(p, m, x, z, 1.6 + tier * .5, { rings: 1, size: .7 + .15 * tier, lean: .5, long: 1.7, late: .1 }); if (tier < 3 || !path) return
    // For the greatest, the road itself makes way: spikes break out on both sides, one pair after the other, and what he is made of runs ahead of him.
    for (let j = 0; j < 7; j++) { samplePath(path, min(path.length, .8 + j * .85), at); const yaw = Math.atan2(at.dz, at.dx), late = .15 + j * .1; for (const q of [-1, 1]) p.stand(m.arms.spikes[(j + (q > 0 ? 1 : 0)) % 2], at.x - at.dz * q * 1.35, at.z + at.dx * q * 1.35, { yaw: yaw + q * 1.4, lean: .3, size: 1.25 - j * .07, late, long: 2.4, leave: m.leave, up: (a, b) => m.chip(w, a, .2, b, 1) }); const { x: sx, z: sz } = at; if (j % 2 === 0) fx.after(late, () => { m.scar(w, sx, sz, 1.15 - j * .04, 3.4 - late); fx.ring(sx, sz, .2, 1.5, m.pale, .45, .9); fx.rise(sx, sz, .9, m.main, 9, 0, 1.5, STAR) }) }
    fx.shell(x, 0, z, 4.4, m.main, .9, .4, 'wave', .8); fx.flash(x, 2, z, 12, m.main, .8, 1)
  }
  /** Whatever held him together leaves him: his finery falls, light breaks out of him, and then it rains softly where he stood. */
  private death(ev: BossEvent, f: Foe | undefined) {
    const { w, p } = this, { fx } = w, m = MATTER[ev.aspect], { tier } = ev, life = this.lives.get(ev.by), x = f?.x ?? ev.x, z = f?.z ?? ev.z, tall = f?.tall ?? 2, y = (f?.y ?? 0) + tall * .5, wide = f?.wide ?? 1, big = wide * .6 + 1, great = tier > 2 || !!ev.chapter
    const s = this.spells.get(ev.by); if (s) p.drop(s.held, (a, b, c) => m.chip(w, a, b, c, .6)); this.spells.delete(ev.by); this.rushing.delete(ev.by)
    if (life) { for (const h of life.worn) w.debris.toss(h.model, h.x, h.y, h.z, (h.x - x) * 2.2 + some(2), 3 + random() * 3, (h.z - z) * 2.2 + some(2), { size: h.size, life: 1.2 + random() * .6, spin: 5, bounce: .3, side: 1 }); life.worn.length = 0; life.fit = null; life.opened = 1e9 }
    m.burst(w, x, z, big, .9 + .2 * tier); m.scar(w, x, z, big * 1.1, 9); fx.ring(x, z, .3, big * 2, m.pale, .6, 1.2); fx.flash(x, y, z, 5 + tier * 2, m.main, .5, 1.1)
    // A gentle rain of what he was made of.
    const rain = great ? 2.8 : 1.4 + tier * .3; p.play(rain, k => { if (w.often((great ? 26 : 12) * (1 - k))) m.breath(w, x + some(big * 1.6), .6 + random() * (2 + tier * .7), z + some(big * 1.6), .9); if (w.often(9 * (1 - k))) m.gather(w, x, y + 1 + k * 2, z, big, 60) }, .15); if (tier < 2) return
    const n = great ? 9 : 6, turn = random() * 6; p.play(.55, k => { const reach = (1.2 + tier * .7) * ease(k), fade = k < .75 ? 1 : (1 - k) * 4; for (let j = 0; j < n; j++) { const a = turn + j * 2.4, up = .25 + .75 * fract(j * .618), c = Math.sqrt(1 - up * up) * reach; fx.strands.span(x, y, z, x + cos(a) * c, y + up * reach, z + sin(a) * c, .22 + .1 * tier * k, ink(j % 2 ? m.main : m.pale).l, .9 * fade, 0, 0, j * .1) } fx.motes.add(GLOW, x, y, z, 0, 0, 0, .05, big * (.5 + k), big * (.5 + k), 0, 0, m.main, .7 * fade) })
    fx.after(.5, () => { m.burst(w, x, z, big * 1.15, 1.1); fx.ring(x, z, .4, big * 2.8, m.main, .7, 1.3); fx.star(x, y, z, 2 + tier * .7, m.pale, .4); w.shake(.16 * tier); if (!great) return; fx.pillar(x, z, big * .6, 12, m.main, 1.3, .5); fx.pillar(x, z, big * .22, 14, m.pale, 1.1, .7); fx.shell(x, 0, z, big * 2.2, m.main, .8, .4, 'wave', .9); for (let j = 0; j < 12; j++) { const a = j / 12 * TAU, d = big * (j % 2 ? 1.75 : 1.25); p.stand(m.arms.spikes[j % 2], x + cos(a) * d, z + sin(a) * d, { yaw: a, lean: .55, size: (j % 2 ? .95 : 1.35) + .1 * tier, late: j % 2 * .06, long: 1.9 + (j % 3) * .2, leave: 'light' }) } })
  }
}
