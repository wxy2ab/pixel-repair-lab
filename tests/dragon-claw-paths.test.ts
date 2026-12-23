import assert from 'node:assert/strict'
import test from 'node:test'
import { BUILDS, buildById, coreForLevel, LEVEL_HP, MAX_CORE, MAX_LEVEL, researchById, unitById, UNITS } from '../src/web/minigames/dragon-claw/content'
import { Battle, STEP, waiting, type Struct } from '../src/web/minigames/dragon-claw/engine'
import { artById, forge, noPerk, PATHS, pathsOf, PERK, perkOf, tell, times } from '../src/web/minigames/dragon-claw/paths'
import { SCHOOLS } from '../src/web/minigames/dragon-claw/schools'
import type { BattleConfig, Perk, Side, SideSetup } from '../src/web/minigames/dragon-claw/types'

const run = (battle: Battle, seconds: number) => { for (let i = 0; i < seconds / STEP && battle.winner === null; i++) battle.step() }
/** A quiet field where nobody earns or builds, with purses that never run dry. */
function field(change: Partial<BattleConfig> = {}) {
  const side = (): SideSetup => ({ gold: 1e6, eco: 0, points: 0, slots: 6 }), battle = new Battle({ map: 'meadow', sides: [side(), side()], ...change }, 7)
  for (const own of battle.sides) own.core.level = MAX_CORE
  return battle
}
const put = (battle: Battle, side: Side, id: string): Struct => {
  const index = battle.slots[side].findIndex(s => !s.struct), { after } = buildById.get(id)!
  if (after) battle.sides[side].built.add(after)
  assert.equal(battle.build(side, index, id), null, id)
  return battle.slots[side][index].struct!
}
/** A building at the last level with a direction and as many ranks of its skills as asked for. */
function crown(battle: Battle, id: string, way: string, ranks: Record<string, number> = {}) {
  const s = put(battle, buildById.get(id)!.side, id)
  while (s.level < MAX_LEVEL) assert.equal(battle.upgrade(s, way), null, `${id} ${s.level}`)
  for (const [art, n] of Object.entries(ranks)) for (let k = 0; k < n; k++) teach(battle, s, art)
  return s
}
function teach(battle: Battle, s: Struct, art: string) {
  assert.equal(battle.study(s, `${s.def!.id}.${s.path!.id}.${art}`), null, art)
  s.queue[s.queue.length - 1].left = 0
  battle.step()
}
const camps = BUILDS.filter(b => b.unit), engines = BUILDS.filter(b => b.weapon), foe = (side: Side) => (1 - side) as Side
const plain = ['warden', 'talon'] as const

test('every camp and every attack building has two or three directions with two to five skills of their own', () => {
  for (const def of BUILDS) {
    const ways = pathsOf(def.id)
    if (!def.unit && !def.weapon) { assert.equal(ways.length, 0, def.id); continue }
    assert.ok(ways.length >= 2 && ways.length <= 3, `${def.id}: ${ways.length} directions`)
    assert.equal(new Set(ways.map(w => w.school)).size, ways.length, `${def.id}: two directions would look the same`)
    for (const way of ways) {
      assert.ok(way.arts.length >= 2 && way.arts.length <= 5, `${def.id}.${way.id}: ${way.arts.length} skills`)
      assert.ok(SCHOOLS[way.school])
      assert.equal(new Set(way.arts.map(a => a.name.zh)).size, way.arts.length)
      for (const art of way.arts) assert.ok(art.ranks >= 1 && art.ranks <= 3 && artById.get(art.id)!.path === way)
    }
  }
  assert.equal(new Set(PATHS.flatMap(p => p.arts.map(a => a.id))).size, PATHS.flatMap(p => p.arts).length)
  // A skill belongs to its direction: no two directions of a building teach the same set of things.
  for (const def of [...camps, ...engines]) {
    const sets = pathsOf(def.id).map(p => p.arts.map(a => Object.keys(a.perk).sort().join('+')).sort().join(' '))
    assert.equal(new Set(sets).size, sets.length, def.id)
  }
})

test('a direction promises only what its building can do, in words made from the numbers', () => {
  const both: (keyof Perk)[] = ['damage', 'pace', 'area', 'slow', 'burn']
  const troop: (keyof Perk)[] = [...both, 'reach', 'hp', 'speed', 'squad', 'siege', 'pierce', 'flak', 'leech', 'guard', 'thorns', 'regen', 'rage', 'finish', 'sweep', 'slam', 'again', 'blast', 'rise', 'heal', 'aura', 'drive', 'shelter', 'snag', 'escort']
  const engine: (keyof Perk)[] = [...both, 'reach', 'raze', 'twin', 'chain', 'mark', 'push', 'jam', 'spread', 'core', 'raise', 'screen', 'mend']
  for (const way of PATHS) {
    const def = buildById.get(way.build)!, unit = def.unit ? unitById.get(def.unit)! : null, legal = new Set(unit ? troop : engine)
    for (const perk of [way.perk, ...way.arts.map(a => a.perk)]) {
      const name = `${way.build}.${way.id}`, keys = Object.keys(perk) as (keyof Perk)[]
      assert.ok(keys.length, name)
      for (const key of keys) {
        assert.ok(legal.has(key), `${name}: ${key} does nothing here`)
        if (key === 'slam' || key === 'again') assert.ok(unit!.charge, `${name}: no charge to improve`)
        if (key === 'heal') assert.ok(unit!.heal, name)
        if (key === 'aura' || key === 'drive') assert.ok(unit!.aura, name)
        if (key === 'raze') assert.ok(def.weapon!.raze, `${name}: never hits buildings`)
        if (key === 'escort' || key === 'raise') assert.ok(unitById.get(way.escort!)!.side === def.side, name)
      }
      const words = tell(perk, def, way)
      for (const text of [words.zh, words.en]) assert.ok(text && !/NaN|undefined|Infinity/.test(text), `${name}: ${text}`)
    }
    for (const art of way.arts) for (let n = 1; n <= art.ranks; n++) assert.doesNotMatch(tell(times(art.perk, n), def, way).zh, /\d\.\d{3,}/)
  }
  assert.match(tell({ leech: .1 }, buildById.get('talons')!).zh, /10%/)
  assert.match(tell({ chain: 3 }, buildById.get('wyverns')!).en, new RegExp(`leaps on 3 times.* ${PERK.chain * 100}% damage`))
})

test('level 5 asks for a direction, takes it for good and needs a grown core', () => {
  const battle = field(), s = put(battle, 0, 'talons'), other = put(battle, 0, 'talons')
  while (s.level < MAX_LEVEL - 1) assert.equal(battle.upgrade(s), null)
  const gold = battle.sides[0].gold
  assert.equal(battle.upgrade(s), 'path')
  assert.equal(battle.upgrade(s, 'winter'), 'path', 'a direction of another building')
  assert.equal(battle.sides[0].gold, gold, 'nothing is paid for a refusal')
  battle.sides[0].core.level = coreForLevel(MAX_LEVEL) - 1
  assert.equal(battle.upgrade(s, 'phalanx'), 'core')
  battle.sides[0].core.level = MAX_CORE
  assert.equal(battle.upgrade(s, 'phalanx'), null)
  assert.equal(s.level, MAX_LEVEL)
  assert.equal(s.path!.id, 'phalanx')
  assert.equal(Math.round(s.max), Math.round(s.def!.hp * LEVEL_HP[MAX_LEVEL - 1]))
  assert.equal(battle.upgradePrice(s), null)
  assert.equal(battle.upgrade(s, 'blood'), 'max')
  assert.equal(battle.study(s, 'talons.blood.thirst'), 'unknown', 'a skill of the direction not taken')
  assert.equal(battle.study(other, 'talons.phalanx.scales'), 'unknown', 'a camp without a direction')
  assert.equal(battle.study(s, 'talons.phalanx.scales'), null)
})

test('skills are paid at once, learned one after the other and stop at their last rank', () => {
  const battle = field(), s = crown(battle, 'talons', 'phalanx'), own = battle.sides[0], id = (art: string) => 'talons.phalanx.' + art
  let gold = own.gold
  const prices: number[] = []
  for (const art of ['scales', 'scales', 'spikes', 'scales', 'unbroken']) {
    const price = battle.artPrice(s, id(art))!
    assert.equal(battle.study(s, id(art)), null)
    assert.equal(own.gold, gold - price)
    gold = own.gold; prices.push(price)
  }
  assert.ok(prices[0] < prices[1] && prices[1] < prices[3], 'every rank costs more')
  assert.equal(battle.study(s, id('scales')), 'done', 'three ranks are all there are')
  assert.equal(battle.artPrice(s, id('unbroken')), null)
  assert.deepEqual(s.queue.map(p => p.id), ['scales', 'scales', 'spikes', 'scales', 'unbroken'].map(id))
  const [first, second] = s.queue, left = second.left
  run(battle, first.total * .5)
  assert.ok(first.left < first.total && second.left === left, 'only the first in line is worked on')
  assert.deepEqual(s.ranks, {})
  run(battle, first.total * .5 + .5)
  assert.deepEqual(s.ranks, { [id('scales')]: 1 })
  assert.equal(s.queue[0], second)
  for (const o of battle.structs) o.hp = o.max
  while (s.queue.length) { s.hp = s.max; battle.sides[1].core.hp = battle.sides[1].core.max; battle.step() }
  assert.deepEqual(s.ranks, { [id('scales')]: 3, [id('spikes')]: 1, [id('unbroken')]: 1 })
  // What is not worth its price is never sold: an empty purse is told so.
  own.gold = 0
  assert.equal(battle.study(s, id('spikes')), 'gold')
})

test('a hall takes several projects at once: paid now, researched in order, chains included', () => {
  const battle = field(), own = battle.sides[0], hall = put(battle, 0, BUILDS.find(b => b.side === 0 && b.research?.some(id => researchById.get(id)!.after))!.id)
  const next = hall.def!.research!.map(id => researchById.get(id)!).find(r => r.after && hall.def!.research!.includes(r.after))!, first = researchById.get(next.after!)!
  const third = hall.def!.research!.map(id => researchById.get(id)!).find(r => !r.after && r !== first)!
  assert.equal(battle.research(hall, next.id), 'after', 'its base is neither done nor in line')
  const gold = own.gold
  assert.equal(battle.research(hall, first.id), null)
  assert.equal(battle.research(hall, third.id), null, 'one project under way does not shut out the others')
  assert.equal(battle.research(hall, next.id), null, 'its base will be finished first')
  assert.equal(own.gold, gold - first.cost - third.cost - next.cost)
  assert.equal(battle.research(hall, third.id), 'busy', 'not twice')
  assert.deepEqual(hall.queue.map(p => p.id), [first.id, third.id, next.id])
  const finished: string[] = []
  battle.drawing = true
  for (let i = 0; i < 400 / STEP && hall.queue.length; i++) { battle.fx.length = 0; hall.hp = hall.max; battle.step(); for (const e of battle.fx) if (e.k === 'research') finished.push(e.id) }
  assert.deepEqual(finished, [first.id, third.id, next.id])
  assert.ok(own.done.has(next.id))
  own.gold = 5
  const poor = hall.def!.research!.find(id => !own.done.has(id) && !researchById.get(id)!.after)
  if (poor) assert.equal(battle.research(hall, poor), 'gold')
})

test('tearing a hall down returns half of the running project and all of the waiting ones', () => {
  const battle = field(), hall = put(battle, 0, 'smith'), bare = battle.refund(hall), list = hall.def!.research!.map(id => researchById.get(id)!).filter(r => !r.after).slice(0, 3)
  for (const r of list) assert.equal(battle.research(hall, r.id), null)
  assert.equal(waiting(hall), list[1].cost + list[2].cost)
  assert.ok(Math.abs(battle.refund(hall) - bare - list[0].cost * .5 - list[1].cost - list[2].cost) <= 1)
  const gold = battle.sides[0].gold, back = battle.refund(hall)
  assert.equal(battle.demolish(hall), null)
  assert.equal(battle.sides[0].gold, gold + back)
  assert.equal(battle.research(put(battle, 0, 'smith'), list[0].id), null, 'the project can be ordered anew')
})

/** Two soldiers face each other, one of them from a camp with the given gifts; everything else stands still. */
function duel(perk: Partial<Perk>, own: string, other: string, side: Side = 0, more: Partial<Perk> = {}) {
  const battle = field(), broods = Reflect.get(battle, 'broods') as Perk[]
  // Grown cores raise towers that would join in.
  for (const own of battle.sides) own.core.level = 1
  broods.push({ ...noPerk(), ...perk }, { ...noPerk(), ...more })
  battle.kin.push(PATHS[0], PATHS[0])
  const dir = side ? -1 : 1, y = 23
  const me = battle.spawn(own, side, 42 - dir * .5, y, -1, 3, 1), you = battle.spawn(other, foe(side), 42 + dir * .5, y, -1, 3, 2)
  // Charges are tested on their own.
  battle.primed[me] = battle.primed[you] = 0
  return { battle, me, you }
}
/** Health the enemy lost, and the own soldier, after some seconds. */
function clash(perk: Partial<Perk>, own = 'talon', other = 'titan', seconds = 4, wound = 1) {
  const { battle, me, you } = duel(perk, own, other)
  battle.hp[me] = battle.max[me] = 5000 * (1 + (perk.hp ?? 0)); battle.hp[you] = 5000 * wound; battle.max[you] = 5000
  battle.hp[me] *= perk.leech || perk.rage || perk.regen ? .5 : 1
  const mine = battle.hp[me], yours = battle.hp[you]
  run(battle, seconds)
  return { dealt: yours - battle.hp[you], lost: mine - battle.hp[me] }
}

test('skills of soldiers do what they say', () => {
  const heavy = UNITS.find(u => u.armor === 'heavy' && u.side === 1)!.id, base = clash({}, 'talon', heavy), near = (a: number, b: number, what: string) => assert.ok(Math.abs(a / b - 1) < .03, `${what}: ${a.toFixed(1)} instead of ${b.toFixed(1)}`)
  assert.ok(base.dealt > 0 && base.lost > 0)
  near(clash({ damage: .3 }, 'talon', heavy).dealt, base.dealt * 1.3, 'damage')
  near(clash({ pierce: .3 }, 'talon', heavy).dealt, base.dealt * 1.3, 'pierce')
  near(clash({ guard: .2 }, 'talon', heavy).lost, base.lost * .8, 'guard')
  near(clash({ thorns: .5 }, 'talon', heavy).dealt - base.dealt, base.lost * .5, 'thorns')
  near(clash({ finish: .5 }, 'talon', heavy, 4, .3).dealt, clash({}, 'talon', heavy, 4, .3).dealt * 1.5, 'finish')
  near(clash({ finish: .5 }, 'talon', heavy).dealt, base.dealt, 'finish leaves healthy enemies alone')
  near(clash({ rage: .4 }, 'talon', heavy).dealt, base.dealt * 1.2, 'rage at half health')
  near(base.lost - clash({ leech: .5 }, 'talon', heavy).lost, base.dealt * .5, 'leech')
  assert.ok(clash({ regen: .01 }, 'talon', heavy).lost < base.lost - 5000 * .01 * 3, 'regen')
  assert.ok(clash({ burn: 20 }, 'talon', heavy).dealt > base.dealt + 40, 'burning goes on between the blows')
})

test('hits that slow, sweep and scorch reach whom they should', () => {
  const { battle, you } = duel({ slow: .3 }, 'talon', 'warden')
  battle.hp[you] = battle.max[you] = 5000
  run(battle, 2)
  assert.ok(battle.slow[you] > battle.time, 'slowed')
  const crowd = (perk: Partial<Perk>) => {
    const { battle, you, me } = duel(perk, 'talon', 'warden'), beside = battle.spawn('warden', 1, 42.6, 24, -1, 3)
    for (const i of [me, you, beside]) battle.hp[i] = battle.max[i] = 5000
    run(battle, 1.5)
    return 10000 - battle.hp[you] - battle.hp[beside]
  }
  assert.ok(crowd({ sweep: .6 }) > crowd({}) * 1.4)
})

test('a fallen soldier can rise once, or take the enemy along', () => {
  const { battle, me } = duel({ rise: .4 }, 'talon', 'warden')
  battle.hp[me] = 1
  run(battle, 1.5)
  assert.ok(battle.alive[me], 'stands up again')
  assert.ok(battle.hp[me] <= battle.max[me] * .4)
  battle.hp[me] = 1
  run(battle, 3)
  assert.ok(!battle.alive[me], 'but only once')
  const last = duel({ blast: 60 }, 'talon', 'warden')
  last.battle.hp[last.me] = 1; last.battle.hp[last.you] = last.battle.max[last.you] = 900
  const plainly = duel({}, 'talon', 'warden')
  plainly.battle.hp[plainly.me] = 1; plainly.battle.hp[plainly.you] = plainly.battle.max[plainly.you] = 900
  run(last.battle, 2); run(plainly.battle, 2)
  assert.ok(plainly.battle.hp[plainly.you] - last.battle.hp[last.you] > 40)
})

test('whoever has marched out already learns along with the camp, and other camps do not', () => {
  const battle = field(), s = crown(battle, 'talons', 'phalanx'), other = put(battle, 0, 'talons')
  run(battle, 4)
  const mine: number[] = [], theirs: number[] = []
  for (let i = 0; i < battle.top; i++) if (battle.alive[i] && battle.side[i] === 0) (battle.brood[i] === s.brood ? mine : theirs).push(i)
  assert.ok(mine.length > 5 && theirs.length > 0 && other.brood === 0)
  assert.ok(Math.abs(battle.max[mine[0]] / battle.max[theirs[0]] - 1.2) < 1e-4)
  assert.equal(battle.kin[s.brood]!.id, 'phalanx')
  const broods = Reflect.get(battle, 'broods') as Perk[]
  assert.equal(broods[s.brood].guard, 0)
  teach(battle, s, 'scales'); teach(battle, s, 'scales')
  assert.equal(broods[s.brood].guard, .14)
  assert.deepEqual(broods[0], noPerk())
})

test('companions march with the squads and come from the army of the camp', () => {
  for (const [id, way, art, unit, per] of [['rams', 'fort', 'crew', 'talon', 1], ['talons', 'swarm', 'pack', 'wolf', .25]] as const) {
    const battle = field(), s = crown(battle, id, way, { [art]: 1 }), type = UNITS.findIndex(u => u.id === unit), made = () => { let n = 0; for (let i = 0; i < battle.top; i++) if (battle.alive[i] && battle.type[i] === type && battle.brood[i] === 0 && battle.side[i] === 0) n++; return n }
    let squads = 0
    battle.drawing = true
    while (squads < 8) { battle.fx.length = 0; s.hp = s.max; battle.sides[1].core.hp = battle.sides[1].core.max; battle.step(); squads += battle.fx.filter(e => e.k === 'squad').length; for (let i = 0; i < battle.top; i++) if (battle.alive[i]) battle.hp[i] = battle.max[i] = 1e5 }
    assert.ok(Math.abs(made() - squads * per) <= 1, `${id}: ${made()} companions in ${squads} squads`)
  }
})

test('charges come back with the skill that wheels the riders about', () => {
  const charges = (perk: Partial<Perk>) => {
    const { battle, me } = duel(perk, 'wolf', 'warden')
    battle.drawing = true; battle.primed[me] = 1
    let n = 0
    for (let i = 0; i < 30 / STEP; i++) {
      for (let j = 0; j < battle.top; j++) if (battle.alive[j]) battle.hp[j] = battle.max[j]
      battle.fx.length = 0; battle.step()
      n += battle.fx.filter(e => e.k === 'slam').length
      if (i % 90 === 0) battle.spawn('warden', 1, battle.x[me] + 1, battle.y[me], -1, 1)
    }
    return n
  }
  assert.equal(charges({}), 1)
  assert.ok(charges({ again: 2 }) >= 3)
})

/** A battery of a direction against a patch of sturdy enemies; returns what one volley did. */
function volley(id: string, way: string, ranks: Record<string, number> = {}, seconds = 9) {
  const battle = field(), side = buildById.get(id)!.side, s = crown(battle, id, way, ranks), dir = side ? -1 : 1
  battle.drawing = true
  const mob: number[] = []
  for (let i = 0; i < 40; i++) { const j = battle.spawn(plain[side], foe(side), s.x + dir * (10 + i % 8 * 1.1), s.y - 3 + Math.floor(i / 8) * 1.4, -1, 1); battle.hp[j] = battle.max[j] = 1e5; mob.push(j) }
  s.clock = 99
  const events: string[] = []
  for (let i = 0; i < seconds / STEP; i++) { battle.fx.length = 0; battle.step(); events.push(...battle.fx.filter(e => !['launch', 'twin'].includes(e.k) || e.n === s.id).map(e => e.k)) }
  return { battle, s, mob, events, count: (k: string) => events.filter(e => e === k).length }
}

test('attack buildings strike twice, leap on, throw back, mark and set alight', () => {
  const flight = volley('wyverns', 'flight', { wing: 1 })
  assert.equal(flight.count('twin'), flight.count('launch') * 2)
  const storm = volley('wyverns', 'storm')
  assert.ok(storm.count('arc') >= 3 && storm.count('arc') <= 3 * storm.count('launch'))
  assert.ok(volley('wyverns', 'gust').count('gust') > 0)
  const marked = volley('drakes', 'terror', {}, 3)
  assert.ok(marked.mob.some(j => marked.battle.marked[j] > marked.battle.time))
  const lit = volley('emperors', 'pyre', {}, 4)
  assert.ok(lit.battle.zones.some(z => z.dps >= 14))
  assert.ok(volley('loongs', 'rain').count('rain') > 0)
})

test('an engine that silences stops nests and halls too, and the risen climb out where the bone dragon strikes', () => {
  const battle = field(), s = crown(battle, 'meteors', 'heart', { daze: 3 }), prey = put(battle, 0, 'wyverns')
  prey.hp = prey.max = 1e6
  s.clock = 99
  while (battle.time >= prey.jamUntil && battle.time < 30) { s.hp = s.max; battle.step() }
  assert.ok(prey.jamUntil > battle.time + 3, 'silenced')
  const clock = prey.clock
  battle.step()
  assert.equal(prey.clock, clock, 'it does not even reload')
  const grave = field(), bones = crown(grave, 'bones', 'risen', { graves: 1 })
  put(grave, 0, 'talons').max = 1e6
  grave.structs.find(o => o.def?.id === 'talons')!.hp = 1e6
  bones.clock = 99; grave.drawing = true
  let risen = 0
  for (let i = 0; i < 12 / STEP; i++) { grave.fx.length = 0; grave.step(); risen += grave.fx.filter(e => e.k === 'raise').length }
  assert.ok(risen >= 2)
})

test('the sky shield shoots down about as many shots as it promises, and none without the skill', () => {
  const rate = (way: string, ranks: Record<string, number>) => {
    const battle = field(), nest = crown(battle, 'drakes', 'inferno'), s = crown(battle, 'storms', way, ranks)
    battle.drawing = true
    let shot = 0, stopped = 0
    for (let i = 0; i < 1400 / STEP && shot < 260; i++) {
      battle.fx.length = 0
      for (const o of battle.structs) { o.hp = o.max; if (o.kind === 'bastion') o.alive = false }
      if (i % 30 === 0) for (let k = 0; k < 3; k++) battle.spawn('talon', 0, s.x + 6, s.y + k, -1, 1)
      // The nest never rests; the shield is always loaded and never gets to shoot itself.
      nest.clock = 99; s.clock = s.arms!.cooldown * .9
      battle.step()
      for (const e of battle.fx) { if (e.k === 'launch' && e.n === nest.id) shot++; if (e.k === 'screen') stopped++ }
      if (i % 60 === 0) for (let j = 0; j < battle.top; j++) if (battle.alive[j]) battle.hp[j] = 0
    }
    return stopped / shot
  }
  assert.equal(rate('pierce', {}), 0)
  const want = PATHS.find(p => p.build === 'storms' && p.id === 'shield')!, high = perkOf(want, { 'storms.shield.watch': 3 }).screen, got = rate('shield', { watch: 3 })
  assert.ok(Math.abs(got - high) < .12, `${got.toFixed(2)} instead of ${high.toFixed(2)}`)
})

test('forging leaves the plan of the building alone and never slows to a halt', () => {
  for (const def of engines) for (const way of pathsOf(def.id)) {
    const before = JSON.stringify(def.weapon), arms = forge(def.weapon!, perkOf(way, Object.fromEntries(way.arts.map(a => [a.id, a.ranks]))), way)
    assert.equal(JSON.stringify(def.weapon), before)
    assert.ok(arms.cooldown > 0 && arms.cooldown <= def.weapon!.cooldown && arms.range >= def.weapon!.range && (arms.slow?.[0] ?? 0) <= .85, `${def.id}.${way.id}`)
    assert.ok((arms.screen ?? 0) <= .6)
  }
  assert.ok(PERK.twin < 1 && PERK.chain < 1)
})
