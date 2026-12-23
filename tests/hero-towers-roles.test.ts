import assert from 'node:assert/strict'
import test from 'node:test'
import { Engine, STEP } from '../src/web/minigames/hero-towers/engine'
import { towerSpecs } from '../src/web/minigames/hero-towers/legacyTowers'
import { getLevel } from '../src/web/minigames/hero-towers/levels'
import { TOWERS, TOWER_ORDER, computeTowerStats } from '../src/web/minigames/hero-towers/towers'
import type { TowerKind } from '../src/web/minigames/hero-towers/types'

function range(kind: TowerKind, spec?: string, classic = false) {
  const e = new Engine(getLevel(40, 'normal', false, !classic), 17)
  e.gold = 50000
  const pad = e.level.map.pads.findIndex((_, i) => e.build(i, kind))
  const tower = e.towers[pad]!
  assert.ok(tower)
  for (let i = 1; i < 4; i++) assert.ok(e.upgrade(tower.id))
  if (spec) {
    assert.ok(e.chooseSpec(tower.id, spec))
    for (const sk of TOWERS[kind].specs.find(s => s.id === spec)!.skills) {
      for (let i = 1; i <= 3; i++) assert.ok(e.upgradeSkill(tower.id, sk.id))
    }
  }
  const pack = Array.from({length: 20}, (_, i) => {
    const enemy = e.spawnEnemy('grunt', 0, 10, 0)
    enemy.x = tower.x + 1 + i / 100
    enemy.z = tower.z
    enemy.hp = enemy.maxHp = 10000
    return enemy
  })
  const hurt = () => pack.filter(v => v.hp < v.maxHp)
  const cast = (id: string) => {
    const skill = tower.stats.actives.find(a => a.kind === id)
    assert.ok(skill && e['castActive'](tower, skill))
    for (const action of e['delayed']) action.run()
  }
  return { e, tower, pack, hurt, cast }
}

test('all four levels and every trained specialization keep their attack patterns', () => {
  let paths = 0
  for (const kind of TOWER_ORDER) {
    const d = TOWERS[kind]
    for (const spec of [null, ...d.specs]) {
      if (spec) paths++
      for (const level of spec ? [4] : [1,2,3,4]) {
        const stats = computeTowerStats(kind, level, spec?.id, Object.fromEntries((spec?.skills ?? []).map(s => [s.id,3])))
        assert.equal(stats.splash > 0, ['cannon','fire','bomb','ratnest','balloon'].includes(kind), kind)
        if (d.area === 'single') {
          assert.equal(stats.bomblets ?? stats.auraDps ?? stats.explodeOnKill ?? stats.zoneOnHit, undefined, kind)
          for (const active of stats.actives) {
            if (active.kind === 'zone' || active.kind === 'rain') {
              assert.equal(kind, 'archer')
              assert.ok(active.limit && active.limit <= 5 && active.r < 2)
            }
            assert.ok(active.kind !== 'line' && active.kind !== 'nova', kind)
          }
        }
        if (kind === 'binding') for (const a of stats.actives) {
          if (a.kind === 'zone') assert.equal(a.dps, 0)
          if (a.kind === 'nova') assert.equal(a.dmg, 0)
        }
        if (kind === 'archer' || kind === 'mage') {
          assert.equal(stats.chains, 0)
          assert.ok(stats.targetsCount <= (kind === 'mage' ? 2 : 4))
          if (stats.targetsCount > 1) assert.ok(stats.secondaryMul! <= .5)
        }
      }
    }
  }
  assert.equal(paths, 55)
})

test('arrows and mage bolts damage only distinct locks even in an overlapping crowd', () => {
  for (const kind of ['archer','mage'] as const) for (const spec of TOWERS[kind].specs) {
    const {e,tower,pack,hurt} = range(kind,spec.id)
    e['fire'](tower,pack[0])
    const n = kind === 'mage' ? 2 : spec.id === 'ranger' ? 4 : 1
    assert.equal(new Set(e.projectiles.map(p => p.target)).size,n)
    for (const p of e.projectiles) e['homingHit'](p,e.enemy(p.target)!)
    assert.equal(hurt().length, n)
    assert.equal(e.zones.length, 0)
  }
})

test('arrow rain, cloud, shadow orb and storm rider respect their limits and falloff', () => {
  const rain = range('archer','ranger')
  rain.cast('rain')
  assert.equal(rain.hurt().length, 5)
  const poison = range('archer','venom')
  poison.cast('zone')
  for (let i = 0; i < 61; i++) poison.e['updateZones'](STEP)
  assert.equal(poison.hurt().length, 4)
  assert.equal(poison.e.zones.length, 0)
  const orb = range('mage','shadow')
  orb.cast('chainOrb')
  assert.deepEqual(orb.hurt().map(v => v.maxHp - v.hp), [170, 85, 42.5])
  const {e,tower,pack,hurt} = range('elemental')
  tower.element = 2
  e['fire'](tower,pack[0])
  e['homingHit'](e.projectiles[0],pack[0])
  assert.equal(hurt().length,2)
  assert.ok(Math.abs(10000 - hurt()[1].hp - e.projectiles[0].dmg * .45) < .0001)
})

test('silos prioritize air and have five global locks, old saves keep their barrage', () => {
  for (const classic of [false,true]) {
    const {e,tower,hurt,cast} = range('rocket','doomsday',classic)
    const bat = e.spawnEnemy('bat',0,6,0)
    bat.x = tower.x + 2
    bat.z = tower.z
    if (!classic) assert.equal(e['first'](tower)?.id,bat.id)
    cast('barrage')
    assert.equal(hurt().length,classic ? 20 : 4)
    assert.ok(bat.dead)
    assert.equal(tower.stats.splash, classic ? 1.6 : 0)
  }
})

test('displacement has a finite total even when many towers relay the same enemy', () => {
  const {e,pack} = range('binding')
  const target = pack[0]
  target.dist = 30
  for (let i = 0; i < 20; i++) e['pushBack'](target,6)
  assert.ok(target.dist >= 18 && target.dist < 18.001)
})

test('a resumed battle shows the same skill rules that its command replay uses', () => {
  for (const classic of [false, true]) {
    const old = towerSpecs(TOWERS.rocket, classic).find(s => s.id === 'doomsday')!
    const salvo = old.skills.find(skill => skill.id === 'salvo')!
    assert.equal(salvo.desc(3).zh.includes('全屏'), classic)
    assert.equal(salvo.desc(3).en.includes('5-target'), !classic)
    const arrow = towerSpecs(TOWERS.archer, classic).find(s => s.id === 'ranger')!
    const rain = arrow.skills.find(skill => skill.id === 'arrowstorm')!
    const stats = computeTowerStats('archer', 4, 'ranger', { arrowstorm: 3 }, classic)
    const effect = stats.actives.find(a => a.kind === 'rain')!
    assert.equal(effect.limit, classic ? undefined : 5)
    assert.equal(rain.desc(3).zh.includes('最多命中 5 人'), !classic)
  }
})

test('a balloon bomb can hit its chosen flyer but splash and chain only on the ground', () => {
  for (const spec of ['fleet','storm','bombers']) {
    const {e, tower, pack, hurt} = range('balloon',spec)
    const [first, second] = [0,1].map(() => {
      const enemy = e.spawnEnemy('bat',0,9)
      enemy.hp = enemy.maxHp = 1000
      enemy.x = pack[0].x
      enemy.z = pack[0].z
      return enemy
    })
    e['crewBalloons'](tower,tower.stats,10)
    const balloon = e.balloons.find(b => b.tower === tower.id)!
    assert.ok(balloon)
    e['dropBomb'](tower,tower.stats,balloon,first,first.id)
    e['explode'](e.projectiles[0],first.x,first.z,tower.stats.splash,100,'balloon')
    assert.ok(hurt().length > 0)
    assert.ok(first.hp < first.maxHp)
    assert.equal(second.hp,second.maxHp)
  }
})
