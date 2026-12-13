import test from 'node:test'
import assert from 'node:assert/strict'
import '../games/mistvale/units.js'
import '../games/mistvale/campaign.js'
import '../games/mistvale/scenarios.js'
import '../games/mistvale/expeditions.js'
import '../games/mistvale/puzzles.js'
import '../games/mistvale/items.js'
import '../games/mistvale/economy.js'
import '../games/mistvale/engine.js'
import '../games/mistvale/tactics.js'
const M=globalThis.MV

const city = (options = {}) => M.createExpedition({ mode: 'city', sides: 2, ...options })
const order = (op, type, args = {}) => ({ kind: 'economy', op, type, ...args })
const point = ({ x, y, z }) => ({ x, y, z })
const key = p => [p.z ?? 0, p.x, p.y].join(',')
const next = s => {
  const round = s.round
  do {
    assert.ok(M.act(s, { kind: 'end' }))
    assert.equal(M.valid(s), true)
  } while (s.phase === 'playing' && s.round === round)
}
const accepted = (s, action) => {
  const events = M.act(s, action)
  assert.ok(events, JSON.stringify(action))
  assert.equal(M.valid(s), true)
  return events
}
const rejected = (s, action) => {
  const before = structuredClone(s)
  assert.equal(M.act(s, action), null)
  assert.deepEqual(s, before)
}
const supplies = s => {
  const stock = M.ecoStock(s)
  for (const type in stock) stock[type] = 40
}
function checkLayout(s) {
  assert.ok(M.valid(s))
  const map = M.mapOf(s)
  const { plots, sources } = map.economy
  const reserved = new Set([...map.spawns, ...map.loot, map.treasure, ...map.veterans,
    ...(map.puzzles ?? []), ...(map.beacons ?? []), ...(map.waves ?? []).flatMap(w => w.spawns),
    ...map.portals.flatMap(edge => [edge.a, edge.b])].map(key))
  for (const p of [...plots, ...sources, ...s.eco.caches]) {
    assert.ok(!reserved.has(key(p)))
    assert.ok('.rfh'.includes(map.layers[p.z].tiles[p.y][p.x]))
    reserved.add(key(p))
  }
  assert.deepEqual(new Set(sources.map(p => p.type)), new Set(Object.keys(M.ecoResourceNames)))
  for (const side of s.gold.keys()) {
    const home = plots.filter(p => p.home === side)
    assert.deepEqual(home.map(p => p.type), Object.keys(M.ecoBuildings))
    assert.notEqual(M.ecoStock(s, side), M.ecoStock(s, (side + 1) % s.gold.length))
  }
}

test('fixed production sites and seeded supplies avoid landmarks on all three layers', () => {
  for (const i of M.chapters.keys()) checkLayout(M.newGame(i, 908))
  for (const sides of [2, 3, 4]) {
    for (const mode of ['war', 'city', 'mixed']) checkLayout(city({ sides, mode, size: 0 }))
  }
  const story = M.newGame(3, 91234), same = M.newGame(3, 91234), other = M.newGame(3, 59213)
  assert.deepEqual(story.eco, same.eco)
  assert.notDeepEqual(story.eco.caches, other.eco.caches)
  assert.equal(M.mapOf(story).economy, M.mapOf(other).economy)
  assert.equal(M.ecoAI(story), null)
  assert.equal(M.ecoAI(city({ mode: 'puzzle' })), null)
  const puzzle = city({ mode: 'puzzle' })
  assert.ok(!puzzle.eco && M.valid(puzzle))
  assert.deepEqual(M.ecoMarkers(puzzle), [])
  rejected(puzzle, order('build', 'mill'))
})

test('moving onto a node captures it and pays only the current owner', () => {
  const s = city({ sides: 4, size: 0, seed: 232 })
  const moves = s.units.filter(u => !u.side).flatMap(u => M.moves(s, u.id).map(p => ({ ...p, id: u.id })))
  const step = moves.find(p => M.ecoInspect(s, p)?.kind === 'node')
  assert.ok(step)
  const node = M.ecoInspect(s, step)
  const events = accepted(s, { kind: 'move', id: step.id, ...point(step) })
  assert.ok(events.some(e => e.op === 'occupy' && e.type === node.type))
  assert.equal(M.ecoInspect(s, node).side, 0)
  const baseline = M.economy.production(s, 1)[node.type]
  const start = M.ecoStock(s)[node.type]
  next(s)
  assert.equal(M.ecoStock(s)[node.type], start + baseline + node.amount)
  M.ecoArrive(s, { ...point(node), side: 3, id: 14 }, [])
  assert.equal(M.ecoInspect(s, node).side, 3)
  assert.equal(M.economy.production(s, 0)[node.type], baseline)
  assert.equal(M.economy.production(s, 3)[node.type], baseline + node.amount)
  assert.ok(M.ecoGoals(s, 0).some(p => key(p) === key(node)))
  assert.ok(!M.ecoGoals(s, 3).some(p => key(p) === key(node)))
})

test('loose supplies are single use and respawn independently of the combat RNG', () => {
  const s = city()
  const count = s.eco.caches.length, cache = s.eco.caches[0]
  const before = M.ecoStock(s)[cache.type]
  const events = []
  for (let i = 0; i < 2; i++) M.ecoArrive(s, { ...point(cache), id: 1, side: 0 }, events)
  assert.equal(events.length, 1)
  assert.equal(events[0].op, 'collect')
  assert.equal(M.ecoStock(s)[cache.type], before + cache.amount)
  assert.equal(M.ecoInspect(s, cache), undefined)
  next(s)
  next(s)
  assert.equal(s.eco.caches.length, count - 1)
  const replay = JSON.parse(JSON.stringify(s))
  replay.rng = 777
  next(s)
  next(replay)
  assert.deepEqual(s.eco, replay.eco)
  assert.equal(replay.rng, 777)
  assert.equal(s.eco.caches.length, count)
})

test('a single-build map enforces its limit and a captured timber guild loses its gold bonus', () => {
  const s = city({ townLimits: { build: 1 } })
  supplies(s)
  const plot = M.economy.plotIndex(s, 'mill')
  const p = M.mapOf(s).economy.plots[plot]
  const enemy = s.units.find(u => u.side && !u.guard)
  const original = point(enemy)
  Object.assign(enemy, point(p))
  rejected(s, order('build', 'mill'))
  Object.assign(enemy, original)
  const before = M.ecoStock(s).wood
  accepted(s, order('build', 'mill'))
  assert.equal(M.ecoStock(s).wood, before - 3)
  rejected(s, order('build', 'market'))
  next(s)
  assert.equal(M.ecoStock(s).wood, before + 1)
  const upgrade = order('upgrade', 'mill', { index: plot, branch: 2 })
  rejected(s, { ...upgrade, branch: 0 })
  accepted(s, upgrade)
  assert.equal(M.ecoIncome(s), 3)
  const gold = s.gold[0], income = M.income(s)
  next(s)
  assert.equal(s.gold[0], gold + income)
  rejected(s, { ...upgrade, branch: 1 })
  assert.equal(M.ecoInspect(s, p).level, 2)
  const wood = M.economy.production(s, 1).wood
  Object.assign(enemy, point(p))
  M.ecoArrive(s, enemy, [])
  assert.ok(M.valid(s))
  assert.equal(M.ecoIncome(s, 0), 0)
  assert.equal(M.ecoIncome(s, 1), 0)
  assert.equal(M.economy.production(s, 1).wood, wood + M.ecoBuildings.mill.output.wood)
  assert.equal(M.ecoCount(s, 0), 0)
  assert.equal(M.ecoCount(s, 1), 1)
  rejected(s, order('build', 'mill'))
  rejected(s, upgrade)
})

test('market quotes match settlement, prevent arbitrage and reject malformed orders', () => {
  const s = city({ townLimits: { trade: 1 } })
  const gold = s.gold[0], stock = M.ecoStock(s)
  const quote = () => M.economy.prices(s, 'gem')
  assert.deepEqual(quote(), { buy: 6, sell: 4 })
  accepted(s, order('build', 'market'))
  assert.deepEqual(quote(), { buy: 5, sell: 4 })
  accepted(s, order('buy', 'gem', { amount: 3 }))
  assert.equal(s.gold[0], gold - 15)
  rejected(s, order('buy', 'gem'))
  next(s)
  accepted(s, order('upgrade', 'market', { index: M.economy.plotIndex(s, 'market'), branch: 2 }))
  assert.deepEqual(quote(), { buy: 5, sell: 5 })
  const g = s.gold[0], gems = stock.gem
  accepted(s, order('sell', 'gem', { amount: 3 }))
  assert.equal(s.gold[0], g + 15)
  assert.equal(stock.gem, gems - 3)
  next(s)
  for (const type of Object.keys(M.ecoResourceNames)) {
    const { buy, sell } = M.economy.prices(s, type)
    assert.ok(buy >= sell)
  }
  for (const amount of [-1, 0, '1', 2, NaN, 1.5, 100]) rejected(s, order('buy', 'gem', { amount }))
  for (const type of ['toString', '__proto__', 'gold', null, []]) rejected(s, order('sell', type))
  stock.metal = 0
  s.gold[0] = 0
  rejected(s, order('buy', 'wood'))
  rejected(s, order('sell', 'metal'))
})

test('training branches improve rank, exclude the other choice and survive loss of the academy', () => {
  for (const [branch, skill, attribute] of [[1, 'flurry', 'march'], [2, 'focus', 'vigor']]) {
    const s = city()
    supplies(s)
    const hero = s.units.find(u => !u.side && u.type === 'leader')
    const before = M.stats(hero)
    const train = type => order('train', type, { id: hero.id })
    rejected(s, train(attribute))
    accepted(s, order('build', 'academy'))
    rejected(s, order('train', attribute, { id: s.units.find(u => u.side).id }))
    rejected(s, train(skill))
    accepted(s, train(attribute))
    assert.equal(hero.hp, before.hp + (attribute === 'vigor' ? 8 : 0))
    assert.equal(M.stats(hero).mp, before.mp + (attribute === 'march' ? 1 : 0))
    next(s)
    assert.equal(hero.mp, M.stats(hero).mp)
    rejected(s, train(attribute === 'march' ? 'vigor' : 'march'))
    const index = M.economy.plotIndex(s, 'academy')
    accepted(s, order('upgrade', 'academy', { branch, index }))
    rejected(s, train(branch === 1 ? 'focus' : 'flurry'))
    accepted(s, train(skill))
    const after = M.stats(hero)
    for (const [i, a] of after.attacks.entries()) {
      assert.equal(a.strikes, before.attacks[i].strikes + (branch === 1 && i === 0 ? 1 : 0))
      assert.equal(a.damage, before.attacks[i].damage + (branch === 2 ? 2 : 0))
    }
    M.ecoArrive(s, { ...point(M.mapOf(s).economy.plots[index]), side: 1 }, [])
    assert.deepEqual(M.stats(hero), after)
    assert.ok(M.valid(s))
    const carry = M.veterans(s)
    assert.ok(carry.every(u => !u.training))
  }
})

test('crafting, equipped gear refinement, swapping and movement caps', () => {
  const s = city()
  supplies(s)
  const hero = s.units.find(u => !u.side)
  const base = M.stats(hero), id = hero.id
  rejected(s, order('craft', 'boots'))
  accepted(s, order('build', 'forge'))
  rejected(s, order('craft', 'prism'))
  accepted(s, order('craft', 'boots'))
  assert.equal(s.bag.boots, 1)
  next(s)
  rejected(s, order('train', 'temper', { id }))
  accepted(s, { kind: 'equip', id, item: 'boots' })
  accepted(s, order('train', 'temper', { id }))
  assert.equal(M.stats(hero).mp, base.mp + 3)
  const index = M.economy.plotIndex(s, 'forge')
  accepted(s, order('upgrade', 'forge', { index, branch: 1 }))
  next(s)
  assert.equal(hero.mp, base.mp + 3)
  rejected(s, order('craft', 'bell'))
  accepted(s, order('craft', 'prism'))
  accepted(s, { kind: 'equip', id, item: 'prism' })
  assert.equal(hero.mp, base.mp)
  assert.equal(s.bag.boots, 1)
  assert.equal(M.stats(hero).attacks[0].damage, base.attacks[0].damage + 3)
  accepted(s, { kind: 'unequip', id })
  assert.equal(M.stats(hero).attacks[0].damage, base.attacks[0].damage)
  accepted(s, order('build', 'sanctum'))
  next(s)
  accepted(s, order('craft', 'potion'))
  hero.hp -= 10
  accepted(s, { kind: 'use', item: 'potion', id })
  assert.equal(hero.hp, M.stats(hero).hp)
})

test('AI develops all four realms, buys scarce inputs and stops after two orders per side', () => {
  const s = city({ sides: 4, buildings: 6, richness: 1, size: 0, townLimits: { actions: 2, build: 1 } })
  M.ecoStock(s, 2).crystal = 0
  const purchased = new Set()
  while (s.round < 10) {
    const side = s.side
    let actions = 0
    for (let action; (action = M.ecoAI(s));) {
      assert.ok(++actions <= 2)
      if (action.op === 'buy') purchased.add(side)
      accepted(s, action)
    }
    assert.equal(M.ecoAI(s), null)
    accepted(s, { kind: 'end' })
  }
  assert.ok(purchased.has(2))
  for (const side of s.gold.keys()) {
    assert.equal(M.ecoCount(s, side), 6)
    assert.ok(s.units.some(u => u.side === side && u.training))
  }
  assert.equal(s.phase, 'playing')
  assert.deepEqual(M.objectives(s).find(o => o.kind === 'city'), { kind: 'city', current: 6, required: 6 })
})

test('city victory requires opponents defeated and the construction target met', () => {
  const s = city({ buildings: 2 })
  s.units = s.units.filter(u => !u.side)
  accepted(s, order('build', 'mill'))
  assert.equal(s.phase, 'playing')
  next(s)
  accepted(s, order('build', 'quarry'))
  assert.equal(s.phase, 'won')
})

test('an opt-in project follows the map’s one-stage limit and locks its chosen route', () => {
  const build = order('project', 'trade')
  for (const s of [M.newGame(0, 11), city(), city({ mode: 'war', project: 'trade' })]) {
    assert.equal(s.eco.projects, undefined)
    assert.equal(M.projectLevel(s), 0)
    rejected(s, build)
  }
  const s = city({ project: 'either', townLimits: { project: 1 } })
  supplies(s)
  rejected(s, build)
  accepted(s, order('build', 'mill'))
  rejected(s, order('project', '__proto__'))
  const before = M.ecoStock(s).wood
  const [event] = accepted(s, build)
  assert.deepEqual(event, { kind: 'economy', op: 'project', type: 'trade', level: 1, side: 0 })
  assert.equal(M.ecoStock(s).wood, before - 4)
  assert.equal(M.ecoIncome(s), 3)
  next(s)
  rejected(s, order('project', 'beacon'))
  accepted(s, order('build', 'market'))
  next(s)
  const gems = M.ecoStock(s).gem
  M.ecoStock(s).gem = 0
  rejected(s, build)
  M.ecoStock(s).gem = gems
  accepted(s, build)
  rejected(s, build)
  assert.equal(M.projectLevel(s), 2)
  assert.equal(M.ecoIncome(s), 7)
  next(s)
  rejected(s, build)
  const index = M.economy.plotIndex(s, 'market')
  accepted(s, order('upgrade', 'market', { index, branch: 2 }))
  accepted(s, build)
  assert.equal(M.projectLevel(s), 3)
  assert.equal(M.ecoIncome(s), 13)
  M.ecoArrive(s, { ...point(M.mapOf(s).economy.plots[index]), side: 1 }, [])
  assert.equal(M.ecoIncome(s), 11)
  assert.ok(M.valid(s))
  next(s)
  rejected(s, build)
  assert.equal(M.projectLevel(s, 1), 0)
})

test('beacon alternative prerequisites survive a captured plot and heal allies on all layers', () => {
  const s = city({ mode: 'mixed', puzzles: 3, project: 'beacon' })
  supplies(s)
  const advance = order('project', 'beacon')
  for (const type of ['quarry', 'mill', 'academy', 'market', 'forge']) {
    accepted(s, order('build', type))
    next(s)
  }
  const index = M.economy.plotIndex(s, 'quarry')
  M.ecoArrive(s, { ...point(M.mapOf(s).economy.plots[index]), side: 1 }, [])
  assert.equal(M.ecoCount(s), 4)
  rejected(s, order('project', 'trade'))
  for (let i = 1; i <= 3; i++) {
    accepted(s, advance)
    assert.equal(M.projectLevel(s), i)
    next(s)
  }
  const ally = s.units.find(u => !u.side)
  const enemy = s.units.find(u => u.side)
  Object.assign(ally, point(M.mapOf(s).economy.sources.find(p => p.z === 2)))
  ally.hp -= 10
  enemy.hp -= 10
  const before = enemy.hp
  const events = []
  M.ecoTurn(s, events)
  assert.equal(ally.hp, M.stats(ally).hp - 5)
  assert.equal(enemy.hp, before)
  assert.ok(events.some(e => e.kind === 'heal' && e.id === ally.id && e.amount === 5))
  assert.ok(M.valid(s))
})

test('four AI economies can finish either project with low resources and limited orders', () => {
  for (const project of ['trade', 'beacon', 'either']) {
    const s = city({ project, sides: 4, size: 0, richness: 1, buildings: 6,
      townLimits: { actions: 2, build: 1, project: 1 } })
    M.ecoStock(s, 2).crystal = M.ecoStock(s, 3).metal = 0
    while (s.round < 13) {
      let orders = 0
      for (let a; (a = M.ecoAI(s));) {
        assert.ok(++orders <= 2)
        accepted(s, a)
      }
      accepted(s, { kind: 'end' })
    }
    for (const side of s.gold.keys()) assert.equal(M.projectLevel(s, side), 3)
    if (project === 'either') assert.equal(new Set(s.eco.projects.map(p => p.type)).size, 2)
  }
})

test('a selected project gates victory and invalid project saves are refused', () => {
  const s = city({ project: 'trade', buildings: 2, townLimits: { project: 1 } })
  supplies(s)
  s.units = s.units.filter(u => !u.side)
  accepted(s, order('build', 'mill'))
  accepted(s, order('project', 'trade'))
  next(s)
  accepted(s, order('build', 'market'))
  accepted(s, order('project', 'trade'))
  assert.equal(s.phase, 'playing')
  for (const edit of [{ type: 'beacon' }, { type: '__proto__' }, { level: 4 }, { round: 1 }, { round: 3 }]) {
    const broken = structuredClone(s)
    Object.assign(broken.eco.projects[0], edit)
    assert.equal(M.valid(broken), false)
  }
  next(s)
  accepted(s, order('upgrade', 'market', { index: M.economy.plotIndex(s, 'market'), branch: 1 }))
  accepted(s, order('project', 'trade'))
  assert.equal(s.phase, 'won')
})

test('save validation rejects out of bounds, invalid training and duplicated supplies', () => {
  const s = city()
  accepted(s, order('build', 'mill'))
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))))
  for (const corrupt of [
    ({ eco }) => { eco.used = 3 },
    ({ eco }) => { eco.used = 0 },
    ({ eco }) => { eco.owners[0] = 4 },
    ({ eco }) => { eco.stocks[0].wood = -1 },
    ({ eco }) => { eco.sites[0].branch = 3 },
    ({ eco }) => { eco.sites[0].type = 'market' },
    ({ eco }) => { eco.caches[0].amount = 999 },
    ({ eco }) => { eco.caches[0].x = -1 },
    ({ eco }) => { eco.caches[1] = eco.caches[0] },
    ({ units }) => { units[0].training = { attribute: 'focus' } },
    ({ units }) => { units[0].training = { temper: 3 } },
    ({ units }) => { units[0].training = { skill: '__proto__' } },
  ]) {
    const broken = structuredClone(s)
    corrupt(broken)
    assert.equal(M.valid(broken), false, String(corrupt))
  }
})
