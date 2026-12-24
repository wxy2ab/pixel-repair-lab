import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Battle, BREACH, CONVOY, MOBILIZE, OPEN_MUSTER, SIEGE, STEP } from '../src/web/minigames/dragon-claw/engine'
import { Commander } from '../src/web/minigames/dragon-claw/commander'
import { freeBattle } from '../src/web/minigames/dragon-claw/levels'

function fixture(map = 'bridges') {
  const spec = freeBattle({ side: 0, band: 'medium', map, mirror: false, twist: 'none' }, 8138)
  const b = new Battle(spec.config, spec.seed)
  for (const own of b.sides) {
    own.gold = 2500
    assert.equal(b.upgrade(own.core), null)
  }
  return b
}

test('oldest standing yard leads the convoy regardless of slot or save order', () => {
  const b = fixture()
  for (const i of [3, 0, 2]) assert.equal(b.build(0, i, 'rams'), null)
  const first = b.slots[0][3].struct!, extra = b.slots[0][0].struct!
  assert.equal(b.trainingRate(extra), b.trainingRate(first) / 4)
  for (let i = 0; i < 45; i++) b.step()
  assert.equal(b.sides[0].stats.made, 1)
  b.time = CONVOY.expand
  assert.equal(b.convoyRate(extra), .25)
  const resumed = Battle.resume(b.checkpoint())
  resumed.time = 105
  const next = resumed.slots[0][0].struct!
  assert.equal(resumed.convoyRate(next), .625)
  assert.equal(resumed.demolish(resumed.slots[0][3].struct!), null)
  assert.equal(resumed.convoyRate(next), 1)
  assert.equal(resumed.convoyRate(resumed.slots[0][2].struct!), .625)
  resumed.time = CONVOY.full
  assert.equal(resumed.convoyRate(resumed.slots[0][2].struct!), 1)
})

test('the ram screen requires two visible yards and contact on the same road', () => {
  const b = fixture()
  const ai = new Commander(b, 1, { general: 'red-fort', wit: .75, seed: 99 })
  assert.equal(b.build(0, 1, 'rams'), null)
  const [a, d] = b.field.lanes.map(l => l.way[0][1])
  b.spawn('ram', 0, 36, a, 0)
  const i = b.spawn('ram', 0, 35, a, 0)
  b.time = 2
  ai.update()
  assert.ok(!ai.state().screen)
  assert.equal(b.build(0, 0, 'rams'), null)
  b.y[i] = d
  b.time = 6
  ai.update()
  assert.ok(!ai.state().screen)
  b.y[i] = a
  b.time = 10
  ai.update()
  assert.equal(ai.reports.at(-1)?.phase, 'watch')
  const watch = ai.state().screen!
  assert.ok(watch.rams && !watch.active && watch.ready > b.time)
  const loaded = Battle.resume(b.checkpoint())
  const officer = new Commander(loaded, 1, { general: 'red-fort', wit: .75 })
  officer.restore(ai.state())
  for (const [battle, general] of [[b, ai], [loaded, officer]] as const) {
    battle.time = watch.ready + .1
    general.update()
    assert.equal(general.reports.at(-1)?.phase, 'counter')
    assert.equal(general.state().screen!.lane, 0)
    assert.ok(general.state().screen!.previous.length > 0)
    const previous = general.state().screen!.previous
    battle.time = watch.until + 1
    general.update()
    assert.equal(general.state().screen, null)
    for (const [id, lane] of previous) assert.equal(battle.structById(id)?.lane, lane)
  }
  assert.deepEqual(officer.state(), ai.state())
})

test('the mixed screen follows visible escorts, pays for reserves and can be drawn off before commitment', () => {
  const b = fixture()
  const options = { general: 'red-fort', wit: .6, seed: 99 }
  const ai = new Commander(b, 1, options)
  for (const [i, id] of ['rams', 'wolves'].entries()) assert.equal(b.build(0, i, id), null)
  assert.equal(b.build(1, 0, 'wardens'), null)
  const [a, d] = b.field.lanes.map(l => l.way[0][1])
  for (let i = 0; i < 2; i++) {
    b.spawn('ram', 0, 36, d, 1)
    b.spawn('wolf', 0, 38, d, 1)
  }
  const rider = b.spawn('wolf', 0, 39, a, 0)
  b.time = 10
  ai.update()
  assert.ok(!ai.state().screen)
  const gold = b.sides[1].gold, points = b.sides[1].points
  b.y[rider] = d
  b.time = 14
  ai.update()
  const watch = ai.state().screen!
  assert.ok(watch.escort && !watch.active && !watch.rams && watch.ready > b.time)
  assert.equal(watch.lane, 1)
  assert.equal(b.sides[1].gold, gold)
  assert.equal(b.sides[1].points, points)
  const saved = b.checkpoint()
  const resumed = Battle.resume(saved)
  const officer = new Commander(resumed, 1, options)
  officer.restore(ai.state())
  const decoy = Battle.resume(saved)
  const guard = new Commander(decoy, 1, options)
  guard.restore(ai.state())
  decoy.y[rider] = a
  decoy.time += 5
  guard.update()
  assert.equal(guard.state().screen, null)
  assert.equal(guard.reports.at(-1)?.phase, 'release')
  assert.equal(decoy.sides[1].points, points)
  for (const [battle, general] of [[b, ai], [resumed, officer]] as const) {
    battle.time = watch.ready + 1
    general.update()
    assert.ok(general.state().screen?.active)
    assert.equal(battle.slots[1][0].struct!.lane, 1)
    assert.equal(battle.sides[1].points, points - 3)
    assert.ok(battle.sides[1].aidReady.giants > battle.time)
    assert.ok(battle.sides[1].built.has('bombers'))
    battle.time += 4
    general.update()
    assert.ok(!general.state().screen?.relief)
    const reserve = battle.sides[1].points
    battle.front = 50
    battle.time += 4
    general.update()
    assert.ok(general.state().screen?.relief)
    assert.ok(battle.sides[0].jamUntil > battle.time)
    assert.equal(battle.sides[1].points, reserve - 3)
  }
  assert.deepEqual(officer.state(), ai.state())
  assert.deepEqual(resumed.checkpoint(), b.checkpoint())
})

test('an empty pair of siege yards cannot hide a massed cavalry column', () => {
  const b = fixture()
  const ai = new Commander(b, 1, { general: 'red-rush', wit: .75, seed: 99 })
  for (const [i, id] of ['wolves', 'wolves', 'rams', 'rams'].entries()) assert.equal(b.build(0, i, id), null)
  const y = b.field.lanes[0].way[0][1]
  for (let i = 0; i < 8; i++) b.spawn('wolf', 0, 35 + i, y, 0)
  b.time = 3
  ai.update()
  assert.equal(ai.reports.at(-1)?.phase, 'watch')
  assert.match(ai.reports.at(-1)!.text.zh, /狼骑/)
  assert.ok(!ai.state().screen?.rams)
})

test('mobilization needs two real armies and functioning recruitment, lasts one wave and survives reload', () => {
  const b = fixture()
  for (const side of [0, 1] as const) {
    for (let i = 0; i < 3; i++) assert.equal(b.build(side, i, side ? 'wardens' : 'talons'), null)
    for (let i = 0; i < (side ? 179 : 361); i++) b.spawn(side ? 'warden' : 'talon', side, side ? 65 : 15, 10 + i % 26)
  }
  b.time = MOBILIZE.after
  b.step()
  assert.equal(b.mobilizedUntil, 0)
  b.spawn('warden', 1, 65, 21)
  const count = b.sides.map(s => s.count)
  const camp = b.slots[0][1].struct!, jammed = b.slots[1][1].struct!
  const pace = b.trainingRate(camp), start = camp.clock, stopped = jammed.clock
  b.sides[1].jamUntil = b.time + 5
  b.step()
  assert.ok(b.mobilizing)
  assert.deepEqual(b.sides.map(s => s.count), count)
  assert.ok(Math.abs(camp.clock - start - STEP * pace * MOBILIZE.rate) < 1e-6)
  assert.equal(jammed.clock, stopped)
  const saved = b.checkpoint()
  const r = Battle.resume(saved)
  assert.ok(r.mobilizing)
  assert.equal(r.mobilizedUntil, b.mobilizedUntil)
  r.time = r.mobilizedUntil
  r.step()
  assert.equal(r.mobilizing, false)
  assert.equal(r.mobilizedUntil, b.mobilizedUntil)
  assert.equal(r.trainingRate(r.slots[0][1].struct!), pace)
  Reflect.deleteProperty(saved.state, 'mobilizedUntil')
  assert.equal(Battle.resume(saved).mobilizedUntil, 0)
})

test('only a late open-road stalemate can muster two smaller armies', () => {
  for (const map of ['meadow', 'double', 'bridges']) {
    const b = fixture(map)
    for (const side of [0, 1] as const) {
      for (let i = 0; i < 3; i++) assert.equal(b.build(side, i, side ? 'wardens' : 'talons'), null)
      for (let i = 0; i < (side ? 149 : 251); i++) b.spawn(side ? 'warden' : 'talon', side, side ? 65 : 15, 10 + i % 26)
    }
    b.time = OPEN_MUSTER.after - 1
    b.step()
    assert.ok(!b.mobilizing)
    b.time = OPEN_MUSTER.after
    b.step()
    assert.ok(!b.mobilizing)
    const baseRates = b.slots.map(slots => b.trainingRate(slots[0].struct!))
    b.spawn('warden', 1, 65, 21)
    b.step()
    assert.equal(b.mobilizing, map === 'meadow')
    if (b.mobilizing) {
      const r = Battle.resume(b.checkpoint())
      assert.equal(r.musterRate, OPEN_MUSTER.rate)
      for (const side of [0, 1] as const) {
        const camp = r.slots[side][0].struct!
        assert.equal(r.trainingRate(camp), baseRates[side] * OPEN_MUSTER.rate)
      }
    }
  }
  const early = fixture('meadow')
  early.time = OPEN_MUSTER.after
  early.mobilizedUntil = early.time + MOBILIZE.duration - 1
  assert.ok(early.mobilizing)
  assert.equal(early.musterRate, MOBILIZE.rate)
})

test('heavy fire requires live assault scouts and a single approach, never a free core hit', () => {
  for (const map of ['meadow', 'double', 'bridges']) for (const side of [0, 1] as const) {
    const enemy = side ? 0 : 1
    const b = fixture(map)
    b.time = BREACH.after - SIEGE.prepare - 1
    for (const slot of [0, 1]) assert.equal(b.build(side, slot, side ? 'wardens' : 'talons'), null)
    assert.equal(b.build(side, 2, side ? 'meteors' : 'storms'), null)
    assert.equal(b.build(enemy, 0, side ? 'talons' : 'wardens'), null)
    const target = b.slots[enemy][0].struct!, gun = b.slots[side][2].struct!
    const weapon = gun.def!.weapon!
    assert.equal(b.besiege(side, 0, 0), null)
    b.time += SIEGE.prepare
    const spotter = b.spawn(side ? 'magma' : 'colossus', side, 42, b.field.lanes[0].way[0][1], 0)
    for (let n = 0; n < 6; n++) b.step()
    assert.equal(b.assault(side)?.target, target.id)
    const before = gun.clock
    b.step()
    assert.ok(Math.abs(gun.clock - before - STEP * (map === 'meadow' ? BREACH.rate : 1)) < 1e-6)
    b.time = BREACH.after
    const rate = map === 'bridges' ? 1 : 2
    const at = gun.clock
    b.step()
    assert.ok(Math.abs(gun.clock - at - STEP * rate) < 1e-6)
    gun.clock = weapon.cooldown
    b.step()
    const shot = b.strikes.find(s => s.from === gun.id)!
    assert.equal(shot.target, target)
    assert.equal(shot.raze, weapon.raze! * (rate === 2 ? 1.75 : 1))
    b.hp[spotter] = 0
    for (let n = 0; n < 12; n++) b.step()
    assert.equal(b.assault(side)?.spotted, false)
    const after = gun.clock
    b.step()
    assert.ok(Math.abs(gun.clock - after - STEP) < 1e-6)
  }
})
