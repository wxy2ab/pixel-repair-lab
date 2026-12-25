import assert from 'node:assert/strict'
import test from 'node:test'
import { CheckpointEngine, restoreCheckpoint, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { Bot } from '../src/web/minigames/hero-towers/bot'
import { Engine, STEP } from '../src/web/minigames/hero-towers/engine'
import { heroXpFor } from '../src/web/minigames/hero-towers/hero'
import { getLevel } from '../src/web/minigames/hero-towers/levels'

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`)
/** Before the troops wore chevrons and the heroes had skills of their own. */
const plain = (n: number) => getLevel(n, 'normal', false, true, true, true, true, true, true, false)

function battery(kind: 'cannon' | 'mage' | 'archer' = 'cannon') {
  const e = new Engine(plain(40), 17)
  e.gold = 10000
  assert.ok(e.level.map.pads.some((_, i) => e.build(i, kind)))
  const tower = e.towers.find(t => t?.kind === kind)!
  function place(id: string, offset: number, dist = 10) {
    const enemy = e.spawnEnemy(id, 0, dist, 0)
    enemy.x = tower.x + offset
    enemy.z = tower.z
    enemy.maxHp = enemy.hp = 5000
    return enemy
  }
  return { e, tower, place }
}

test('a guard pays for nearby splash once, after armor, and breaks without blocking direct hits', () => {
  const { e, tower, place } = battery()
  const victim = place('knight', 0), guard = place('absorbguard', 1), other = place('absorbguard', 2)
  const start = guard.reserve
  near(e.damage(victim, 100, 'physical', tower, 0), 18) // first hit spends the knight's own guard
  near(guard.reserve, start)
  const direct = e.damage(victim, 100, 'physical', tower, 0)
  near(direct, 40)
  near(e.damage(victim, 100, 'physical', tower, 0, false, true), direct * .45)
  near(guard.reserve, start - direct * .55)
  near(other.reserve, start)
  other.stunT = 1
  guard.reserve = 7
  near(e.damage(victim, 100, 'true', tower, 0, false, true), 93)
  near(guard.reserve, 0)
  assert.ok(e.events.some(v => v.t === 'intercept' && v.mode === 'break'))
  near(e.damage(victim, 100, 'true', tower, 0, false, true), 100)
  other.stunT = 0
  near(e.damage(victim, 100, 'true', null, 0, true, true), 100)
  near(other.reserve, start)
  e.damage(other, other.hp, 'true', null, 0)
  near(e.damage(victim, 100, 'true', tower, 0, false, true), 100)
})

test('one ward contracts a cannon blast, the impact keeps launch rank, and stun restores range', () => {
  const { e, tower, place } = battery()
  const primary = place('grunt', 0), edge = place('grunt', 1.6)
  const ward = place('wardweaver', 1), twin = place('wardweaver', .5)
  const guard = place('absorbguard', -1)
  e['fire'](tower, primary)
  const shot = e.projectiles[0]
  assert.equal(shot.towerLevel, 1)
  assert.ok(e.upgrade(tower.id))
  e['explode'](shot, primary.x, primary.z, 2, 100, 'cannon')
  near(primary.maxHp - primary.hp, 100)
  near(edge.maxHp - edge.hp, 0)
  assert.ok(guard.reserve > 0)
  const impact = e.events.find(v => v.t === 'impact')
  assert.ok(impact && impact.towerLevel === 1)
  near(impact.r, 1.36)
  ward.stunT = twin.stunT = guard.stunT = 1
  e['fire'](tower, primary)
  assert.equal(e.projectiles[1].towerLevel, 2)
  e['explode'](e.projectiles[1], primary.x, primary.z, 2, 100, 'cannon')
  near(edge.maxHp - edge.hp, 72)
})

test('specialists pick the corresponding escort but finish a runner at the gate', () => {
  for (const kind of ['mage', 'archer'] as const) {
    const { e, tower, place } = battery(kind)
    const first = place('grunt', 0, 11)
    const mageTarget = place('absorbguard', 1)
    const archerTarget = place('wardweaver', 1.1)
    assert.equal(e['first'](tower)?.id, (kind === 'mage' ? mageTarget : archerTarget).id)
    first.dist = e.paths[0].length - .5
    assert.equal(e['first'](tower)?.id, first.id)
  }
})

test('the three recruits burn, repel or siphon, and each earned level emits one event', () => {
  for (const id of ['flameblade', 'dragonlord', 'shadowlord'] as const) {
    const e = new Engine(plain(40), 17, { hero: { id, xp: heroXpFor(4) } })
    const u = e.hero.unit
    const victim = e.spawnEnemy('golem', 0, 10)
    victim.x = u.x + 2
    victim.z = u.z
    u.hp = u.maxHp * .5
    if (id === 'flameblade') {
      assert.ok(e.castSkill('emberCut', victim.x, victim.z))
      assert.ok(victim.burnT > 0)
    } else if (id === 'dragonlord') {
      assert.ok(e.castSkill('wingRush', victim.x, victim.z))
      near(victim.dist, 8.3)
    } else {
      assert.ok(e.castSkill('soulLink'))
      near(u.hp / u.maxHp, .52)
    }
    assert.ok(victim.hp < victim.maxHp)
    e['gainXp'](heroXpFor(6) - heroXpFor(4))
    assert.deepEqual(e.events.filter(event => event.t === 'heroLevel').map(v => v.level), [5, 6])
  }
})

test('previous and current rosters replay their own wave sequences', () => {
  for (const counters of [false, true]) {
    const level = getLevel(33, 'normal', false, counters, false)
    const e = new CheckpointEngine(level, 18, { hero: { id: counters ? 'shadowlord' : 'ranger', xp: heroXpFor(5) } })
    const bot = new Bot(e)
    for (let i = 0; i < 9000 && e.wave < 4; i++) { bot.think(STEP); e.step() }
    assert.equal(e.wave, 4)
    const c = saveCheckpoint(e)
    assert.equal(c.rules, counters ? 3 : 2)
    const copy = restoreCheckpoint(getLevel(33, 'normal', false, c.rules === 3, false), c)
    assert.ok(copy)
    assert.deepEqual(copy.enemies.map(v => [v.kind, v.hp, v.reserve]), e.enemies.map(v => [v.kind, v.hp, v.reserve]))
  }
})
