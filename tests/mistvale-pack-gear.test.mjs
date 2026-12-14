import test from 'node:test'
import assert from 'node:assert/strict'

for (const file of ['campaign', 'units', 'creatures', 'abilities', 'heroes', 'studies', 'items',
  'scenarios', 'expeditions', 'puzzles', 'economy', 'tactics', 'engine', 'operations', 'wild',
  'world', 'domains', 'fog', 'gear-advisor', 'pack-gear']) await import('../games/mistvale/' + file + '.js')
const M = globalThis.MV
const game = bag => M.newGame(0, 2026, [], bag)
const allies = s => s.units.filter(u => !u.side)
const team = { kind: 'autoEquip', scope: 'all' }
const refit = { ...team, replace: true }
const equip = (id, item) => ({ kind: 'autoEquip', scope: 'unit', id, item })
const worn = s => allies(s).map(u => u.gear)

function checked(s, action) {
  const before = structuredClone(s), events = M.act(s, action)
  assert.ok(events?.length)
  assert.deepEqual(M.carryItems(s), M.carryItems(before))
  assert.equal(s.rng, before.rng)
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))))
  const changed = s.units.filter((u, i) => u.gear !== before.units[i].gear)
  assert.equal(changed.length, events.length)
  for (const u of changed) {
    const old = before.units.find(v => v.id === u.id)
    assert.deepEqual(u, { ...old, gear: u.gear })
    assert.equal(u.side, 0)
    assert.ok(events.some(e => e.kind === 'item' && e.id === u.id && e.item === u.gear &&
      e.previous === old.gear && e.reason.zh && e.reason.en))
  }
  return events
}

test('category tracks use and hero restrictions independently of rarity', () => {
  for (const [item, category] of Object.entries({
    potion: 'use', aurora: 'use', hourglass: 'use', crown: 'normal', phoenix: 'normal',
    prism: 'normal', oathblade: 'hero', starveil: 'hero',
  })) assert.equal(M.packCategory(item), category)
})

test('recommended wearers are ordered, deterministic and revalidated at acceptance', () => {
  const s = game({ prism: 1, lionheart: 1, potion: 1, hourglass: 3 })
  const saved = structuredClone(s)
  const options = M.gearCandidates(s, 'prism')
  assert.equal(options[0].unit.type, 'archer')
  assert.deepEqual(M.gearCandidates(s, 'prism'), options)
  assert.deepEqual(M.gearCandidates(s, 'lionheart').map(c => c.unit.id), [1])
  assert.deepEqual(M.gearCandidates(s, 'hourglass'), [])
  assert.deepEqual(s, saved)
  checked(s, equip(options[0].unit.id, 'prism'))
  assert.deepEqual(worn(s), [undefined, undefined, 'prism', undefined])
  const next = structuredClone(s)
  for (const action of [equip(1, 'prism'), equip(2, 'lionheart'), equip(5), equip(2, 'potion'),
    equip(2, 'hourglass'), equip(2, '__proto__'), equip(500), { ...team, item: 'prism' },
    { ...team, scope: 'enemy' }]) assert.equal(M.act(s, action), null)
  assert.deepEqual(s, next)
  for (const state of [{ ...s, phase: 'won' }, { ...s, side: 1 }]) {
    assert.deepEqual(M.gearCandidates(state, 'lionheart'), [])
    assert.equal(M.act(state, team), null)
  }
})

test('single auto-equip replaces a weaker piece once and never reduces current HP or movement', () => {
  const s = game({ boots: 1, drakeplate: 1, lionheart: 1 })
  const [lord, guard] = allies(s)
  assert.ok(M.act(s, { kind: 'equip', id: 1, item: 'boots' }))
  lord.mp = M.stats(lord).mp
  assert.deepEqual(M.gearCandidates(s, 'lionheart'), [])
  assert.equal(M.act(s, equip(1)), null)
  lord.mp -= 2
  checked(s, equip(1))
  assert.equal(lord.gear, 'lionheart')
  assert.equal(s.bag.boots, 1)
  assert.ok(M.act(s, { kind: 'equip', id: 2, item: 'drakeplate' }))
  guard.hp = M.stats(guard).hp
  s.bag.phoenix = 1
  assert.equal(M.act(s, equip(2, 'phoenix')), null)
  assert.ok(!M.gearCandidates(s, 'phoenix').some(c => c.unit.id === 2))
})

test('one action fills open slots, keeps locked gear and accounts for huge stacks and non-stacking crowns', () => {
  const s = game({ crown: 99999, prism: 99999, oathblade: 2, hourglass: 11 })
  const [lord, guard] = allies(s)
  assert.ok(M.act(s, { kind: 'equip', id: 1, item: 'oathblade' }))
  lord.acted = guard.acted = true
  lord.mp = guard.mp = 0
  assert.equal(checked(s, team).length, 3)
  assert.equal(lord.gear, 'oathblade')
  assert.ok(guard.gear && M.gearLocked(guard))
  assert.equal(s.bag.crown, 99998)
  assert.equal(s.bag.prism, 99997)
  assert.deepEqual(M.gearCandidates(s, 'crown'), [])
  assert.equal(M.act(s, team), null)
  assert.equal(M.act(s, refit), null)
})

test('an army upgrade can hand down old gear without touching manual choices by default', () => {
  const s = game({ lionheart: 1, prism: 1 })
  assert.ok(M.act(s, { kind: 'equip', id: 1, item: 'prism' }))
  assert.equal(M.act(s, team), null)
  assert.equal(checked(s, refit).length, 2)
  assert.deepEqual(worn(s), ['lionheart', undefined, 'prism', undefined])
  assert.deepEqual(s.bag, {})
  assert.equal(M.act(s, refit), null)
})

test('matching finds the best total across restricted, scarce and competing items', t => {
  // Exhaustively compare the four-unit optimal fit with the actual allocator.
  const items = ['prism', 'cloak', 'bell', 'boots', 'oathblade']
  const s = game({ prism: 1, cloak: 1, bell: 2, boots: 1, oathblade: 1 })
  const units = allies(s), score = {}
  let seed = 0x9843
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0)
  t.mock.method(M, 'gearAdvisor', (_, u, item) => ({ score: score[u.id][item] || 0 }))
  function optimal(i, stock) {
    if (i === units.length) return 0
    const u = units[i]
    let best = optimal(i + 1, stock)
    for (const item of items) if (stock[item] && (!M.items[item].heroOnly || u.type === 'leader')) {
      stock[item]--
      best = Math.max(best, score[u.id][item] + optimal(i + 1, stock))
      stock[item]++
    }
    return best
  }
  for (let k = 0; k < 60; k++) {
    for (const u of units) score[u.id] = Object.fromEntries(items.map(id => [id, 1 + next() % 100]))
    const plan = M.gearPlan(s, team)
    assert.equal(plan.reduce((total, c) => total + c.gain, 0), optimal(0, { ...s.bag }))
    assert.equal(new Set(plan.map(c => c.unit.id)).size, plan.length)
  }
})
