// The war horn, the ways troops fight, the commands, raids and the cracks of the crystal.
import assert from 'node:assert/strict'
import test from 'node:test'
import { Autopilot } from '../src/web/minigames/horde-rush/autopilot'
import { ALLY, FOE } from '../src/web/minigames/horde-rush/crowd'
import { Battle, DT, type Fx, type Saved } from '../src/web/minigames/horde-rush/engine'
import { nearestOn, straightRoute } from '../src/web/minigames/horde-rush/ground'
import { endlessDef, FORCE, levelDef, type LevelDef } from '../src/web/minigames/horde-rush/levels'
import { CORE, LIMITS, RESEARCH } from '../src/web/minigames/horde-rush/tech'
import { BACK, commandWait, COMMANDS, COVER, CRACKS, edge, FRONT, SIDE, STANCES, STANCE_PLANS, surprise, type Stance } from '../src/web/minigames/horde-rush/tactics'
import { UNITS } from '../src/web/minigames/horde-rush/units'
import { alone, bodies, field, raise, roadside, run, type Block } from './horde-rush-field'

const seconds = (n: number) => Math.round(n / DT)
/** Lets a battle run and hands over everything that happens in it. */
function listen(b: Battle, time: number, hear: (e: Fx) => void, done?: () => boolean) {
  for (let i = 0; i < seconds(time) && b.phase === 'playing'; i++) { b.step(); b.fx.forEach(hear); b.fx.length = 0; if (done?.()) return true }
  return !done
}
const wave = (...groups: Block[]) => groups.map(g => ({ at: 0, files: 10, gate: 0, lane: 0, ...g }))

// ---- the horn ----------------------------------------------------------------------------------------------------------

test('tapping the horn at the start brings neither gold nor waves: it has no breath until the last wave is mostly down', () => {
  for (const id of [2, 12, 25, 41]) {
    const b = new Battle(levelDef(id))
    b.start()
    const { gold } = b
    assert.equal(b.callBonus(), 0, 'the first wave has no price on its head')
    assert.equal(b.callWave(), 0)
    // Thirty taps a second for a quarter of a minute.
    let most = 0
    for (let i = 0; i < seconds(15); i++) { b.callWave(); b.step(); b.fx.length = 0; most = Math.max(most, b.horn) }
    assert.deepEqual([b.wave, b.tally.early, b.purses.length], [1, 1, 0], `level ${id}`)
    assert.ok(b.gold <= gold + 20, `level ${id}: ${gold} gold became ${b.gold}`)
    assert.ok(most < 1)
  }
})

test('calling a wave puts a price on its head, which is paid when the whole wave is down and not before', () => {
  const b = alone(field([], { gap: 300, waves: [wave({ kind: 'grunt', count: 40 }), wave({ kind: 'grunt', count: 60 }), wave({ kind: 'grunt', count: 10 })] }))
  for (const at of [.6, .7, .8]) raise(b, 'arrow', at, 5)
  assert.ok(run(b, 90, () => b.wave === 1 && b.horn >= 1), 'the horn gets its breath back as the wave falls')
  const price = b.callBonus(), { gold } = b
  assert.ok(price > 0)
  assert.equal(b.callWave(), price)
  assert.equal(b.gold, gold, 'nothing in advance')
  assert.deepEqual(b.purses.map(p => [p.wave, p.gold]), [[1, price]])
  run(b, 1)
  assert.equal(b.wave, 2)
  assert.ok(b.horn < .2, 'the new wave has taken its breath')
  assert.equal(b.callWave(), 0)
  let paid = 0
  assert.ok(listen(b, 150, e => { if (e.k === 'purse') { paid += e.n!; assert.equal(bodies(b, FOE).length, 0, 'the last of them is down') } }, () => paid > 0))
  assert.equal(paid, price)
  assert.equal(b.purses.length, 0)
})

test('nobody pays for those who got through to the core', () => {
  const called = (guns: number) => {
    const b = alone(field([], { gap: 300, commands: [], waves: [wave({ kind: 'grunt', count: 1 }), wave({ kind: 'runner', count: 80 }), wave({ kind: 'grunt', count: 1 })] }))
    for (let k = 0; k < guns; k++) raise(b, 'arrow', .5 + k * .1, 5)
    assert.ok(run(b, 90, () => b.wave === 1 && b.horn >= 1))
    const price = b.callWave()
    let paid = 0
    listen(b, 90, e => { if (e.k === 'purse') paid += e.n! }, () => { b.core.hp = b.core.max; return !b.purses.length })
    return { price, paid, through: b.tally.leaks.runner ?? 0 }
  }
  const open = called(0), some = called(1)
  assert.ok(open.price > 0 && open.through > 40, `${open.through} got through`)
  assert.ok(open.paid < open.price * .75, `${open.paid} of ${open.price}`)
  assert.ok(some.through < open.through && some.paid > open.paid, `${some.through} through: ${some.paid} of ${some.price}`)
})

test('the price is a share of what the wave brings by itself, so calling early never makes a player rich', () => {
  for (const id of [12, 25, 41]) {
    const l = levelDef(id), brings = (w: number) => l.waveGold(w + 1) + [...l.waves[w], ...l.raid?.(w) ?? []].reduce((s, g) => s + g.count * UNITS[g.kind].bounty + (g.vehicle ? UNITS[g.vehicle].bounty : 0), 0) * l.bounty(w)
    const b = new Battle(l)
    b.start()
    b.wave = 1; b.nextIn = l.gap
    assert.ok(b.callBonus() <= Math.ceil(brings(1) * .25), `level ${id}: ${b.callBonus()} on a wave worth ${brings(1).toFixed(0)}`)
    assert.ok(b.callBonus() < l.gold * .2, `level ${id}: ${b.callBonus()} beside ${l.gold} to start with`)
    b.nextIn = 4
    assert.ok(b.callBonus() < brings(1) * .04, 'and little for one that is about to come anyway')
  }
})

// ---- how the troops fight ----------------------------------------------------------------------------------------------

/** Four camps under a few towers against one wave, all of them with the same order. Tells what they struck down for each soldier lost. */
function clash(groups: Block[], stance: Stance, studied: boolean, level = 12) {
  const b = alone(field(groups, { prep: 40, stances: ['flank', 'ambush'], commands: [] }, level))
  raise(b, 'arrow', .5, 6); raise(b, 'arrow', .58, 6)
  for (const at of [.5, .55, .6, .65]) raise(b, 'barracks', at, 9)
  if (studied) for (const r of RESEARCH) if (r.id.startsWith('tac-')) b.studies[r.id] = r.max
  assert.equal(b.orderAll(stance), 4)
  run(b, 200, () => { b.core.hp = b.core.max; return b.wave > 0 && b.crowd.count[FOE] === 0 && !b.queue.length })
  return { b, worth: b.tally.byTroops / Math.max(1, b.tally.fallen) }
}

test('where a blow comes from counts, and every rank of a tactic makes it count for more', () => {
  const none = edge(FRONT, false, false, {})
  assert.deepEqual([none.atk, none.taken], [1, 1])
  assert.ok(edge(FRONT, true, false, {}).taken < 1, 'towers cover their own from the first day')
  const rises = (study: string, from: number, covered: boolean, rough: boolean) => [0, 1, 2, 3].map(rank => { const e = edge(from, covered, rough, { [study]: rank }); return e.atk / e.taken })
  for (const [study, from, covered, rough] of [['tac-flank', SIDE, false, false], ['tac-flank', BACK, false, false], ['tac-ambush', BACK, false, false], ['tac-hold', FRONT, true, false], ['tac-pass', FRONT, false, true]] as const) {
    const at = rises(study, from, covered, rough)
    for (let k = 1; k < 4; k++) assert.ok(at[k] > at[k - 1] * 1.08, `${study} rank ${k}: ${at.map(v => v.toFixed(2)).join(' ')}`)
  }
  assert.ok(rises('tac-ambush', SIDE, false, false).every(v => v === 1), 'an ambush is worth nothing from the side')
  assert.ok(surprise({ 'tac-ambush': 3 }).might > surprise({}).might)
})

test('whoever charges has no use for anything the university teaches about tactics', () => {
  const all = Object.fromEntries(RESEARCH.filter(r => r.id.startsWith('tac-')).map(r => [r.id, r.max]))
  for (const from of [FRONT, SIDE, BACK]) for (const covered of [false, true]) for (const rough of [false, true]) assert.deepEqual(edge(from, covered, rough, all, true), edge(from, covered, rough, {}, true))
  assert.ok(edge(SIDE, true, false, all).atk > edge(SIDE, true, false, all, true).atk && edge(FRONT, true, false, all).taken < edge(FRONT, true, false, all, true).taken)
  const foes: Block[] = [0, 7, 14].map(at => ({ kind: 'grunt', count: 90, at })), fought = (stance: Stance, studied: boolean) => { const { tally } = clash(foes, stance, studied).b; return [tally.byTroops, tally.fallen] }
  assert.deepEqual(fought('charge', true), fought('charge', false), 'the very same battle')
  const drilled = clash(foes, 'hold', true).worth, raw = clash(foes, 'hold', false).worth
  assert.ok(drilled > raw * 1.15, `${drilled.toFixed(2)} for each soldier lost instead of ${raw.toFixed(2)}`)
})

test('troops with orders to flank wait beside the road, and fall on a block from both sides once the towers have it', () => {
  const b = alone(field([0, 6, 12].map(at => ({ kind: 'grunt' as const, count: 80, at })), { prep: 45, stances: ['flank'], commands: [] }, 12)), road = b.roads[0]
  for (const at of [.5, .58]) raise(b, 'arrow', at, 6)
  const camps = [.52, .6, .66].map(at => raise(b, 'barracks', at, 9))
  assert.equal(b.orderAll('flank'), 3)
  run(b, 44)
  const beside = camps.map(o => nearestOn(road, o.post!.x, o.post!.z).distance)
  assert.ok(beside.every(d => d > 4.5) && beside.filter(d => d < 13).length > 1, `they wait ${beside.map(d => d.toFixed(1))} m beside the road`)
  let early = 0
  const wings = new Set<number>()
  assert.ok(run(b, 120, () => {
    b.core.hp = b.core.max
    const heads = b.squads.list.filter(q => !q.side && q.count), near = Math.min(...heads.flatMap(q => b.buildings.filter(o => o.tower).map(o => Math.hypot(o.x - q.x, o.z - q.z) - o.tower!.range)))
    for (const q of b.squads.list) if (q.side && q.mode === 'charge') { wings.add(q.wing); if (near > 8 && !b.tally.byTroops) early++ }
    return b.wave > 0 && !b.queue.length && !heads.length
  }))
  assert.equal(early, 0, 'nobody runs out to meet them')
  assert.ok(wings.has(1) && wings.has(-1), `wings ${[...wings]}`)
  assert.ok((b.tally.flanked + b.tally.behind) / b.tally.byTroops > .45, `${b.tally.flanked} beside and ${b.tally.behind} behind of ${b.tally.byTroops}`)
})

test('pikes break a charge, and the troops that come from the side or from behind break the pikes', () => {
  const pikes: Block[] = [0, 7, 14].map(at => ({ kind: 'pikeman', count: 50, at }))
  const charge = clash(pikes, 'charge', false).worth, flank = clash(pikes, 'flank', true).worth, ambush = clash(pikes, 'ambush', true).worth
  assert.ok(flank > charge * 1.6, `a flank strikes down ${flank.toFixed(2)} for each soldier, a charge ${charge.toFixed(2)}`)
  assert.ok(ambush > charge * 1.6, `an ambush strikes down ${ambush.toFixed(2)}`)
  // Against a loose crowd of small ones nobody has to be clever.
  const crowd: Block[] = [0, 7, 14].map(at => ({ kind: 'grunt', count: 90, at }))
  assert.ok(clash(crowd, 'charge', false).worth > charge * 1.5)
})

test('troops with orders to hold wait behind a tower, start when the horde has come past it, and never run out before it', () => {
  for (const level of [12, 22, 27, 33]) {
    const b = alone(field([], { prep: 25, gap: 400, commands: [], waves: [wave(...[0, 9, 18].map(at => ({ kind: 'grunt' as const, count: 60, at }))), wave({ kind: 'grunt', count: 1 })] }, level)), tower = raise(b, 'arrow', .6, 6), camp = raise(b, 'barracks', .72, 10)
    assert.ok(b.order(camp.id, 'hold'))
    assert.equal(b.stanceOf(camp), 'hold')
    run(b, 24)
    const post = camp.post!, road = b.roads.reduce((m, r) => (nearestOn(r, post.x, post.z).distance < nearestOn(m, post.x, post.z).distance ? r : m)), along = (x: number, z: number) => nearestOn(road, x, z).index, line = along(tower.x, tower.z)
    assert.ok(post.pass && Math.abs(along(post.pass.x, post.pass.z) - line) < 2, `level ${level}: they know which tower they hold`)
    const waiting = bodies(b, ALLY).map(i => along(b.crowd.x[i], b.crowd.z[i]) - line)
    assert.ok(waiting.length > 10 && Math.min(...waiting) > .5 && Math.min(...waiting) < 13, `level ${level}: the first of them stands ${Math.min(...waiting)} m behind the tower`)
    let early = 0, ahead = 0, fights = 0
    assert.ok(run(b, 150, () => {
      b.core.hp = b.core.max
      const foes = b.squads.list.filter(q => !q.side && q.count), front = Math.max(-1e9, ...foes.map(q => along(q.x, q.z)))
      // Everybody who is out of the door, but not those who have only just left it.
      for (const q of b.squads.list) if (q.side && q.count && q.mode === 'charge') {
        fights++
        if (front < line - 1.5 && !b.tally.byTroops) early++
        for (const i of q.slots) if (i >= 0) ahead = Math.max(ahead, line - along(b.crowd.x[i], b.crowd.z[i]))
      }
      return b.wave > 0 && !b.queue.length && !foes.length
    }), `level ${level}`)
    assert.ok(fights > 0 && b.tally.byTroops > 5, `level ${level}: they fight in the end, and strike down ${b.tally.byTroops}`)
    assert.equal(early, 0, `level ${level}: nobody starts before the horde has come past the tower`)
    assert.ok(ahead < 6, `level ${level}: somebody ran ${ahead} m out before the tower`)
    assert.ok(b.tally.guarded > b.tally.byTroops * .5, `level ${level}: ${b.tally.guarded} of ${b.tally.byTroops} in the cover of the tower`)
    run(b, 25)
    assert.ok(resting(b, camp.id) >= 1 && b.squads.list.every(q => !q.side || !q.count || q.mode === 'muster' || q.mode === 'march'), `level ${level}: they fall in again`)
  }
})

test('several camps on hold spread over the towers, and a flag names the tower before it, wherever roads join', () => {
  for (const level of [12, 22, 27, 33, 41]) {
    const b = alone(field([], { prep: 300, commands: [], waves: [wave({ kind: 'grunt', count: 1 })] }, level))
    for (const at of [.45, .58, .71]) raise(b, 'arrow', at, 5)
    const camps = [.55, .65, .75].map(at => raise(b, 'barracks', at, 9))
    b.orderAll('hold')
    run(b, 30)
    // The buildings may have moved the road.
    const [road] = b.roads, along = (p: { x: number; z: number }) => nearestOn(road, p.x, p.z).index, first = along(b.buildings.find(o => o.tower)!)
    const held = camps.map(o => along(o.post!.pass!))
    assert.ok(new Set(held).size > 1, `level ${level}: they hold the towers at ${held}`)
    for (const behind of [3, 5, 8]) {
      assert.ok(b.plant(camps[0].id, { x: road.x[first + behind], z: road.z[first + behind] }))
      run(b, 8)
      const { pass } = camps[0].post!
      assert.ok(pass && along(pass) < along(camps[0].post!) + 2 && b.buildings.some(o => o.tower && Math.abs(along(o) - along(pass)) < 3), `level ${level}: a flag ${behind} m behind the tower at ${first} means ${pass && along(pass)}`)
    }
    assert.ok(b.plant(camps[0].id, { x: road.x[first - 24], z: road.z[first - 24] }))
    run(b, 8)
    assert.equal(camps[0].post!.pass, undefined, `level ${level}: no tower stands before this flag`)
  }
})

test('a flag moves the place where troops wait, and an order is only followed once it has been learnt', () => {
  const b = alone(field([{ kind: 'grunt', count: 20 }], { prep: 60, commands: [] }, 14)), camp = raise(b, 'barracks', .7, 9), road = b.roads[0], at = Math.round(road.n * .5), wing = raise(b, 'balloons', .8, 9)
  for (const s of STANCES) assert.equal(b.knows(s), !STANCE_PLANS[s].study, s)
  assert.ok(!b.order(camp.id, 'flank') && !b.order(camp.id, 'ambush'))
  b.studies['tac-flank'] = b.studies['tac-ambush'] = 1
  assert.ok(b.order(camp.id, 'flank') && b.order(camp.id, 'ambush'))
  assert.ok(!b.order(wing.id, 'hold') && !b.plant(wing.id, { x: road.x[at], z: road.z[at] }), 'flyers take no such orders')
  run(b, 20)
  const own = { ...camp.post! }
  assert.ok(nearestOn(road, own.x, own.z).distance > 3, 'an ambush hides beside the road')
  assert.ok(b.plant(camp.id, { x: road.x[at], z: road.z[at] }))
  assert.equal(b.stanceOf(camp), 'ambush', 'a flag only says where')
  b.order(camp.id, 'hold')
  run(b, 20)
  assert.ok(Math.hypot(camp.post!.x - road.x[at], camp.post!.z - road.z[at]) < 9, 'they fall in at the flag')
  assert.ok(!b.plant(camp.id, { x: -40, z: -40 }))
  assert.ok(b.plant(camp.id, null) && !camp.flag)
})

/** Everybody of a camp who is not out fighting: inside, in the doorway, on parade or on the way there. */
const resting = (b: Battle, id: number) => { const o = b.byId(id)!; return o.stock + o.out + b.squads.list.filter(q => q.side && q.home === id).reduce((n, q) => n + q.count, 0) }

test('after a wave everybody finds his way home, and a camp keeps no more of them than it can house', () => {
  for (const stance of ['charge', 'hold', 'flank', 'ambush'] as const) {
    const b = alone(field([], { prep: 25, gap: 400, stances: ['flank', 'ambush'], commands: [], waves: [wave(...[0, 8, 16].map(at => ({ kind: 'grunt' as const, count: 90, at }))), wave({ kind: 'grunt', count: 1 })] }, 26))
    for (const at of [.55, .62, .7]) raise(b, 'arrow', at, 6)
    const camps = [.5, .6, .68, .76].map(at => raise(b, 'barracks', at, 9))
    b.orderAll(stance)
    assert.ok(run(b, 120, () => { b.core.hp = b.core.max; return b.wave > 0 && !b.queue.length && b.crowd.count[FOE] < 40 }))
    // A battle that is over all at once, with far more men in the field than there are beds.
    for (const o of camps) o.stock += 60
    run(b, 8)
    for (const i of bodies(b, FOE)) { b.squads.leave(i); b.crowd.remove(i) }
    for (const o of camps) o.stock = 0
    const men = bodies(b, ALLY).length
    run(b, 75)
    assert.equal(b.phase, 'playing')
    const late = b.squads.list.filter(q => q.side && q.mode !== 'muster').reduce((n, q) => n + q.count, 0)
    assert.equal(late, 0, `${stance}: ${late} of ${men} are still on their way`)
    for (const o of camps) assert.ok(resting(b, o.id) <= o.camp!.cap + 1, `${stance}: ${resting(b, o.id)} at a camp for ${o.camp!.cap}`)
  }
})

test('militia belong to no camp: they fight where they come up and leave', () => {
  const b = alone(field([{ kind: 'grunt', count: 10 }], { prep: 90 }, 12)), camp = raise(b, 'mechs', .6, 9)
  run(b, 40)
  const own = resting(b, camp.id), { cap } = camp.camp!
  let asked = 0
  for (const [dx, dz] of [[5, 0], [-5, 0], [0, 5], [0, -5], [7, 7], [-7, 7]]) { b.wait.militia = 0; if (b.give('militia', camp.x + dx, camp.z + dz)) asked++ }
  assert.ok(asked > 2 && bodies(b, ALLY, 'footman').length >= 18 * asked)
  run(b, 7)
  assert.ok(bodies(b, ALLY, 'footman').length > 0, 'they wait a moment for somebody to fight')
  run(b, 25)
  assert.equal(bodies(b, ALLY, 'footman').length, 0)
  assert.ok(resting(b, camp.id) >= own && resting(b, camp.id) <= cap + 1, `${own} soldiers became ${resting(b, camp.id)}, with room for ${cap}`)
})

test('a flag that is moved while the troops are on their way leaves nobody behind', () => {
  for (const [map, first, second] of [[6, { x: 40, z: 33 }, { x: 40, z: 55 }], [3, { x: 57, z: 27 }, { x: 25, z: 30 }], [10, { x: 41, z: 25 }, { x: 37, z: 50 }]] as const) for (const pause of [.2, 1.2]) {
    const b = alone(new Battle({ ...endlessDef(map), gold: 1e5, prep: 1e4 })), { core } = b.map
    let camp: ReturnType<Battle['build']> = null
    for (let r = 0; r < 12 && !camp; r++) for (let k = 0; k < 24 && !camp; k++) camp = b.build('barracks', core.x + Math.sin(k * Math.PI / 12) * r, core.z - 14 + Math.cos(k * Math.PI / 12) * r)
    assert.ok(camp)
    run(b, 45)
    assert.ok(b.plant(camp.id, first))
    run(b, 40)
    // A few men fall, so the next ones set out after a while. The flag is moved when they have only just left the door.
    const guard = b.squads.byId.get(camp.guard)!, known = new Set(b.squads.list)
    for (const i of guard.slots.filter(i => i >= 0).slice(20)) { b.squads.leave(i); b.crowd.remove(i) }
    assert.ok(run(b, 40, () => b.squads.list.some(q => q.home === camp.id && !known.has(q))))
    run(b, pause)
    assert.ok(b.plant(camp.id, second))
    run(b, 45)
    const { post } = camp, strays = b.squads.list.filter(q => q.home === camp.id && (q.mode !== 'muster' || Math.hypot(q.x - post!.x, q.z - post!.z) > 3)).reduce((n, q) => n + q.count, 0)
    assert.ok(post && Math.hypot(post.x - second.x, post.z - second.z) < 9)
    assert.equal(strays, 0, `map ${map}, moved after ${pause} s`)
    assert.ok(resting(b, camp.id) > 20)
  }
})

test('an ambush lets the front of a block go by and falls on its back, and in the confusion that follows it has no front any more', () => {
  const { b } = clash([0, 7, 14, 21].map(at => ({ kind: 'grunt', count: 60, at })), 'ambush', true)
  assert.ok(b.tally.sprung > 0, 'somebody was surprised')
  const beset = (t: Battle['tally']) => (t.behind + t.flanked) / t.byTroops
  assert.ok(beset(b.tally) > .6 && b.tally.behind > b.tally.flanked, `${b.tally.flanked} beside and ${b.tally.behind} behind of ${b.tally.byTroops}`)
  const head = clash([0, 7, 14, 21].map(at => ({ kind: 'grunt', count: 60, at })), 'charge', true).b
  assert.ok(beset(b.tally) > beset(head.tally) * 1.3 && !head.tally.sprung, `${head.tally.flanked} and ${head.tally.behind} of ${head.tally.byTroops} in a charge`)
})

test('an ambush lets the front go by, however far from the road it hides, and a flag on the road only says where along it', () => {
  let slain = 0, behind = 0, hidden = 0
  for (const level of [14, 22, 27, 38, 46]) for (const along of [.35, .5]) {
    const b = alone(field([{ kind: 'pikeman', count: 80 }], { prep: 25, stances: ['ambush'], commands: [] }, level)), camp = raise(b, 'warriors', along, 9), [way] = b.roads, at = Math.round(way.n * along)
    b.order(camp.id, 'ambush')
    assert.ok(b.plant(camp.id, { x: way.x[at], z: way.z[at] }))
    const bare = b.bare(camp.id)
    run(b, 24)
    // On a bridge or in a gorge there is nowhere to hide, and whoever plants the flag is told so.
    assert.equal(bare, roadside(b, camp.post!.x, camp.post!.z) < 4, `level ${level}: ${bare ? 'nowhere to hide' : 'a place to hide'}`)
    if (bare) continue
    hidden++
    let gone = -1
    listen(b, 70, e => {
      b.core.hp = b.core.max
      if (e.k !== 'spring' || gone >= 0) return
      const p = camp.post!, road = b.roads.reduce((a, r) => (nearestOn(r, p.x, p.z).distance < nearestOn(a, p.x, p.z).distance ? r : a)), mark = nearestOn(road, p.x, p.z).index, foes = bodies(b, FOE)
      gone = foes.filter(i => nearestOn(road, b.crowd.x[i], b.crowd.z[i]).index > mark).length / foes.length
    })
    assert.ok(gone > .2, `level ${level}: ${gone < 0 ? 'nobody was surprised' : `only ${Math.round(gone * 100)}% had gone by`}`)
    slain += b.tally.byTroops; behind += b.tally.behind
  }
  assert.ok(hidden >= 7, `only ${hidden} of 10 found a place beside the road`)
  assert.ok(behind > slain * .6, `${behind} of ${slain} were struck from behind`)
})

test('troops whose camp is gone fight on without orders, and take those of the camp that takes them in', () => {
  const b = alone(field([], { prep: 20, gap: 400, stances: ['hold', 'flank'], commands: [], waves: [wave({ kind: 'grunt', count: 60 }), wave({ kind: 'grunt', count: 1 })] }, 22))
  raise(b, 'arrow', .5, 6)
  const [lost, host] = [raise(b, 'warriors', .5, 9), raise(b, 'warriors', .62, 9)], men = () => b.squads.list.filter(q => q.side && q.count && q.id !== b.byId(host.id)?.guard && !known.has(q))
  b.order(lost.id, 'flank'); b.order(host.id, 'hold')
  run(b, 18)
  const known = new Set(b.squads.list.filter(q => q.home !== lost.id))
  assert.ok(men().length && men().every(q => q.tie.startsWith('flank')))
  assert.ok(b.sell(lost.id))
  const loose = () => men().every(q => q.slots.every(i => i < 0 || b.loose(i)))
  assert.ok(men().every(q => q.tie === 'charge') && loose(), 'nobody gives them orders any more, so tactics are of no use to them')
  const left = men()
  assert.ok(run(b, 90, () => { host.stock = 0; return left.every(q => !q.count || q.home === host.id) }), 'the other camp takes them in')
  assert.ok(left.every(q => !q.count || q.tie.startsWith('hold')))
})

test('raiders keep to themselves and do not close up with a block of the wave', () => {
  const blocks = (raiders: boolean) => {
    const b = alone(field([{ kind: 'grunt', count: 24, files: 8 }, { kind: 'grunt', count: 24, files: 8, at: 1.4 }], { commands: [] }, 12))
    run(b, 3)
    const foes = b.squads.list.filter(q => !q.side && q.count)
    assert.equal(foes.length, 2)
    if (raiders) foes[1].raider = true
    // The second block is right behind the first and nothing holds them up.
    run(b, 12)
    return b.squads.list.filter(q => !q.side && q.count).length
  }
  assert.deepEqual([blocks(false), blocks(true)], [1, 2])
})

test('a mech squeezes through between two buildings a metre apart, and whoever is shut in takes the tunnel to his place', () => {
  const b = alone(field([], { prep: 200, commands: [], waves: [wave({ kind: 'grunt', count: 1 })] }, 12)), { ground: g } = b.map
  const spot = { x: 0, z: 0 }
  for (let z = 20; z < g.h - 24 && !spot.x; z++) for (let x = 12; x < g.w - 12 && !spot.x; x++) if (g.roomAt(x + .5, z + .5) > 6.4 && [-2, 2].every(d => b.canPlace('arrow', x + .5 + d, z + .5).ok)) { spot.x = x + .5; spot.z = z + .5 }
  assert.ok(spot.x)
  for (const d of [-2, 2]) assert.ok(b.build('arrow', spot.x + d, spot.z))
  run(b, .1)
  const { x, z } = spot, q = b.squads.make(UNITS.mech, x, z - 5, 0, 1, straightRoute(x, z - 5, x, z + 6), 1, { mode: 'march' }), i = b.crowd.add(UNITS.mech, x, z - 5, 0, q.id)
  b.squads.join(q, i); b.squads.measure(q); b.squads.settle(q)
  assert.ok(run(b, 9, () => b.crowd.z[i] > z + 4), `it is stuck at ${(b.crowd.z[i] - z).toFixed(1)} m`)

  const c = alone(field([], { prep: 400, commands: [], waves: [wave({ kind: 'grunt', count: 1 })] }, 12)), camp = raise(c, 'mechs', .6, 12), road = c.roads[0], at = Math.round(road.n * .4)
  // Towers all round it, wall to wall.
  for (let r = 4; r < 6; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r) c.build('arrow', camp.x + dx, camp.z + dz)
  assert.ok(c.plant(camp.id, { x: road.x[at], z: road.z[at] }))
  run(c, 75)
  const guard = c.squads.byId.get(camp.guard), post = camp.post!
  assert.ok(guard && guard.count >= camp.camp!.cap - 1 && Math.hypot(post.x - road.x[at], post.z - road.z[at]) < 14, 'they stand by their flag')
  assert.ok(guard.slots.every(i => i < 0 || Math.hypot(c.crowd.x[i] - post.x, c.crowd.z[i] - post.z) < 9), 'every one of them')
  assert.ok(!c.squads.list.some(q => q.side && q.count && q.mode === 'march'), 'and nobody is still on the way')
})

test('camps with orders look for their places a few at a time, so that a new building never holds up the battle', () => {
  const b = alone(field([], { prep: 400, stances: ['hold', 'ambush'], commands: [], waves: [wave({ kind: 'grunt', count: 1 })] }, 45)), inside = b as unknown as { station(...a: unknown[]): unknown }, search = inside.station
  for (const at of [.4, .5, .6, .7]) raise(b, 'cannon', at, 7)
  const camps = Array.from({ length: 11 }, (_, k) => raise(b, 'warriors', .3 + .05 * k, 9))
  b.orderAll('ambush')
  run(b, 20)
  let now = 0, most = 0, steps = 0
  inside.station = function (...a) { now++; return search.apply(this, a) }
  raise(b, 'arrow', .45, 6)
  while (camps.some(o => o.posted !== b.map.ground.version) && steps < 30) { now = 0; b.step(); steps++; most = Math.max(most, now) }
  assert.ok(most > 0 && most <= 4 && steps <= 4, `${most} searches in one step, ${steps} steps for all of them`)
})

test('provisions feed eight camps: a ninth trains no more soldiers, it only makes all of them slower', () => {
  const trained = (n: number, supply = 0) => {
    const b = alone(field([], { prep: 400, gold: 1e6 }, 25))
    b.studies.supply = supply
    for (let k = 0; k < n; k++) raise(b, 'barracks', .2 + .7 * k / 16, 8)
    // Doors open: whoever is trained is sent home at once, so that no camp is ever full.
    run(b, 90, () => { for (const o of b.buildings) if (o.camp) o.stock = 0; return false })
    return { rations: b.rations, made: b.tally.trained }
  }
  const eight = trained(LIMITS.camps), more = trained(LIMITS.camps + 4), fed = trained(LIMITS.camps + 4, 4)
  assert.equal(eight.rations, 1)
  assert.ok(Math.abs(more.rations - LIMITS.camps / (LIMITS.camps + 4)) < 1e-9)
  assert.ok(more.made < eight.made * 1.12, `${more.made} against ${eight.made}`)
  assert.equal(fed.rations, 1, 'supply lines feed more')
  assert.ok(fed.made > more.made * 1.2)
})

// ---- commands ----------------------------------------------------------------------------------------------------------

test('each command has to rest after it was given, less so once the couriers have been drilled', () => {
  const b = alone(field([], { prep: 5, gap: 200, waves: [wave({ kind: 'grunt', count: 200 }), wave({ kind: 'grunt', count: 9 })] }, 12)), i = Math.round(b.roads[0].n * .5), at = { x: b.roads[0].x[i], z: b.roads[0].z[i] }
  raise(b, 'arrow', .5, 5)
  assert.ok(!b.give('drums'), 'not before the battle')
  run(b, 12)
  for (const k of COMMANDS) {
    assert.equal(b.readiness(k), 1)
    assert.ok(b.give(k, at.x, at.z), k)
    assert.ok(!b.give(k, at.x, at.z), `${k} twice`)
    assert.ok(b.readiness(k) < .05)
  }
  assert.equal(b.tally.commands, 3)
  assert.ok(run(b, 60, () => { b.core.hp = b.core.max; return COMMANDS.every(k => b.readiness(k) === 1) }))
  for (const k of COMMANDS) assert.ok(commandWait(k, { 'tac-orders': 3 }) < commandWait(k, {}) * .72)
  const shy = alone(field([{ kind: 'grunt', count: 9 }], { commands: ['drums'] }))
  run(shy, 1)
  assert.ok(!shy.can('focus') && !shy.give('focus', at.x, at.z) && shy.give('drums'))
})

test('focus fire turns every tower in reach on the spot, militia comes out of the ground there and leaves again', () => {
  const harm = (focus: boolean) => {
    const b = alone(field([{ kind: 'golem', count: 1, files: 1 }, { kind: 'grunt', count: 120, at: 2 }], { prep: 5 }, 12)), towers = [.5, .55, .6].map(at => raise(b, 'arrow', at, 5))
    assert.ok(run(b, 90, () => { b.core.hp = b.core.max; return b.squads.list.some(q => q.def.kind === 'golem' && towers.every(t => Math.hypot(q.x - t.x, q.z - t.z) < t.tower!.range - 2)) }))
    const [i] = bodies(b, FOE, 'golem'), hp = b.crowd.hp[i]
    // Where it will be in a moment.
    const q = b.squads.byId.get(b.crowd.squad[i])!, to = b.squads.place(q, -3, 0)
    if (focus) assert.ok(b.give('focus', to.x, to.z))
    run(b, 4)
    return hp - b.crowd.hp[i]
  }
  // Out of reach of every tower the flag stays down, and nothing is lost by asking.
  const far = alone(field([{ kind: 'grunt', count: 10 }], { prep: 60 }, 12)), [way] = far.roads
  raise(far, 'arrow', .8, 5)
  run(far, 3)
  assert.ok(!far.give('focus', way.x[6], way.z[6]) && far.readiness('focus') === 1)
  assert.ok(far.give('focus', way.x[Math.round(way.n * .8)], way.z[Math.round(way.n * .8)]))
  const without = harm(false), called = harm(true)
  assert.ok(called > without * 1.25, `the golem lost ${called.toFixed(0)} instead of ${without.toFixed(0)}`)

  const b = alone(field([{ kind: 'grunt', count: 10 }], { prep: 60 }, 12)), at = { x: b.roads[0].x[40], z: b.roads[0].z[40] }
  run(b, 1)
  assert.ok(!b.give('militia', b.map.gates[0].x, b.map.gates[0].z), 'no tunnel leads under a portal')
  assert.equal(b.readiness('militia'), 1, 'and nothing is lost by asking')
  assert.ok(b.give('militia', at.x, at.z))
  const band = bodies(b, ALLY)
  assert.ok(band.length >= 18 && band.every(i => Math.hypot(b.crowd.x[i] - at.x, b.crowd.z[i] - at.z) < 9))
  run(b, 40)
  assert.equal(bodies(b, ALLY).length, 0, 'they go home')
})

test('drums make the troops faster and stronger for as long as they roll', () => {
  const met = (drums: boolean) => {
    const b = alone(field([{ kind: 'pikeman', count: 60 }, { kind: 'pikeman', count: 60, at: 6 }], { prep: 30 }, 12))
    for (const at of [.45, .5, .55, .6]) raise(b, 'barracks', at, 9)
    assert.ok(run(b, 90, () => b.tally.byTroops > 0))
    if (drums) assert.ok(b.give('drums'))
    run(b, 7)
    return b.tally.byTroops / Math.max(1, b.tally.fallen)
  }
  assert.ok(met(true) > met(false) * 1.15)
})

// ---- raids and the crystal ---------------------------------------------------------------------------------------------

test('a raid is seen nine seconds ahead and comes in where there are the fewest defenders', () => {
  const raids = (b: Battle) => { const seen: { gate: number; at: number }[] = []; return { seen, hear: (e: Fx) => { if (e.k === 'raid') seen.push({ gate: e.a!, at: b.clock }) } } }
  const def = (o: Partial<LevelDef> = {}) => ({ prep: 60, commands: [], waves: [wave({ kind: 'grunt', count: 5 }), wave({ kind: 'grunt', count: 5 })], raid: (w: number) => (w ? [] : wave({ kind: 'runner', count: 30, at: 20 }).map(g => ({ ...g, raid: true }))), ...o })
  for (const guarded of [0, 1]) {
    const b = alone(field([], def(), 22)), road = b.roads[guarded]
    assert.ok(b.map.gates.length > 1)
    // Towers along one road only.
    let put = 0
    for (let i = Math.round(road.n * .15); i < road.n * .5 && put < 5; i += 4) for (const [dx, dz] of [[6, 0], [-6, 0], [0, 6], [0, -6]]) {
      const x = Math.floor(road.x[i] + dx) + .5, z = Math.floor(road.z[i] + dz) + .5
      if (b.roads.every((r, k) => k === guarded || nearestOn(r, x, z).distance > 14) && b.canPlace('arrow', x, z).ok && b.build('arrow', x, z)) { put++; break }
    }
    assert.ok(put > 1, `${put} towers`)
    const { seen, hear } = raids(b)
    b.start(); b.nextIn = 0
    assert.ok(listen(b, 60, hear, () => seen.length > 0))
    assert.notEqual(seen[0].gate, guarded)
    const [bell] = b.raids
    assert.ok(bell && bell.gate === seen[0].gate && bell.left > 8 && bell.left <= 9.1, `${bell?.left} s`)
    assert.ok(listen(b, 12, hear, () => bodies(b, FOE, 'runner').length > 0))
    assert.ok(b.clock - seen[0].at > 8, 'time enough to act')
    const doors = [...b.map.gates, ...b.map.trails], [i] = bodies(b, FOE, 'runner'), d = doors.map(g => Math.hypot(g.x - b.crowd.x[i], g.z - b.crowd.z[i]))
    assert.equal(d.indexOf(Math.min(...d)), seen[0].gate)
    assert.equal(b.tally.raids, 1)
  }
})

test('raiders travel light: there is only a third of the usual gold to be had from them', () => {
  const loot = (raid: boolean) => {
    const band = wave({ kind: 'runner', count: 60, at: 14 }), one = wave({ kind: 'grunt', count: 1, at: 0 })
    const b = alone(field([], { prep: 5, gap: 300, commands: [], waves: [raid ? one : [...one, ...band], one], raid: (w: number) => (raid && !w ? band.map(g => ({ ...g, raid: true })) : []) }, 12))
    for (const at of [.4, .5, .6, .7, .8]) raise(b, 'arrow', at, 5)
    let gold = 0, slain = 0
    assert.ok(run(b, 90, () => { const was = b.gold; if (!slain && bodies(b, FOE, 'runner').length) { slain = 1; gold = was } return slain > 0 && !b.queue.length && !bodies(b, FOE).length }))
    assert.ok(b.tally.leaked < 30, `${b.tally.leaked} got through`)
    return (b.gold - gold) / (60 - b.tally.leaked)
  }
  const usual = loot(false), light = loot(true)
  assert.ok(usual > 0 && light > usual * .25 && light < usual * .45, `${light.toFixed(2)} a head instead of ${usual.toFixed(2)}`)
})

test('raiders on the harder levels know side paths of their own, which the ordinary waves never take', () => {
  assert.equal(new Battle(levelDef(14)).map.trails.length, 0, 'not on the easy levels')
  let known = 0
  for (let id = 21; id <= 50; id++) {
    const { map, sides } = new Battle(levelDef(id)), { w, h, gates, roads, trails, core } = map
    if (trails.length) known++
    assert.equal(sides.length, trails.length)
    trails.forEach((t, k) => {
      const r = sides[k], end = r.n - 1
      assert.ok((t.x === 0 && t.dx === 1 || t.x === w && t.dx === -1) && t.z > h * .25 && t.z < h * .7, `level ${id}: at the side`)
      assert.ok(gates.every(g => Math.hypot(g.x - t.x, g.z - t.z) > 15), `level ${id}: away from the gates`)
      assert.ok(Math.hypot(r.x[end] - core.x, r.z[end] - core.z) < 4 && r.n > 35, `level ${id}: ${r.n} m to the core`)
      const apart = Array.from({ length: r.n - 14 }, (_, i) => Math.min(...roads.map(o => nearestOn(o, r.x[i], r.z[i]).distance))).filter(d => d > 6).length
      assert.ok(apart > 12, `level ${id}: ${apart} m of its own`)
    })
  }
  assert.ok(known >= 28, `${known} of 30 levels`)
})

test('a raid comes on time even when a crowd is waiting outside the gates', () => {
  // More than the roads can take in, and nobody who would thin them out.
  const crowd = wave(...Array.from({ length: 60 }, (_, k) => ({ kind: 'brute' as const, count: 60, files: 10, gate: k % 2 })))
  const b = alone(field([], { prep: 60, commands: [], waves: [crowd, crowd], raid: (w: number) => (w ? [] : wave({ kind: 'runner', count: 40, at: 22 }).map(g => ({ ...g, raid: true }))) }, 22))
  let seen = -1, due = 0
  b.core.hp = b.core.max = 1e9
  b.start(); b.nextIn = 0
  assert.ok(listen(b, 60, e => { if (e.k === 'raid') { seen = e.a!; due = b.clock + 9 } }, () => bodies(b, FOE, 'runner').length > 0))
  assert.ok(b.queue.filter(g => !g.raid && g.due < b.clock).length > 5, 'the others are still outside')
  assert.ok(seen >= b.map.gates.length, 'on a side path')
  assert.ok(Math.abs(b.clock - due) < 1, `${(b.clock - due).toFixed(1)} s late`)
  // A battle that is kept now goes on with them on the same path.
  const c = Battle.unpack(b.level, JSON.parse(JSON.stringify(b.pack())))
  run(c, .5)
  const [i] = bodies(c, FOE, 'runner'), door = c.door(seen)
  assert.ok(i !== undefined && Math.hypot(c.crowd.x[i] - door.x, c.crowd.z[i] - door.z) < 14)
})

test('raids come from the tenth level on, more of them the harder the level, and never with the first or the last wave', () => {
  const count = (l: LevelDef) => l.waves.filter((_, w) => l.raid?.(w)?.length).length, at = (tier: number) => Array.from({ length: 10 }, (_, k) => count(levelDef(tier * 10 + k + 1)))
  assert.deepEqual(at(0), Array(10).fill(0))
  const means = [1, 2, 3, 4].map(t => at(t).reduce((s, n) => s + n, 0) / 10)
  assert.ok(means[0] > 0 && means.every((m, k) => !k || m > means[k - 1]), means.join(' '))
  for (let id = 11; id <= 50; id++) { const l = levelDef(id); assert.ok(!l.raid!(0).length && !l.raid!(l.waves.length - 1).length, `level ${id}`) }
  assert.ok(count(endlessDef(1)) > 20)
})

test('the crystal cracks twice before it breaks: each time it clears the ground around it, and a star is gone', () => {
  const b = alone(field([], { prep: 1, gap: 500, commands: [], waves: [wave({ kind: 'grunt', count: 1200, files: 14 }, { kind: 'golem', count: 14, files: 2, at: 70 }), wave({ kind: 'grunt', count: 5 })] }, 2)), { core } = b, { x, z } = b.map.core
  assert.equal(core.cracks, 0)
  const near = () => bodies(b, FOE).filter(i => Math.hypot(b.crowd.x[i] - x, b.crowd.z[i] - z) < CRACKS.reach - 3).length
  b.start()
  for (const [k, share] of CRACKS.at.entries()) {
    let rift = 0, crowd = 0
    assert.ok(listen(b, 200, e => { if (e.k === 'rift') rift = e.n! }, () => { if (!rift) crowd = near(); return rift > 0 }), `crack ${k + 1}`)
    assert.equal(rift, k + 1)
    assert.ok(Math.abs(core.hp / core.max - share) < 1e-6, 'the crack swallows the rest of the blow')
    assert.equal(core.cracks, k + 1)
    assert.ok(near() <= crowd * .2, `${crowd} stood around it, ${near()} are left`)
    assert.equal(b.tally.rifts.length, k + 1)
    assert.equal(b.tally.rifts[k].kind, 'grunt')
  }
  assert.ok(run(b, 200, () => (b.phase as string) === 'lost'))
  assert.deepEqual([b.stars, b.tally.rifts.length, core.hp], [0, 3, 0])
})

// ---- the stand-in ------------------------------------------------------------------------------------------------------

test('the stand-in leads every camp but those the player has given an order himself, and that lasts through a reload', () => {
  const def = { ...levelDef(22), gold: 5000 }, b = new Battle(def), pilot = new Autopilot(b), go = (c: Battle, p: Autopilot, time: number) => { for (let i = 0; i < seconds(time); i++) { p.step(DT); c.step(); c.fx.length = 0; c.core.hp = c.core.max } }
  b.studies['tac-flank'] = b.studies['tac-ambush'] = 1
  const [mine, its] = [raise(b, 'barracks', .7, 9), raise(b, 'barracks', .8, 9)]
  assert.ok(b.order(mine.id, 'charge'), 'the order it has anyway is an order as well')
  b.start()
  pilot.lead('all')
  const seen = new Set<string>()
  const watch = (c: Battle, p: Autopilot, time: number) => { for (let k = 0; k < time; k += 5) { go(c, p, 5); assert.equal(c.stanceOf(c.byId(mine.id)!), 'charge'); assert.ok(!c.byId(mine.id)!.flag); seen.add(c.stanceOf(c.byId(its.id)!)) } }
  watch(b, pilot, 200)
  assert.ok(seen.size > 0 && !seen.has('charge'), `it led the other camp built by hand: ${[...seen]}`)
  const c = Battle.unpack(def, JSON.parse(JSON.stringify(b.pack()))), next = new Autopilot(c)
  next.lead('all')
  watch(c, next, 60)
  // A flag is an order as well.
  const road = b.roads[0], at = { x: road.x[Math.round(road.n * .6)], z: road.z[Math.round(road.n * .6)] }
  assert.ok(b.plant(its.id, at))
  const flag = { ...its.flag! }, was = b.stanceOf(its)
  go(b, pilot, 60)
  assert.deepEqual([its.flag, b.stanceOf(its)], [flag, was])
})

test('the flags the stand-in plants against a raid are gone when it is over, when it is sent away, and after a reload', () => {
  const alarm = () => {
    const def: LevelDef = { ...levelDef(22), gold: 5000 }, b = new Battle(def), pilot = new Autopilot(b)
    for (const at of [.6, .7, .8]) raise(b, 'barracks', at, 9)
    b.start()
    pilot.lead('all')
    const flags = (c = b) => c.buildings.filter(o => o.flag).length, go = (time: number, done = () => false, c = b, p = pilot) => { for (let i = 0; i < seconds(time); i++) { p.step(DT); c.step(); c.fx.length = 0; c.core.hp = c.core.max; if (done()) return true } return false }
    assert.ok(go(500, () => flags() > 0), 'somebody goes to meet the raiders')
    assert.ok(b.raids.length > 0)
    return { def, b, pilot, flags, go }
  }
  const { def, b, pilot, flags, go } = alarm(), kept = JSON.parse(JSON.stringify(b.pack())) as Saved
  assert.ok(go(60, () => !flags()), 'they go back when it is over')
  const c = Battle.unpack(def, kept), next = new Autopilot(c)
  next.lead('all')
  assert.ok(flags(c) > 0)
  assert.ok(go(90, () => !flags(c), c, next))
  assert.ok(go(400, () => flags() > 0))
  pilot.lead('off')
  assert.equal(flags(), 0)
})

test('somebody goes to meet a raid that comes when the next wave has already been called', () => {
  const def = levelDef(22), raid = [{ at: 30, kind: 'runner' as const, count: 24, files: 8, gate: 0, lane: 0 }]
  const b = new Battle({ ...def, prep: 1, gap: 52, gold: 5000, raid: w => (w === 1 ? raid : []), waves: def.waves.map(() => wave({ kind: 'grunt', count: 60 })) }), pilot = new Autopilot(b)
  for (const at of [.6, .7, .8]) raise(b, 'barracks', at, 9)
  pilot.lead('build')
  b.start()
  let met = 0
  for (let i = 0; i < seconds(100) && !met; i++) {
    pilot.step(DT); b.step(); b.fx.length = 0
    if (b.wave === 2 && b.nextIn > 1 && b.clock > 70) b.nextIn = 0
    if (b.wave === 3 && b.raids.length) met = b.buildings.filter(o => o.flag).length
  }
  assert.ok(met > 0)
})

test('after a raid from the sky the stand-in puts two towers beside the core, and goes on building when there is no room for them', () => {
  for (const full of [false, true]) {
    const def = levelDef(22), b = new Battle({ ...def, prep: 1, gap: 70, gold: 1e6, waves: def.waves.map(() => wave({ kind: 'grunt', count: 20 })), raid: w => (w ? [] : [{ at: 12, kind: 'gargoyle', count: 8, files: 4, gate: 0, lane: 0 }]) }), { core } = b.map
    const off = (o: { x: number; z: number }) => Math.hypot(o.x - core.x, o.z - core.z)
    if (full) for (let z = 8; z < b.map.h - 2; z++) for (let x = 2; x < b.map.w - 2; x++) { const p = b.snap(x, z); if (off(p) < 12) b.build('cannon', p.x, p.z) }
    const theirs = new Set(b.buildings), pilot = new Autopilot(b)
    b.gold = 300; b.tally.spent = 0
    b.start()
    pilot.lead('all')
    for (let i = 0; i < seconds(150); i++) { if (i % 30 === 0) b.gold += 20; pilot.step(DT); b.step(); b.fx.length = 0; b.core.hp = b.core.max }
    const own = b.buildings.filter(o => !theirs.has(o)), arrows = own.filter(o => o.kind === 'arrow')
    if (!full) assert.ok(arrows.filter(o => off(o) < 10).length >= 2, 'two of them guard the core')
    assert.ok(arrows.length < 6, `${arrows.length} arrow towers`)
    assert.ok(own.length - arrows.length > 2, `only ${own.length - arrows.length} other buildings`)
  }
})

/** Five waves far apart that towers and camps deal with well before the core, with the stand-in in charge. */
function calmly(o: Partial<LevelDef> = {}) {
  const b = field([], { prep: 45, gap: 90, gold: 3000, waves: Array.from({ length: 5 }, () => wave({ kind: 'grunt', count: 40 })), ...o }, 22), pilot = new Autopilot(b)
  for (const k of [.4, .45, .5, .55]) raise(b, 'arrow', k, 6)
  for (const k of [.6, .7]) raise(b, 'barracks', k, 10)
  b.start()
  pilot.lead('all')
  return { b, pilot, go: (time: number, each?: () => void) => { for (let i = 0; i < seconds(time) && b.phase === 'playing'; i++) { pilot.step(DT); b.step(); b.fx.length = 0; each?.() } } }
}

test('the stand-in blows the horn when a wave has been held far out, and saves time with it', () => {
  const { b, pilot, go } = calmly()
  go(45 + 90 * 4)
  assert.ok(b.tally.early >= 2, `${b.tally.early} waves called`)
  assert.equal(pilot.blown, b.tally.early)
  assert.equal(b.core.hp, b.core.max)
  assert.ok(b.wave === 5, 'all five are there long before their time')
})

test('it leaves the horn alone while the player is at work, and whenever it does not lead everything', () => {
  const calls = (change: (o: ReturnType<typeof calmly>) => void, each?: (o: ReturnType<typeof calmly>) => void) => { const o = calmly(); change(o); o.go(45 + 90 * 3, () => each?.(o)); return o.b.tally.early }
  assert.ok(calls(() => {}) > 0)
  assert.equal(calls(o => o.pilot.lead('build')), 0)
  assert.equal(calls(o => o.pilot.lead('hero')), 0)
  assert.equal(calls(o => { o.pilot.busy = true }), 0, 'the player is holding something over the ground')
  assert.equal(calls(() => {}, o => o.pilot.yield()), 0, 'the player leads the hero')
  assert.equal(calls(o => { o.pilot.horn = false }), 0)
})

test('it does not blow the horn after a blow to the crystal, before a raid, or for a wave that is far stronger than any before', () => {
  const sore = calmly()
  sore.go(45 + 30, () => { if (sore.b.clock > 47) sore.b.core.hp = Math.min(sore.b.core.hp, sore.b.core.max * .95) })
  const hurt = sore.b.wave
  assert.ok(hurt >= 1)
  sore.go(400, () => { if (sore.b.tally.early) assert.ok(sore.b.wave > hurt + 1, 'two waves have to go well first') })
  assert.ok(sore.b.tally.early > 0, 'after that it dares again')

  const crack = calmly()
  crack.b.core.hp = crack.b.core.max * (CRACKS.at[0] + .05)
  crack.go(45 + 90 * 3, () => { crack.b.core.hp = Math.min(crack.b.core.hp, crack.b.core.max * (CRACKS.at[0] + .05)) })
  assert.equal(crack.b.tally.early, 0, 'so close to the next crack nothing is risked')

  const raided = calmly({ raid: () => [{ at: 60, kind: 'runner', count: 20, files: 5, gate: 0, lane: 0 }] })
  let early = 0
  raided.go(45 + 90 * 3, () => { if (raided.b.tally.early > early) { early = raided.b.tally.early; assert.equal(raided.b.raids.length, 0, 'raiders are on their way') } })

  const steep = calmly({ waves: [...Array.from({ length: 2 }, () => wave({ kind: 'grunt', count: 40 })), wave({ kind: 'ogre', count: 60 }), wave({ kind: 'grunt', count: 40 })] }), hurried: number[] = []
  steep.go(45 + 90 * 2, () => { if (steep.b.tally.early > hurried.length) hurried.push(steep.b.wave) })
  assert.ok(hurried.includes(2) && !hurried.includes(3), `waves ${hurried} came early, but the giants come when they come`)
})

test('who takes over everything leads the specialists as well, even those the player led by hand', () => {
  const { b, pilot } = calmly()
  b.leadAce('tambour', true)
  pilot.lead('build')
  assert.equal(b.ace('tambour').manual, true)
  pilot.lead('all')
  assert.equal(b.ace('tambour').manual, false)
})

test('the stand-in knows what has been spent on learning when it takes over again', () => {
  const b = new Battle({ ...levelDef(35), gold: 1e5 }), pilot = new Autopilot(b), counted = () => (pilot as unknown as { studied: number }).studied
  const lab = raise(b, 'university', .7, 9)
  b.start()
  run(b, 15)
  assert.ok(b.upgrade(lab.id, 0) && run(b, 30, () => lab.raise <= 0))
  for (const r of b.studiesFor('university').slice(0, 3)) b.study(lab.id, r.id)
  run(b, 25)
  assert.ok(lab.study && b.tally.research > 0, 'one has been learnt, another is under way')
  pilot.lead('build')
  assert.equal(counted(), b.tally.spent, 'the bigger house and what is still being learnt count as well')
})

test('the stand-in founds no lab that would have no time left to earn its price', () => {
  const labs = (waves: number) => {
    const level = levelDef(18), b = new Battle({ ...level, gold: 2400, waves: Array.from({ length: waves }, () => level.waves[0]) }), pilot = new Autopilot(b)
    pilot.lead('build')
    b.start()
    for (let i = 0; i < seconds(40); i++) { pilot.step(DT); b.step(); b.fx.length = 0 }
    assert.ok(b.tally.spent > 1500, 'there was gold enough for one')
    return b.buildings.filter(o => o.kind === 'university' || o.kind === 'workshop').length
  }
  assert.ok(labs(9) > 0)
  assert.equal(labs(4), 0)
})

// ---- keeping a battle --------------------------------------------------------------------------------------------------

test('a kept battle remembers orders, flags, prices, cracks and how long the commands have to rest', () => {
  const def = levelDef(18), b = new Battle(def), pilot = new Autopilot(b)
  pilot.lead('all')
  b.start()
  for (let i = 0; i < seconds(260); i++) { pilot.step(DT); b.step(); b.fx.length = 0 }
  const camps = b.buildings.filter(o => o.camp && !UNITS[o.camp.unit].air), road = b.roads[0]
  assert.ok(camps.length > 1)
  b.studies['tac-flank'] = 1
  b.order(camps[0].id, 'flank')
  assert.ok(b.plant(camps[1].id, { x: road.x[Math.round(road.n * .6)], z: road.z[Math.round(road.n * .6)] }))
  b.purses.push({ whole: 400, lost: 0, wave: b.wave, gold: 44 })
  b.wait.drums = 0
  assert.ok(b.give('drums'))
  b.core.hp = b.core.max * .6; b.core.cracks = 1
  const o = JSON.parse(JSON.stringify(b.pack())) as Saved, k = Battle.unpack(def, o)
  assert.deepEqual(k.buildings.map(x => [k.stanceOf(x), x.flag ?? null]), b.buildings.map(x => [b.stanceOf(x), x.flag ? { x: Math.round(x.flag.x * 100) / 100, z: Math.round(x.flag.z * 100) / 100 } : null]))
  assert.deepEqual([k.purses, k.core.cracks], [b.purses, 1])
  assert.ok(Math.abs(k.readiness('drums') - b.readiness('drums')) < .01)
  // One from before all this has none of it, and opens all the same.
  delete o.purses; delete o.wait; o.core.length = 2
  for (const x of o.buildings) { delete x.stance; delete x.flag }
  const { rifts, guarded, sprung, ...old } = o.tally
  o.tally = old as Saved['tally']
  const was = Battle.unpack(def, o)
  run(was, 30)
  assert.ok(was.clock > b.clock + 20)
  assert.equal(was.core.cracks, 1, 'the cracks follow from what is left of the core')
  assert.ok(Array.isArray(was.tally.rifts) && Array.isArray(rifts) && guarded >= 0 && sprung >= 0)
  assert.equal(CORE.hp * (1 + .2 * (was.studies['core-hp'] ?? 0)), was.core.max)
})

test('whoever stands in a corner between water and a building finds the way out', () => {
  // What once held up a whole level: every open cell around was under the roof of a barracks.
  const b = alone(field([{ kind: 'grunt', count: 1 }], { prep: .5, commands: [] }, 16)), { ground: g } = b.map
  const at = { x: 0, z: 0 }
  for (let z = 20; z < g.h - 30 && !at.x; z++) for (let x = 6; x < g.w - 6 && !at.x; x++) if (b.toCore.next[z * g.w + x] < 0 && g.clearAt(x + .5, z + .5) > .3) { at.x = x + .5; at.z = z + .5 }
  assert.ok(at.x, 'there is a cell without a way')
  const near = b.toCore.nearest(at.x, at.z), away = b.toCore.nearest(at.x, at.z, Int16Array.from({ length: g.w * g.h }, (_, c) => (c === near ? 1 : 0)))
  assert.ok(near >= 0 && away >= 0 && near !== away, 'with that one built over it looks further')
  const shut = b.toCore.nearest(at.x, at.z, new Int16Array(g.w * g.h).fill(1))
  assert.equal(shut, near, 'and with all of them built over it takes the nearest one, as before')
})

test('camps and nothing else, all of them charging, lose a mission that the stand-in holds with towers and tactics', async () => {
  const { play } = await import(new URL('../scripts/horde-rush-players.mjs', import.meta.url).href)
  // The core cannot fall here, so the loss says by how much a player is behind.
  const rush = play({ id: 's21', who: 'camps', lasting: true }).loss, plan = play({ id: 's21', who: 'tactician', lasting: true }).loss
  assert.ok(plan < .9, `with a plan it costs ${plan.toFixed(2)} cores`)
  assert.ok(rush > 1.5 && rush > plan * 3, `without one it costs ${rush.toFixed(2)} cores against ${plan.toFixed(2)}`)
})

test('there is a size of horde for each of the forty levels after the lessons', () => {
  assert.equal(FORCE.length, 40)
  assert.ok(FORCE.every(f => f > .4 && f < 6))
})
