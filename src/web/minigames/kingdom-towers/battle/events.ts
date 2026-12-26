// Everything the rules report, turned into what one sees. The rules say what happened and where; from which barrel it came, whose body
// it met and how he falls is found out here from what is drawn.
import { ELEMENT_COLORS, type GameEvent } from '../../hero-towers/engine'
import type { BattleView } from '../../hero-towers/battleView'
import { ENEMIES } from '../../hero-towers/enemies'
import { heroGrowthStage } from '../../hero-towers/heroGrowth'
import { TOWERS } from '../../hero-towers/towers'
import { ARMS } from '../art/arms'
import { SCHOOLS } from '../scene/fx'
import { CHIP, EMBER, PLUME, SMOKE, SPARK, SPLINT } from '../scene/motes'
import { BURNING, CHAIN, LIGHTLINE } from '../scene/strands'
import { blowOf, burstsOf } from './fallen'
import type { Foe } from './foes'
import { castAbility, castSkill } from './powers'
import { HEROIC, schoolOf } from './shots'
import { blaze, blessing, burst, named, roots, vine } from './spells'
import type { TowerSight } from './towers'
import { cos, hypot, LOOK, max, min, random, sin, some, type World, type Xyz, yawOf } from './world'

export type Texts = Pick<BattleView, 'lvText' | 'dismountText' | 'dodgeText' | 'bubbleText' | 'abilityText' | 'actText' | 'rivalText' | 'trickText' | 'towerText' | 'artText'>
type Of<T extends GameEvent['t']> = Extract<GameEvent, { t: T }>
export type Handlers = { [T in GameEvent['t']]?: (ev: Of<T>) => void }
const TAU = Math.PI * 2, ARROW_LIKE = new Set(['arrow', 'elfArrow', 'rider'])
export class Events {
  /** Parts of the picture that take care of their own events: duels, rivals, tricks, wonders … */
  more: Handlers = {}; also: Handlers = {}
  private readonly called = new Map<string, number>(); private calledAt = -9; private named = { id: -1, at: -9, row: 0 }; private dodgeAt = -9; private backhand = false; cheering = 0; private rockets = 0; private rocketsAt: Xyz = { x: 0, y: 0, z: 0 }
  private readonly out: Xyz = { x: 0, y: 0, z: 0 }; private readonly out2: Xyz = { x: 0, y: 0, z: 0 }
  constructor(private readonly w: World, private readonly texts: Texts) {}
  handle(events: readonly GameEvent[]) {
    // Whoever fell to a great blow flies away from it.
    const bursts = events.some(ev => ev.t === 'kill') ? burstsOf(events, this.w.engine.hero.unit) : []; this.bursts = bursts
    for (const ev of events) { const own = this.more[ev.t] as ((e: GameEvent) => void) | undefined; if (own) own(ev); else (this[ev.t as 'hit'] as ((e: GameEvent) => void) | undefined)?.call(this, ev); (this.also[ev.t] as ((e: GameEvent) => void) | undefined)?.(ev) }
  }
  private bursts: ReturnType<typeof burstsOf> = []
  private at(x: number, z: number): TowerSight | null { return this.w.towers.at(x, z) }
  /** Where a shot leaves the tower that is drawn. */
  private from(ev: Xyz, s: TowerSight | null): Xyz { if (s) return this.w.towers.muzzle(s, this.out); this.out.x = ev.x; this.out.y = ev.y; this.out.z = ev.z; return this.out }
  /** Where something meets the body that is drawn. */
  private body(p: Xyz, fromX: number, fromZ: number, out = this.out2): Xyz { const f = this.w.foes.nearest(p.x, p.z, 1.2); if (f && f.y < p.y + 2) return this.w.foes.surface(f, fromX, fromZ, out, .55); out.x = p.x; out.y = p.y; out.z = p.z; return out }
  private hand(f: Foe | undefined, x: number, y: number, z: number): [number, number, number] { if (!f) return [x, y, z]; const p = [x, y, z] as [number, number, number], { points } = f.actor.form; f.actor.point(this.w.crowd, points.hand ? 'hand' : points.tip ? 'tip' : 'head', p); return p }

  // ---- shots --------------------------------------------------------------------------------------------------
  shot(ev: Of<'shot'>) {
    const { w } = this, { fx } = w, s = this.at(ev.x, ev.z), p = this.from(ev, s), { x, y, z } = p, level = ev.towerLevel ?? s?.t.level ?? 1, much = .8 + level * .12; let dx = ev.tx - x, dy = ev.ty - y, dz = ev.tz - z; const l = hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l
    if (s && (ev.style === 'cannon' || ev.style === 'bolt' || ev.style === 'bomb')) w.towers.strike(s, -dx, -dz, ev.style === 'cannon' ? .8 : .35)
    switch (ev.style) {
      case 'cannon': fx.muzzle(x, y, z, dx, dy * .4 + .1, dz, 1.25 * much, 0xffa040); for (let k = 0; k < 2; k++) fx.add(SMOKE, x + dx * .3, y, z + dz * .3, dx * 2 + some(.6), .5, dz * 2 + some(.6), 1.3, .25, 1, -.1, 1.4, 0xb8b0a4, .5); break
      case 'bomb': fx.muzzle(x, y, z, dx * .5, .86, dz * .5, 1.05 * much, 0xffa850); break
      case 'rocket': fx.muzzle(x, y, z, dx * .6, .8, dz * .6, .85 * much, 0xff9038); fx.spray(SMOKE, x, y - .2, z, 0xc8c0b4, 5, 1.4, { size: .2, end: .8, life: .9, power: .5, dir: [-dx, -.3, -dz] }); break
      case 'flame': { const t = this.body({ x: ev.tx, y: ev.ty, z: ev.tz }, x, z); fx.jet(x, y, z, t.x, t.y, t.z, 15 + level * 2, s ? s.tone : 0xff8a30, .9 + level * .08); fx.flash(t.x, t.y, t.z, 2.6, 0xff8a34, .15, .7); break }
      case 'magic': case 'element': { const tone = ev.style === 'element' ? ev.color : s?.tone ?? ev.color, school = s ? schoolOf(s.t.kind, s.t.spec) : 'arcane'; fx.gather(school, x, y, z, .5 * much, .16); fx.glow(x, y, z, .9 * much, tone, .18, 1.2); if (level >= 4) fx.star(x, y, z, .9, SCHOOLS[school][1], .2); break }
      case 'bolt': fx.strike(x, y, z, dx, dz, 5, 0xdce8f6, much); fx.add(SMOKE, x, y, z, dx, .3, dz, .5, .12, .4, 0, 1, 0xd8d0c4, .4); break
      case 'gun': fx.muzzle(x, y, z, dx, dy, dz, .42, 0xffd070); fx.beam(x, y, z, ev.tx, ev.ty, ev.tz, 0xffe6a8, .05, .08, LIGHTLINE); fx.strike(ev.tx, ev.ty, ev.tz, dx, dz, 3, 0xffe0a0, .7); w.debris.toss(ARMS.nail, x, y, z, -dz * 1.6, 2, dx * 1.6, { size: .8, life: .9 }); break
      default: if (ARROW_LIKE.has(ev.style) && w.often(30)) fx.spray(PLUME, x, y, z, 0xe8e0cc, 1, .8, { size: .07, life: .7, gravity: 1 })
    }
  }
  impact(ev: Of<'impact'>) {
    const { w } = this, { fx } = w, { x, z, r } = ev, level = ev.towerLevel ?? 1, kind = ev.towerKind, spec = kind ? w.engine.towers.find(t => t?.kind === kind && t.spec)?.spec : null, late = level >= 4
    switch (ev.style) {
      case 'rat': fx.blast(x, 0, z, r, { smoke: .7 }); fx.spray(SPLINT, x, .4, z, 0xc9a45c, 12, 4, { size: .13, end: .1, life: 1.2, gravity: 6, up: .9 }); fx.ring(x, z, .25, r * 1.15, 0xffb15a, .32); w.shake(.05); break
      case 'cannon': fx.blast(x, 0, z, r, { big: late }); fx.ring(x, z, .3, r * 1.25, 0xffd08a, .35); for (let k = fx.some(late ? 6 : 3); k > 0; k--) w.debris.toss(ARMS.stone, x, .25, z, some(6), 3.5 + random() * 3, some(6), { size: .8 + random() * .5, trail: late && k % 2 ? 'smoke' : undefined }); w.shake(.1 + level * .02); break
      case 'bomb': case 'blast': fx.blast(x, 0, z, r, { big: true }); fx.wave('fire', x, z, r * 1.2, .9); for (let k = fx.some(6 + level); k > 0; k--) w.debris.toss(ARMS.stone, x, .3, z, some(7), 4 + random() * 3.5, some(7), { size: .9 + random() * .6, trail: k % 2 ? 'fire' : undefined }); w.shake(.22); break
      case 'mine': fx.blast(x, 0, z, r, { dust: 0xa89070 }); fx.quake(x, z, r * .9, .8); for (let k = fx.some(4); k > 0; k--) w.debris.toss(ARMS.stone, x, .1, z, some(3), 5 + random() * 3, some(3), { size: .9 }); w.shake(.12); break
      case 'bomblet': fx.blast(x, 0, z, r, { smoke: .5, debris: .5, scar: false }); w.shake(.05); break
      case 'element': case 'magic': burst(w, kind ? schoolOf(kind, spec, ELEMENT_COLORS.indexOf(ev.color)) : 'arcane', x, z, r, level); break
      case 'meteor': case 'flamepillar': fx.pillar(x, z, r * .7, 5.5, 0xff8a34, .8, .5); fx.wall(x, z, r * .75, 3.6, 0xff7a2a, .7, 'blaze', .9); fx.blast(x, 0, z, r, { big: ev.style === 'meteor' || late }); blaze(w, x, z, r, 16); w.shake(.15); break
      case 'arrows': fx.skirt(x, z, r * .8, 8); fx.spray(CHIP, x, .15, z, 0xb89a6a, 9, 2.6, { size: .07, life: .7, gravity: 9, from: r * .5 }); break
      case 'rocket': fx.blast(x, 0, z, r, { big: late && r > 1.7 }); fx.ring(x, z, .3, r * 1.1, 0xffb15a, .35); w.shake(.05); break
      case 'balloon': fx.blast(x, 0, z, r, {}); fx.ring(x, z, .3, r * 1.1, 0xf0c49a, .35); fx.spray(SPLINT, x, .4, z, 0xd8b098, 6, 3.4, { size: .15, end: .12, life: 1, gravity: 7 }); w.shake(.05); break
      case 'dragon': fx.blast(x, 0, z, r, { tone: 0xff7a2a, big: true }); blaze(w, x, z, r * .85, 14); w.shake(.06); break
      default: fx.blast(x, 0, z, r)
    }
  }
  chain(ev: Of<'chain'>) {
    const { w } = this, { fx } = w, s = ev.towerKind ? this.at(ev.pts[0].x, ev.pts[0].z) : null, first = { ...this.from(ev.pts[0], s) }; if (!s && !ev.towerKind) { const p = w.allies.place({ x: 0, y: 0, z: 0 }); if (hypot(p.x - first.x, p.z - first.z) < 2) Object.assign(first, p) }
    const pts = ev.pts.map((p, i) => i ? { ...this.body(p, ev.pts[i - 1].x, ev.pts[i - 1].z) } : first), level = ev.towerLevel ?? 2, school = ev.towerKind ? schoolOf(ev.towerKind, s?.t.spec) : HEROIC[w.engine.hero.id] === 'shadow' ? 'shadow' : 'storm', tone = ev.towerKind === 'elemental' ? ev.color : s?.tone ?? SCHOOLS[school][0]
    fx.bolt(pts, tone, .2 + level * .045, .24 + level * .01, { forks: 1 + (level >= 4 ? 1 : 0) }); if (level >= 4) fx.bolt(pts, SCHOOLS[school][1], .1, .18, { jag: 1.8, forks: 0 }); fx.glow(first.x, first.y, first.z, 1.3, tone, .22, 1.4); fx.flash(first.x, first.y, first.z, 4, tone, .16, .6)
    for (let k = 1; k < pts.length; k++) { const p = pts[k]; fx.hit(school, p.x, p.y, p.z, .75 + level * .06, false); w.foes.nearest(p.x, p.z)?.actor.jolt(some(1), some(1), .2) }
  }
  pulse(ev: Of<'pulse'>) {
    const { w } = this, { fx } = w, s = this.at(ev.x, ev.z), level = s?.t.level ?? 1, r = ev.r; fx.quake(ev.x, ev.z, r, .8 + level * .1); fx.wave('earth', ev.x, ev.z, r, .9 + level * .1); if (s) w.towers.strike(s, 0, 0, .5)
    // The ground rises in a wave that runs outwards.
    fx.run(.5, (k) => { const d = .9 + (r - .9) * k, n = Math.round(6 + r * 2); for (let i = 0; i < n; i++) { const a = i / n * TAU + ev.x, up = sin(Math.min(1, k * 1.2) * Math.PI) * .4; if (up > .04) w.piece(ARMS.stone, ev.x + cos(a) * d, up * .3, ev.z + sin(a) * d, { yaw: a * 3, size: .8 + (i % 3) * .3, seed: (i * .37) % 1 }) } }); if (level >= 4) for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + random(); fx.after(.1 + k * .02, () => fx.hit('fire', ev.x + cos(a) * r * .7, .2, ev.z + sin(a) * r * .7, .9, true)) } w.shake(.12)
  }
  bind(ev: Of<'bind'>) {
    const { w } = this, { fx } = w, s = this.at(ev.from.x, ev.from.z), p = { ...this.from(ev.from, s) }, spec = s?.t.spec, grave = spec === 'gravity', chained = spec === 'chains'
    for (const t of ev.to) {
      const foe = w.foes.nearest(t.x, t.z, 1.2), b = { ...this.body(t, p.x, p.z) }, x = foe?.x ?? t.x, z = foe?.z ?? t.z, wide = foe?.giant ? 1.6 + foe.giant.tier * .5 : 1.1, id = foe?.e.id ?? -1
      const chest = () => { const f = w.foes.get(id); return f && !f.e.dead ? { x: f.x, y: f.y + f.tall * .5, z: f.z } : b }; if (grave || chained) fx.tie(() => p, chest, grave ? 0x9a78dc : 0x7d7972, grave ? .13 : .085, .5, grave ? 8 : CHAIN, chained ? .25 : .5); else vine(w, p, chest)
      if (grave) { fx.wave('shadow', x, z, wide, .7); fx.shell(x, 0, z, wide, 0x7a54c0, .5, 1.2, 'hush', .5) } else if (chained) { fx.strike(b.x, b.y, b.z, 0, 0, 8, 0xe8e0d0, 1.1); fx.ring(x, z, wide * 1.4, .4, 0xd8d0c0, .3) } else roots(w, x, z, wide, 1.2)
    }
  }
  intercept(ev: Of<'intercept'>) {
    const { fx } = this.w
    if (ev.mode === 'fold') { fx.ring(ev.x, ev.z, ev.outer, ev.r, 0x9fdce4, .34); fx.bolt([{ x: ev.sx, y: 1.5, z: ev.sz }, { x: ev.x, y: .3, z: ev.z }], 0x9fdce4, .08, .2, { forks: 0 }); fx.shell(ev.x, 0, ev.z, ev.r, 0x9fdce4, .35, .8, 'globe', .7) }
    else if (ev.mode === 'break') { fx.ring(ev.sx, ev.sz, .4, ev.r, 0xffb04a, .32); fx.shatter(ev.sx, 1, ev.sz, .9); fx.shell(ev.sx, 0, ev.sz, ev.r * .8, 0xffc070, .3, .9, 'globe', .8) }
    else { fx.beam(ev.x, .8, ev.z, ev.sx, 1.2, ev.sz, 0xffbd64, .12, .2); fx.glow(ev.sx, 1.2, ev.sz, .9, 0xffbd64, .2, 1.3); fx.ring(ev.sx, ev.sz, .9, .3, 0xffbd64, .25) }
  }
  fx(ev: Of<'fx'>) { named(this.w, ev.name, ev.x, ev.y ?? 0, ev.z, ev.r ?? 1, ev.color, ev.towerLevel) }

  // ---- blows and deaths ----------------------------------------------------------------------------------------
  kill(ev: Of<'kill'>) {
    const { w } = this, { fx } = w, how = blowOf(ev, this.bursts); const giant = ev.boss ? w.foes.nearest(ev.x, ev.z, 3, ev.kind)?.giant ?? null : null; w.foes.felled(ev, how); const top = giant ? giant.h : ev.y + 1.1
    if (ev.boss) { fx.wave('gold', ev.x, ev.z, 2 + ev.boss * .8, 1.4); fx.ring(ev.x, ev.z, .5, 4 + ev.boss * 1.8, 0xd9c49a, .9, .42); fx.soul(ev.x, 1, ev.z, 0xffe8c0, 1 + ev.boss * .4); fx.flash(ev.x, top * .5, ev.z, 8 + ev.boss * 3, 0xffe2b0, .6, .7); fx.coins(ev.x, .8, ev.z, 14 + ev.boss * 9); w.shake(.4 + ev.boss * .12); for (let k = 0; k < 3 + ev.boss * 2; k++) fx.after(k * .12, () => fx.hit(k % 2 ? 'gold' : 'fire', ev.x + some(giant?.w ?? 1.5), .4 + random() * top, ev.z + some(giant?.w ?? 1.5), 1.3, false)) }
    else if (ev.gold > 0 && w.near(ev.x, 1, ev.z)) fx.coins(ev.x, ev.y + .7, ev.z, ev.gold >= 12 ? 4 : 2); if (ev.gold > 0) w.words.gold(ev.gold, ev.x, ev.boss ? min(6, top * .7) : ev.y + 1.3, ev.z, !!ev.boss)
  }
  hit(ev: Of<'hit'>) { if (!ev.crit) return; const { w } = this, p = this.body(ev, w.engine.hero.unit.x, w.engine.hero.unit.z); w.words.say(ev.amount + '!', 'ht-crit', p.x, p.y + .5, p.z, .7, { pop: .9 }); w.fx.star(p.x, p.y, p.z, .9, 0xffe6a0, .18); w.fx.spray(SPARK, p.x, p.y, p.z, 0xffc060, 7, 5, { size: .05, life: .3, gravity: 6, stretch: 6, power: 1.8 }) }
  leak(ev: Of<'leak'>) { const { w } = this, { fx } = w, k = w.place.keep; w.place.hitCastle(ev.lives); fx.hit('fire', k.x + cos(yawOf(k.rot)) * 1.6, 1.3, k.z + sin(yawOf(k.rot)) * 1.6, 1.6, false); fx.wreck(k.x + cos(yawOf(k.rot)) * 1.5, 2, k.z + sin(yawOf(k.rot)) * 1.5, 0xa89a88, 12, 1.1); fx.flash(k.x, 2.4, k.z, 8, 0xff5a34, .5); fx.ring(ev.x, ev.z, .4, 2.8, 0xff7a4a, .5); w.words.say('−' + ev.lives, 'ht-lost', k.x, k.tall * .7, k.z, 1.4, { pop: .8 }); w.shake(.18) }
  melee(ev: Of<'melee'>) {
    // Steel on the target: sparks every time, grit under the hero's heavier blows, and whoever is hit reels.
    const { w } = this, { fx } = w, foe = w.foes.get(ev.id), y = (foe ? foe.y + foe.tall * .52 : .7) + some(.3)
    if (!ev.hero) { const level = ev.towerLevel ?? 1, a = foe ? yawOf(foe.e.heading) : 0, x = ev.x + cos(a) * .3, z = ev.z + sin(a) * .3; fx.strike(x, y, z, -cos(a), -sin(a), 3 + level, 0xffd890, .75 + level * .07); if (random() < .5 && (foe?.e.def.armor ?? 0) < 20) fx.hit('blood', x, y, z, .7, false); else fx.add(SPARK, x, y, z, some(2), 2, some(2), .3, .05, .02, 7, .4, 0xfff0c8, 1.8, 5); if (level >= 4) fx.slash(x, y, z, .75, a + Math.PI, 1.9, 0xffe6b0, { seconds: .16, power: .9 }); foe?.actor.jolt(-cos(a), -sin(a), .16); return }
    // The hero's blade leaves a bright arc through whatever it cuts, forehand and backhand in turn.
    const u = w.engine.hero.unit, dx = ev.x - u.x, dz = ev.z - u.z, d = hypot(dx, dz) || 1, yaw = Math.atan2(dz, dx), reach = max(1.2, min(2.1, d + .3)), stage = heroGrowthStage(w.engine.hero.level), id = w.engine.hero.id, p = foe ? w.foes.surface(foe, u.x, u.z, this.out2, .55) : this.out2; if (!foe) { p.x = ev.x; p.y = y; p.z = ev.z } this.backhand = !this.backhand; const way = this.backhand ? -1 : 1, school = HEROIC[id] ?? 'steel'
    if (id === 'flameblade') { fx.slash(u.x, .7, u.z, reach, yaw, 2.8, 0xff9a40, { seconds: .19, kind: BURNING, power: 1.6 }); fx.slash(u.x, 1.15, u.z, reach * .9, yaw, -2.8, 0xffe6b0, { seconds: .2, tilt: -.3 }) } else fx.slash(u.x, .95, u.z, reach, yaw, 2.6 * way, stage > 1 ? SCHOOLS[school][1] : 0xf4f6ff, { tilt: .34 * way, seconds: .19, power: 1.1 + stage * .15, inner: .48 })
    fx.strike(p.x, p.y, p.z, dx / d, dz / d, 9 + stage * 2, 0xffe0a0, 1.15 + stage * .1); fx.glow(p.x, p.y, p.z, .8, 0xffe8b8, .1, 1.5); if (stage) fx.hit(school, p.x, p.y, p.z, .45 + stage * .14, false); if (random() < .6) fx.skirt(ev.x, ev.z, .8, 3); foe?.actor.jolt(dx, dz, .42)
  }
  /** The last boss lies there: they start, turn round and run, and the dust of their heels is all that is left of them. */
  rout() { const { w } = this; let marks = 0; for (const f of w.foes.all.values()) { if (f.e.dead) continue; w.fx.skirt(f.x, f.z, .7, 5); if (marks++ < 6) w.words.say('!', 'ht-dodge', f.x, f.y + f.tall + .4, f.z, .7, { pop: 1 }) } }
  scatter(ev: Of<'scatter'>) { const { w } = this, f = w.foes.get(ev.by); if (f) f.fled = true; if (ev.y < 1) w.fx.skirt(ev.x, ev.z, .6, 6); else w.fx.spray(PLUME, ev.x, ev.y, ev.z, 0xd8d0c4, 4, 1, { size: .09, life: .9, gravity: 1 }) }
  unitDeath(ev: Of<'unitDeath'>) { const { fx } = this.w; fx.strike(ev.x, .8, ev.z, some(1), some(1), 6, 0xd8e0ea); fx.soul(ev.x, .8, ev.z, 0xd4e6fa, .34, .3); fx.skirt(ev.x, ev.z, .5, 4) }
  evade(ev: Of<'evade'>) {
    if (!ev.out) return; const { w } = this, { engine } = w; let marks = 0
    // They saw it coming: a mark jumps up over a few of them, and now and then the front rank calls out.
    for (const f of w.foes.all.values()) { if (marks >= 5) break; const { e } = f; if (e.dead || (e.x - ev.x) ** 2 + (e.z - ev.z) ** 2 > (ev.r + .3) ** 2 || !engine.evade?.watches(e)) continue; marks++; w.words.say('!', 'ht-dodge', f.x, f.y + f.tall + .4, f.z, .55, { pop: 1 }) }
    if (ev.out >= 3 && w.now - this.dodgeAt > 5) { this.dodgeAt = w.now; w.words.say(this.texts.dodgeText, 'ht-shout', ev.x, 3.1, ev.z, .95, { pop: .5 }) }
  }

  // ---- towers ----------------------------------------------------------------------------------------------------
  tower(ev: Of<'tower'>) {
    const { w } = this, { fx } = w, { x, z } = ev, tone = TOWERS[ev.kind].color, s = this.at(x, z), tall = s ? max(2, s.tall) : 3, wide = s ? s.base : 1.2
    switch (ev.action) {
      // The old tower comes down in a cloud of dust, and scaffolding goes up in it.
      case 'refit': fx.skirt(x, z, 2.8, 24); fx.wreck(x, 1.2, z, 0xb0a08a, 16, 1.2); for (let k = 0; k < 8; k++) w.debris.toss(k % 2 ? ARMS.brick : ARMS.plank, x + some(1), .8 + random() * 1.6, z + some(1), some(4), 2.5 + random() * 2, some(4), { size: 1.3 }); fx.coil(x, z, 1.35, 3.4, tone, 0xfff2c0, .9, 2, .16); fx.after(.45, () => fx.skirt(x, z, 2.3, 14)); if (s && s.t.fitted >= 0) fx.after(.5, () => { fx.coil(x, z, 1.3 * wide, tall + 1, 0xffc850, 0xfff2c0); fx.rise(x, z, 1.2 * wide, 0xffd870, 18) }); break
      case 'build': fx.skirt(x, z, 2.5, 20); fx.wreck(x, .5, z, 0xb89a6a, 9, .8); fx.after(.42, () => fx.skirt(x, z, 2.2, 10)); fx.ring(x, z, .4, 2.2, 0xfff2c0, .4); break
      case 'upgrade': if (s) w.towers.shine(s); fx.coil(x, z, 1.25 * wide, tall + .8, 0xffd060, 0xfff0c0, .8, 1.6, .17); fx.rise(x, z, 1.15 * wide, 0xffd060, 18, 0, 1.4); fx.skirt(x, z, 1.75 * wide, 14); fx.wreck(x, .4, z, 0xb0a08a, 6, .7); fx.wave('gold', x, z, 1.9 * wide, .9); fx.after(.45, () => fx.star(x, tall + .4, z, 1.6, 0xfff0c0, .35)); w.shake(.04); break
      case 'spec': if (s) w.towers.shine(s); fx.pillar(x, z, 1.1 * wide, tall * 2, tone, 1.1, .5); fx.coil(x, z, 1.5 * wide, tall + 1.4, tone, 0xffffff, 1, 2, .22); fx.coil(x, z, 1.2 * wide, tall + 1.8, 0xffe6a0, tone, 1.1, -2, .15); fx.rise(x, z, 1.35 * wide, tone, 22, 0, 1.6); fx.wave('gold', x, z, 3 * wide, 1.3); fx.skirt(x, z, 2 * wide, 18); fx.after(.55, () => { fx.star(x, tall + .5, z, 2.4, 0xffffff, .4); fx.ring(x, z, .4, 3.4, tone, .6) }); w.shake(.1); break
      case 'skill': if (s) w.towers.shine(s); fx.coil(x, z, 1.15 * wide, tall * .9, tone, 0xffffff, .6, 1.2, .13); fx.after(.35, () => { fx.star(x, tall + .2, z, 1.3, tone, .3); fx.rise(x, z, .9, tone, 10, 0, 1.2) }); break
      default: fx.coins(x, .8, z, 12); fx.skirt(x, z, 2.4, 20); fx.wreck(x, 1.2, z, 0xb0a08a, 14, 1.1); for (let k = 0; k < 10; k++) w.debris.toss(k % 2 ? ARMS.brick : ARMS.plank, x + some(1.2), .5 + random() * 2.2, z + some(1.2), some(4), 2 + random() * 2, some(4), { size: 1.3, late: k * .02 })
    }
  }
  padWarn(ev: Of<'padWarn'>) { const { fx, engine } = this.w; for (const k of ev.pads) { const p = engine.level.map.pads[k]; if (ev.action === 'collapse') { fx.skirt(p.x, p.z, 1.6, 10); fx.cracks(p.x, p.z, 1.6, 6) } else fx.rise(p.x, p.z, 1.2, 0xa8dcee, 10) } }
  jamThrow(ev: Of<'jamThrow'>) { const { w } = this, f = w.foes.get(ev.by ?? -1) ?? w.foes.nearest(ev.x, ev.z, 2) ?? undefined, from = this.hand(f, ev.x, ev.y, ev.z); this.name(ev.mode, ev.by); f?.actor.once(f.actor.has('hit3') ? 'hit3' : 'cast', w.now, .6); const big = f?.giant ? 1.7 : 1; w.debris.lob(ev.mode === 'rubble' ? ARMS.boulder : ev.mode === 'seal' ? ARMS.lock : ARMS.icicle, from, [ev.tx, .5, ev.tz], .9, 4, { size: (ev.mode === 'ice' ? 2.4 : ev.mode === 'seal' ? 1.8 : 1.1) * big, trail: ev.mode === 'rubble' ? 'smoke' : ev.mode === 'seal' ? 'shadow' : 'frost' }) }
  jam(ev: Of<'jam'>) { const { w } = this, { fx } = w, p = w.engine.level.map.pads[ev.pad], s = w.towers.get(ev.pad), high = s ? s.tall * .6 : .8; if (ev.mode === 'rubble') { fx.quake(p.x, p.z, 1.9, 1.3); fx.wreck(p.x, high, p.z, 0x9a8c78, 16, 1.2); for (let k = 0; k < 7; k++) w.debris.toss(ARMS.stone, p.x, high, p.z, some(6), 3 + random() * 2.5, some(6), { size: 1.4 }); w.shake(.15) } else if (ev.mode === 'seal') { fx.wave('shadow', p.x, p.z, 2.2, 1.2); fx.hit('shadow', p.x, high, p.z, 1.8, false); fx.ring(p.x, p.z, 2.6, .8, 0xb490f0, .4); w.shake(.08) } else { fx.wave('frost', p.x, p.z, 2.2, 1.3); fx.shatter(p.x, high, p.z, 1.5); fx.shell(p.x, 0, p.z, 1.8, 0xcfe9ff, .5, 1.6, 'frost', .7); w.shake(.08) } if (s) w.towers.strike(s, some(1), some(1), .7) }
  chip(ev: Of<'chip'>) { const { w } = this, p = w.engine.level.map.pads[ev.pad], s = w.towers.get(ev.pad), high = s ? s.tall * .5 : .8, a = random() * TAU; w.towers.chip(ev.pad); if (ev.mode === 'ice') { w.fx.shatter(p.x + cos(a) * .8, high, p.z + sin(a) * .8, .6); w.debris.toss(ARMS.floe, p.x + cos(a) * .8, high, p.z + sin(a) * .8, cos(a) * 3, 2.5, sin(a) * 3, { size: .8, ice: .7 }) } else if (ev.mode === 'seal') w.fx.hit('shadow', p.x + cos(a) * .9, high, p.z + sin(a) * .9, .8, false); else { w.fx.wreck(p.x + cos(a) * .8, .7, p.z + sin(a) * .8, 0x9a8c78, 6, .8); w.debris.toss(ARMS.stone, p.x + cos(a) * .8, .8, p.z + sin(a) * .8, cos(a) * 3, 3.4, sin(a) * 3, { size: 1.3 }) } }
  unjam(ev: Of<'unjam'>) {
    const { w } = this, { fx } = w, p = w.engine.level.map.pads[ev.pad], s = w.towers.get(ev.pad), high = s ? s.tall * .6 : .9
    if (ev.mode === 'ice') { fx.shatter(p.x, high, p.z, 3); fx.wave('frost', p.x, p.z, 2, 1); for (let k = 0; k < 9; k++) w.debris.toss(ARMS.floe, p.x + some(1.2), .4 + random() * high * 1.6, p.z + some(1.2), some(6), 2.5 + random() * 3, some(6), { size: .9 + random() * .5, ice: .7 }) }
    else if (ev.mode === 'seal') { fx.hit('arcane', p.x, high, p.z, 2, false); fx.coins(p.x, .7, p.z, 9); fx.ring(p.x, p.z, .6, 2.8, 0xb490f0, .45); for (let k = 0; k < 7; k++) w.debris.toss(ARMS.nail, p.x + some(1.4), high, p.z + some(1.4), some(5), 3 + random() * 2, some(5), { size: 1.8 }); w.debris.toss(ARMS.lock, p.x + .9, high, p.z, 2.4, 3.6, some(3), { size: 1.6 }) }
    else { fx.skirt(p.x, p.z, 2.1, 18); fx.wreck(p.x, .8, p.z, 0x9a8c78, 14, 1.1); for (let k = 0; k < 6; k++) { const a = random() * TAU; w.debris.toss(ARMS.boulder, p.x + cos(a) * .8, .6, p.z + sin(a) * .8, cos(a) * 4, 2.6 + random() * 2, sin(a) * 4, { size: .5 + random() * .3 }) } } if (s) w.towers.shine(s)
  }

  // ---- the hero -----------------------------------------------------------------------------------------------------
  heroLevel(ev: Of<'heroLevel'>) {
    const { w } = this, { fx } = w, { unit: u, def } = w.engine.hero, grown = heroGrowthStage(ev.level) > heroGrowthStage(ev.level - 1), tone = def.color, school = HEROIC[w.engine.hero.id] ?? 'gold'
    fx.rune(u.x, u.z, grown ? 2.6 : 1.8, tone, 1.2, { sides: 6, spin: 1.6 }); fx.pillar(u.x, u.z, grown ? 1.2 : .8, grown ? 8 : 5, 0xffe08a, 1.1, .4); fx.coil(u.x, u.z, 1.3, 3.2, 0xffd060, tone, .9, 1.8, .15); fx.rise(u.x, u.z, 1.2, 0xffd060, 20); fx.ring(u.x, u.z, .4, 2.6, 0xffe6a0, .6); w.allies.celebrate(grown ? 1.4 : .7)
    if (grown) { fx.ring(u.x, u.z, 2.6, .5, tone, .55); fx.after(.32, () => { fx.wave(school, u.x, u.z, 3.4, 1.4); fx.star(u.x, 1.8, u.z, 2.6, 0xffffff, .4); fx.shell(u.x, 0, u.z, 2.4, tone, .5, 1, 'blast', .6) }); w.shake(.1) } w.words.say(this.texts.lvText + ev.level, 'ht-level', u.x, 2.7, u.z, 1.4, { pop: .6 })
  }
  heroDeath(ev: Of<'heroDeath'>) { const { w } = this, { fx } = w, tone = w.engine.hero.def.color; fx.soul(ev.x, .6, ev.z, 0xffe8c8, .8); fx.hit(HEROIC[w.engine.hero.id] ?? 'gold', ev.x, 1, ev.z, 1.6, true); fx.strike(ev.x, .9, ev.z, some(1), some(1), 14, 0xe0e8f2, 1.3); fx.ring(ev.x, ev.z, .3, 3, tone, .7); fx.flash(ev.x, 1, ev.z, 6, tone, .5); w.shake(.12) }
  heroRespawn(ev: Of<'heroRespawn'>) { const { w } = this, tone = w.engine.hero.def.color; w.allies.respawn(); blessing(w, ev.x, ev.z, 2, 0xffe6a0, 9); w.fx.coil(ev.x, ev.z, 1.2, 2.8, tone, 0xffffff, .9, 1.8, .15); w.fx.rise(ev.x, ev.z, 1.2, tone, 16) }
  skill(ev: Of<'skill'>) { castSkill(this.w, ev) }
  art(ev: Of<'art'>) { const { w } = this; if (ev.id === 'conversion' && ev.by !== undefined) w.foes.all.delete(ev.by); if (ev.id === 'flashfire' && ev.on === 'step') w.allies.cast('art', .24, this.backhand ? 'hit' : 'hit2'), this.backhand = !this.backhand; w.arts.beat(ev) }
  dragon(ev: Of<'dragon'>) { const { w } = this, { fx } = w; if (ev.action === 'start') { fx.blast(ev.x, .4, ev.z, 2.8, { big: true }); fx.wave('fire', ev.x, ev.z, 4.4, 1.6); fx.wall(ev.x, ev.z, 1.8, 5, 0xff8a34, .9, 'blaze', 1); fx.coil(ev.x, ev.z, 2, 4.8, 0xffb060, 0xff5a20, .8, 2, .3); blaze(w, ev.x, ev.z, 2, 26); w.shake(.3) } else { fx.spray(SMOKE, ev.x, 1.8, ev.z, 0x8a8078, 14, 2, { size: .4, end: 1.4, life: 1.2, power: .6 }); fx.spray(EMBER, ev.x, 1.8, ev.z, 0xffa848, 18, 3, { size: .08, life: 1, power: 1.8 }) } }
  unlock() { const { w } = this, u = w.engine.hero.unit; blessing(w, u.x, u.z, 2, 0xffb060, 6); w.fx.coil(u.x, u.z, 1.4, 3.4, 0xffa040, 0xff6a24, .9, 1.8, .16) }
  grant(ev: Of<'grant'>) { const { w } = this, { fx } = w, u = w.engine.hero.unit; fx.coins(u.x, .8, u.z, 26); w.words.say('+' + ev.amount, 'ht-gold ht-big', u.x, 3, u.z, 2.2, { pop: .8 }); fx.coil(u.x, u.z, 1.4, 3.4, 0xffd060, 0xffa040, .9, 1.8, .16); fx.rise(u.x, u.z, 2, 0xffd870, 30); this.cheering = max(this.cheering, 1.6); w.allies.celebrate(1.6) }
  victory() { this.cheering = 4.5; this.w.allies.celebrate(9) }

  // ---- what flies, falls and is thrown ---------------------------------------------------------------------------------
  runner(ev: Of<'runner'>) { const { w } = this, { fx } = w; if (ev.action === 'out') fx.skirt(ev.x, ev.z, ev.model === 'bombrat' ? .7 : 1.1, ev.model === 'bombrat' ? 5 : 9); else if (ev.action === 'leave') { fx.skirt(ev.x, ev.z, .9, 9, 0xd8ccb4); fx.ring(ev.x, ev.z, .3, 1.5, 0xbfe0ea, .5, .6) } else { fx.strike(ev.x, .8, ev.z, some(1), some(1), 8, 0xd8e0ea); fx.soul(ev.x, .8, ev.z, 0xd4e6fa, .34) } }
  barrage(ev: Of<'barrage'>) { const { w } = this; this.rockets = 1.1; this.rocketsAt = { x: ev.x, y: max(2.2, w.place.keep.tall * .7), z: ev.z }; w.fx.blast(ev.x, 1.4, ev.z, 1.8, { scar: false }); w.fx.skirt(ev.x, ev.z, 2.8, 18); w.shake(.15) }
  skyfall(ev: Of<'skyfall'>) { const { w } = this, { fx } = w; w.debris.lob(ARMS.rocket, [ev.x + 1.5, ev.y + 10, ev.z - .8], [ev.x, ev.y, ev.z], .2, 0, { size: 1.5, trail: 'fire', along: true, land: () => { fx.blast(ev.x, ev.y, ev.z, 1.4, { scar: ev.y < 1 }); fx.ring(ev.x, ev.z, .3, 1.7, 0xffb15a, .35); w.shake(.03) } }) }
  balloon(ev: Of<'balloon'>) { const { fx } = this.w; if (ev.action === 'launch') { fx.spray(SMOKE, ev.x, ev.y, ev.z, 0xf0ece4, 10, 1.4, { size: .3, end: .9, life: .8, power: .6 }); fx.ring(ev.x, ev.z, .3, 1.4, 0xfff0d0, .4) } else { fx.blast(ev.x, ev.y, ev.z, 1.1, { scar: false }); fx.spray(SPLINT, ev.x, ev.y + .8, ev.z, 0xd8a890, 14, 3, { size: .2, end: .16, life: 1.2, gravity: 4 }) } }
  chop(ev: Of<'chop'>) { this.w.place.chop(ev.node); this.w.allies.chop() }
  harvest(ev: Of<'harvest'>) { const { w } = this; w.place.harvest(ev.node); w.fx.coins(ev.x, .8, ev.z, 9); w.words.say('+' + ev.gold, 'ht-gold', ev.x, 2, ev.z, 1.1, { pop: .4 }) }
  node(ev: Of<'node'>) { const { w } = this, node = w.engine.nodes[ev.node]; if (node) { w.fx.quake(node.x, node.z, .9, .7); w.fx.wreck(node.x, .4, node.z, 0x9a8468, 9, .8) } }
  rumble(ev: Of<'rumble'>) { this.w.place.rumble(ev.x, ev.z); this.w.shake(.18) }
  cave(ev: Of<'cave'>) { this.w.place.cave(ev.index) }
  quake(ev: Of<'quake'>) { this.w.place.quake(ev.detour, ev.rocks) }
  enemyShot(ev: Of<'enemyShot'>) { const { w } = this, { fx } = w, f = w.foes.nearest(ev.x, ev.z, 1.4), from = this.hand(f ?? undefined, ev.x, ev.y, ev.z), dx = ev.tx - from[0], dy = ev.ty - from[1], dz = ev.tz - from[2], l = hypot(dx, dy, dz) || 1; const arm = f?.model === 'harpooner' ? ARMS.harpoon : f?.model === 'crossbow' ? ARMS.bolt : ARMS.arrow, s = min(.25, l / 24); w.debris.lob(arm, from, [ev.tx, ev.ty, ev.tz], s, l * .02, { size: 1.3, along: true, land: () => { fx.strike(ev.tx, ev.ty, ev.tz, dx / l, dz / l, 6, 0xffe0b0); if (random() < .5) fx.hit('blood', ev.tx, ev.ty, ev.tz, .6, false) } }); fx.beam(from[0], from[1], from[2], ev.tx, ev.ty, ev.tz, 0xf0d4a8, .035, .16, LIGHTLINE) }
  mend(ev: Of<'mend'>) { const { w } = this, { fx } = w, a = w.foes.nearest(ev.x, ev.z), b = w.foes.nearest(ev.tx, ev.tz), ia = a?.e.id ?? -1, ib = b?.e.id ?? -1, spot = (id: number, x: number, y: number, z: number, high: number) => () => { const f = w.foes.get(id); return f && !f.e.dead ? { x: f.x, y: f.y + f.tall * high, z: f.z } : { x, y, z } }; fx.tie(spot(ia, ev.x, ev.y, ev.z, .8), spot(ib, ev.tx, ev.ty, ev.tz, .5), 0xc4d88c, .14, .4); fx.heal(ev.tx, max(.2, ev.ty - .5), ev.tz, 1, 6) }
  hurl(ev: Of<'hurl'>) {
    const { w } = this, f = w.foes.get(ev.by ?? -1) ?? undefined, def = ENEMIES[ev.kind]; this.name(ev.last ? 'empty' : 'hurl', ev.by); const from = this.hand(f, ev.x, ev.y, ev.z), giant = f?.giant; f?.actor.once(f.actor.has('hit3') ? 'hit3' : 'hit', w.now, .6)
    w.debris.lob(w.roster.foe(def?.model ?? 'imp'), from, [ev.tx, 0, ev.tz], ev.dur, 3.5, { size: (def?.scale ?? .8) * LOOK, spin: TAU / ev.dur, land: () => w.fx.skirt(ev.tx, ev.tz, .8, 7) }); w.fx.skirt(from[0], from[2], giant ? 1.4 : .7, 6)
  }
  dismount(ev: Of<'dismount'>) { const { w } = this; w.fx.skirt(ev.x, ev.z, 1.2, 12); w.words.say(this.texts.dismountText, 'ht-crit', ev.x, 2, ev.z, .8, { pop: .5 }); const boar = w.roster.troop('boar'); w.debris.toss(boar, ev.x, .3, ev.z, -cos(yawOf(ev.heading)) * 1.5, 2.4, -sin(yawOf(ev.heading)) * 1.5, { size: LOOK, life: 2.4 }) }
  fuse(ev: Of<'fuse'>) { const { fx } = this.w; fx.blast(ev.x, .4, ev.z, 1.9, { big: true }); fx.ring(ev.x, ev.z, .3, 2.5, 0xffa050, .5); blaze(this.w, ev.x, ev.z, 1.2, 9); this.w.shake(.1) }

  // ---- those who make themselves known ------------------------------------------------------------------------------------
  boss(ev: Of<'boss'>) { this.arrivals(ev.tier as 1 | 2 | 3) }
  arrivals: (tier: 1 | 2 | 3) => void = () => {}
  roar(ev: Of<'roar'>) { const { w } = this, { fx } = w, f = w.foes.get(ev.enemy), x = f?.x ?? ev.x, z = f?.z ?? ev.z, high = f?.tall ?? 2, tone = ev.tier >= 3 ? 0xf0603c : ev.tier === 2 ? 0xff9b4a : 0xffd98a; f?.actor.once(f.actor.has('shout') ? 'shout' : 'cast', w.now, 1.1); fx.ring(x, z, .5, 2.6 + ev.tier * 2, tone, .8); fx.ring(x, z, .3, 2 + ev.tier * 1.4, 0xffffff, .55, .6, .15); for (let k = 0; k < 2 + ev.tier; k++) fx.after(k * .14, () => fx.shell(x, high * .8, z, 1 + ev.tier * .9 + k * .5, tone, .45, 1, 'wave', .5)); fx.skirt(x, z, 1.6 + ev.tier * .5, 14); if (!ev.cameo) w.shake(.08 + ev.tier * .1); const text = this.texts.bubbleText?.(ev); if (text) w.words.speak(ev.enemy, text, ev.tier >= 3, () => w.foes.head(ev.enemy) ?? { x: ev.x, y: ev.y + 1, z: ev.z }) }
  cameo(ev: Of<'cameo'>) { const { fx } = this.w; fx.wave('shadow', ev.x, ev.z, 3.6, 1.5); fx.skirt(ev.x, ev.z, 2.4, 18, 0x6a5a78); if (ev.action !== 'arrive') fx.hit('arcane', ev.x, 1, ev.z, 2, true) }
  ability(ev: Of<'ability'>) { this.name(ev.kind, ev.by); castAbility(this.w, ev) }
  /** The name of what an enemy has just done, over his head. Of ordinary ones a dozen come at a time: one speaks for all, and not everybody at once. */
  name(kind: string, by: number | undefined) {
    const { w } = this, f = by === undefined ? undefined : w.foes.get(by); if (!f || !this.texts.abilityText) return; const { now } = w
    if (!f.e.def.boss) { const key = f.e.kind + ' ' + kind; if (now - (this.called.get(key) ?? -9) < 4.5 || now - this.calledAt < 1) return; const word = this.texts.abilityText(kind); if (!word) return; this.called.set(key, now); this.calledAt = now; w.words.say(word, 'ht-trick ht-named', f.x, f.y + f.tall + .7, f.z, 1.35); return }
    const text = this.texts.abilityText(kind); if (!text) return; const row = this.named.id === f.e.id && now - this.named.at < 1.2 ? this.named.row + 1 : 0; this.named = { id: f.e.id, at: now, row: row % 3 }; w.words.say(text, 'ht-skillname', f.x, f.y + f.tall + .8 + this.named.row * .95, f.z, 1.5, { pop: .4 })
  }
  weary(ev: Of<'weary'>) { const f = this.w.foes.get(ev.by); if (f) this.w.fx.sap(f.x, f.y + f.tall * .4, f.z, 0xc8d4e4, 6, f.wide) }

  frame() {
    const { w } = this, { fx, dt } = w; this.cheering = max(0, this.cheering - dt)
    if (this.rockets > 0) { this.rockets -= dt; const p = this.rocketsAt; if (w.often(26)) { const x = p.x + some(1.6), z = p.z + some(1.6); w.debris.lob(ARMS.rocket, [x, p.y, z], [x + some(5), p.y + 20 + random() * 6, z + some(5)], 1.15, 0, { size: 1.4, along: true, trail: 'fire' }); fx.muzzle(x, p.y, z, 0, 1, 0, .8, 0xffa040) } }
    if (this.cheering > 0 && w.often(4)) { const k = w.place.keep, x = k.x + some(14), z = k.z + some(10), y = 6 + random() * 4, tone = [0xffc860, 0x8fbcf0, 0xf0906a, 0xd8d0f0][Math.floor(random() * 4)]; fx.streak(tone, .14, .5, (q, out) => { out.x = x; out.y = 1 + (y - 1) * (1 - (1 - q) ** 2); out.z = z }, { tail: .4, land: () => { fx.spray(SPARK, x, y, z, tone, 34, 5.5, { size: .07, end: .02, life: 1.1, gravity: 2.6, drag: 1.6, up: 0, stretch: 2, power: 2 }); fx.spray(EMBER, x, y, z, 0xfff0d0, 14, 3, { size: .06, life: 1.4, gravity: 1.4, up: 0, power: 2 }); fx.glow(x, y, z, 2.4, tone, .25, 1.2); fx.flash(x, y, z, 7, tone, .3, .6) } }) }
  }
}
