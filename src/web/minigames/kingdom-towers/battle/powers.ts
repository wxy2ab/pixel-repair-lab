// Spells: what the hero's skills look like at the moment they are cast, and what the enemy's casters, drummers and beasts can do.
import type { GameEvent } from '../../hero-towers/engine'
import { HERO_SKILLS } from '../../hero-towers/hero'
import { ARMS } from '../art/arms'
import { DEEDS } from '../art/kin/heroes'
import { type Paint, type School, SCHOOLS } from '../scene/fx'
import { NOTE, RUNE, SPARK } from '../scene/motes'
import { ARCANE, BURNING, WINDY } from '../scene/strands'
import { blaze, blessing, meteor, named, roots } from './spells'
import { HEROIC } from './shots'
import { cos, hypot, max, min, random, sin, some, type World } from './world'

type Skill = Extract<GameEvent, { t: 'skill' }>
type Ability = Extract<GameEvent, { t: 'ability' }>
const TAU = Math.PI * 2, ROOF = 1.8

/** The hero raises his arm, a circle opens under his feet, and then what he called for happens. */
export function castSkill(w: World, ev: Skill) {
  const { fx, engine } = w, def = HERO_SKILLS[ev.id], { effect } = def, hero = engine.hero, u = hero.unit, school = HEROIC[hero.id] ?? 'arcane', tone = hero.def.color, { x, z } = ev, own = !!def.own && effect.kind !== 'turret', rank = max(1, hero.ranks?.[ev.id] ?? 1), much = .9 + rank * .1
  const far = hypot(x - u.x, z - u.z), dx = (x - u.x) / (far || 1), dz = (z - u.z) / (far || 1)
  if (effect.kind !== 'dragon' && effect.kind !== 'charge' && effect.kind !== 'flash' && hero.dragonT <= 0) {
    w.allies.cast(effect.kind as never, .62, DEEDS[ev.id]); fx.rune(u.x, u.z, 1.55 * much, tone, .9, { sides: 5 + rank, spin: 2.2 }); fx.gather(school, u.x, 1.5, u.z, 1, .3); fx.rise(u.x, u.z, 1.1, tone, 8)
    if (far > 1.5 && effect.kind !== 'line' && !own) fx.rune(x, z, min(2.8, 'r' in effect ? effect.r : 1.6), tone, .85, { sides: 6, spin: -1.6, power: .8 })
  }
  /** Something leaves the raised hand and lands where the skill goes. */
  const send = (seconds: number, t: Paint, wide = .3, land?: () => void, kind = ARCANE) => { const from = w.allies.place({ x: u.x, y: 1.5, z: u.z }), sx = from.x, sy = from.y, sz = from.z; fx.streak(t, wide, seconds, (k, out) => { out.x = sx + (x - sx) * k; out.y = sy + (.3 - sy) * k + sin(k * 3.14) * min(3, far * .3); out.z = sz + (z - sz) * k }, { kind, tail: .35, land: land && (() => land()) }) }
  switch (effect.kind) {
    case 'nova':
      if (effect.fx === 'fireDance') { w.allies.spin = .5; for (const k of [0, 1, 2]) fx.slash(x, .5 + k * .35, z, effect.r * (1 - k * .1), k * 2.1, 6.6, k === 1 ? 0xffe0a0 : 0xff8a34, { seconds: .4, kind: BURNING, power: 1.6, late: k * .05, inner: .55 }); blaze(w, x, z, effect.r, 22); fx.wave('fire', x, z, effect.r, 1.2); w.shake(.1) }
      else if (effect.fx === 'stormCry') { fx.wave('wind', x, z, effect.r, 1.4); fx.wall(x, z, effect.r * .8, 3, 0xd4e6ee, .7, 'twister', .8); for (const s of [-1, 1]) fx.slash(x, 1.1, z, effect.r, s * 1.57, 3.14, 0xe8f6fa, { seconds: .36, kind: WINDY }); fx.coil(x, z, effect.r * .75, 3.1, 0xf0fbff, tone, .55, 1.3, .15); w.shake(.1) }
      else if (effect.fx === 'whirlwind') {
        // Blades of light chase each other round, with the dust they raise.
        w.allies.spin = .5; for (let k = 0; k < 4; k++) fx.slash(x, .45 + k * .36, z, effect.r * (1 - k * .1), k * 1.7, 8.8, k % 2 ? 0xffe6a8 : 0xf2f7ff, { seconds: .5, inner: .62, power: 1.5, late: k * .03, tilt: k % 2 ? .1 : -.1 })
        fx.wall(x, z, effect.r * .8, 1.7, 0xf2e6c8, .5, 'spin', .5); fx.skirt(x, z, effect.r, 18); fx.ring(x, z, .5, effect.r + .4, 0xfff0c4, .35); for (const f of w.foes.all.values()) if (!f.e.dead && hypot(f.e.x - x, f.e.z - z) < effect.r) { fx.strike(f.x, f.y + f.tall * .55, f.z, f.x - x, f.z - z, 7, 0xffe0a0, 1.2); f.actor.jolt(f.x - x, f.z - z, .5) } w.shake(.15)
      } else if (effect.fx === 'frostnova') { fx.wave('frost', x, z, effect.r, 1.5); fx.ring(x, z, .2, effect.r, 0xffffff, .4); fx.shell(x, 0, z, effect.r * .8, 0xcfe9ff, .5, .7, 'frost', .5); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + random() * .4, d = effect.r * (.45 + random() * .45); fx.run(1.1, q => { const up = min(1, q * 8) * min(1, (1 - q) * 4); w.piece(ARMS.crystals, x + cos(a) * d, (up - 1) * .5, z + sin(a) * d, { yaw: a, size: .8 + (k % 3) * .25, squash: max(.05, up), seed: k * .21 }) }) } w.shake(.1) }
      else { fx.quake(x, z, effect.r, 1.3); fx.wave('gold', x, z, effect.r, 1.1); fx.wave('earth', x, z, effect.r, 1); for (const f of w.foes.all.values()) if (!f.e.dead && f.e.stunT > 0 && hypot(f.e.x - x, f.e.z - z) < effect.r) f.actor.jolt(f.x - x, f.z - z, .5); w.shake(.25) } break
    case 'strike': {
      const t: Paint = effect.fx === 'skyDive' || effect.fx === 'cinderfall' ? tone : effect.fx === 'meteor' ? 0xff7a34 : effect.fx === 'arrows' ? 0xf0dcae : effect.fx === 'holy' ? 0xffeaa0 : 0xffb347; fx.ring(x, z, effect.r - .1, effect.r, t, effect.delay + .1, .9)
      if (effect.fx === 'skyDive') for (const s of [-1, 0, 1]) fx.streak(s ? 0xe6f6f8 : tone, s ? .28 : .5, effect.delay, (k, out) => { out.x = x + s * (1 - k) * 2.6 + (k - 1) * 2; out.y = .5 + (1 - k) * 6.5; out.z = z + (1 - k) * (s ? -5 : -3.8) }, { tail: .4 })
      else if (effect.fx === 'cinderfall') for (const s of [-1, 1]) fx.streak(0xff9a44, .36, effect.delay, (k, out) => { out.x = x + (2 * k - 1) * effect.r; out.y = .72; out.z = z + s * (2 * k - 1) * effect.r }, { kind: BURNING, tail: .5, power: 1.6 })
      else if (effect.fx === 'meteor') meteor(w, x, z, effect.delay, 1.15); else if (effect.fx === 'arrows') { for (let k = 0; k < 7; k++) fx.streak(0xf4e4b8, .1, .3, (q, out) => { out.x = u.x + (x - u.x) * q * .4 + some(.02); out.y = 1.6 + q * 9; out.z = u.z + (z - u.z) * q * .4 + (k - 3) * .14 }, { kind: 0, tail: .3, late: k * .03 }); fx.after(max(0, effect.delay - .3), () => named(w, 'arrows', x, 0, z, effect.r)) } else if (effect.fx === 'holy') { fx.gather('holy', x, 2, z, 2, effect.delay); fx.after(max(0, effect.delay - .25), () => fx.pillar(x, z, effect.r * .7, 11, 0xffeaa0, .8, .5)) }
      // Dynamite is thrown: a fizzing stick flies from the hero to the spot.
      else { const from = w.allies.place({ x: u.x, y: 1.4, z: u.z }); w.debris.lob(ARMS.dynamite, [from.x, from.y, from.z], [x, .2, z], effect.delay, 2.2, { size: 1.8, spin: 12, trail: 'smoke' }) } break
    }
    case 'summon': fx.gather(school, x, .8, z, 1.8, .4); fx.coil(x, z, 1.5, 2.4, effect.tint, 0xffffff, .7, 1.6, .15); fx.skirt(x, z, 2.1, 14); fx.rise(x, z, 1.7, effect.tint, 16); fx.pillar(x, z, 1.2, 4, effect.tint, .7, .3); break
    case 'rally': fx.wave('gold', u.x, u.z, 7, 1.3); fx.ring(u.x, u.z, .5, 10, tone, .9); fx.ring(u.x, u.z, .4, 7, 0xffffff, .7, .7); fx.rise(u.x, u.z, 1.7, tone, 16); for (let k = 0; k < 9; k++) fx.add(NOTE, u.x + some(1), 1.8, u.z + some(1), some(3), 1.6, some(3), 1.3, .2, .16, 0, .8, 0xffe49a, 1.3, 0, random() * .3); for (const t of engine.towers) if (t) { fx.rise(t.x, t.z, 1.2, tone, 8); const s = w.towers.get(t.pad); if (s) w.towers.shine(s) } w.shake(.1); break
    case 'zone':
      if (effect.fx === 'eclipse') { send(.25, 0x9a78dc); fx.wave('shadow', x, z, effect.r, 1.4); fx.coil(x, z, effect.r * .8, 2.4, 0xb08cf0, 0x4a2a7a, .72, 2, .16) }
      else if (effect.fx === 'firestorm') { send(.2, 0xff9038, .4, undefined, BURNING); fx.after(.16, () => { fx.blast(x, 0, z, effect.r, { tone: 0xff7a2a }); blaze(w, x, z, effect.r, 26) }); w.shake(.1) }
      else if (effect.fx === 'roots') { send(.25, 0xa8ac64); fx.wave('nature', x, z, effect.r, 1.2); roots(w, x, z, effect.r, 1); fx.skirt(x, z, effect.r, 12) } else { send(.25, 0xffe08a); fx.after(.2, () => blessing(w, x, z, effect.r, 0xffe08a, 6)) } break
    case 'chain':
      if (effect.siphon) { fx.coil(u.x, u.z, 1, 2.1, 0xc0a0f4, 0x5a3a96, .5, 1.45, .14); fx.gather('shadow', u.x, 1.4, u.z, 1.6, .35) } else { fx.gather('storm', u.x, 2, u.z, 1.4, .25); fx.hit('storm', u.x, 2, u.z, 1, false); w.shake(.06) } break
    case 'line': {
      const sx = u.x, sz = u.z
      if (effect.burn || effect.push) { const t = effect.burn ? 0xff9a3c : 0xdcecf0; for (const s of [-1, 0, 1]) fx.streak(t, s ? .34 : .5, .22, (k, out) => { const a = s * effect.width * sin(k * Math.PI); out.x = sx + (x - sx) * k - dz * a; out.y = 1 + .4 * sin(k * 6); out.z = sz + (z - sz) * k + dx * a }, { kind: effect.burn ? BURNING : WINDY, tail: .5, power: 1.5 }); if (effect.burn) for (let k = 1; k <= 6; k++) fx.after(k * .03, () => blaze(w, sx + (x - sx) * k / 6, sz + (z - sz) * k / 6, effect.width * .7, 4)); else fx.wave('wind', x, z, effect.width * 1.4, 1) }
      else { fx.streak(GOLDEN, .55, .14, (k, out) => { out.x = sx + (x - sx) * k; out.y = 1.2; out.z = sz + (z - sz) * k }, { kind: 1, tail: .7, power: 1.8 }); fx.streak(0x9fd0f4, .2, .18, (k, out) => { const t = sin(k * 22) * .3; out.x = sx + (x - sx) * k - dz * t; out.y = 1.2 + cos(k * 22) * .3; out.z = sz + (z - sz) * k + dx * t }, { tail: .4 }); for (let k = 1; k <= 8; k++) { const px = sx + (x - sx) * k / 8, pz = sz + (z - sz) * k / 8; fx.spray(SPARK, px, 1.2, pz, 0xffe0a0, 3, 1.6, { size: .04, life: .4, power: 1.6, stretch: 3 }); fx.skirt(px, pz, .5, 1) } }
      fx.hit(school, x, 1, z, 1.2, false); w.shake(.05); break
    }
    case 'turret': fx.skirt(x, z, 1.6, 12); fx.spray(SPARK, x, .7, z, 0xffd070, 14, 3.4, { size: .04, life: .4, gravity: 8, stretch: 4, power: 1.7 }); fx.ring(x, z, .3, 1.6, 0xffc070, .4); break
    case 'warp': fx.wave('arcane', u.x, u.z, 6, 1.5); fx.ring(u.x, u.z, .5, 13, 0xb49cf4, .8, 1.2); fx.coil(u.x, u.z, 2.6, 3.4, 0xb090f4, 0x6a48c8, 1, 2.2, .24); fx.shell(u.x, 0, u.z, 4.5, 0xa88cf0, .7, .8, 'hush', .5); for (const f of w.foes.all.values()) if (!f.e.dead && random() < .5) { const { x: fx0, y, z: fz } = f, top = y + f.tall * .8; fx.after(random() * .3, () => fx.add(RUNE, fx0, top, fz, 0, .4, 0, .9, .34, .26, 0, .3, 0xb49cf4, 1.2)) } break
    case 'mark': { const t = ev.id === 'darkSeal' ? tone : 0xe8743c; send(.2, t); fx.ring(x, z, effect.r + .4, effect.r - .2, t, .5, 1); fx.rune(x, z, effect.r, t, 1, { sides: 4, spin: .5 }); for (const f of w.foes.all.values()) if (!f.e.dead && f.e.markT > 0 && hypot(f.e.x - x, f.e.z - z) < effect.r) { const { x: a, y, z: b } = f; fx.star(a, y + f.tall + .3, b, .9, t, .4); fx.ring(a, b, 1.1, .4, t, .35) } break }
    case 'overclock': fx.wave('fire', x, z, effect.r, .9); fx.ring(x, z, effect.r - .2, effect.r, 0xffb347, .6); for (const t of engine.towers) if (t && hypot(t.x - x, t.z - z) < effect.r) { const s = w.towers.get(t.pad), roof = s ? w.towers.tallAt(t.pad) : ROOF; if (s) w.towers.shine(s); fx.coil(t.x, t.z, 1.6, roof, 0xffc060, 0xff7a2a, .55, 1.4, .16); fx.spray(SPARK, t.x, roof * .8, t.z, 0xffd070, 14, 4, { size: .045, life: .5, gravity: 7, stretch: 5, power: 1.8 }) } break
    case 'dragon': break
    default: if (effect.kind === 'charge' || effect.kind === 'flash') w.allies.cast('art', .3, 'leap'); w.arts.cast(ev.id, x, z)
  }
}
const GOLDEN = 0xffce5a

const CIRCLES: Partial<Record<Ability['kind'], School>> = { heal: 'nature', selfHeal: 'nature', fortify: 'gold', summon: 'shadow', disable: 'shadow', haste: 'wind', shield: 'frost', rage: 'fire', revive: 'gold', blink: 'arcane', drop: 'fire' }
/** What an enemy can do besides walking and striking. Round a big boss the spell is as big as the boss, and centred on its body; only the
 *  ring that marks the reach stays true. */
export function castAbility(w: World, ev: Ability) {
  const { fx, engine } = w, f = ev.by === undefined ? undefined : w.foes.get(ev.by), giant = f?.giant ?? null, there = !!f && ev.kind !== 'surface' && ev.kind !== 'blink', x = there ? f.x : ev.x, z = there ? f.z : ev.z, big = giant ? .9 + giant.tier * .45 : 1, wide = giant ? giant.w * .5 : 1, tall = giant ? giant.h : f?.tall ?? 1.6, school = CIRCLES[ev.kind]
  if (f && f.actor.has('cast') && ev.kind !== 'charge' && ev.kind !== 'stomp') f.actor.once(ev.kind === 'rage' || ev.kind === 'drop' || ev.kind === 'haste' ? f.actor.has('shout') ? 'shout' : 'cast' : 'cast', w.now, giant ? .9 : .6); if (school) fx.rune(x, z, giant ? wide * 1.15 : min(2.2, max(1, ev.r * .6)), SCHOOLS[school][0], .9, { sides: giant ? 8 : 6, spin: 1.8 })
  const inside = (o: { x: number; z: number }) => hypot(o.x - ev.x, o.z - ev.z) <= ev.r
  /** From the caster's hand to everybody it reaches, so that nobody has to guess who got what. */
  const reach = (list: readonly { x: number; z: number; y?: number }[], tone: Paint, most: number, height: number, land: (o: { x: number; z: number }) => void) => { for (const o of list.slice(0, most)) { const ty = (o.y ?? 0) + height; fx.streak(tone, .16, .34, (k, out) => { out.x = x + (o.x - x) * k; out.y = tall * .8 + (ty - tall * .8) * k + sin(k * 3.14) * 1.1; out.z = z + (o.z - z) * k }, { land: () => land(o) }) } }
  const mates = engine.enemies.filter(o => !o.dead && o.id !== ev.by && inside(o))
  switch (ev.kind) {
    case 'heal': fx.wave('nature', ev.x, ev.z, ev.r, .8 * big); fx.heal(x, tall * .4, z, big * 1.4, 12); reach(mates, 0xc4d88c, 8, .8, o => fx.heal(o.x, .5, o.z, 1, 5)); break
    case 'selfHeal': fx.coil(x, z, wide * 1.15, tall, 0xc4d88c, 0xf0f4d0, .9, 1.4, .2 * big); fx.heal(x, tall * .3, z, wide * 1.8, 18); fx.ring(x, z, 2.6 * big, .4, 0xc4d88c, .9, .8); break
    case 'fortify': fx.wave('gold', ev.x, ev.z, ev.r, 1.1 * big); fx.shell(x, 0, z, min(ev.r, 2.6 * big), 0xffd98a, .6, .8, 'globe', .5); reach(mates.filter(o => o.wardT > 0), 0xffd98a, 10, .8, o => { fx.ring(o.x, o.z, .8, .35, 0xffd98a, .45); fx.star(o.x, 1, o.z, .7, 0xffeec0, .25) }); break
    case 'drop': for (let k = 0; k < 3; k++) fx.ring(x, z, .3, (1.4 + k * .5) * big, 0xff9b6a, .5 + k * .12, .8, k * .1); fx.streak(0xffa050, .24, .8, (k, out) => { out.x = x + sin(k * 9) * .2; out.y = tall + k * 9; out.z = z }, { kind: BURNING, power: 1.6, land: at => fx.hit('fire', at.x, at.y, at.z, 1.6, false) }); break
    case 'summon': {
      fx.wave('shadow', x, z, 1.7 * big, 1.1 * big); fx.coil(x, z, wide, tall, 0xb49af0, 0x6a4aa8, .7, 1.4, .16 * big); fx.skirt(x, z, wide * 2, 12); const raised = engine.enemies.find(o => o.id === ev.by)?.def.summon?.kind
      // Each of the new ones comes up through a circle of his own.
      for (const o of engine.enemies) if (!o.dead && o.kind === raised && o.age < .2 && hypot(o.x - ev.x, o.z - ev.z) < 6) { fx.rune(o.x, o.z, .75, 0xa98ae0, .9, { sides: 5, spin: -2.2 }); fx.soul(o.x, .3, o.z, 0x9fd0b4, .3); fx.skirt(o.x, o.z, .7, 5, 0x8a7a68); if (/skeleton|lich/.test(o.def.model)) fx.bones(o.x, .2, o.z, 4) } break
    }
    case 'disable': fx.wave('shadow', ev.x, ev.z, ev.r, 1.1 * big); fx.hit('shadow', x, tall * .75, z, 1.6 * big, false); reach(engine.towers.flatMap(t => t && t.disabledT > 0 && inside(t) ? [t] : []), 0x9a72dc, 8, 1.9, o => { fx.hit('shadow', o.x, 2, o.z, 1.6, false); fx.ring(o.x, o.z, 1.9, .5, 0xb490f0, .4); fx.shell(o.x, .2, o.z, 1.7, 0x8a62d0, .5, 1.3, 'hush', .6) }); break
    case 'stomp': fx.quake(ev.x, ev.z, ev.r, big); fx.wave('earth', ev.x, ev.z, ev.r, 1.1 * big); if (f) f.actor.once('hit3', w.now, .7); w.shake(.25 * big); break
    case 'haste': for (let k = 0; k < 3; k++) fx.ring(ev.x, ev.z, .4, ev.r, 0xcfe4ec, .5, .8, k * .16); for (let k = 0; k < 6; k++) fx.add(NOTE, x + some(1), tall, z + some(1), some(3), 1.2, some(3), 1.1, .2, .15, 0, .8, 0xe8dca8, 1.2, 0, random() * .3); fx.wave('wind', x, z, 1.6 * big, .8); for (const o of mates.slice(0, 12)) fx.lift(o.x, .3, o.z, 0xcfe4ec, 3); break
    case 'shield': fx.coil(x, z, wide, tall, 0xf0f8ff, 0x9fcaf0, .5, 1.15, .13); fx.shell(x, 0, z, wide * 1.4, 0xa8d4f6, .5, tall / wide / 1.4, 'globe', .6); break
    case 'charge': fx.skirt(x, z, wide * 1.7, 18); fx.quake(x, z, wide * 1.2, .8); fx.wreck(x, .2, z, 0x8a7a68, 7, big); fx.ring(x, z, .3, wide * 2, 0xffc890, .3); w.shake(.12); break
    case 'rage': fx.wave('fire', x, z, wide * 2.4, 1.2 * big); blaze(w, x, z, wide * 1.4, 16 * big); fx.coil(x, z, wide * 1.15, tall, 0xff9a44, 0xff5a20, .7, 1.3, .24 * big); fx.ring(x, z, .5, max(ev.r, 1) * 1.6 * big, 0xff6a34, .6); fx.flash(x, tall * .6, z, 6 * big, 0xff7a34, .5); w.shake(.2); break
    case 'revive': fx.wave('gold', x, z, ev.r * 1.4 * big, 1.2 * big); fx.pillar(x, z, wide * .9, tall * 2.4, 0xffe08a, 1.1, .45); fx.coil(x, z, wide * 1.2, tall * 1.1, 0xffd070, 0xfff4d0, 1.1, 2, .24 * big); fx.soul(x, .4, z, 0xffe8b0, .7 * big); w.shake(.15); break
    case 'burrow': fx.quake(x, z, wide * 1.4, big); fx.hit('earth', x, .3, z, 1.6 * big, true); for (let k = 0; k < 5; k++) w.debris.toss(ARMS.stone, x + some(wide), .2, z + some(wide), some(4), 3.4 + random() * 2, some(4), { size: 1.2 * big }); break
    case 'surface': fx.quake(x, z, wide * 1.7, big); for (let k = 0; k < 9; k++) w.debris.toss(ARMS.stone, x + some(wide), .3, z + some(wide), some(6), 4.4 + random() * 3, some(6), { size: 1.4 * big }); fx.skirt(x, z, wide * 2.2, 20); w.shake(.15); break
    case 'blink': fx.hit('arcane', x, tall * .5, z, 1.6 * big, true); fx.coil(x, z, wide * 1.1, tall, 0xb49cf4, 0x6a4ac0, .45, 1.6, .2 * big); fx.ring(x, z, 1.6 * big, .2, 0xb49cf4, .3); break
    default: fx.shatter(x, tall * .5, z, 1.4 * big)
  }
}
