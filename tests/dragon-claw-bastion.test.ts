import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, HAND_REPAIR_DELAY } from '../src/web/minigames/dragon-claw/engine'
import { Commander } from '../src/web/minigames/dragon-claw/commander'
import { buildById } from '../src/web/minigames/dragon-claw/content'
import { freeBattle } from '../src/web/minigames/dragon-claw/levels'

const red = { general:'red-fort', wit:.6, seed:8535 }

function setup(map: string, camps: number) {
  const spec = freeBattle({ side:0, band:'medium', map, mirror:false, twist:'none' }, 8535)
  const b = new Battle(spec.config, spec.seed)
  for (const own of b.sides) { own.gold = 2000; own.points = 0 }
  assert.equal(b.upgrade(b.sides[0].core), null)
  for (let i = 0; i < camps; i++) assert.equal(b.build(1, i, 'wardens'), null)
  b.sides[1].gold = 0
  return b
}

test('shared gate guards split until a column is visible inside, save its actual turn and restore old roads', () => {
  for (const road of [0, 1]) {
    const b = setup('double', 3)
    const ai = new Commander(b, 1, red)
    assert.equal(b.build(0, 0, 'rams'), null)
    const camp = b.slots[0][0].struct!
    camp.lane = 1 - road
    const x = b.field.lanes[0].way[0][0]
    const ram = b.spawn('ram', 0, x - 2, 23, camp.lane)
    b.time = 2
    ai.update()
    assert.ok(!ai.state().screen)
    b.spawn('ram', 0, x - 3, 23, camp.lane)
    b.time = 6
    ai.update()
    const watch = ai.state().screen!
    assert.ok(watch.rams)
    assert.equal(ai.reports.at(-1)?.gate, 'outer')
    const camps = b.slots[1].slice(0, 3).map(s => s.struct!)
    const previous = camps.map(s => s.lane)
    b.time = watch.ready + 1
    ai.update()
    assert.deepEqual(camps.map(s => s.lane), [0, 1, 0])
    b.time += 4
    ai.update()
    assert.equal(ai.state().screen?.inner, undefined)
    b.x[ram] = x + 6
    b.y[ram] = b.field.lanes[road].way[1][1]
    b.time += 4
    ai.update()
    assert.equal(ai.state().screen?.inner, road)
    assert.equal(ai.reports.at(-1)?.gate, 'inner')
    assert.equal(ai.reports.at(-1)?.lane, road)
    assert.ok(camps.every(s => s.lane === road))
    assert.equal(camp.lane, 1 - road)
    const loaded = Battle.resume(b.checkpoint())
    const officer = new Commander(loaded, 1, red)
    officer.restore(ai.state())
    assert.deepEqual(officer.state(), ai.state())
    for (const [battle, general] of [[b, ai], [loaded, officer]] as const) {
      battle.time = watch.until + 1
      general.update()
      assert.equal(general.state().screen, null)
      assert.deepEqual(battle.slots[1].slice(0, 3).map(s => s.struct!.lane), previous)
    }
    assert.deepEqual(officer.state(), ai.state())
    assert.deepEqual(loaded.checkpoint(), b.checkpoint())
  }
})

test('inner city field repairs require a real convoy and funds, with only one emergency repair per gate', () => {
  const b = setup('double', 3)
  const ai = new Commander(b, 1, red)
  assert.equal(b.build(0, 0, 'rams'), null)
  const gate = b.structs.find(s => s.kind === 'gate')!
  gate.hp = gate.max / 2
  const price = b.repairPrice(gate), damage = gate.hp
  b.sides[1].gold = price * 2
  b.time = 2
  ai.update()
  assert.equal(gate.hp, damage)
  b.sides[1].gold = 0
  for (let i = 0; i < 2; i++) b.spawn('ram', 0, 39, 23, 1)
  b.time = 6
  ai.update()
  assert.ok(ai.state().screen?.rams)
  assert.equal(gate.hp, damage)
  b.sides[1].gold = price * 2
  b.time = 10
  ai.update()
  assert.equal(b.sides[1].gold, price)
  assert.ok(gate.hp > damage)
  gate.hp = damage
  b.time += HAND_REPAIR_DELAY + 2
  b.sides[1].gold = price * 2
  ai.update()
  assert.equal(gate.hp, damage)
})

test('after an intercepted cavalry attack a stable meadow defence can save and pay for the core', () => {
  const b = setup('meadow', 3)
  const ai = new Commander(b, 1, red)
  for (let i = 0; i < 2; i++) assert.equal(b.build(0, i, 'wolves'), null)
  for (let i = 0; i < 8; i++) b.spawn('wolf', 0, 38, 23, 0)
  b.time = 4
  ai.update()
  const screen = ai.state().screen!
  b.time = screen.ready + 1
  ai.update()
  b.time = screen.until + 1
  const own = b.sides[1], price = b.upgradePrice(own.core)!
  own.gold = price - 1
  ai.update()
  assert.ok(ai.state().recoveryUntil! > b.time)
  assert.equal(own.core.level, 1)
  assert.equal(own.gold, price - 1)
  const loaded = Battle.resume(b.checkpoint())
  const officer = new Commander(loaded, 1, red)
  officer.restore(ai.state())
  for (const [battle, general] of [[b, ai], [loaded, officer]] as const) {
    battle.time += 4
    battle.sides[1].gold++
    general.update()
    assert.equal(battle.sides[1].core.level, 2)
    assert.equal(battle.sides[1].gold, 0)
  }
  const old = ai.state()
  delete old.recoveryUntil
  officer.restore(old)
  assert.equal(officer.state().recoveryUntil, undefined)
})

test('only a countercharge beyond midfield lets raiders fund a core upgrade on three camps', () => {
  for (const [general, front, expected] of [
    ['red-rush', 32, 2], ['red-feint', 32, 2], ['red-rush', 43, 1], ['red-fort', 32, 1],
  ] as const) {
    const b = setup('bridges', 3)
    const ai = new Commander(b, 1, { ...red, general })
    assert.equal(b.build(0, 0, 'rams'), null)
    assert.equal(b.build(0, 1, 'wolves'), null)
    const convoy = ['ram', 'ram', 'wolf', 'wolf', 'wolf'].map(unit => b.spawn(unit, 0, 38, 34, 1))
    b.time = 4
    ai.update()
    const screen = ai.state().screen!
    assert.ok(screen.escort)
    b.time = screen.ready + 1
    ai.update()
    // The countercharge drove the convoy back. A column still at the bridge
    // would keep the garrison on duty instead of switching to recovery.
    for (const i of convoy) b.x[i] = 10
    for (let i = 0; i < 50; i++) b.spawn('warden', 1, front, 34, 1)
    b.front = front
    b.time = screen.until + 1
    const own = b.sides[1]
    own.gold = b.upgradePrice(own.core)!
    ai.update()
    assert.ok(ai.state().foughtConvoy)
    assert.equal(own.core.level, expected)
    if (expected === 2) assert.equal(own.gold, 0)
  }
})

test('a repelled escort can fund one crypt from a spare short-range tower without losing a camp', () => {
  const b = setup('meadow', 4)
  const ai = new Commander(b, 1, red)
  assert.equal(b.build(0, 0, 'rams'), null)
  assert.equal(b.build(0, 1, 'wolves'), null)
  for (const unit of ['ram', 'ram', 'wolf', 'wolf', 'wolf']) b.spawn(unit, 0, 38, 23, 0)
  b.time = 4
  ai.update()
  const screen = ai.state().screen!
  assert.ok(screen.escort)
  b.time = screen.ready + 1
  ai.update()
  b.time = screen.until + 1
  ai.update()
  assert.ok(ai.state().foughtConvoy)
  const own = b.sides[1]
  own.gold = 2000
  assert.equal(b.upgrade(own.core), null)
  for (const site of b.slots[1].slice(4)) {
    assert.equal(b.build(1, site.index, ['drakes','meteors','flames','flames'][site.index - 4] ?? 'gunners'), null)
  }
  const tower = b.slots[1][6].struct!, camps = b.camps(1)
  const balance = b.buildPrice(1, buildById.get('bones')!) - b.refund(tower)
  for (let i = 0; i < 80; i++) b.spawn('warden', 1, 32, 23, 0)
  b.front = 32
  b.time = 310
  own.gold = balance - 1
  const officer = new Commander(b, 1, red)
  officer.restore(ai.state())
  officer.update()
  assert.ok(tower.alive)
  assert.equal(own.gold, balance - 1)
  own.gold++
  b.time += 5
  officer.update()
  assert.equal(own.gold, 0)
  assert.equal(b.camps(1), camps)
  assert.equal(b.slots[1][6].struct!.def!.id, 'bones')
  assert.equal(b.slots[1][7].struct!.def!.id, 'flames')
  assert.equal(officer.reports.at(-1)?.phase, 'refit')
})
