import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { ENEMIES, ENEMY_UNLOCK } from '../src/web/minigames/hero-towers/enemies'
import { Engine, STEP } from '../src/web/minigames/hero-towers/engine'
import { enemyIntel } from '../src/web/minigames/hero-towers/enemyTactics'
import { getLevel } from '../src/web/minigames/hero-towers/levels'
import type { Shapes } from '../src/web/minigames/hero-towers/models'

const field = () => new Engine(getLevel(65), 7)
const step = (e: Engine, seconds: number) => {
  for (let i = 0; i < Math.ceil(seconds / STEP); i++) e.step()
}
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < .00001, `${a} != ${b}`)
const cast = (e: Engine, kind: string) => {
  const caster = e.spawnEnemy(kind, 0, 5, 0)
  caster.combat!.cooldown = 0
  return caster
}
const squad = (e: Engine) => Array.from({ length: 10 }, (_, i) => e.spawnEnemy('grunt', 0, 5 + i * .1, 0))

test('officers have distinct models, readable cast heights and a staged debut', () => {
  const models: Shapes = JSON.parse(readFileSync(new URL('../src/web/minigames/hero-towers/sculpts.generated.json', import.meta.url), 'utf8'))
  for (const id of ['windbanner', 'tidepriest', 'stormchief'] as const) {
    assert.equal(ENEMIES[id].model, id)
    const mesh = models[id].root
    assert.ok(mesh.some(p => p.glow))
    assert.ok(mesh.reduce((sum, p) => sum + p.faces.length / 3, 0) < 600)
    const top = Math.max(...mesh.flatMap(p => p.xyz.filter((_, i) => i % 3 === 1)))
    assert.ok(Math.abs(top - ENEMIES[id].height) < .01)
    assert.equal(enemyIntel(id, ENEMY_UNLOCK[id] - 1).length, 0)
    assert.match(enemyIntel(id, ENEMY_UNLOCK[id])[0].detail.zh, /蓄力/)
  }
})

test('each reinforcement casts on its debut and affects a limited number of allies', () => {
  const companies = [
    ['ironvanguard','bastion',2], ['hexhunter','veil',2], ['cloudlancer','march',3],
    ['siegecaller','purge',3], ['duskmarshal','warcry',4],
  ] as const
  for (const [id, kind, count] of companies) {
    const debut = ENEMY_UNLOCK[id]
    assert.deepEqual(enemyIntel(id, debut - 1), [])
    assert.equal(enemyIntel(id, debut)[0].kind, kind)
    const e = new Engine(getLevel(debut), 7)
    const leader = cast(e, id)
    leader.hp *= .45
    const escorts = Array.from({ length: 6 }, () => e.spawnEnemy(kind === 'march' ? 'bat' : 'grunt', 0, 5, 0))
    if (kind === 'purge') for (const ally of escorts) { ally.hp *= .8; ally.slowT = 4 }
    e.step()
    assert.equal(leader.combat?.cast?.kind,kind)
    const duration = leader.combat!.cast!.duration
    step(e, duration + .1)
    assert.ok(e.events.some(ev => ev.t === 'tactic' && ev.stage === 'release' && ev.kind === kind
      && ev.by === leader.id && ev.targets.length === count), id)
  }
})

test('an officer accelerates one rank on its road, never the air, and cannot chain-cast with a duplicate', () => {
  const e = field(), a = cast(e, 'windbanner'), b = cast(e, 'windbanner')
  const infantry = squad(e), air = e.spawnEnemy('crow', 0, 5, 0)
  e.step()
  assert.ok(a.combat?.cast)
  assert.equal(b.combat?.cast, undefined)
  assert.equal(a.dist, 5)
  step(e, 1.1)
  assert.equal([a, b, ...infantry].filter(o => o.hasteMul === 1.3).length, 8)
  assert.equal(air.hasteMul, 1)
  assert.ok(e.events.some(ev => ev.t === 'tactic' && ev.stage === 'release' && ev.targets.length === 8))
  step(e, 3.1)
  assert.equal(a.hasteMul, 1)
})

test('a heavy hit or stun breaks a windup, lighter blows do not, and casting has a cooldown', () => {
  for (const how of ['stun','hit']) {
    const e = field(), chief = cast(e, 'stormchief')
    chief.hp = chief.maxHp * .48
    e.step()
    e.damage(chief, chief.maxHp * .11, 'true', null, 0)
    assert.equal(chief.combat?.cast?.kind, 'warcry')
    if (how === 'hit') e.damage(chief, chief.maxHp * .12, 'true', null, 0)
    else e.stun(chief, .25)
    assert.equal(chief.combat?.cast, undefined)
    assert.ok(e.events.some(ev => ev.t === 'tactic' && ev.stage === 'interrupt'))
    step(e, 1.2)
    assert.equal(chief.combat!.frenzyT, 0)
    assert.ok(chief.combat!.cooldown > 0)
  }
})

test('redline warcry and focus are conditional, bounded and temporary', () => {
  const e = field(), chief = cast(e, 'stormchief'), infantry = squad(e)
  step(e, .5)
  assert.ok(!chief.combat!.cast)
  chief.hp = chief.maxHp * .46
  step(e, 1.5)
  assert.ok(chief.combat!.frenzyT > 0)
  assert.equal(infantry.filter(u => u.combat?.frenzyT).length, 5)
  const bow = cast(e, 'crossbow')
  bow.hp--
  step(e, 1.4)
  assert.ok(bow.combat!.focusT > 0)
  e.stun(bow, .25)
  assert.equal(bow.combat!.focusT, 0)
  step(e, 3)
  assert.equal(chief.combat!.frenzyT, 0)
})

test('a tide priest prioritises the wounded and removes only cleansable debuffs from up to four allies', () => {
  const e = field(), priest = cast(e, 'tidepriest'), infantry = squad(e)
  e.step()
  assert.ok(!priest.combat!.cast)
  infantry.forEach((u, i) => {
    u.hp *= 1 - .06 * i
    u.burnT = u.poisonT = u.slowT = u.rootT = u.markT = 4
    u.slowF = .7
    u.mark = .12
  })
  step(e, 1.8)
  for (const [i,u] of infantry.entries()) {
    assert.equal(u.rootT > 0, i < 6)
    assert.equal(u.burnT > 0, i < 6)
    assert.equal(u.poisonT > 0, i < 6)
    assert.equal(u.slowF, i < 6 ? .7 : 1)
    assert.ok(u.markT > 0)
  }
})

test('physical barrier and spell veil have different counters and wear off', () => {
  const e = field(), tank = cast(e, 'golem'), guard = e.spawnEnemy('grunt', 0, 5, 0)
  tank.hp *= .6
  step(e, 1.5)
  close(guard.combat!.barrier, guard.maxHp * .14)
  close(e.damage(guard, 10, 'magic', null, 0), 10)
  close(e.damage(guard, 10, 'physical', null, 0), 0)
  close(e.damage(guard, guard.maxHp * .14, 'physical', null, 0), 10)
  step(e, 4.2)
  assert.equal(tank.combat!.barrier, 0)
  const other = field()
  cast(other, 'summoner')
  const ally = other.spawnEnemy('grunt', 0, 5, 0)
  step(other, 1.5)
  close(other.damage(ally, 10, 'magic', null, 0), 7)
  close(other.damage(ally, 10, 'physical', null, 0), 10)
  step(other, 4)
  close(other.damage(ally, 10, 'magic', null, 0), 10)
})

test('lightning resistance stacks multiplicatively with MR, and only poison ticks lose true damage', () => {
  const e = field(), chief = e.spawnEnemy('stormchief', 0, 4)
  close(e.damage(chief, 100, 'magic', null, 0), 95)
  close(e.damage(chief, 100, 'magic', null, 0, false, false, 'shock'), 95 * .35)
  const priest = e.spawnEnemy('tidepriest', 0, 4)
  close(e.damage(priest, 50, 'true', null, 0), 50)
  priest.poisonT = 2
  priest.poisonDps = 30
  const hp = priest.hp
  step(e, .5)
  close(hp - priest.hp, 15 * .45)
  assert.deepEqual(e.events.flatMap(ev => ev.t === 'tactic' && ev.stage === 'resist' ? [ev.kind] : []), ['shock', 'poison'])
})

test('reinforcement files reward kills without multiplying money or experience by headcount', () => {
  const rewards = (light: boolean) => {
    const e = field(), xp = e.hero.xp
    for (let i = 0; i < 10; i++) {
      const u = e.spawnEnemy('pikeling', 0, 4, 0, light)
      e.damage(u, u.hp, 'true', null, 0)
    }
    assert.equal(e.stats.kills, 10)
    return { earned: e.stats.earned, xp: e.hero.xp - xp }
  }
  const line = rewards(false), light = rewards(true)
  assert.equal(light.earned, Math.floor(line.earned / 10))
  close(light.xp, line.xp * .1)
})
