import assert from 'node:assert/strict'
import test from 'node:test'
import '../games/mistvale/campaign.js'
import '../games/mistvale/units.js'
import '../games/mistvale/creatures.js'
import '../games/mistvale/abilities.js'
import '../games/mistvale/items.js'
import '../games/mistvale/scenarios.js'
import '../games/mistvale/expeditions.js'
import '../games/mistvale/puzzles.js'
import '../games/mistvale/economy.js'
import '../games/mistvale/tactics.js'
import '../games/mistvale/engine.js'
import '../games/mistvale/operations.js'
import '../games/mistvale/wild.js'

const M = globalThis.MV
const clone = s => JSON.parse(JSON.stringify(s))
const point = ({ x, y, z = 0 }) => ({ x, y, z })
const key = p => (p.z ?? 0) + ':' + p.x + ',' + p.y
const same = (a, b) => M.distance(a, b) === 0
const site = (s, p) => M.townSites(s).find(q => same(p, q))
const leader = s => s.units.find(u => u.side === s.side && u.type === 'leader')
const soldier = s => s.units.find(u => u.side === s.side && !u.guard && u.type !== 'leader')
const order = (op, type, fields) => ({ kind: 'economy', op, type, ...fields })
const fortify = (p, level) => order('fortify', p.kind, { ...point(p), level })
const move = (u, p) => ({ kind: 'move', id: u.id, ...point(p) })
const fresh = options => {
  const s = options ? M.createExpedition({ seed: 74, mode: 'city', sides: 2, race: 0, ...options }) : M.newGame(0, 2026)
  for (const side of s.gold.keys()) {
    s.gold[side] = 200
    for (const item in M.ecoStock(s, side)) M.ecoStock(s, side)[item] = 100
  }
  return s
}
function accept(s, action) {
  const events = M.act(s, action)
  assert.ok(events, JSON.stringify(action))
  assert.ok(M.valid(clone(s)), 'Invalid save after ' + JSON.stringify(action))
  return events
}
function reject(s, action) {
  const before = structuredClone(s)
  if (action.kind === 'economy') assert.equal(M.economy.quote(s, action), null)
  assert.equal(M.act(s, action), null)
  assert.deepEqual(s, before)
}
const end = s => accept(s, { kind: 'end' })

// Stage the tested unit on dry ground next to its destination. Ownership
// changes and all damage are resolved exclusively by normal move commands.
function approach(s, u, p) {
  const free = M.neighbors(p.x, p.y, p.z).find(q =>
    /^[.fhbrc]$/.test(M.atLayer(s, q.z).tiles[q.y]?.[q.x] ?? '') &&
    M.canStand(s, q, u) && !M.wildAt(s, q) && !s.units.some(v => v !== u && same(v, q)))
  assert.ok(free, key(p))
  Object.assign(u, point(free))
  assert.ok(M.valid(s))
}
function claim(s, p) {
  const u = soldier(s)
  approach(s, u, p)
  accept(s, move(u, p))
  assert.equal(site(s, p).side, s.side)
  end(s)
  end(s)
  const exit = M.moves(s, u.id).find(q => M.distance(u, q) === 1 && !site(s, q))
  assert.ok(exit)
  accept(s, move(u, exit))
}
function develop(s, kind) {
  if (kind === 'building') {
    accept(s, order('build', 'mill'))
    accept(s, order('upgrade', 'mill', { branch: 2, index: M.economy.plotIndex(s, 'mill') }))
  } else {
    const p = M.townSites(s).find(q => q.kind === kind && !q.z && q.side === undefined)
    claim(s, p)
  }
  return M.townSites(s).find(q => q.kind === kind && q.side === s.side)
}
function strengthen(s, p, to) {
  for (let level = M.fortLevel(s, p) + 1; level <= to; level++) {
    const cost = M.fortRanks[level].cost
    const expected = clone(M.ecoStock(s)), before = M.townCounts(s)
    for (const [item, amount] of Object.entries(cost)) expected[item] -= amount
    const [event] = accept(s, fortify(p, level))
    assert.equal(event.op, 'fortify')
    assert.equal(event.level, level)
    assert.deepEqual(M.townCounts(s), { ...before, actions: before.actions + 1, build: before.build + 1 })
    assert.deepEqual(M.ecoStock(s), expected)
    assert.deepEqual(s.eco.forts[key(p)], { side: s.side, level })
    assert.equal(M.fortLevel(s, p), level)
  }
}

test('villages in all realms are listed alongside production sites and caches', () => {
  const s = fresh({}), sites = M.townSites(s)
  const villages = sites.filter(p => p.kind === 'village')
  const expected = []
  for (const { z, tiles } of M.mapOf(s).layers) {
    for (const [y, row] of tiles.entries()) {
      for (const [x, tile] of [...row].entries()) if (tile === 'v') expected.push(key({ x, y, z }))
    }
  }
  assert.deepEqual(villages.map(key).sort(), expected.sort())
  assert.deepEqual(sites.filter(p => p.kind !== 'village'), M.ecoMarkers(s))
  assert.equal(new Set(sites.map(key)).size, sites.length)
  for (const p of villages) {
    assert.equal(p.type, 'gold')
    assert.equal(p.amount, 3)
    assert.equal(p.side, s.villages[M.villageKey(p)])
    assert.ok(p.title.zh && p.title.en)
  }
  assert.deepEqual(M.fortRanks.map(r => r.damage), [0, 8, 16, 26])
  assert.ok(M.fortRanks.every(r => r.name.zh && r.name.en))
})

test('fortifications require ownership, a matching site, an affordable next rank and a construction slot', () => {
  const s = fresh({ townLimits: { build: 1 } })
  for (const kind of ['node', 'village', 'cache']) {
    const neutral = M.townSites(s).find(p => p.kind === kind && p.side === undefined)
    reject(s, fortify(neutral, 1))
  }
  const plot = M.mapOf(s).economy.plots[M.economy.plotIndex(s, 'mill')]
  reject(s, fortify({ ...plot, kind: 'building' }, 1))
  accept(s, order('build', 'mill'))
  const p = site(s, plot), first = fortify(p, 1)
  reject(s, first)
  end(s)
  reject(s, first) // The opposing side cannot fortify this mill.
  end(s)
  for (const patch of [{ type: 'node' }, { type: 'mill' }, { level: 2 }, { level: 0 },
    { level: '1' }, { x: -1 }, { x: p.x + .5 }, { y: null }, { z: 3 }]) reject(s, { ...first, ...patch })
  const stock = M.ecoStock(s)
  stock.wood = M.fortRanks[1].cost.wood - 1
  reject(s, first)
  stock.wood++
  strengthen(s, p, 1)
  reject(s, order('build', 'quarry'))
  reject(s, order('capital', 'citadel'))
  reject(s, order('upgrade', 'mill', { index: M.economy.plotIndex(s, 'mill'), branch: 1 }))
  accept(s, order('buy', 'wood', { amount: 5 }))
  reject(s, fortify(p, 2))
  end(s)
  end(s)
  reject(s, first)
  strengthen(s, p, 2)
})

for (const kind of ['village', 'node', 'building']) {
  test(kind + ' defenses hit once before capture, ignore allies and hold after a fatal assault', () => {
    const s = fresh(), p = develop(s, kind)
    const baseline = M.economy.production(s)
    for (const level of [1, 2, 3]) {
      strengthen(s, p, level)
      assert.deepEqual(M.economy.production(s), baseline)
      const friendly = clone(s), friend = leader(friendly)
      approach(friendly, friend, p)
      assert.equal(M.defensePreview(friendly, friend, p), null)
      assert.ok(!accept(friendly, move(friend, p)).some(e => e.kind === 'defense'))
      assert.equal(M.fortLevel(friendly, p), level)
      if (kind === 'building') assert.equal(site(friendly, p).level, 2)
      for (const fatal of [true, false]) {
        const game = clone(s)
        end(game)
        const enemy = soldier(game)
        if (fatal) enemy.hp = 3
        approach(game, enemy, p)
        const paths = M.moves(game, enemy.id)
        assert.ok(paths.some(q => same(q, p)))
        assert.ok(!paths.some(q => q.path.slice(0, -1).some(step => same(step, p))))
        const rng = game.rng, damage = fatal ? 3 : M.fortRanks[level].damage, hp = enemy.hp - damage
        const prediction = M.defensePreview(game, enemy, p)
        assert.deepEqual(prediction, { side: 0, level, damage, hp, failed: fatal })
        const events = accept(game, move(enemy, p))
        assert.equal(events[0].kind, 'move')
        assert.deepEqual(events.filter(e => e.kind === 'defense'), [
          { kind: 'defense', id: enemy.id, ...point(p), ...prediction },
        ])
        assert.equal(game.rng, rng)
        const change = events.find(e => e.kind === 'capture' || e.op === 'occupy')
        assert.equal(site(game, p).side, fatal ? 0 : 1)
        if (fatal) {
          assert.ok(!change)
          assert.ok(!game.units.some(u => u.id === enemy.id))
          assert.ok(events.some(e => e.kind === 'death' && e.id === enemy.id))
          assert.equal(M.fortLevel(game, p), level)
          if (kind === 'building') assert.equal(site(game, p).level, 2)
        } else {
          assert.ok(change && events.indexOf(change) > events.findIndex(e => e.kind === 'defense'))
          assert.equal(enemy.hp, hp)
          assert.equal(enemy.mp, 0)
          assert.equal(M.fortLevel(game, p), 0)
          assert.equal(game.eco.forts[key(p)], undefined)
          if (kind === 'building') {
            assert.equal(site(game, p).level, 1)
            assert.equal(game.eco.sites[M.economy.plotIndex(s, 'mill')].branch, 0)
            assert.equal(M.ecoIncome(game, 1), 0)
          }
          strengthen(game, p, 1)
          assert.equal(site(game, p).side, 1)
        }
      }
    }
    reject(s, fortify(p, 4))
  })
}

test('automation reinforces a threatened workshop and avoids a lethal capture attempt', () => {
  const s = fresh()
  const mill = develop(s, 'building')
  accept(s, order('build','quarry'))
  for(let i=0;i<4;i++)end(s)
  const raider = s.units.find(u=>u.side===1 && !u.guard && u.type!=='leader')
  approach(s, raider, mill)
  raider.hp=8
  const defense = M.ecoAI(s)
  assert.deepEqual(defense, fortify(mill,1))
  accept(s, defense)
  end(s)
  raider.hp=8
  assert.ok(M.moves(s,raider.id).some(p=>same(p,mill)))
  assert.ok(!M.moves(s,raider.id,true).some(p=>same(p,mill)))
  const attempt = M.pursue(s,raider,mill)
  if(attempt)assert.ok(!same(attempt,mill))
  raider.hp=9
  assert.deepEqual(M.pursue(s,raider,mill),move(raider,mill))
})

test('a fallen lord drops gear and loses, while the Phoenix Plume revives its bearer before capture', () => {
  const s = fresh()
  end(s)
  const p = develop(s, 'village')
  strengthen(s, p, 3)
  end(s)
  for (const item of ['boots', 'phoenix']) {
    const game = clone(s), hero = leader(game)
    game.bag[item] = 1
    accept(game, { kind: 'equip', id: hero.id, item })
    hero.hp = 1
    approach(game, hero, p)
    const events = accept(game, move(hero, p))
    const shot = events.find(e => e.kind === 'defense')
    assert.equal(shot.damage, 1)
    assert.equal(shot.hp, 0)
    assert.equal(shot.failed, item !== 'phoenix')
    if (item === 'boots') {
      assert.equal(game.phase, 'lost')
      assert.equal(game.reason, 'leader')
      assert.equal(game.bag.boots, 1)
      assert.equal(site(game, p).side, 1)
      assert.equal(M.fortLevel(game, p), 3)
    } else {
      assert.ok(events.findIndex(e => e.kind === 'revive') > events.indexOf(shot))
      assert.ok(events.findIndex(e => e.kind === 'capture') > events.findIndex(e => e.kind === 'revive'))
      assert.equal(game.phase, 'playing')
      assert.equal(hero.hp, Math.ceil(M.stats(hero).hp / 2))
      assert.ok(!hero.gear && !game.bag.phoenix)
      assert.equal(site(game, p).side, 0)
      assert.equal(M.fortLevel(game, p), 0)
    }
  }
})

test('a courier killed while entering a defended workshop loses the letter without reaching another post', () => {
  const s = M.newGame(3, 2026)
  const courier = soldier(s), first = M.mapOf(s).landmarks[0]
  approach(s, courier, first)
  accept(s, move(courier, first))
  assert.deepEqual(s.dispatch, { step: 1, carrier: courier.id })
  end(s)
  for (const resource in M.ecoStock(s)) M.ecoStock(s)[resource] = 50
  const mill = develop(s, 'building')
  strengthen(s, mill, 1)
  end(s)
  approach(s, courier, mill)
  courier.hp = 1
  const events = accept(s, move(courier, mill))
  assert.ok(events.some(e => e.kind === 'objective' && e.op === 'lost' && e.id === courier.id))
  assert.deepEqual(s.dispatch, { step: 0, carrier: 0 })
  assert.equal(s.phase, 'playing')
  assert.equal(site(s, mill).side, 1)
  assert.equal(M.fortLevel(s, mill), 1)
})

test('a commander killed by a defended mill triggers the same victory and rout rules as combat', () => {
  for (const victory of ['leaders', 'eliminate']) {
    const s = fresh({ mode: 'war', victory })
    const mill = develop(s, 'building')
    strengthen(s, mill, 1)
    end(s)
    const village = M.townSites(s).find(p => p.kind === 'village' && !p.z && p.side === undefined)
    const owner = soldier(s)
    approach(s, owner, village)
    accept(s, move(owner, village))
    strengthen(s, village, 1)
    const enemy = leader(s)
    enemy.hp = 1
    approach(s, enemy, mill)
    const events = accept(s, move(enemy, mill))
    const routed = victory === 'leaders'
    assert.equal(events.some(e => e.kind === 'rout'), routed)
    assert.equal(s.phase, routed ? 'won' : 'playing')
    assert.equal(s.units.some(u => u.side === 1), !routed)
    assert.equal(site(s, village).side, routed ? undefined : 1)
    assert.equal(M.fortLevel(s, village), routed ? 0 : 1)
    assert.equal(M.fortLevel(s, mill), 1)
  }
})

test('fort saves keep layers separate and reject forged ranks, mismatched owners and unsupported sites', () => {
  const s = fresh({ mode: 'mixed', puzzles: 3, seed: 1 }), villages = M.townSites(s).filter(p => p.kind === 'village')
  const surface = villages.find(p => !p.z && villages.some(q => q.z && q.x === p.x && q.y === p.y))
  assert.ok(surface)
  const sky = villages.find(q => q.z && q.x === surface.x && q.y === surface.y)
  claim(s, surface)
  strengthen(s, surface, 2)
  claim(s, sky)
  strengthen(s, sky, 1)
  const legacy = clone(s)
  delete legacy.eco.forts
  assert.ok(M.valid(legacy))
  assert.equal(M.fortLevel(legacy, surface), 0)
  const resumed = clone(s)
  assert.deepEqual(resumed.eco.forts, {
    [key(surface)]: { side: 0, level: 2 }, [key(sky)]: { side: 0, level: 1 },
  })
  assert.ok(M.valid(resumed))
  assert.equal(M.fortLevel(resumed, surface), 2)
  assert.equal(M.fortLevel(resumed, sky), 1)
  const f = resumed.eco.forts[key(surface)]
  const cache = M.townSites(resumed).find(p => p.kind === 'cache')
  for (const forts of [[], null, { [M.villageKey(surface)]: f }, { [key(cache)]: f },
    { '0:-1,9': f }, { '3:0,0': f }, { [key(surface)]: { ...f, side: 1 } },
    ...[0, 4, '1', 1.5].map(level => ({ [key(surface)]: { ...f, level } }))]) {
    const bad = clone(resumed)
    bad.eco.forts = forts
    assert.equal(M.valid(bad), false, JSON.stringify(forts))
  }
})
