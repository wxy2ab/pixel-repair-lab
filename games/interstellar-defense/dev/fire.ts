// The firing range: every weapon, skill and tactic by itself and from close by, on the real battlefield with the real rules.
// fire.html?race=swarm&foe=human&case=popper+ plays one of them over and over; without a case it plays the first. The names stand on the left.
// For scripts: `fire.open(…)`, `fire.sheet([names])` for pictures of several moments, `fire.army(…)` for two armies in a thick fight,
// `fire.film(15, [31, 32])` for the battles behind the menu, `fire.cover(…)` for how much of the picture is dazzled.
import { ARMS, HEIGHT, MAIN_ARM, MASS, RACES, raceById, RADIUS, unitById, unitIndex, UNITS } from '../../../src/web/minigames/interstellar-defense/content'
import { BLAST, CRASH, DEATH, DIVED, DOME_BREAK, EVENT_FIELDS, EVENTS, GRABBED, GUARD_BREAK, HALO_BREAK, HOOKED, LEAPT, LIVING, MENDED, MUZZLE, PILLAR, PRICKED, PULSE, REVEALED, REVIVED, RUSHED, SPLIT, STAND, STASIS, SWUNG, VORTEX, WAVE } from '../../../src/web/minigames/interstellar-defense/crowd'
import { Battle, type Fx, type Struct } from '../../../src/web/minigames/interstellar-defense/engine'
import type { Eye } from '../../../src/web/minigames/interstellar-defense/lens'
import { BattleView } from '../../../src/web/minigames/interstellar-defense/scene/view'
import { filmOf, openReel, REELS } from '../../../src/web/minigames/interstellar-defense/shell/reel'
import { BEAM, BREATH } from '../../../src/web/minigames/interstellar-defense/shots'
import type { BuildDef, Owner, RaceId, Side } from '../../../src/web/minigames/interstellar-defense/types'

type Quality = 0 | 1 | 2 | 3
interface Seen { kind: number; x: number; y: number; size: number; side: number; arm: number; type: number; a: number; id: number; t: number }
interface Case {
  id: string
  set(b: Range): void
  /** Whether it has begun; the moments below are counted from there. */
  on?(b: Range): boolean
  at: readonly number[]
  eye?: Partial<Eye>
  /** What somebody has to do again in every step. */
  each?(b: Range): void
}
/** The middle of the widest open ground there is. */
const MAP = { causeway: [1, 98, 66], glacier: [2, 120, 50], anvil: [1, 102, 24], canopy: [0, 42, 54], crater: [0, 128, 20], shards: [0, 48, 28] } as const
/** Who stands there to be hit: a shooter, a shield, somebody heavy, a tank or beast, a giant, a flier, somebody soft. */
const CAST: Record<RaceId, readonly [string, string, string, string, string, string, string]> = {
  human: ['trooper', 'aegis', 'hammer', 'lynx', 'titan', 'swift', 'sniper'], swarm: ['stinger', 'shellback', 'mantis', 'rhino', 'stag', 'wasp', 'bloater'], meteor: ['slinger', 'slab', 'splitter', 'thorn', 'hill', 'comet', 'raiser'],
  radiant: ['archer', 'mirror', 'dancer', 'prism', 'beacon', 'seraph', 'kindler'], dark: ['nailer', 'magnet', 'saw', 'gravity', 'crane', 'dart', 'hacker'],
}
const ENEMY: Record<RaceId, RaceId> = { human: 'swarm', swarm: 'human', meteor: 'radiant', radiant: 'dark', dark: 'meteor' }
const inside = (o: unknown) => o as Record<string, any>

class Range {
  battle!: Battle; view!: BattleView; race!: RaceId; foe!: RaceId; cx = 98; cy = 66
  seen: Seen[] = []; fx: Fx[] = []; begun = 0
  /** Who acts in this case. */
  star = -1; mate = -1
  /** The view the case has asked for, around the middle of the range. */
  framed: Partial<Eye> = {}
  eye: Eye = { x: 0, y: 0, high: 1, span: 9, pitch: .38, yaw: 0, roll: 0, fov: .62 }
  private still: { i: number; gen: number; x: number; y: number; hp: number }[] = []; private read = 0; private drilled: string[] = []
  constructor(readonly canvas: HTMLCanvasElement) {}
  async open(race: RaceId, foe: RaceId = ENEMY[race], quality: Quality = 2, width = 1200, height = 750, map: keyof typeof MAP = 'causeway', calm = false) {
    const [layout, x, y] = MAP[map]
    this.race = race; this.foe = foe; this.cx = x; this.cy = y; this.canvas.style.width = width + 'px'; this.canvas.style.height = height + 'px'
    this.battle = new Battle({ map, layout, calm: true, sides: [{ race, core: 6, gold: 0, eco: 1 }, { race: foe, core: 6, gold: 0, eco: 1 }] }, 7)
    for (const own of this.battle.sides) { own.volleyAt = Infinity; own.mods.shield = 0 }
    this.view = await BattleView.open(this.canvas, this.battle, 0, quality, calm); this.view.resize(width, height, { top: 0, right: 0, bottom: 0, left: 0 }); this.view.pilot.film = () => this.eye
    this.clear(); this.look({}); await this.warm()
  }
  /** Everything is shown once, so that all shaders are there before the first picture. */
  private async warm() {
    const { battle: { crowd }, view } = this, { traces, sparks, bodies, stage } = inside(view); let k = 0
    UNITS.forEach((u, type) => { if (u.race === this.race || u.race === this.foe || u.race === 'neutral') crowd.spawn(type, k++ & 1 ? 1 : 0, this.cx + k % 9 - 4, this.cy + Math.floor(k / 9) * 2 - 5) })
    for (let n = 0; n < 400; n++) {
      view.stepped(); view.settle(); view.frame(.01, .01, 1)
      const ready = [...Object.values(traces), ...Object.values(sparks)].filter(o => inside(o)?.mesh?.thinInstanceCount !== undefined).every(o => inside(o).material.isReady(inside(o).mesh, true))
      bodies.put('stone', this.cx, 1, this.cy, .1, 1, 0, 0, 0, 0, 0, 0)
      if (n > 3 && ready && stage.scene.isReady(true)) break
      await new Promise(done => setTimeout(done, 60))
    }
    this.clear()
  }
  /** An empty field, clean ground and clear air. */
  clear() {
    const { battle, view } = this, { crowd, fields, shots } = battle
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i]) crowd.remove(i)
    for (const s of [...battle.structs]) if (s.def || s.kind === 'thing' || s.kind === 'turret') battle.clear(s)
    battle.falling = []; fields.domes = []; fields.pools = []; fields.waves = []; fields.holes = []; fields.pillars = []
    for (let n = 0; n < shots.top; n++) if (shots.alive[n]) inside(shots).stop(n)
    inside(battle.skills).later = []; inside(battle.fight).due = []; for (const own of battle.sides) { own.frenzyUntil = own.pulseUntil = -1; own.volleyAt = Infinity; own.eggs = 0; own.core.hp = own.core.max }
    for (const id of this.drilled) { battle.drill(0, id, 0); battle.drill(1, id, 0) } this.drilled = []; this.still = []; this.star = this.mate = -1; battle.winner = null
    battle.step(); view.stepped(); view.settle(); const all = inside(view); all.now += 90; all.arms.later = []; all.works.fallen.length = 0; all.troops.kindOf?.fill(-1); all.shake = all.slow = 0; view.frame(.02, .02, 1); all.ground.scars.renew(); view.frame(.02, .02, 1)
    this.read = crowd.events; battle.fx.length = 0; this.seen = []; this.fx = []; this.begun = battle.time
  }
  look(part: Partial<Eye>) { this.framed = part; const { cx, cy } = this; this.eye = { high: .9, span: 9, pitch: .38, yaw: 0, roll: 0, fov: .62, ...part, x: cx + (part.x ?? 0), y: cy + (part.y ?? 0) } }
  /** Somebody of the own side, or one of the others who only stands there and is hit. */
  put(side: Owner, unit: string, dx: number, dy: number, rank = 0) {
    const { crowd } = this.battle, i = crowd.spawn(unit, side, this.cx + dx, this.cy + dy, 0, -1, 0, 0, rank)
    crowd.cool[i] = .25; crowd.cool2[i] = .3; crowd.face[i] = crowd.heading[i] = side === 1 ? Math.PI : 0; crowd.readyAt[i] = 1e9; return i
  }
  target(unit: string, dx: number, dy: number, hp = 1e6) { const { crowd } = this.battle, i = this.put(1, unit, dx, dy); crowd.max[i] = crowd.hp[i] = hp; this.still.push({ i, gen: crowd.gen[i], x: crowd.x[i], y: crowd.y[i], hp }); return i }
  /** A handful of them around a spot. */
  group(n: number, dx: number, kinds: readonly number[] = [0, 2, 0, 1, 0, 6], wide = 1.25, hp = 1e6) { return Array.from({ length: n }, (_, k) => { const a = k * 2.399, d = wide * Math.sqrt(k); return this.target(CAST[this.foe][kinds[k % kinds.length]], dx + Math.cos(a) * d, Math.sin(a) * d, hp) }) }
  drill(unit: string, rank = 3, side: Side = 0) { this.drilled.push(unit); this.battle.drill(side, unit, rank) }
  saw(kind: number, test: (e: Seen) => boolean = () => true) { return this.seen.some(e => e.kind === kind && test(e)) }
  build(side: Side, def: BuildDef, dx: number, dy: number, level = 4): Struct { const s = this.battle.place(side, def, this.cx + dx, this.cy + dy, level); s.clock = def.gun ? def.gun.every - 2.4 : -99; return s }
  step(draws = 2, each?: (b: Range) => void) {
    const { battle, view, still } = this, { crowd } = battle
    for (const o of still) {
      if (crowd.alive[o.i] !== LIVING || crowd.gen[o.i] !== o.gen) continue
      crowd.cool[o.i] = crowd.cool2[o.i] = 9; if (o.hp > 1e5) crowd.hp[o.i] = o.hp; if (crowd.guardMax[o.i]) crowd.guard[o.i] = Math.max(crowd.guard[o.i], crowd.guardMax[o.i] * .5)
      if (crowd.act[o.i] === STAND) { crowd.x[o.i] += (o.x - crowd.x[o.i]) * .12; crowd.y[o.i] += (o.y - crowd.y[o.i]) * .12; crowd.vx[o.i] = crowd.vy[o.i] = 0 }
    }
    each?.(this); battle.step(); this.fx.push(...battle.fx)
    for (; this.read < crowd.events; this.read++) { const k = this.read % EVENTS * EVENT_FIELDS, { log } = crowd; this.seen.push({ kind: log[k], x: log[k + 1], y: log[k + 2], size: log[k + 6], side: log[k + 7], arm: log[k + 8], type: log[k + 9], a: log[k + 10], id: log[k + 11], t: battle.time }) }
    view.stepped(); view.settle(); for (let k = 1; k <= draws; k++) view.frame(1 / 30 / draws, 1 / 30 / draws, k / draws)
  }
}

// ---- what there is to see --------------------------------------------------------------------------------------
const first = (...kinds: number[]) => (b: Range) => b.seen.some(e => kinds.includes(e.kind) && (e.side === 0 || e.kind === DEATH))
const used = (b: Range) => b.star >= 0 && b.battle.crowd.skillAt[b.star] >= b.begun
/** Lets go of the skill as soon as it may. */
const actor = (b: Range, unit: string, dx: number, dy = 0, rank = 3) => { b.drill(unit, rank); b.star = b.put(0, unit, dx, dy, rank); b.battle.crowd.readyAt[b.star] = 0; return b.star }
const kill = (b: Range, i: number, dx = 1, dy = .2) => { const { crowd } = b.battle; crowd.hp[i] = 0; crowd.jolt[i] = 3; crowd.joltX[i] = dx * 3; crowd.joltY[i] = dy * 3; crowd.kx[i] = dx * 3; crowd.ky[i] = dy * 3 }
const wait = (seconds: number) => (b: Range) => b.battle.time > b.begun + seconds

function skillOf(id: string): Omit<Case, 'id'> | null {
  const u = unitById.get(id)!, type = unitIndex.get(id)!, { skill } = u, far = skill.reach?.[3] ?? 8, big = !!u.giant
  switch (skill.kind) {
    case 'grenade': return { set: b => { actor(b, id, -5); b.group(6, 4.5) }, on: used, at: [.12, .45, .62, .95], eye: { span: 10 } }
    case 'vortex': return { set: b => { actor(b, id, -7); b.group(9, 4.5, [0, 0, 1, 0]) }, on: first(VORTEX), at: [.12, .8, 2.2, 2.9], eye: { x: 1.5, span: 14 } }
    case 'bulwark': return { set: b => { actor(b, id, -.6); for (let k = 0; k < 5; k++) b.target(CAST[b.foe][0], .9 + k % 2 * .4, (k - 2) * .8) }, on: first(PULSE), at: [.05, .18, .4, .8], eye: { span: 7 } }
    case 'snipe': return { set: b => { actor(b, id, -7); for (let k = 0; k < 3; k++) b.target(CAST[b.foe][0], 2 + k * 2.4, 0) }, on: first(MUZZLE), at: [-.55, .05, .2, .5], eye: { span: 10 } }
    case 'salvo': return { set: b => { actor(b, id, -7); b.group(5, 5) }, on: first(MUZZLE), at: [.1, .35, .7, 1.2], eye: { span: 11 } }
    case 'slam': return big ? { set: b => { actor(b, id, -2.4); b.group(6, 1.2, [0, 1, 0, 2], 1) }, on: used, at: [.35, .62, 1, 1.7], eye: { span: 13, high: 1.6 } } : { set: b => { actor(b, id, -5); b.group(5, 3) }, on: first(LEAPT), at: [.12, .5, .85, 1.35], eye: { span: 11, high: 1.5 } }
    case 'leap': return { set: b => { actor(b, id, -5); b.target(CAST[b.foe][6], 3.5, 0); b.target(CAST[b.foe][0], 4.6, 1) }, on: first(LEAPT), at: [.08, .4, .78, 1], eye: { span: 9, high: 1.3 } }
    case 'plough': return { set: b => { actor(b, id, -7); b.group(6, 4, [0, 0, 1]) }, on: first(RUSHED), at: [.25, .9, 1.3, 1.8], eye: { span: 11 } }
    case 'ram': return { set: b => { actor(b, id, -7); b.group(6, 4, [0, 0, 1]) }, on: first(RUSHED), at: [.35, .8, 1.15, 1.6], eye: { span: 11 } }
    case 'siege': case 'cluster': return { set: b => { actor(b, id, -10); b.group(7, 6) }, on: b => b.saw(BLAST), at: [-.35, .06, .3, 1, 2.2], eye: { x: 3, span: 13 } }
    case 'mend': return { set: b => { actor(b, id, -2.5); b.mate = b.put(0, 'trooper', 1.5, .5); b.battle.crowd.hp[b.mate] = 10; b.target(CAST[b.foe][0], 8, 0) }, on: first(MENDED), at: [.03, .15, .35, .7], eye: { span: 7 }, each: b => { b.battle.crowd.hp[b.mate] = 10 } }
    case 'strafe': return { set: b => { actor(b, id, -8); b.group(6, 4) }, on: used, at: [.1, .35, .6, 1], eye: { span: 13, high: 2.4 } }
    case 'venom': return { set: b => { actor(b, id, -4); b.target(CAST[b.foe][0], 3, 0, 60); b.group(3, 3.6) }, on: b => b.battle.fields.pools.length > 0, at: [.1, .6, 1.4], eye: { span: 8 } }
    case 'bomb': return { set: b => { actor(b, id, -4); b.group(6, 2) }, on: first(LEAPT), at: [.15, .5, .62, .9, 1.6], eye: { span: 10 } }
    case 'burst': return { set: b => { actor(b, id, 0); b.group(6, 2.4) }, on: first(DEATH), at: [.08, .3, .8, 1.6], eye: { span: 10 }, each: b => { if (wait(.4)(b) && b.battle.crowd.hp[b.star] > 0) kill(b, b.star) } }
    case 'burrow': return { set: b => { actor(b, id, -6); b.group(5, 4, [6, 0, 0]) }, on: first(DIVED), at: [.2, .9, 1.75, 1.95, 2.5], eye: { span: 11 } }
    case 'toss': return { set: b => { actor(b, id, -2.6); b.target(CAST[b.foe][0], .6, .2); b.group(4, 9, [0, 1]) }, on: first(GRABBED), at: [.4, .9, 1.4, 2], eye: { x: 3, span: 14, high: 2 } }
    case 'brood': return { set: b => { actor(b, id, -4); b.group(4, 6) }, on: used, at: [.3, .5, .9, 1.6], eye: { span: 10 } }
    case 'ricochet': case 'refract': case 'pierce': case 'pin': return { set: b => { actor(b, id, -6); b.group(7, 4, [0, 2, 1], 1.7) }, on: first(MUZZLE, BEAM), at: [.05, .14, .25, .5], eye: { span: 10, high: IS(type) ? 2.4 : .9 } }
    case 'split': return { set: b => { actor(b, id, 0); b.group(4, 3) }, on: first(SPLIT), at: [.05, .2, .5, 1], eye: { span: 8 }, each: b => { if (wait(.4)(b) && b.battle.crowd.hp[b.star] > 0) kill(b, b.star) } }
    case 'scorch': return { set: b => { actor(b, id, -4); b.group(6, 2.5) }, on: first(BREATH), at: [.2, .6, 1.2, 2.4], eye: { span: 9 } }
    case 'thorns': return { set: b => { actor(b, id, -1); for (let k = 0; k < 5; k++) b.mate = b.target(CAST[b.foe][0], 1.3 + k % 2 * .5, (k - 2) * 1.1) }, on: first(PRICKED), at: [.03, .15, .3, .6], eye: { span: 9 }, each: b => { if (wait(.4)(b) && !b.saw(PRICKED)) b.battle.skills.pricked(b.star, b.mate, 20, true) } }
    case 'raise': return { set: b => { actor(b, id, -6); b.group(7, 4, [0, 0, 1], 1.4) }, on: first(PILLAR), at: [.03, .2, .6, 2.2], eye: { span: 10 } }
    case 'trail': return { set: b => { actor(b, id, -9); b.group(4, 9) }, on: b => b.battle.fields.pools.length > 1, at: [.1, .6, 1.4, 2.6], eye: { span: 13, high: 1.6 } }
    case 'wave': return { set: b => { actor(b, id, -5); b.group(6, 2.5, [0, 0, 1]) }, on: first(WAVE), at: [.1, .3, .55, .85], eye: { span: 10 } }
    case 'dome': return { set: b => { actor(b, id, -2); b.group(3, 11) }, on: used, at: [.1, .35, .9, 2], eye: { span: 20, high: 3 } }
    case 'revive': return { set: b => { b.mate = b.put(0, 'archer', 1.4, .4); actor(b, id, -2); b.target(CAST[b.foe][0], 9, 0) }, on: first(REVIVED, MENDED), at: [.05, .3, .7, 1.2], eye: { span: 7, high: 1.4 }, each: b => { if (wait(.3)(b) && b.battle.crowd.alive[b.mate] === LIVING && !b.saw(DEATH)) kill(b, b.mate) } }
    case 'cloak': return { set: b => { actor(b, id, -5); b.target(CAST[b.foe][6], 1.5, 0) }, on: first(REVEALED), at: [-.6, .03, .15, .4], eye: { span: 7 } }
    case 'hook': return { set: b => { actor(b, id, -5); b.target(CAST[b.foe][0], 4, 0) }, on: first(HOOKED), at: [.05, .25, .5, .8], eye: { span: 9, high: 1.4 } }
    case 'hack': return { set: b => { actor(b, id, -4); b.target(CAST[b.foe][2], 3, 0) }, on: first(HOOKED), at: [.3, .7, 1, 1.5], eye: { span: 8 } }
    case 'stasis': return { set: b => { actor(b, id, -7); b.group(7, 4, [2, 0, 1]) }, on: first(STASIS), at: [.06, .3, 1.2, 2.6], eye: { span: 12 } }
    default: return null
  }
  function IS(k: number) { return HEIGHT[k] < 1.35 && UNITS[k].frame === 'flyer' } void far
}
function casesOf(race: RaceId): Case[] {
  const list: Case[] = [], def = raceById.get(race)!
  for (const [type, u] of UNITS.entries()) {
    if (u.race !== race) continue
    const w = u.arms[0], hand = w.kind === 'swing', air = u.frame === 'flyer', d = hand ? w.range * .5 + RADIUS[type] + .9 : Math.min(w.range * .72, w.kind === 'lob' ? 17 : 11), hit = w.prey === 'air' ? 5 : 0
    const eye = { span: hand ? 5 + RADIUS[type] * 3 : Math.max(8, d * .8 + 1.5), high: air ? 2.6 : hand ? HEIGHT[type] * .45 : 1 }
    list.push({ id: u.id, eye, set: b => { b.star = b.put(0, u.id, -d / 2, 0); if (MASS[type] < 6 && !hand) b.put(0, u.id, -d / 2 - .5, 1.7); b.target(CAST[b.foe][hit], d / 2, 0); b.target(CAST[b.foe][hit || 1], d / 2 + (hand ? .3 : .4), 1.5); if (!hand) b.target(CAST[b.foe][hit || 2], d / 2 + 1, -1.5) }, on: hand ? first(SWUNG) : first(MUZZLE, BEAM, BREATH), at: hand ? [-.18, .04, .12, .3] : w.kind === 'lob' ? [.04, .4, .8, 1.15, 1.6] : (w.wind ?? 0) > .25 ? [-(w.wind! * .6), .04, .14, .4] : [.03, .1, .22, .5] })
    const skill = skillOf(u.id); if (skill) list.push({ id: u.id + '+', ...skill })
    if (u.arms[1]) { const v = u.arms[1]; list.push({ id: u.id + '*', eye: { span: 11, high: 2 }, set: b => { b.star = b.put(0, u.id, -5, 0); b.battle.crowd.cool[b.star] = 9; b.target(CAST[b.foe][v.prey === 'air' ? 5 : 0], 5, 0); b.target(CAST[b.foe][v.prey === 'air' ? 5 : 1], 5.4, 1.6) }, each: b => { b.battle.crowd.cool[b.star] = 9 }, on: first(MUZZLE), at: [.04, .2, .5, 1] }) }
    list.push({ id: u.id + '-', eye: { span: 4 + RADIUS[type] * 4 + (u.giant ? 5 : 0), high: (air ? 1.8 : 0) + HEIGHT[type] * .4 }, set: b => { b.star = b.put(0, u.id, 0, 0) }, each: b => { if (wait(.35)(b) && b.battle.crowd.hp[b.star] > 0) kill(b, b.star) }, on: air ? b => b.saw(CRASH) || b.saw(DEATH) : first(DEATH), at: u.giant ? [.1, .5, .85, 1.6, 3] : [.06, .25, .7, 1.8] })
  }
  for (const build of def.builds) {
    const { gun } = build
    if (gun) { const lob = gun.kind === 'lob', doom = build.role === 'doom', air = gun.prey === 'air'; list.push({ id: '#' + build.id, eye: { x: doom ? 6 : 0, span: doom ? 30 : lob ? 17 : 14, high: air ? 4 : 2 }, set: b => { b.build(0, build, doom ? -22 : -9, 0); b.group(8, doom ? 9 : 7, air ? [5] : [0, 2, 1]); if (gun.aim) b.build(1, raceById.get(b.foe)!.builds.find(o => o.crews)!, doom ? 11 : 8, 0, 2) }, on: b => b.fx.some(e => e.k === 'tower'), at: lob ? doom ? [.05, 1.4, 1.75, 2.1, 3, 5] : [.05, .5, .9, 1.2, 1.9] : [.03, .1, .25, .6] }) }
    if (build.role === 'dome') {
      list.push({ id: '#' + build.id, eye: { span: 24, high: 3 }, set: b => { b.build(0, build, 0, 0) }, on: b => b.battle.fields.domes.length > 0, at: [.1, .35, .8, 1.6] })
      list.push({ id: '#' + build.id + '-', eye: { span: 24, high: 3 }, set: b => { b.build(0, build, 0, 0); for (let k = 0; k < 4; k++) b.put(1, CAST[b.foe][0], 15, k * 1.6 - 2.4) }, each: b => { const [dome] = b.battle.fields.domes; if (dome && dome.hp > 0 && wait(3.4)(b) && !b.saw(DOME_BREAK)) b.battle.fields.strike(dome, 1e9); if (dome && dome.back > 0) dome.back = Math.min(dome.back, b.begun + 7) }, on: b => b.saw(DOME_BREAK), at: [-.5, .06, .3, .8, 3.8, 4.4] })
    }
  }
  for (const tactic of def.tactics) {
    const cast = (b: Range) => { b.battle.sides[0].tactics.find(o => o.def.id === tactic.id)!.charge = 1; b.battle.cast(0, tactic.id, b.cx, b.cy) }
    const crowd = (b: Range) => { b.star = 0; if (tactic.effect === 'frenzy' || tactic.effect === 'mend' || tactic.effect === 'bastion') { for (let k = 0; k < 14; k++) { const i = b.put(0, CAST[race][[0, 1, 2, 0][k % 4]], k % 5 * 1.7 - 5, Math.floor(k / 5) * 2 - 2); b.battle.crowd.hp[i] *= .4 } b.group(6, 9) } else b.group(12, 0, [0, 1, 2, 0], 1.7) }
    list.push({ id: '!' + tactic.id, eye: { span: tactic.effect === 'frenzy' || tactic.effect === 'mend' ? 14 : tactic.effect === 'bastion' ? 26 : 22, high: 2, pitch: .5 }, set: crowd, each: b => { if (wait(.3)(b) && !b.fx.some(e => e.k === 'cast')) { cast(b); const at = [...b.battle.fx].reverse().find(e => e.k === 'cast'); if (at && tactic.effect !== 'frenzy' && tactic.effect !== 'mend') b.look({ ...b.framed, x: at.x - b.cx, y: at.y - b.cy }) } }, on: b => b.fx.some(e => e.k === 'cast'), at: tactic.effect === 'strike' ? [.35, .72, 1, 1.5, 2.2, 4] : tactic.effect === 'drop' ? [.4, .8, .95, 1.3, 2.2, 4] : tactic.effect === 'vortex' ? [.1, .6, 1.8, 2.9, 3.2, 4.2] : tactic.effect === 'bastion' ? [.12, .4, 1, 3] : [.08, .4, 1, 2.4] })
  }
  return list
}
/** Things that belong to nobody, or to everybody alike. */
const COMMON: Case[] = [
  { id: 'guard', eye: { span: 5 }, set: b => { b.star = b.put(0, CAST[b.race][1], 0, 0); b.battle.crowd.cool[b.star] = 99; b.target(CAST[b.foe][0], 6, 0) }, each: b => { const { crowd } = b.battle; crowd.cool[b.star] = 9; crowd.x[b.star] = b.cx; crowd.y[b.star] = b.cy; if (wait(.4)(b) && b.battle.ticks % 5 === 0) crowd.harm(b.star, crowd.guardMax[b.star] * .3, ARMS[MAIN_ARM[unitIndex.get(CAST[b.foe][0])!][0]], 1, -1, -1, .1, 1, crowd.x[b.star] + .5, crowd.y[b.star], 1.2, 1) }, on: b => b.saw(GUARD_BREAK), at: [-.3, .04, .15, .5] },
  { id: 'halo', eye: { span: 5 }, set: b => { b.star = b.put(0, CAST[b.race][0], 0, 0); const { crowd } = b.battle; crowd.cool[b.star] = 99; crowd.haloMax[b.star] = crowd.halo[b.star] = 60; b.target(CAST[b.foe][0], 6, 0) }, each: b => { const { crowd } = b.battle; crowd.cool[b.star] = 9; crowd.x[b.star] = b.cx; crowd.y[b.star] = b.cy; if (wait(.4)(b) && b.battle.ticks % 6 === 0 && crowd.halo[b.star] > 0) crowd.harm(b.star, 13, ARMS[MAIN_ARM[unitIndex.get(CAST[b.foe][0])!][0]], 1, -1, -1, .1, 1, crowd.x[b.star] + .4, crowd.y[b.star], 1.2, 2) }, on: b => b.saw(HALO_BREAK), at: [-.42, -.14, .04, .2] },
  { id: 'belt', eye: { span: 20, high: 2, pitch: .5 }, set: b => { b.group(10, 0, [0, 1, 2], 1.8) }, each: b => { if (wait(.2)(b) && !b.fx.length && !b.battle.falling.length) { b.battle.note('omen', b.cx, b.cy, 2, 6.5, 1.7, 'belt'); b.battle.plunge(b.cx, b.cy, 6.5, 190, 285, 2, 'belt', 1.7, 15) } }, on: b => b.fx.some(e => e.k === 'omen'), at: [.6, 1.4, 1.78, 2.1, 3, 5] },
  { id: 'bolt', eye: { span: 18, high: 4 }, set: b => { for (let k = 0; k < 4; k++) b.target(CAST[b.foe][5], k * 2 - 3, k % 2) }, each: b => { if (wait(.3)(b) && !b.fx.length) b.battle.note('omen', b.cx, b.cy, 1, 2.4, 0, 'bolt') }, on: b => b.fx.length > 0, at: [.03, .15, .35, .8] },
  ...(['shuttle', 'ferry', 'child'] as const).map((id): Case => ({ id: id + '-', eye: { span: 9 }, set: b => { b.star = b.put(0, id, 0, 0) }, each: b => { if (wait(.35)(b) && b.battle.crowd.hp[b.star] > 0) kill(b, b.star) }, on: b => b.saw(DEATH), at: [.06, .4, 1.2, 3] })),
  ...(['sentry', 'ancient', 'merc', 'raider', 'warder'] as const).map((id): Case => ({ id, eye: { span: 10, high: 2 }, set: b => { const melee = unitById.get(id)!.arms[0].kind === 'swing'; b.star = b.put(0, id, melee ? -1 : -5, 0); b.target(CAST[b.foe][0], melee ? 1 : 4, 0); b.target(CAST[b.foe][1], melee ? 1.2 : 4.4, 1.5) }, on: first(MUZZLE, SWUNG), at: [.03, .12, .25, .5] })),
  ...([.8, 1.6, 3, 4.6, 7] as const).map((r): Case => ({ id: 'blast' + r, eye: { span: 4 + r * 4, high: r * .5 }, set: () => {}, each: b => { if (wait(.2)(b) && !b.seen.length) b.battle.shots.blast(null, -3, 0, 0, -1, b.cx, b.cy, .3, r, 1, 0, 1, .75, -1) }, on: b => b.saw(BLAST), at: [.03, .15, .4, .9, 2, 4] })),
]

// ---- pictures ----------------------------------------------------------------------------------------------------
const canvas = document.querySelector<HTMLCanvasElement>('canvas.' + (inside(document.currentScript)?.dataset?.name ?? 'fire')) ?? document.querySelector('canvas')!, range = new Range(canvas)
const all = (race: RaceId) => [...casesOf(race), ...COMMON], find = (id: string) => all(range.race).find(c => c.id === id)
/** Plays a case and hands over every moment that was asked for. */
async function play(c: Case, moments: readonly number[], shot: (at: number, nth: number) => void, draws = 2) {
  range.clear(); range.look(c.eye ?? {}); c.set(range)
  // Moments before it begins come from pictures that have been put aside.
  const early = moments.filter(t => t < 0), ring: { t: number; image: HTMLCanvasElement }[] = [], { battle } = range, on = c.on ?? wait(.2)
  let start = -1, next = 0; const later = moments.filter(t => t >= 0)
  for (let n = 0; n < 420 && (start < 0 || next < later.length); n++) {
    range.step(draws, c.each)
    if (start < 0 && early.length) { const image = document.createElement('canvas'); image.width = canvas.width; image.height = canvas.height; image.getContext('2d')!.drawImage(canvas, 0, 0); ring.push({ t: battle.time, image }); if (ring.length > 45) ring.shift() }
    if (start < 0 && on(range)) { start = battle.time; for (const t of early) { const found = ring.reduce((a, b) => Math.abs(b.t - start - t) < Math.abs(a.t - start - t) ? b : a); held = found.image; shot(t, moments.indexOf(t)); held = null } }
    while (start >= 0 && next < later.length && battle.time - start >= later[next] - 1e-3) { shot(later[next], moments.indexOf(later[next])); next++ }
    if (n % 30 === 29) await new Promise(done => setTimeout(done, 0))
  }
  return start >= 0
}
let held: HTMLCanvasElement | null = null
/** One row for every case, one column for every moment. `popper+@.5/.6/.7` asks for moments of one's own. */
async function sheet(ids: readonly string[], w = 390, h = 244, columns = 4, eye?: Partial<Eye>) {
  const page = document.createElement('canvas'), lost: string[] = []; page.width = w * columns; page.height = h * ids.length
  const ink = page.getContext('2d')!; ink.imageSmoothingQuality = 'high'; ink.fillStyle = '#111'; ink.fillRect(0, 0, page.width, page.height)
  for (const [row, id] of ids.entries()) {
    const [name, times] = id.split('@'), c = find(name); if (!c) { lost.push(id + '?'); continue }
    const moments = times ? times.split('/').map(Number).slice(0, columns) : c.at.length > columns ? columns < 5 ? [...c.at.slice(0, columns - 1), c.at[c.at.length - 1]] : c.at.slice(0, columns) : c.at
    const done = await play({ ...c, eye: { ...c.eye, ...eye } }, moments, (t, k) => { ink.drawImage(held ?? canvas, k * w, row * h, w, h); ink.font = '12px sans-serif'; ink.fillStyle = '#000a'; ink.fillRect(k * w, row * h, 118, 16); ink.fillStyle = '#fff'; ink.fillText(`${name} ${t.toFixed(2)}s`, k * w + 4, row * h + 12) })
    if (!done) lost.push(id)
  }
  return { image: page.toDataURL('image/jpeg', .9), lost }
}
/** One moment in full size. */
async function one(id: string, t: number, eye?: Partial<Eye>) { const c = find(id)!; let image = ''; await play({ ...c, eye: { ...c.eye, ...eye } }, [t], () => { image = (held ?? canvas).toDataURL('image/jpeg', .92) }); return image }
/** Two armies in a thick fight, `heads` on either side, and every kind of building behind them. */
function army(heads = 215, seconds = 5, draws = 1) {
  range.clear(); const { battle, race, foe, cx, cy } = range, all = [race, foe].map(id => UNITS.filter(u => u.race === id && !u.minor))
  for (const side of [0, 1] as const) {
    let n = 0
    for (let k = 0; n < heads; k++) { const u = all[side][k % all[side].length], many = u.giant ? 1 : MASS[unitIndex.get(u.id)!] > 5 ? 2 : 6; for (let j = 0; j < many && n < heads; j++, n++) { const row = Math.floor(n / 24), i = range.put(side, u.id, (side ? 1 : -1) * (5 + row * 1.9 + (j % 2) * .5), (n % 24 - 11.5) * 1.6, k % 4); battle.crowd.readyAt[i] = battle.time + 1 + n % 7 } }
    raceById.get(side ? foe : race)!.builds.filter(b => b.gun).forEach((def, k) => { range.build(side, def, (side ? 1 : -1) * (30 + k % 2 * 6), k * 8 - 16, 3) })
  }
  range.eye = { x: cx, y: cy, high: 0, span: 44, pitch: .9, yaw: 0, roll: 0, fov: .62 }; for (let k = 0; k < seconds * 30; k++) range.step(draws)
}
/** The battle behind the menu at these seconds of it, through the camera it is shown with. */
async function film(level: number, moments: readonly number[], quality: Quality = 2, width = 1280, height = 720, covers = false) {
  const reel = REELS.find(o => o.level === level)!, session = (await openReel(reel, () => true))!, { battle } = session, pictures: { t: number; image: string; cover?: Cover }[] = []
  canvas.style.width = width + 'px'; canvas.style.height = height + 'px'; const view = await BattleView.open(canvas, battle, 0, quality); view.bare = true; view.resize(width, height, { top: 0, right: 0, bottom: 0, left: 0 }); view.pilot.film = filmOf(reel, battle)
  for (let n = 0; n < 60; n++) { view.frame(0, 0, 1); if (n > 5 && view.stage.scene.isReady(true)) break; await new Promise(done => setTimeout(done, 50)) }
  const wanted = [...moments].sort((a, b) => a - b), start = wanted[0] - 5
  for (let k = 0; k < wanted.length;) {
    session.step(); if (battle.time < start) { view.stepped(); view.settle(); view.frame(1 / 30, 1 / 60, 1); if (battle.ticks % 30 === 0) await new Promise(done => setTimeout(done, 0)); continue }
    view.stepped(); view.settle(); view.frame(1 / 60, 1 / 60, .5); view.frame(1 / 60, 1 / 60, 1)
    if (battle.time >= wanted[k] - 1e-3) { pictures.push({ t: wanted[k], image: canvas.toDataURL('image/jpeg', .92), ...covers ? { cover: coverOf(view) } : {} }); k++ }
    if (battle.ticks % 20 === 0) await new Promise(done => setTimeout(done, 0))
  }
  view.dispose(); return pictures
}
interface Cover { /** Shares of the picture that dazzle, that look different at all, and that are of a loud green. */ glare: number; touched: number; green: number }
const small = document.createElement('canvas'); small.width = 320; small.height = 180
const pixels = () => { const ink = small.getContext('2d', { willReadFrequently: true })!; ink.drawImage(canvas, 0, 0, small.width, small.height); return ink.getImageData(0, 0, small.width, small.height).data }
/** The same moment is drawn twice, once without shots, sparks, smoke and flashes. */
function coverOf(view: BattleView): Cover {
  const { traces, sparks, bodies, stage } = inside(view), meshes = [...Object.values(traces), ...Object.values(sparks)].map(o => inside(o)?.mesh).filter(Boolean).concat([...bodies.piles.values()].map((o: any) => o.mesh)), masks = meshes.map(m => m.layerMask), { flash } = stage.light, light = [...flash]
  view.frame(0, 0, 1); const a = pixels(); for (const m of meshes) m.layerMask = 0; const tick = stage.light.tick; stage.light.tick = () => {}; flash.fill(0); view.frame(0, 0, 1); const b = pixels()
  stage.light.tick = tick; light.forEach((v: number, k) => { flash[k] = v }); meshes.forEach((m, k) => { m.layerMask = masks[k] }); view.frame(0, 0, 1)
  let glare = 0, touched = 0, green = 0; const n = a.length / 4
  for (let k = 0; k < a.length; k += 4) { const y = (d: Uint8ClampedArray) => d[k] * .2126 + d[k + 1] * .7152 + d[k + 2] * .0722, u = y(a), v = y(b), loud = (d: Uint8ClampedArray) => d[k + 1] > 110 && d[k + 1] > d[k] * 1.25 && d[k + 1] > d[k + 2] * 1.5; if (u > 185 && u - v > 40) glare++; if (Math.max(Math.abs(a[k] - b[k]), Math.abs(a[k + 1] - b[k + 1]), Math.abs(a[k + 2] - b[k + 2])) > 26) touched++; if (loud(a) && !loud(b)) green++ }
  return { glare: glare / n, touched: touched / n, green: green / n }
}
/** The most a case dazzles from its first to its last moment, from this eye. */
async function cover(id: string, eye?: Partial<Eye>, every = 2) {
  const c = find(id)!, last = c.at[c.at.length - 1], moments = Array.from({ length: Math.ceil(Math.min(last, 3) * 30 / every) }, (_, k) => k * every / 30), most = { glare: 0, touched: 0, green: 0, at: 0 }
  await play({ ...c, eye: { ...c.eye, ...eye } }, moments, t => { const o = coverOf(range.view); if (o.glare > most.glare) { most.glare = o.glare; most.at = t } most.touched = Math.max(most.touched, o.touched); most.green = Math.max(most.green, o.green) }, 1)
  return most
}
const api = { range, all, find, sheet, one, army, film, cover, coverOf: () => coverOf(range.view), races: RACES.map(r => r.id), now: () => canvas.toDataURL('image/jpeg', .92), open: (...rest: Parameters<Range['open']>) => range.open(...rest), names: (race: RaceId) => all(race).map(c => c.id), units: (race: RaceId) => UNITS.filter(u => u.race === race && !u.minor).map(u => u.id) }
inside(window)[inside(document.currentScript)?.dataset?.name ?? 'fire'] = api

// ---- for whoever just wants to look --------------------------------------------------------------------------------
const ask = new URLSearchParams(location.search)
async function show() {
  const race = (ask.get('race') ?? 'human') as RaceId; await range.open(race, (ask.get('foe') ?? ENEMY[race]) as RaceId, Number(ask.get('quality') ?? 2) as Quality, innerWidth, innerHeight, (ask.get('map') ?? 'causeway') as keyof typeof MAP)
  const nav = document.createElement('nav'); document.body.append(nav); let c = find(ask.get('case') ?? '') ?? all(race)[0], over = 0, n = 0
  const begin = () => { range.clear(); range.look(c.eye ?? {}); c.set(range); n = 0; over = 0; for (const b of nav.children) b.setAttribute('aria-pressed', String(b.textContent === c.id)) }
  for (const o of all(race)) { const b = document.createElement('button'); b.textContent = o.id; b.onclick = () => { c = o; begin() }; nav.append(b) }
  begin(); let last = performance.now(), left = 0
  const loop = (now: number) => { requestAnimationFrame(loop); left = Math.min(.1, left + (now - last) / 1000 * Number(ask.get('speed') ?? 1)); last = now; while (left > 1 / 30) { left -= 1 / 30; range.step(1, c.each); n++; if (!over && (c.on ?? wait(.2))(range)) over = range.battle.time + c.at[c.at.length - 1] + 1; if (over ? range.battle.time > over : n > 420) begin() } }
  requestAnimationFrame(loop)
}
if (!ask.has('script') && !inside(window).scripted) void show()
