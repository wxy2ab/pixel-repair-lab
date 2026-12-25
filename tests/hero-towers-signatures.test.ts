import assert from 'node:assert/strict'
import test from 'node:test'
import { Engine, STEP, type Enemy, type GameEvent, type Unit } from '../src/web/minigames/hero-towers/engine'
import { baseRanks, HERO_ORDER, HERO_SKILLS, heroXpFor, kitOf, restOf, validRanks, type HeroId, type HeroSkillId } from '../src/web/minigames/hero-towers/hero'
import { getLevel } from '../src/web/minigames/hero-towers/levels'
import type { ArtEvent } from '../src/web/minigames/hero-towers/heroArts'

const LEVEL = 40
/** An empty road and a grown hero on it who strikes no blow of his own, so that whatever happens is the skill's doing. */
const field = (id: HeroId, ranks: Partial<Record<HeroSkillId, number>> = {}, n = LEVEL) => {
  const e = new Engine({ ...getLevel(n), acts: undefined, waves: [{ groups: [{ kind: 'grunt', count: 1, gap: 1, delay: 900, path: 0 }] }], events: [], cameos: [], airdrops: false }, 5,
    { hero: { id, xp: heroXpFor(20), ranks } })
  e.callWave()
  e.lives = 1e9
  e.hero.unit.dmg = [0, 0]
  e.hero.unit.hp = e.hero.unit.maxHp = 1e7
  return e
}
interface Inside { makeUnit(role: string, model: string, tower: number, slot: number, x: number, z: number, s: object): Unit; hurtUnit(u: Unit, amount: number, by: Enemy | null): void }
const inside = (e: Engine) => e as unknown as Inside
const run = (e: Engine, seconds: number, each?: () => void) => { for (let i = 0; i < Math.round(seconds / STEP); i++) { e.step(); each?.() } }
/** A foe that stands still, unless told to march. */
const foe = (e: Engine, kind: string, dist: number, { hp = 1e6, lateral = 0, march = false } = {}) => {
  const f = e.spawnEnemy(kind, 0, dist, lateral)
  f.hp = f.maxHp = hp
  if (!march) f.rootT = 1e9
  return f
}
const spot = (e: Engine, dist: number) => { const f = e.spawnEnemy('grunt', 0, dist, 0); f.dead = true; return { x: f.x, z: f.z } }
const stand = (e: Engine, at: { x: number; z: number }) => { Object.assign(e.hero.unit, at); e.hero.home = { ...at }; e.hero.order = null }
const arts = (e: Engine, id: HeroSkillId, on: ArtEvent['on']) => e.events.filter((ev): ev is Extract<GameEvent, { t: 'art' }> => ev.t === 'art' && ev.id === id && ev.on === on)
const man = (e: Engine, at: { x: number; z: number }, hp = 1000) => inside(e).makeUnit('militia', 'footman', -1, 0, at.x, at.z, { hp, dmg: [0, 0], armor: 0, interval: 1e9, speed: 0 })
const near = (a: number, b: number, why: string, by = .02) => assert.ok(Math.abs(a - b) <= by * Math.max(1, Math.abs(b)), `${why}: ${a} is not ${b}`)

test('every hero has two skills nobody else has, and the points spent on one hero do not count for another', () => {
  const owners = new Map<HeroSkillId, HeroId>()
  for (const id of HERO_ORDER) {
    const own = kitOf(id).filter(sk => HERO_SKILLS[sk].own)
    assert.equal(own.length, 2, `${id} has ${own.length} skills of his own`)
    assert.equal(kitOf(id).at(-1), 'dragon')
    for (const sk of kitOf(id)) {
      if (sk === 'dragon') continue
      assert.ok(!owners.has(sk), `${sk} belongs to ${owners.get(sk)} and to ${id}`)
      owners.set(sk, id)
    }
    // Whatever another hero has learned says nothing about this one.
    const other = HERO_ORDER.find(o => o !== id)!, foreign = Object.fromEntries(kitOf(other).filter(sk => sk !== 'dragon').map(sk => [sk, 3]))
    assert.deepEqual(validRanks(id, 9, foreign), { ranks: baseRanks(id, 9), points: 8 })
  }
})

test('skills rest longer than they did, and a battle saved before that keeps the old rests and the old kit', () => {
  for (const id of HERO_ORDER) {
    for (const sk of kitOf(id)) if (!HERO_SKILLS[sk].own && sk !== 'dragon' && kitOf(id, false).includes(sk)) for (const r of [1, 5])
      assert.ok(restOf(sk, r, true) > restOf(sk, r, false) * 1.15, `${sk} at rank ${r}: ${restOf(sk, r, true)} after ${restOf(sk, r, false)}`)
    const now = new Engine(getLevel(LEVEL), 1, { hero: { id, xp: heroXpFor(9) } })
    const then = new Engine(getLevel(LEVEL, 'normal', false, true, true, true, true, true, true, false), 1, { hero: { id, xp: heroXpFor(9) } })
    assert.deepEqual(Object.keys(now.hero.ranks), kitOf(id))
    assert.deepEqual(Object.keys(then.hero.ranks), kitOf(id, false))
    assert.ok(now.heroArts && !then.heroArts)
  }
  for (const sk of Object.values(HERO_SKILLS)) for (let r = 2; r <= sk.maxRank; r++) assert.ok(restOf(sk.id, r, true) <= restOf(sk.id, r - 1, true), `${sk.id} rests longer at rank ${r}`)
})

test('a skill that finds nobody costs no rest', () => {
  const idle: [HeroId, HeroSkillId][] = [['flameblade', 'flashfire'], ['flameblade', 'emberburst'], ['ranger', 'falcon'], ['priestess', 'conversion'], ['dragonlord', 'skyLances'], ['shadowlord', 'fateThreads']]
  for (const [hero, sk] of idle) {
    const e = field(hero, { [sk]: 1 }), { x, z } = spot(e, 12)
    stand(e, { x, z })
    assert.equal(e.castSkill(sk, x, z), false, sk)
    assert.equal(e.hero.cds[sk] ?? 0, 0, sk)
  }
})

test('Dawnstar Charge throws everybody in the way aside, leaves the knight at the end and nobody can strike him on the ride', () => {
  const e = field('knight', { starCharge: 3 }), from = spot(e, 8), to = spot(e, 13)
  stand(e, from)
  const foes = [9.4, 10.2, 11].map(d => foe(e, 'grunt', d)), flyer = foe(e, 'crow', 11)
  assert.ok(e.castSkill('starCharge', to.x, to.z))
  e.step()
  const u = e.hero.unit, hp = u.hp
  inside(e).hurtUnit(u, 500, foes[0])
  assert.equal(u.hp, hp, 'nobody strikes him on horseback')
  const thrown = foes.map(() => 0)
  run(e, 1, () => foes.forEach((f, i) => { thrown[i] = Math.max(thrown[i], Math.abs(f.aside)) }))
  for (const [i, f] of foes.entries()) { assert.ok(f.hp < f.maxHp && f.stunT > 0); assert.ok(thrown[i] > .8, `thrown ${thrown[i]} aside`) }
  assert.equal(flyer.hp, flyer.maxHp)
  const [end] = arts(e, 'starCharge', 'end')
  assert.ok(Math.hypot(end.x - to.x, end.z - to.z) < .6, 'the ride ends where it was meant to')
  assert.deepEqual(e.hero.home, { x: end.x, z: end.z }, 'and there he stays')
})

test('Oathwall stops only so many, halves the blows its people take, and gives back what it stopped', () => {
  const e = field('knight', { oathwall: 1 }), at = spot(e, 20)
  stand(e, at)
  const foes = Array.from({ length: 14 }, (_, i) => foe(e, 'grunt', 16 - i * .15, { march: true, lateral: i % 2 ? .5 : -.5 }))
  for (const f of foes) f.def = { ...f.def, dmg: [0, 0] }
  const ally = man(e, { x: at.x + .5, z: at.z })
  assert.ok(e.castSkill('oathwall'))
  const wall = e.heroArts!.bulwark!
  assert.equal(wall.hold, 10)
  inside(e).hurtUnit(ally, 100, null)
  near(1000 - ally.hp, 50, 'an ally inside takes half')
  let most = 0
  run(e, 5.5, () => { most = Math.max(most, e.enemies.filter(f => !f.dead && f.blockBarrier === wall.wall.id).length) })
  assert.ok(most > 5 && most <= 10, `${most} held at once`)
  // Ten stand at the shield and two before the knight himself.
  assert.equal(foes.filter(f => f.dist > 18).length, 2, 'the others got past')
  const hurt = foes.map(f => f.maxHp - f.hp)
  run(e, .8)
  assert.equal(e.heroArts!.bulwark, null)
  assert.equal(arts(e, 'oathwall', 'burst').length, 1)
  assert.ok(foes.filter((f, i) => f.maxHp - f.hp > hurt[i] + 1).length >= 5, 'the shockwave hits those at the rim')
})

test('Flashfire leaps from foe to foe, every kill grants another leap, five at most, and it ends where it began', () => {
  for (const [hp, leaps] of [[1e6, 4], [1, 9]] as const) {
    const e = field('flameblade', { flashfire: 1 }), at = spot(e, 12)
    stand(e, at)
    const foes = Array.from({ length: 14 }, (_, i) => foe(e, 'grunt', 9 + i * .5, { hp, lateral: i % 2 ? .4 : -.4 }))
    assert.ok(e.castSkill('flashfire'))
    run(e, 2.5)
    assert.equal(arts(e, 'flashfire', 'step').length, leaps, `${hp} health`)
    const [end] = arts(e, 'flashfire', 'end')
    assert.ok(Math.hypot(end.tx! - at.x, end.tz! - at.z) < .3)
    if (hp > 1) assert.equal(foes.filter(f => f.burnT > 0 || f.hp < f.maxHp - 60).length, 4)
  }
})

test('Emberburst sets off every fire on the map at once, and leaves alone whoever does not burn', () => {
  const e = field('flameblade', { emberburst: 1 })
  stand(e, spot(e, 6))
  const lit = foe(e, 'grunt', 16), cold = foe(e, 'grunt', 26)
  e.burn(lit, 100, 3, null)
  assert.ok(e.castSkill('emberburst'))
  run(e, 1)
  // Two times what the fire had left to do, and more on top.
  assert.ok(lit.maxHp - lit.hp > 560, `${lit.maxHp - lit.hp}`)
  assert.equal(lit.burnT, 0)
  assert.equal(cold.hp, cold.maxHp)
})

test('Windrunner Volley shoots at least twice as fast, two arrows at a time, also on the run', () => {
  const shots = (cast: boolean) => {
    const e = field('ranger', { galeVolley: 1 }), at = spot(e, 12)
    stand(e, at)
    e.hero.unit.dmg = [10, 10]
    const prey = [10, 14].map(d => foe(e, 'grunt', d))
    if (cast) assert.ok(e.castSkill('galeVolley'))
    e.moveHero(at.x + 1.5, at.z)
    run(e, 5)
    return prey.reduce((t, f) => t + f.maxHp - f.hp, 0)
  }
  const plain = shots(false), gale = shots(true)
  assert.ok(gale > plain * 2.5, `${gale} after ${plain}`)
})

test('the hunting falcon goes for flyers first and holds them on the ground, where they are marked', () => {
  const e = field('ranger', { falcon: 1 })
  stand(e, spot(e, 12))
  const crow = foe(e, 'crow', 14), giant = foe(e, 'grunt', 11, { hp: 5e6 })
  assert.ok(crow.def.flying)
  assert.ok(e.castSkill('falcon'))
  let down = 0
  run(e, 3.2, () => { if (!crow.def.flying) down += STEP })
  assert.ok(crow.hp < crow.maxHp && crow.markT > 0, 'the flyer was struck and marked')
  assert.ok(down > .5, `${down}s on the ground`)
  crow.dead = true
  run(e, 6)
  assert.ok(giant.hp < giant.maxHp, 'then the strongest on foot')
})

test('Icebreaker holds a circle of foes, a heavy blow shatters one and the shards hit the next, a light one does nothing of the kind', () => {
  const e = field('sorceress', { icelock: 1 }), at = spot(e, 12)
  stand(e, spot(e, 6))
  const a = foe(e, 'grunt', 11.6, { hp: 1000 }), b = foe(e, 'grunt', 12.4, { hp: 1e6 })
  assert.ok(e.castSkill('icelock', at.x, at.z))
  run(e, .6)
  assert.ok(e.heroArts!.ice.has(a.id) && e.heroArts!.ice.has(b.id) && a.stunT > 1)
  e.damage(a, 10, 'physical', null, 1)
  run(e, .1)
  assert.ok(e.heroArts!.ice.has(a.id), 'ten points do not break it')
  const had = b.hp
  e.damage(a, 300, 'physical', null, 1)
  run(e, .3)
  assert.equal(arts(e, 'icelock', 'burst').length, 2, 'one breaks the next')
  assert.ok(b.hp < had - 100)
})

test('the Star Gate sends so many back up the road once each, and a boss only a short way', () => {
  const e = field('sorceress', { starGate: 1 }), at = spot(e, 24)
  stand(e, spot(e, 6))
  const foes = Array.from({ length: 10 }, (_, i) => foe(e, 'grunt', 22.6 - i * .3, { march: true })), boss = foe(e, 'grunt', 22.8, { march: true })
  boss.def = { ...boss.def, boss: 1 }
  assert.ok(e.castSkill('starGate', at.x, at.z))
  run(e, 4.2)
  const sent = arts(e, 'starGate', 'send')
  assert.equal(sent.length, 8, 'eight at rank 1')
  assert.equal(new Set(sent.map(ev => ev.by)).size, 8, 'nobody twice')
  const far = sent.filter(ev => ev.by !== boss.id).map(ev => Math.hypot(ev.tx! - ev.x, ev.tz! - ev.z)), short = sent.find(ev => ev.by === boss.id)!
  assert.ok(Math.max(...far) > 5 && Math.hypot(short.tx! - short.x, short.tz! - short.z) < 4)
  assert.ok(foes.some(f => f.dist < 16))
})

test('mines wait for feet, blow up under them, and nobody can step aside', () => {
  const e = field('engineer', { minefield: 1 }), at = spot(e, 20)
  stand(e, spot(e, 6))
  assert.ok(e.castSkill('minefield', at.x, at.z))
  assert.equal(e.heroArts!.mines.length, 5)
  const flyer = foe(e, 'crow', 15, { march: true })
  run(e, 1)
  assert.equal(e.heroArts!.mines.length, 5, 'a bird sets nothing off')
  flyer.dead = true
  const foes = Array.from({ length: 6 }, (_, i) => foe(e, 'grunt', 16 - i * .4, { march: true, lateral: i % 2 ? .42 : -.42 }))
  for (const f of foes) f.ranked = true
  run(e, 8)
  assert.ok(arts(e, 'minefield', 'burst').length >= 3)
  assert.ok(foes.filter(f => f.hp < f.maxHp).length >= 4)
  assert.ok(!e.events.some(ev => ev.t === 'evade'), 'nobody saw them')
})

test('Conversion turns the weaker ones round and no one above its limit', () => {
  const e = field('priestess', { conversion: 1 }), at = spot(e, 14)
  stand(e, spot(e, 8))
  const strong = foe(e, 'grunt', 14, { hp: 1e5 })
  assert.equal(e.castSkill('conversion', at.x, at.z), false)
  const weak = [13.4, 14.4, 14.8].map(d => foe(e, 'grunt', d, { hp: 120 })), before = e.units.length
  assert.ok(e.castSkill('conversion', at.x, at.z))
  assert.equal(weak.filter(f => f.dead).length, 2, 'two at rank 1')
  assert.equal(e.units.length, before + 2)
  assert.ok(!strong.dead)
  run(e, 17)
  assert.equal(e.units.filter(u => !u.dead).length, before, 'they leave after sixteen seconds')
})

test('Dawn Hymn heals, and whoever falls inside gets up once', () => {
  const e = field('priestess', { dawnHymn: 1 }), at = spot(e, 14)
  stand(e, spot(e, 8))
  const u = man(e, at, 400)
  u.hp = 100
  assert.ok(e.castSkill('dawnHymn', at.x, at.z))
  run(e, 1)
  assert.ok(u.hp > 125, `${u.hp}`)
  inside(e).hurtUnit(u, 9999, null)
  assert.ok(!u.dead)
  near(u.hp, 160, 'back on his feet with two fifths')
  inside(e).hurtUnit(u, 9999, null)
  assert.ok(u.dead, 'only once')
})

test('the herd tramples and drives back whoever walks, the drake also burns whoever flies', () => {
  for (const [hero, sk] of [['beastcaller', 'stampede'], ['dragonlord', 'drakePatrol']] as const) {
    const e = field(hero, { [sk]: 2 }), at = spot(e, 20)
    stand(e, spot(e, 6))
    const walker = foe(e, 'grunt', 16), flyer = foe(e, 'crow', 17), behind = foe(e, 'grunt', 23)
    const was = walker.dist
    assert.ok(e.castSkill(sk, at.x, at.z))
    run(e, .9)
    assert.ok(walker.hp < walker.maxHp, sk)
    assert.equal(behind.hp, behind.maxHp, 'they run towards the gate of the enemy')
    if (sk === 'stampede') { assert.ok(walker.dist < was - .5); assert.equal(flyer.hp, flyer.maxHp) }
    else { assert.ok(flyer.hp < flyer.maxHp && flyer.burnT > 0); near(walker.dist, was, 'fire pushes nobody', .05) }
  }
})

test('a bear is stronger, holds more foes and stomps, and turns back with the same share of health', () => {
  const e = field('beastcaller', { bearForm: 1 }), at = spot(e, 14), u = e.hero.unit
  stand(e, at)
  u.maxHp = 1000
  u.hp = 500
  const foes = [13.2, 13.6, 14.4, 14.9].map(d => foe(e, 'grunt', d))
  for (const f of foes) f.def = { ...f.def, dmg: [0, 0] }
  assert.ok(e.castSkill('bearForm'))
  near(u.maxHp, 1600, 'more health')
  assert.equal(u.capacity, 4)
  run(e, 3)
  assert.ok(foes.every(f => f.hp < f.maxHp), 'the stomp')
  u.hp = 800
  run(e, 9.2)
  near(u.maxHp, 1000, 'himself again')
  assert.ok(u.hp > 400 && u.hp <= 1000)
  near(u.capacity, 2, 'two at a time again')
})

test('lances fall on the strongest foes of the whole map and nail a flyer to the ground', () => {
  const e = field('dragonlord', { skyLances: 1 })
  stand(e, spot(e, 6))
  const weak = Array.from({ length: 6 }, (_, i) => foe(e, 'grunt', 8 + i, { hp: 5000 })), big = [30, 34].map(d => foe(e, 'grunt', d, { hp: 9e5 })), bird = foe(e, 'crow', 26, { hp: 1e6 })
  assert.ok(e.castSkill('skyLances'))
  let down = false
  run(e, 1.6, () => { down ||= !bird.def.flying })
  assert.equal(arts(e, 'skyLances', 'hit').length, 4)
  assert.ok(big.every(f => f.hp < f.maxHp) && bird.hp < bird.maxHp && down)
  assert.equal(weak.filter(f => f.hp < f.maxHp).length, 1, 'the fourth takes the next in line')
})

test('threads carry a single blow to everybody they bind, but no blast', () => {
  const e = field('shadowlord', { fateThreads: 1 }), at = spot(e, 14)
  stand(e, spot(e, 6))
  const [a, b, c] = [13, 14, 15].map(d => foe(e, 'grunt', d)), far = foe(e, 'grunt', 22)
  assert.ok(e.castSkill('fateThreads', at.x, at.z))
  const dealt = e.damage(a, 1000, 'true', null, 0)
  near(b.maxHp - b.hp, dealt * .25, 'a quarter for the others')
  near(c.maxHp - c.hp, dealt * .25, 'and for the third')
  assert.equal(far.hp, far.maxHp)
  const had = b.hp
  e.damage(a, 1000, 'true', null, 0, false, true)
  assert.equal(b.hp, had, 'a blast stays where it is')
  run(e, 6.2)
  e.damage(a, 1000, 'true', null, 0)
  assert.equal(b.hp, had, 'the threads have worn off')
})

test('foes who fall in the circle rise for the shadow commander, so many and for so long', () => {
  const e = field('shadowlord', { deadMarch: 1 }), at = spot(e, 14)
  stand(e, spot(e, 6))
  assert.ok(e.castSkill('deadMarch', at.x, at.z))
  const before = e.units.length
  for (let i = 0; i < 9; i++) { const f = foe(e, 'grunt', 13 + i * .2, { hp: 10 }); e.damage(f, 1000, 'true', null, 0) }
  const outside = foe(e, 'grunt', 30, { hp: 10 })
  e.damage(outside, 1000, 'true', null, 0)
  run(e, .8)
  assert.equal(arts(e, 'deadMarch', 'rise').length, 6, 'six at rank 1')
  assert.equal(e.units.length, before + 6)
  run(e, 15)
  assert.equal(e.units.filter(u => !u.dead).length, before)
})

test('the engineer keeps the gun turret to himself', () => {
  assert.ok(HERO_SKILLS.turret.own && kitOf('engineer').includes('turret'))
  assert.ok(!kitOf('engineer', false).includes('minefield'))
})
