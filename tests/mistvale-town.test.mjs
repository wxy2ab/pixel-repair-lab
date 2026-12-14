import assert from 'node:assert/strict'
import test from 'node:test'
import '../games/mistvale/campaign.js'
import '../games/mistvale/units.js'
import '../games/mistvale/items.js'
import '../games/mistvale/scenarios.js'
import '../games/mistvale/expeditions.js'
import '../games/mistvale/puzzles.js'
import '../games/mistvale/economy.js'
import '../games/mistvale/tactics.js'
import '../games/mistvale/engine.js'

const M = globalThis.MV
const zero = { actions: 0, build: 0, train: 0, craft: 0, trade: 0, project: 0 }
const clone = s => JSON.parse(JSON.stringify(s))
const category = { capital: 'build', upgrade: 'build', buy: 'trade', sell: 'trade' }
const town = (options = {}, index = 0) => fund(M.createExpedition({
  mode: 'city', seed: 74, sides: 2, race: 0, project: 'either', ...options,
}, index))
function fund(s) {
  for (const side of s.gold.keys()) {
    s.gold[side] = 1000
    for (const item in M.ecoStock(s, side)) M.ecoStock(s, side)[item] = 240
  }
  return s
}
function paid(s, op, type, extra = {}) {
  const action = { kind: 'economy', op, type, ...extra }
  const quote = M.economy.quote(s, action)
  assert.ok(quote, JSON.stringify(action))
  const expected = { ...M.townCounts(s) }
  expected.actions++
  expected[category[op] ?? op]++
  const before = { ...M.ecoStock(s), gold: s.gold[s.side] }
  const events = M.act(s, action)
  assert.equal(events?.[0]?.op, op)
  for (const [item, amount] of Object.entries(before)) {
    const value = item === 'gold' ? s.gold[s.side] : M.ecoStock(s)[item]
    const proceeds = item === 'gold' ? quote.gold ?? 0 : 0
    assert.equal(value, amount - (quote.cost[item] ?? 0) + proceeds, op + ' ' + item)
  }
  assert.deepEqual(M.townCounts(s), expected)
  assert.equal(s.eco.used, expected.actions)
  assert.equal(s.eco.built, expected.build > 0)
  assert.ok(M.valid(clone(s)), 'Invalid save after ' + JSON.stringify(action))
}
function denied(s, op, type, extra = {}) {
  const action = { kind: 'economy', op, type, ...extra }
  const before = structuredClone(s)
  assert.equal(M.economy.quote(s, action), null)
  assert.equal(M.act(s, action), null)
  assert.deepEqual(s, before)
}
function end(s) {
  assert.ok(M.act(s, { kind: 'end' }))
  assert.deepEqual(M.townCounts(s), zero)
  assert.equal(s.eco.used, 0)
  assert.equal(s.eco.built, false)
  assert.ok(M.valid(clone(s)))
}
function nextRound(s) {
  end(s)
  end(s)
  assert.equal(s.side, 0)
}

test('default and zero caps allow a fully funded city to develop and complete its project in one turn', () => {
  for (const options of [{}, { townLimits: zero }]) {
    const s = town(options)
    const [hero, ally] = s.units.filter(u => !u.side)
    const id = hero.id
    const forge = { index: M.economy.plotIndex(s, 'forge'), branch: 1 }
    denied(s, 'craft', 'boots')
    denied(s, 'project', 'trade')
    denied(s, 'capital', 'citadel')
    for (const type of Object.keys(M.ecoBuildings)) paid(s, 'build', type)
    denied(s, 'build', 'mill')
    paid(s, 'upgrade', 'forge', forge)
    denied(s, 'upgrade', 'forge', forge) // Tier III needs a developed capital.
    for (const level of [2, 3, 4]) {
      paid(s, 'capital', 'citadel')
      assert.equal(M.capitalLevel(s), level)
    }
    denied(s, 'capital', 'citadel')
    denied(s, 'upgrade', 'forge', { ...forge, branch: 2 })
    paid(s, 'upgrade', 'forge', forge)
    paid(s, 'upgrade', 'forge', forge)
    paid(s, 'upgrade', 'forge', { ...forge, level: 5 })
    denied(s, 'upgrade', 'forge', forge)
    paid(s, 'upgrade', 'academy', { index: M.economy.plotIndex(s, 'academy'), branch: 1 })
    paid(s, 'train', 'vigor', { id })
    denied(s, 'train', 'march', { id })
    paid(s, 'train', 'march', { id: ally.id })
    paid(s, 'train', 'flurry', { id })
    denied(s, 'train', 'temper', { id })
    for (let i = 0; i < 6; i++) paid(s, 'craft', 'boots')
    assert.equal(s.bag.boots, 6)
    const beforeEquip = M.townCounts(s)
    assert.ok(M.act(s, { kind: 'equip', item: 'boots', id }))
    assert.deepEqual(M.townCounts(s), beforeEquip)
    paid(s, 'train', 'temper', { id })
    denied(s, 'train', 'temper', { id })
    for (let i = 0; i < 12; i++) {
      paid(s, 'buy', 'gem', { amount: 5 })
      paid(s, 'sell', 'gem', { amount: 5 })
    }
    paid(s, 'project', 'trade')
    denied(s, 'project', 'beacon')
    paid(s, 'project', 'trade')
    paid(s, 'project', 'trade')
    denied(s, 'project', 'trade')
    assert.equal(M.projectLevel(s), 3)
    assert.equal(s.round, 1)
    assert.deepEqual(M.townCounts(s), { actions: 53, build: 16, train: 4, craft: 6, trade: 24, project: 3 })
    nextRound(s)
  }
})

test('the main campaign permits same-turn construction and trading until supplies run out', () => {
  const s = fund(M.newGame(0, 2026))
  paid(s, 'build', 'mill')
  paid(s, 'build', 'forge')
  paid(s, 'capital', 'guild')
  M.ecoStock(s).wood = 6
  paid(s, 'craft', 'boots')
  paid(s, 'craft', 'boots')
  denied(s, 'craft', 'boots')
  paid(s, 'buy', 'wood', { amount: 3 })
  paid(s, 'craft', 'boots')
  assert.equal(M.ecoStock(s).wood, 0)
  assert.equal(s.bag.boots, 3)
})

test('town automation can build and train repeatedly, then yields to the battlefield', () => {
  for (const townLimits of [{}, { build: 6, train: 2, project: 1 }]) {
    const s = town({ townLimits, sides: 4, buildings: 6 })
    for (const side of s.gold.keys()) {
      assert.equal(s.side, side)
      for (let action; (action = M.ecoAI(s));) {
        assert.ok(s.eco.used < 60, 'automation should finish spending')
        assert.ok(M.act(s, action))
        assert.ok(M.valid(s))
      }
      const counts = M.townCounts(s)
      assert.ok(counts.build >= 6)
      assert.ok(counts.train >= 2)
      assert.equal(counts.project, townLimits.project ?? 3)
      if (townLimits.build) {
        assert.equal(counts.build, townLimits.build)
        assert.equal(counts.train, townLimits.train)
      }
      end(s)
    }
  }
})

test('the same workshop can craft a 201st item after saving mid-turn', () => {
  const s = town()
  paid(s, 'build', 'forge')
  Object.assign(M.ecoStock(s), { wood: 603, metal: 201 })
  for (let i = 0; i < 200; i++) paid(s, 'craft', 'boots')
  const resumed = clone(s)
  assert.equal(resumed.bag.boots, 200)
  paid(resumed, 'craft', 'boots')
  assert.equal(resumed.bag.boots, 201)
  assert.equal(M.townCounts(resumed).craft, 201)
  assert.equal(resumed.eco.used, 202)
  assert.equal(resumed.round, 1)
  assert.equal(M.ecoStock(resumed).wood, 0)
  assert.equal(M.ecoStock(resumed).metal, 0)
  denied(resumed, 'craft', 'boots')
})

test('the action limit is shared across categories and resets independently for each side', () => {
  const s = town({ townLimits: { actions: 2 } })
  denied(s, 'craft', 'potion')
  paid(s, 'build', 'mill')
  paid(s, 'build', 'market')
  denied(s, 'sell', 'wood')
  denied(s, 'project', 'trade')
  end(s)
  assert.equal(s.side, 1)
  paid(s, 'buy', 'wood')
  paid(s, 'sell', 'stone')
  denied(s, 'build', 'academy')
  end(s)
  paid(s, 'project', 'trade')
})

test('one construction slot covers a new site, a workshop upgrade or a capital investment', () => {
  const s = town({ townLimits: { build: 1 } })
  const choices = { branch: 2, index: M.economy.plotIndex(s, 'mill') }
  paid(s, 'build', 'mill')
  denied(s, 'upgrade', 'mill', choices)
  denied(s, 'capital', 'haven')
  paid(s, 'buy', 'wood')
  paid(s, 'sell', 'wood')
  nextRound(s)
  paid(s, 'upgrade', 'mill', choices)
  denied(s, 'capital', 'haven')
  denied(s, 'build', 'forge')
  nextRound(s)
  paid(s, 'capital', 'haven')
  denied(s, 'build', 'forge')
})

test('training, crafting, buying or selling, and project limits persist through reload and reset next turn', () => {
  const s = town({ townLimits: { actions: 0, build: 0, train: 1, craft: 3, trade: 1, project: 1 } })
  const [a, b] = s.units.filter(u => !u.side)
  for (const type of ['mill', 'market', 'academy', 'forge']) paid(s, 'build', type)
  paid(s, 'project', 'trade')
  paid(s, 'train', 'vigor', { id: a.id })
  for (let i = 0; i < 3; i++) paid(s, 'craft', 'cloak')
  paid(s, 'buy', 'metal', { amount: 5 })
  const loaded = clone(s)
  assert.deepEqual(M.townCounts(loaded), { actions: 10, build: 4, train: 1, craft: 3, trade: 1, project: 1 })
  denied(loaded, 'project', 'trade')
  denied(loaded, 'train', 'vigor', { id: b.id })
  denied(loaded, 'craft', 'boots')
  denied(loaded, 'sell', 'metal')
  nextRound(loaded)
  paid(loaded, 'project', 'trade')
  paid(loaded, 'train', 'vigor', { id: b.id })
  paid(loaded, 'craft', 'boots')
  paid(loaded, 'sell', 'metal')
  denied(loaded, 'buy', 'metal')
})

test('a chapter replaces the whole campaign limit set, including explicitly unlimited orders', () => {
  const config = { length: 3, townLimits: { actions: 1, trade: 1 },
    stages: [null, { townLimits: { build: 1 } }, { townLimits: { actions: 0 } }] }
  for (const index of [0, 1, 2]) {
    const s = town(config, index)
    paid(s, 'build', 'mill')
    if (index === 0) {
      denied(s, 'buy', 'wood')
      continue
    }
    paid(s, 'buy', 'wood')
    paid(s, 'sell', 'wood')
    if (index === 1) denied(s, 'build', 'market')
    else paid(s, 'build', 'market')
  }
})

test('malformed chapter limits and inconsistent saved counts are rejected', () => {
  for (const townLimits of [null, [], 1, { other: 1 }, { actions: -1 }, { build: 1.2 }, { craft: '3' },
    { train: true }, { trade: Infinity }, { project: 1000 }]) {
    assert.throws(() => M.scenario({ townLimits }))
    assert.throws(() => M.scenario({ length: 1, stages: [{ townLimits }] }))
  }
  const s = town({ townLimits: { actions: 3, trade: 1 } })
  paid(s, 'build', 'mill')
  paid(s, 'sell', 'wood')
  for (const corrupt of [
    e => { delete e.counts }, e => { e.counts = null }, e => { e.counts.trade = -1 },
    e => { e.counts.train = .5 }, e => { e.counts.mystery = 1 }, e => { e.built = false },
    e => { e.used = 1 }, e => { e.used = 3; e.counts.trade = 2 }, e => { e.used = 4; e.counts.build = 3 },
  ]) {
    const bad = clone(s)
    corrupt(bad.eco)
    assert.equal(M.valid(bad), false, String(corrupt))
  }
})

test('old saves retain their action total, allow more purchases and start fresh next turn', () => {
  const s = town()
  paid(s, 'build', 'mill')
  paid(s, 'buy', 'wood')
  delete s.eco.counts
  const loaded = clone(s)
  assert.ok(M.valid(loaded))
  assert.equal(M.townCounts(loaded).actions, 2)
  assert.equal(M.townCounts(loaded).build, 1)
  assert.equal(M.valid({ ...s, eco: { ...s.eco, used: 3 } }), false)
  assert.ok(M.act(loaded, { kind: 'economy', op: 'build', type: 'market' }))
  assert.equal(loaded.eco.used, 3)
  assert.ok(M.valid(clone(loaded)))
  nextRound(loaded)
  paid(loaded, 'build', 'quarry')
})
