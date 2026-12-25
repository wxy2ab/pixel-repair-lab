import assert from 'node:assert/strict'
import test from 'node:test'
import { ACES, ACE_PLANS, DRILL, GOLDEN, MORALE, PIT, aceStats } from '../src/web/minigames/horde-rush/aces'
import { armed } from '../src/web/minigames/horde-rush/combat'
import { Battle, DT } from '../src/web/minigames/horde-rush/engine'
import { endlessDef, levelDef } from '../src/web/minigames/horde-rush/levels'
import { BUILDS, HOUSES, RESEARCH, RESEARCH_BY_ID, planOf, topLevel } from '../src/web/minigames/horde-rush/tech'
import type { AceKind } from '../src/web/minigames/horde-rush/types'
import { UNITS } from '../src/web/minigames/horde-rush/units'
import { storyDef } from '../games/horde-rush/campaign'
import { alone, field, raise, run } from './horde-rush-field'

const wave = (...groups: { kind: string; count: number; at?: number; files?: number }[]) => groups.map(g => ({ at: 0, files: 10, gate: 0, lane: 0, ...g })) as never
/** A field where the tent stands and everybody it can call has come. */
function court(waves: never[], level = 22, o: { prep?: number; gap?: number; kinds?: readonly AceKind[] } = {}) {
  const b = alone(field([], { prep: o.prep ?? 200, gap: o.gap ?? 400, commands: [], waves, open: [...HOUSES] }, level))
  const tent = raise(b, 'tent', .8, 9)
  run(b, 2)
  for (const kind of o.kinds ?? ACES) assert.ok(b.hire(kind), `${kind} can be called`)
  for (let t = 0; t < 60 && b.aces.some(a => a.hired && a.i < 0); t++) run(b, 1)
  return { b, tent, road: b.roads[0] }
}
const at = (b: Battle, kind: AceKind) => { const { i } = b.ace(kind); return { x: b.crowd.x[i], z: b.crowd.z[i] } }

test('the command tent is a late building: nowhere open from the start, learnt in a grown university, and only in long battles', () => {
  const study = RESEARCH_BY_ID.get('open-tent')!
  assert.equal(study.need, 3)
  assert.ok(!BUILDS.includes('tent') && HOUSES.includes('tent'))
  for (const def of [levelDef(5), levelDef(15), levelDef(25), levelDef(45), endlessDef(3), storyDef(2), storyDef(20)]) assert.ok(!def.open.includes('tent'), `level ${def.id}`)
  const taught = (def: { studies(r: (typeof RESEARCH)[number]): boolean }) => def.studies(study)
  assert.deepEqual([levelDef(10), levelDef(15), levelDef(21), levelDef(50), endlessDef(1)].map(taught), [false, false, true, true, true])
  assert.deepEqual([storyDef(5), storyDef(11), storyDef(13), storyDef(30)].map(taught), [false, false, true, true])
})

test('there is one tent and one of each specialist, paid for once', () => {
  const { b, tent } = court([wave({ kind: 'grunt', count: 1 })])
  assert.equal(b.canPlace('tent', tent.x + 12, tent.z).why ?? 'single', 'single')
  assert.equal(b.build('tent', tent.x + 12, tent.z), null)
  const { gold } = b
  for (const kind of ACES) assert.equal(b.hire(kind), false, `a second ${kind}`)
  assert.equal(b.gold, gold)
  const heads = () => { let n = 0; for (let i = 0; i < b.crowd.n; i++) if (b.crowd.alive[i] && ACES.includes(b.crowd.def[i].kind as AceKind)) n++; return n }
  assert.equal(heads(), 4)
  run(b, 60)
  assert.equal(heads(), 4, 'nobody trains a double')
})

test('the next specialist comes only after the last has fallen, for nothing, after a while in the tent, and not without it', () => {
  const { b, tent } = court([wave({ kind: 'grunt', count: 1 })], 22, { kinds: ['tambour', 'engineer'] }), a = b.ace('tambour'), { gold } = b
  b.fall(a.i, 0, 0)
  assert.equal(a.i, -1)
  const { train } = b.aceStats('tambour')
  run(b, train - 1)
  assert.equal(a.i, -1, 'still in training')
  assert.ok(a.away > 0 && a.away < 1.5)
  run(b, 2)
  assert.ok(a.i >= 0)
  assert.equal(b.gold, gold)
  assert.equal(b.tally.aceFalls, 1)
  assert.equal(b.tally.fallen, 0, 'they do not count among the soldiers')
  b.sell(tent.id)
  b.fall(a.i, 0, 0)
  run(b, train * 2)
  assert.equal(a.i, -1, 'nobody trains without a tent')
  assert.ok(b.ace('engineer').i >= 0, 'whoever is in the field stays')
  assert.ok(raise(b, 'tent', .8, 9))
  run(b, train + 3)
  assert.ok(a.i >= 0, 'called once, called for good')
})

test('left to themselves they use their skills in battle, rest for a long time, and keep out of the charge', () => {
  const { b } = court([wave({ kind: 'grunt', count: 240, files: 10 }), wave({ kind: 'grunt', count: 240, files: 10 })], 22, { prep: 75, gap: 70 })
  for (const k of [.5, .5, .5, .55, .55, .6]) raise(b, 'arrow', k, 6)
  for (const k of [.6, .68, .75]) raise(b, 'barracks', k, 10)
  const used: Record<string, number[]> = {}
  for (let t = 0; t < 170 / DT && b.phase === 'playing'; t++) {
    b.step()
    for (const e of b.fx) if (e.k === 'feat') (used[e.kind!] ??= []).push(b.clock)
    b.fx.length = 0
  }
  assert.ok(used.sapper?.length >= 2 && used.tambour?.length && used.engineer?.length, JSON.stringify(used))
  for (const [kind, times] of Object.entries(used)) for (let k = 1; k < times.length; k++) assert.ok(times[k] - times[k - 1] >= ACE_PLANS[kind as AceKind].wait - .1, `${kind} rests`)
  assert.equal(b.tally.aceFalls, 0)
  assert.ok((b.tally.sources.pits ?? 0) >= 40, `${b.tally.sources.pits} fell into the pits`)
})

test('whom the player leads himself does nothing on his own, goes where he is sent and shows his skill when told to', () => {
  const { b } = court([wave({ kind: 'grunt', count: 200 }), wave({ kind: 'grunt', count: 1 })], 22, { prep: 80, kinds: ['tambour', 'sapper'] }), a = b.ace('tambour')
  for (const k of [.6, .68]) raise(b, 'barracks', k, 10)
  // Buildings move the road.
  const [road] = b.roads
  assert.equal(b.moveAce('tambour', road.x[40], road.z[40]), false, 'he is not led yet')
  b.leadAce('tambour', true); b.leadAce('sapper', true)
  const goal = { x: road.x[60], z: road.z[60] }
  assert.ok(b.moveAce('tambour', goal.x, goal.z))
  run(b, 14)
  const p = at(b, 'tambour')
  assert.ok(Math.hypot(p.x - goal.x, p.z - goal.z) < 2, 'he has arrived')
  let feats = 0
  for (let t = 0; t < 60 / DT; t++) { b.step(); feats += b.fx.filter(e => e.k === 'feat').length; b.fx.length = 0 }
  assert.equal(feats, 0)
  if (a.i < 0) run(b, b.aceStats('tambour').train + 1)
  assert.ok(b.useAce('tambour'), `${b.phase} ${b.aceBar('tambour')}`)
  assert.equal(b.useAce('tambour'), false, 'not twice in a row')
  b.leadAce('sapper', false)
  assert.equal(b.ace('sapper').manual, false)
})

test('a pit swallows small ones until it is full, shields or not, and holds a giant', () => {
  const fallIn = (kind: string, count: number, o = {}) => {
    const { b, road } = court([wave({ kind, count, files: 6, ...o })], 12, { prep: 90, kinds: ['sapper'] })
    b.leadAce('sapper', true)
    const spot = Math.round(road.n * .5)
    assert.ok(b.useAce('sapper', road.x[spot], road.z[spot]))
    run(b, 30)
    assert.equal(b.pits.length, 1)
    let stuck = 0
    for (let t = 0; t < 120 / DT && b.pits.length && !stuck; t++) { b.step(); b.fx.length = 0; for (let i = 0; i < b.crowd.n; i++) if (b.crowd.alive[i] && b.crowd.stunT[i] > PIT.snare - .2) stuck++ }
    return { pits: b.tally.sources.pits ?? 0, stuck, left: b.pits.length, room: b.pits[0]?.room }
  }
  const { room } = aceStats('sapper', 1)
  assert.equal(room, PIT.room)
  assert.deepEqual(fallIn('grunt', 200), { pits: PIT.room, stuck: 0, left: 0, room: undefined })
  const shields = fallIn('legion', 200, { cover: 'shields' })
  assert.ok(shields.pits > 20 && shields.pits < PIT.room, `${shields.pits} under their shields`)
  const giant = fallIn('ogre', 1)
  assert.deepEqual([giant.stuck, giant.pits, giant.room], [1, 0, PIT.room - PIT.leg], 'its leg takes up room for others')
})

test('with a fourth pit the oldest is filled in, so that the sapper never has to wait for the horde', () => {
  const { b, road } = court([wave({ kind: 'grunt', count: 1 })], 22, { prep: 400, kinds: ['sapper'] })
  b.leadAce('sapper', true)
  const spots = [.3, .42, .54, .66].map(s => Math.round(road.n * s)), wait = aceStats('sapper', 1).wait
  for (const [k, i] of spots.entries()) {
    const near = [0, 2, -2, 4, -4].map(d => ({ x: road.x[i + d], z: road.z[i + d] })).find(p => b.pitGround(p.x, p.z))!
    assert.ok(b.useAce('sapper', near.x, near.z), `pit ${k + 1}: ${b.aceBar('sapper')}`)
    run(b, wait + 25)
    assert.equal(b.pits.length, Math.min(PIT.most, k + 1))
  }
  const [first] = b.pits
  assert.ok(Math.hypot(first.x - road.x[spots[1]], first.z - road.z[spots[1]]) < 3, 'the second is now the oldest')
})

test('a drum roll gives heart to those who hear it, and stops with the drummer', () => {
  const { b } = court([wave({ kind: 'grunt', count: 1 })], 22, { kinds: ['tambour'] })
  const near = raise(b, 'barracks', .7, 9), far = raise(b, 'barracks', .25, 9)
  run(b, 25)
  b.leadAce('tambour', true)
  b.moveAce('tambour', near.x, near.z + 5)
  run(b, 12)
  assert.ok(b.useAce('tambour'))
  const boon = (home: number) => Array.from({ length: b.crowd.n }, (_, i) => i).filter(i => b.crowd.alive[i] && b.crowd.home[i] === home).map(i => [b.boonAtk[i], b.boonHp[i]])
  const hear = boon(near.id).filter(([might, grit]) => Math.abs(might - MORALE.might) < 1e-6 && Math.abs(grit - MORALE.grit) < 1e-6)
  assert.ok(hear.length > 10 && hear.length > boon(near.id).length * .8)
  assert.ok(boon(far.id).every(v => !v[0] && !v[1]))
  b.fall(b.ace('tambour').i, 0, 0)
  run(b, .5)
  assert.ok(boon(near.id).every(v => !v[0] && !v[1]))
  assert.equal(b.morale, 0)
})

test('a crash drill fills the camps sooner, and a golden age makes the most of every tower', () => {
  const { b } = court([wave({ kind: 'grunt', count: 1 })], 22, { kinds: ['sergeant', 'engineer'] })
  const camp = raise(b, 'barracks', .7, 9), tower = raise(b, 'arrow', .6, 6)
  run(b, 2)
  b.leadAce('sergeant', true); b.leadAce('engineer', true)
  const pace = () => { camp.ready = 0; run(b, 1); return camp.ready }
  const usual = pace()
  assert.ok(b.useAce('sergeant'))
  assert.ok(Math.abs(pace() / usual - DRILL) < .05)
  const s = tower.tower!, best = () => armed(b, s)
  assert.equal(best(), s)
  assert.ok(b.useAce('engineer'))
  assert.ok(Math.abs(best().range / s.range - GOLDEN.range) < 1e-9 && best().reload < s.reload && best().dmg > s.dmg)
  assert.equal(tower.tower, s, 'nothing of it stays')
  run(b, b.golden + .1)
  assert.equal(best(), s)
})

test('every level of the tent makes all four of them better', () => {
  const { b, tent } = court([wave({ kind: 'grunt', count: 1 })])
  const before = ACES.map(k => b.aceStats(k)), hp = b.crowd.maxHp[b.ace('engineer').i]
  assert.ok(b.upgrade(tent.id))
  ACES.forEach((k, i) => {
    const now = b.aceStats(k)
    assert.ok(now.wait < before[i].wait && now.hp > before[i].hp && now.train < before[i].train && now.room > before[i].room && now.last >= before[i].last, k)
  })
  assert.ok(b.crowd.maxHp[b.ace('engineer').i] > hp, 'those in the field feel it at once')
  while (tent.level < topLevel('tent')) assert.ok(b.upgrade(tent.id))
  assert.equal(b.upgrade(tent.id), false)
})

test('the specialists and their pits are kept with the battle', () => {
  const { b } = court([wave({ kind: 'grunt', count: 5 }), wave({ kind: 'grunt', count: 5 })], 22, { prep: 100 }), road = b.roads[0]
  b.leadAce('sapper', true); b.leadAce('engineer', true)
  assert.ok(b.useAce('sapper', road.x[50], road.z[50]))
  run(b, 25)
  b.fall(b.ace('sergeant').i, 0, 0)
  assert.equal(b.pits.length, 1)
  const kept = JSON.parse(JSON.stringify(b.pack())), again = Battle.unpack({ ...b.level }, kept)
  assert.equal(again.pits.length, 1)
  assert.equal(again.ace('sergeant').i, -1)
  assert.ok(Math.abs(again.ace('sergeant').away - b.ace('sergeant').away) < .02)
  assert.deepEqual(again.aces.map(a => [a.kind, a.hired, a.manual, a.i >= 0]), b.aces.map(a => [a.kind, a.hired, a.manual, a.i >= 0]))
  assert.ok(Math.abs(again.ace('sapper').wait - b.ace('sapper').wait) < .02)
  const { aces: _a, pits: _p, ...older } = kept
  assert.ok(Battle.unpack({ ...b.level }, older).aces.every(a => !a.hired), 'a battle from before the tent')
})

test('the tent and its people have a price and a place in the tables', () => {
  assert.equal(planOf('tent').size, 5)
  for (const kind of ACES) { assert.equal(UNITS[kind].side, 1); assert.ok(ACE_PLANS[kind].wait >= 30, `${kind} needs a long rest`) }
})
