import assert from 'node:assert/strict'
import test from 'node:test'
import '../games/mistvale/campaign.js'
import '../games/mistvale/units.js'
import '../games/mistvale/creatures.js'
import '../games/mistvale/abilities.js'
import '../games/mistvale/items.js'
import '../games/mistvale/scenarios.js'
import '../games/mistvale/economy.js'
import '../games/mistvale/tactics.js'
import '../games/mistvale/engine.js'
import '../games/mistvale/operations.js'
import '../games/mistvale/wild.js'

const M = globalThis.MV
const start = chapter => M.newGame(chapter - 1, 2026)
const marks = s => M.mapOf(s).landmarks
const troops = (s, side = 0) => s.units.filter(u => u.side === side && !u.guard && u.type !== 'leader')
const pos = ({ x, y, z = 0 }) => ({ x, y, z })
const same = (a, b) => M.distance(a, b) === 0
const clone = s => JSON.parse(JSON.stringify(s))
function act(s, action) {
  const events = M.act(s, action)
  assert.ok(events, 'Illegal command ' + JSON.stringify(action))
  assert.ok(M.valid(clone(s)), 'Invalid save after ' + JSON.stringify(action))
  return events
}
const end = s => act(s, { kind: 'end' })
function nextRound(s) {
  assert.equal(s.side, 0)
  end(s)
  return end(s)
}
function won(s) {
  assert.equal(s.phase, 'won')
  assert.equal(s.reason, M.mapOf(s).mission)
  const { current, required } = M.progress(s)
  assert.equal(current, required)
  assert.equal(M.act(s, { kind: 'end' }), null)
}

// Stage a unit one hex away. Only normal movement, combat and construction
// commands can change objective progress or the owner of a settlement.
function approach(s, u, target) {
  const p = M.neighbors(target.x, target.y, target.z).find(q =>
    /^[.hrfbc]$/.test(M.atLayer(s, q.z).tiles[q.y]?.[q.x] ?? '') &&
    !s.units.some(v => v !== u && same(v, q)) && !M.wildAt(s, q) &&
    !marks(s).some(mark => same(mark, q)) && M.canStand(s, q, u))
  assert.ok(p, 'No approach to ' + M.villageKey(target))
  Object.assign(u, pos(p))
  assert.ok(M.valid(s))
}
function move(s, u, p) {
  return act(s, { kind: 'move', id: u.id, ...pos(p) })
}
function enter(s, u, p) {
  approach(s, u, p)
  return move(s, u, p)
}
function stepOff(s, u) {
  const step = M.moves(s, u.id).find(p => M.distance(p, u) === 1 &&
    !marks(s).some(q => same(p, q)) && M.atLayer(s, p.z).tiles[p.y][p.x] !== 'v')
  assert.ok(step)
  move(s, u, step)
}
function defeat(s, attacker, target) {
  target.hp = 1
  approach(s, attacker, target)
  const events = act(s, { kind: 'attack', id: attacker.id, target: target.id })
  assert.ok(events.some(e => e.kind === 'death' && e.id === target.id))
  return events
}

test('courier posts require the same runner in order and the letter is lost on death', () => {
  const s = start(4), [runner, other, replacement] = troops(s)
  const [first, second, third] = marks(s)
  enter(s, runner, first)
  assert.deepEqual(s.dispatch, { step: 1, carrier: runner.id })
  assert.ok(runner.acted)
  assert.equal(runner.mp, 0)
  assert.equal(M.moves(s, runner.id).length, 0)
  enter(s, other, second)
  assert.deepEqual(s.dispatch, { step: 1, carrier: runner.id })
  stepOff(s, other)
  nextRound(s)
  enter(s, runner, third)
  assert.equal(s.dispatch.step, 1)
  enter(s, runner, second)
  assert.equal(s.dispatch.step, 2)
  assert.equal(runner.mp, 0)
  assert.ok(runner.acted)
  end(s)
  const events = defeat(s, troops(s, 1)[0], runner)
  assert.ok(events.some(e => e.op === 'lost' && e.id === runner.id))
  assert.deepEqual(s.dispatch, { step: 0, carrier: 0 })
  end(s)
  enter(s, other, third)
  assert.equal(s.dispatch.step, 0)
  stepOff(s, other)
  for (const [i, p] of marks(s).entries()) {
    const letter = enter(s, replacement, p).find(e => e.op === 'letter')
    assert.equal(letter.index, i)
    assert.deepEqual(s.dispatch, { step: i + 1, carrier: replacement.id })
    if (i < 2) nextRound(s)
  }
  won(s)
})

test('the opening mine split secures the ore, the payroll and enough stone per turn to feed the furnaces', () => {
  const s = start(6)
  const [north, south, east] = marks(s)
  const miner = troops(s).find(u => u.type === 'miner')
  const rider = troops(s).find(u => u.type === 'rider')
  const smith = troops(s).find(u => u.type === 'smith')
  const purse = M.mapOf(s).loot.find(p => p.item === 'purse')
  const stone = M.ecoMarkers(s).find(p => p.kind === 'node' && p.type === 'stone' && p.x < 10)
  assert.equal(M.fortLevel(s, east), 1)
  assert.ok(M.economy.has(s, 1, 'forge'))
  const gold = s.gold[0]
  move(s, miner, purse)
  move(s, miner, north)
  move(s, rider, south)
  assert.equal(s.gold[0], gold + 12)
  assert.equal(M.economy.production(s).metal, 2)
  assert.ok(M.economy.production(s).stone < 3)
  move(s, smith, stone)
  assert.equal(M.economy.production(s).stone, 4)
  assert.equal(M.income(s), 11)
})

test('the foundry consumes three consecutive shipments and loses progress on a broken line', () => {
  const s = start(6), [a, b] = troops(s)
  const [one, two] = marks(s)
  s.gold[0] = 200
  for (const resource of Object.keys(M.ecoStock(s))) M.ecoStock(s)[resource] = 60
  const invest = (op, type) => act(s, { kind: 'economy', op, type })
  const ore = M.economy.production(s, 0).metal, gold = M.income(s, 0)
  enter(s, a, one)
  assert.equal(M.economy.production(s, 0).metal, ore + 1)
  assert.equal(M.income(s, 0), gold + 4)
  for (const type of ['mill', 'quarry', 'forge']) {
    invest('build', type)
    nextRound(s)
  }
  invest('capital', 'citadel')
  nextRound(s)
  assert.deepEqual(M.progress(s), { current: 0, required: 3 })
  enter(s, b, two)
  nextRound(s)
  assert.equal(s.firing, 0)
  invest('capital', 'citadel')
  assert.equal(M.capitalLevel(s), 3)
  nextRound(s)
  assert.equal(s.firing, 0, 'The old tier III objective cannot start the new foundry')
  invest('build', 'market')
  invest('build', 'academy')
  assert.equal(M.ecoCount(s), 5)
  nextRound(s)
  assert.equal(s.firing, 0, 'Five buildings still need a tier IV capital')
  invest('capital', 'citadel')
  assert.equal(M.capitalLevel(s), 4)
  assert.equal(s.phase, 'playing')
  const before = { ...M.ecoStock(s) }, income = M.economy.production(s, 0)
  nextRound(s)
  assert.equal(s.firing, 1)
  assert.equal(M.ecoStock(s).metal, before.metal + income.metal - 2)
  assert.equal(M.ecoStock(s).stone, before.stone + income.stone - 3)
  for (const [type, amount] of [['metal', 1], ['stone', 2]]) {
    const copy = clone(s)
    M.ecoStock(copy)[type] = amount
    nextRound(copy)
    assert.equal(copy.firing, 0, type)
    assert.equal(M.ecoStock(copy)[type], amount + income[type], 'A shortage consumes no materials')
  }
  const plot = M.ecoMarkers(s).find(p => p.kind === 'building' && !p.side && !s.units.some(u => same(u, p)))
  for (const target of [one, plot]) {
    const copy = clone(s)
    if (target === one) stepOff(copy, troops(copy)[0])
    end(copy)
    enter(copy, troops(copy, 1)[0], target)
    assert.equal(copy.firing, 0)
    assert.equal(M.foundryReady(copy), false)
    end(copy)
    assert.equal(copy.firing, 0)
  }
  nextRound(s)
  assert.equal(s.firing, 2)
  assert.equal(s.phase, 'playing')
  nextRound(s)
  won(s)
})

test('the boots on the pier get the shellback to Whitesand before a regular march can reach it', () => {
  const s = start(9), port = marks(s)[6]
  const turtle = troops(s).find(u => u.type === 'turtle')
  const boots = M.mapOf(s).loot.find(p => p.item === 'boots')
  move(s, turtle, boots)
  const slow = clone(s)
  nextRound(slow)
  assert.ok(!M.moves(slow, turtle.id).some(p => same(p, port)))
  act(s, { kind: 'equip', item: 'boots', id: turtle.id })
  nextRound(s)
  move(s, turtle, port)
  assert.equal(M.portYield(s, 0), 1)
})

test('the Coral Ports score only on a complete round, with a market bonus and a rival blockade', () => {
  const s = start(9), ports = marks(s), [goal, blockade] = M.mapOf(s).tradeGoal
  const build = { kind: 'economy', op: 'build', type: 'market' }
  act(s, build)
  assert.equal(M.portYield(s, 0), 0, 'A market alone has no cargo')
  assert.equal(M.portYield(s, 1), 3, 'Two rival ports plus their market')
  const stranded = clone(s)
  while (stranded.phase === 'playing') nextRound(stranded)
  assert.deepEqual(stranded.trade, [0, blockade])
  assert.equal(stranded.phase, 'lost')
  assert.equal(stranded.reason, 'blockade')
  const crew = troops(s)
  for (const [i, index] of [0, 1, 2, 5, 6].entries()) enter(s, crew[i], ports[index])
  assert.equal(M.portYield(s, 0), 6)
  end(s)
  assert.deepEqual(s.trade, [0, 0])
  end(s)
  assert.deepEqual(s.trade, [6, 3])
  assert.equal(s.phase, 'playing')
  const fewer = clone(s)
  stepOff(fewer, troops(fewer)[0])
  end(fewer)
  enter(fewer, troops(fewer, 1)[0], ports[0])
  end(fewer)
  assert.deepEqual(fewer.trade, [11, 7])
  while (fewer.trade[0] < goal && fewer.phase === 'playing') nextRound(fewer)
  assert.equal(fewer.phase, 'playing', 'Accumulated cargo alone does not secure enough signatures')
  while (s.trade[0] < goal && s.phase === 'playing') nextRound(s)
  won(s)
})

test('all five bells toggle their neighbours on each entry and the shortest plan solves the board', () => {
  const masks = [3, 7, 14, 28, 24]
  // Isolate the circuit from the garrison. The tactical replay tests the
  // guarded approach using the unchanged starting position.
  function clearCenter() {
    const s = start(7), p = marks(s)[2]
    const sentry = s.units.find(u => same(u, p))
    assert.ok(sentry?.side && sentry.guard)
    s.units = s.units.filter(u => u !== sentry)
    assert.ok(M.valid(s))
    return s
  }
  for (const [i, mask] of masks.entries()) {
    const s = clearCenter(), u = troops(s)[0], p = marks(s)[i]
    assert.equal(s.bells, 10)
    const events = enter(s, u, p)
    assert.ok(events.some(e => e.op === 'bell' && e.index === i))
    assert.equal(s.bells, 10 ^ mask)
    assert.equal(u.mp, 0)
    assert.equal(u.acted, false)
    nextRound(s)
    assert.equal(s.bells, 10 ^ mask)
    stepOff(s, u)
    move(s, u, p)
    assert.equal(s.bells, 10)
  }
  const s = clearCenter(), plan = M.ringPlan(s.bells)
  assert.deepEqual(plan, [1, 2, 3])
  for (const [i, bell] of plan.entries()) enter(s, troops(s)[i], marks(s)[bell])
  assert.equal(s.bells, 31)
  assert.deepEqual(M.ringPlan(s.bells), [])
  won(s)
})

test('a previous sky chord save still needs two rounds and resets on leaving a plinth', () => {
  const s = start(8), team = troops(s)
  delete s.fieldwork
  assert.equal(M.mapOf(s).fieldwork,undefined)
  for (const [i, p] of marks(s).entries()) enter(s, team[i], p)
  assert.equal(s.resonance, 0)
  end(s)
  assert.equal(s.resonance, 0)
  assert.ok(end(s).some(e => e.op === 'sustain' && e.rounds === 1))
  stepOff(s, team[0])
  assert.equal(s.resonance, 0)
  move(s, team[0], marks(s)[0])
  nextRound(s)
  assert.equal(s.phase, 'playing')
  assert.equal(s.resonance, 1)
  assert.ok(nextRound(s).some(e => e.op === 'sustain' && e.rounds === 2))
  won(s)
})

test('the ice boat can be sheltered by distinct patrols or by a prism on water',()=>{
  const s=start(5)
  assert.deepEqual(M.iceRisk(s),{gaps:[1,2],prism:false,damage:2})
  const idle=clone(s)
  for(let i=0;i<3;i++)nextRound(idle)
  assert.equal(idle.reason,'frozen')
  const archer=s.units.find(u=>u.type==='archer'&&!u.side)
  const coral=s.units.find(u=>u.type==='coral'&&!u.side)
  move(s,archer,{x:8,y:12,z:0})
  act(s,{kind:'equip',id:coral.id,item:'prism'})
  assert.equal(M.iceRisk(s).damage,2)
  move(s,coral,{x:9,y:10,z:0})
  assert.equal(M.iceRisk(s).damage,1)
  nextRound(s)
  assert.equal(s.fieldwork.cracks,1)
  const iron=s.units.find(u=>u.type==='ironwall')
  move(s,iron,M.mapOf(s).portals[0].a)
  act(s,{kind:'travel',id:iron.id})
  assert.equal(M.iceRisk(s).damage,0)
  nextRound(s)
  assert.equal(s.fieldwork.cracks,1)
  assert.equal(M.valid({...s,fieldwork:{kind:'ice',cracks:5}}),false)
})

test('a line unit can answer a flier on a ridge without occupying the instrument',()=>{
  const s=start(8)
  const ally=s.units.find(u=>!u.side&&u.type==='infantry')
  const foe=s.units.find(u=>u.side&&u.type==='falcon')
  Object.assign(ally,{x:13,y:10})
  Object.assign(foe,{x:12,y:10})
  const invoke=()=>M.forecast(s,foe,ally,M.stats(foe).attacks[0]).defender
  const base=invoke()
  move(s,troops(s)[0],marks(s)[0])
  end(s)
  const duel=invoke()
  assert.equal(duel.multiplier-base.multiplier,25)
  assert.ok(duel.counter>0)
  assert.ok(M.muted(s,2))
  assert.ok(M.distance(ally,marks(s)[2])>0)
  act(s,{kind:'attack',id:foe.id,target:ally.id,attack:0})
  assert.ok(M.finishedNote(s,2))
  assert.equal(s.resonance,1)
  end(s)
  assert.equal(s.resonance,1)
  const copy=clone(s)
  copy.fieldwork.notes=0
  assert.equal(M.valid(copy),false)
  stepOff(s,troops(s)[0])
  assert.equal(s.resonance,1)
})

test('an unanswered enemy bass breaks the strings, a contested sky seat cannot score passively',()=>{
  const s=start(8)
  const empty=clone(s)
  for(let i=0;i<3;i++)nextRound(empty)
  assert.equal(empty.reason,'discord')
  const players=troops(s)
  for(const i of [0,1])enter(s,players[i],marks(s)[i])
  assert.ok(M.muted(s,1))
  nextRound(s)
  assert.equal(s.resonance,0)
  s.units=s.units.filter(u=>!u.side||u.type==='leader')
  nextRound(s)
  assert.equal(s.resonance,1)
  stepOff(s,players[1])
  enter(s,players[2],marks(s)[2])
  assert.ok(M.muted(s,2),'The third-round tempest contests the treble')
  nextRound(s)
  assert.equal(s.resonance,1)
  s.units=s.units.filter(u=>!u.side||u.type==='leader')
  nextRound(s)
  won(s)
})

test('an eastern rider and a palisade can prepare a signal in one round',()=>{
  const s=start(11),p=marks(s)[1],stag=troops(s).find(u=>u.type==='stag')
  move(s,stag,M.mapOf(s).loot.find(p=>p.item==='bell'))
  act(s,{kind:'equip',id:stag.id,item:'bell'})
  enter(s,stag,p)
  assert.equal(M.stackRate(s,p),2)
  act(s,{kind:'economy',op:'fortify',type:'village',...pos(p)})
  assert.equal(M.stackRate(s,p),3)
  nextRound(s)
  assert.deepEqual(s.fieldwork.fuel,[0,3,0])
  assert.equal(s.signals,0)
  assert.equal(M.valid({...s,fieldwork:{kind:'pyre',fuel:[0,4,0]}}),false)
})

test('wind dew allows the eastern outrider to gather both supplies and a fragment before taking the post', () => {
  const s = start(11), east = marks(s)[1]
  const stag = troops(s).find(u => u.type === 'stag'), loot = M.mapOf(s).loot
  for (const item of ['elixir', 'bell', 'fragment']) move(s, stag, loot.find(p => p.item === item && p.x > 20))
  assert.equal(M.fragments(s), 1)
  assert.equal(s.bag.bell, 1)
  assert.ok(!M.moves(s, stag.id).some(p => same(p, east)))
  act(s, { kind: 'use', item: 'elixir', id: stag.id })
  move(s, stag, east)
  assert.equal(s.villages[M.villageKey(east)], 0)
  assert.equal(s.signals, 0, 'The post must still be held at the muster')
})

test('the dusk wall checks each village separately on rounds four, seven and ten', () => {
  for (let mask = 0; mask < 8; mask++) {
    const s = start(11), team = troops(s)
    for (const [i, p] of marks(s).entries()) if (mask & (1 << i)) enter(s, team[i], p)
    const waves = M.mapOf(s).waves
    const friendly = waves.filter(w => w.requires !== undefined)
    assert.deepEqual(friendly.map(w => [w.round, w.requires]), [[4, 0], [7, 1], [10, 2]])
    while (s.round < 10 && s.phase === 'playing') {
      const events = nextRound(s)
      const arrivals = events.filter(e => e.kind === 'recruit').map(e => s.units.find(u => u.id === e.id))
      if (s.phase === 'lost') {
        assert.equal(s.reason, 'signals')
        assert.equal(arrivals.length, 0, 'The last missed signal ends play before new waves')
        assert.equal(s.round, mask & 3 ? 9 : 6)
        break
      }
      const expected = waves.filter(w => w.round === s.round &&
        (w.requires === undefined || mask & (1 << w.requires))).flatMap(w => w.spawns)
      const describe = u => [u.side, u.type, M.villageKey(u)]
      assert.deepEqual(arrivals.map(describe), expected.map(describe), 'Ownership ' + mask + ', round ' + s.round)
      assert.ok(arrivals.filter(u => !u.side).every(u => !u.acted && u.mp > 0))
    }
    const enough = [3, 5, 6, 7].includes(mask)
    assert.equal(s.signals, s.round === 6 ? mask & 3 : mask)
    assert.equal(s.phase, enough ? 'playing' : 'lost')
    if (enough) {
      while (s.phase === 'playing') nextRound(s)
      won(s)
    }
  }
})

test('front records cannot claim production, shipments or unlit signals before a round has elapsed', () => {
  const probes = [
    [6, 'firing', [null, -1, 1, 0.5, 4]],
    [9, 'trade', [null, [0], [0, 1], [0, 0, 0], [0.5, 0], [-1, 0]]],
    [11, 'signals', [null, -1, 1, 2, 4, 7]],
  ]
  for (const [chapter, field, values] of probes) {
    const s = start(chapter)
    assert.ok(M.valid(s))
    for (const invalid of [undefined, ...values]) assert.ok(!M.valid({ ...s, [field]: invalid }))
    const other = start(chapter === 6 ? 9 : 6)
    assert.ok(!M.valid({ ...other, [field]: s[field] }))
  }
})

test('each winch immediately weakens the lord and stops only its own scheduled waves until recaptured', () => {
  const s = start(10)
  const [east, west] = marks(s)
  const king = s.units.find(u => u.side && u.type === 'leader')
  const gunner = troops(s).find(u => u.type === 'runist')
  const [eastTeam, westTeam] = troops(s).filter(u => !u.z)
  const raider = troops(s, 1).find(u => !u.z)
  approach(s, gunner, king)
  const hit = () => M.preview(s, gunner.id, king.id).attacker
  const protectedHit = hit()
  assert.equal(M.supplyArmor(s), 40)
  enter(s, eastTeam, east)
  assert.equal(M.supplyArmor(s), 20)
  const one = hit()
  assert.ok(one.damage > protectedHit.damage)
  assert.equal(one.chance, protectedHit.chance)
  const wave = turn => {
    let events
    while (s.round < turn) events = nextRound(s)
    return events.filter(e => e.kind === 'recruit').length
  }
  assert.equal(wave(5), 0)
  assert.equal(wave(7), 2)
  enter(s, westTeam, west)
  assert.equal(M.supplyArmor(s), 0)
  assert.ok(hit().damage > one.damage)
  stepOff(s, eastTeam)
  end(s)
  enter(s, raider, east)
  assert.equal(M.supplyArmor(s), 20)
  end(s)
  assert.equal(hit().multiplier, one.multiplier)
  assert.equal(wave(9), 2)
  assert.equal(wave(11), 0)
})

test('the eclipse court can relieve both flanks and win by taking the abandoned player keep', () => {
  const s = start(12)
  const lord = s.units.find(u => !u.side && u.type === 'leader')
  const keep = pos(lord)
  const rider = troops(s, 1).find(u => u.type === 'rider')
  assert.equal(M.supplyArmor(s), 40)
  let arrivals = 0
  while (s.round < 7) arrivals += nextRound(s).filter(e => e.kind === 'recruit').length
  assert.equal(arrivals, 4)
  stepOff(s, lord)
  end(s)
  enter(s, rider, keep)
  assert.equal(s.phase, 'lost')
  assert.equal(s.reason, 'fort')
})

test('XII — a held seal turns an actual relief column without editing later waves',()=>{
  const s=start(12),[under,sky]=marks(s)
  s.units=s.units.filter(u=>!same(u,under)&&!same(u,sky))
  const armor=troops(s).find(u=>u.type==='ironwall')
  const archer=troops(s).find(u=>u.type==='archer')
  enter(s,armor,under)
  enter(s,archer,sky)
  assert.equal(M.sealEnvoy(s,0),armor)
  assert.equal(M.sealEnvoy(s,1),archer)
  while(s.round<4)nextRound(s)
  assert.ok(M.operationReserved(s,armor))
  const wait=clone(s)
  stepOff(s,armor)
  const cut=nextRound(s)
  assert.equal(cut.filter(e=>e.op==='intercept').length,1)
  assert.ok(!cut.some(e=>e.kind==='recruit'))
  for(const turn of [5,7]){
    let events
    while(wait.round<turn)events=nextRound(wait)
    const force=events.filter(e=>e.kind==='recruit').map(e=>wait.units.find(u=>u.id===e.id))
    const wave=M.mapOf(wait).waves.find(w=>w.round===turn)
    assert.equal(events.find(e=>e.op==='defect').count,2)
    assert.deepEqual(force.map(u=>u.type),wave.spawns.map(u=>u.type))
    assert.ok(force.every(u=>!u.side&&!u.acted&&u.mp>0))
    assert.ok(wave.spawns.every(u=>u.side===1))
  }
})

test('eclipse accepts the seals and commander in either order and ends ambushes when the commander falls', () => {
  for (const commanderFirst of [false, true]) {
    const s = start(12), [a, b, fighter] = troops(s)
    const [under, sky] = marks(s)
    const commander = s.units.find(u => u.side && u.type === 'leader')
    for (const seal of [under,sky]) {
      const guard = s.units.find(u => same(u,seal))
      assert.ok(guard?.guard)
      s.units = s.units.filter(u => u !== guard)
    }
    if (commanderFirst) defeat(s, fighter, commander)
    else {
      enter(s, a, under)
      enter(s, b, sky)
      assert.equal(s.seals, 3)
    }
    assert.equal(M.landmarkDone(s, 2), commanderFirst)
    assert.equal(s.phase, 'playing')
    const [wave] = M.mapOf(s).waves
    let events
    while (s.round < wave.round) events = nextRound(s)
    assert.equal(events.filter(e => e.kind === 'recruit').length, 0, "Killing the lord or opening the seal cuts off this wave")
    if (commanderFirst) {
      enter(s, b, sky)
      assert.equal(s.seals, 2)
      assert.equal(s.phase, 'playing')
      enter(s, a, under)
    } else defeat(s, fighter, commander)
    won(s)
  }
})

test('save validation rejects missing, foreign, impossible and prematurely complete objective states', () => {
  for (const [chapter, field, corrupt] of [
    [4, 'dispatch', [null, { step: 1, carrier: 0 }, { step: 1, carrier: 999 }, { step: 4, carrier: 1 }]],
    [6, 'eco', [null]],
    [7, 'bells', [-1, 1, 10.5, 31, 32]],
    [8, 'resonance', [-1, 1, 2, 3]],
    [12, 'seals', [-1, 1.5, 4]],
  ]) {
    const s = start(chapter)
    assert.ok(M.valid(s))
    for (const value of [undefined, ...corrupt]) assert.equal(M.valid({ ...s, [field]: value }), false)
    assert.equal(M.valid({ ...s, phase: 'won', reason: M.mapOf(s).mission }), false)
    if (field !== 'eco') assert.equal(M.valid({ ...start(11), [field]: s[field] }), false)
  }
  const s = start(4)
  assert.equal(M.valid({ ...s, dispatch: { step: 1, carrier: troops(s, 1)[0].id } }), false)
})
