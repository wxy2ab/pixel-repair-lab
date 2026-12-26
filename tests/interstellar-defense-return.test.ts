// Eight moments at which a battle is hardest to put away: for each of them it is brought to that very point by orders that anybody could give, written
// down as text, read again, and then both battles go on and get the same orders. To the last bit nothing may tell them apart.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { Endless } from '../src/web/minigames/interstellar-defense/endless'
import type { Order } from '../src/web/minigames/interstellar-defense/orders'
import { ALL, planOfEndless } from '../src/web/minigames/interstellar-defense/plan'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { capture, pack, restore, unpack, write } from '../src/web/minigames/interstellar-defense/snapshot'
import { planOf } from '../src/web/minigames/interstellar-defense/tasks'

/** How it stands, as a player would tell it. */
const told = (session: Session) => {
  const { battle, mission } = session
  return { time: battle.time, winner: battle.winner, end: session.end(), escorts: battle.escorts.list.map(o => ({ ...o, health: battle.escorts.health(o) })), goals: JSON.stringify(mission?.goals ?? null), state: mission && [mission.state, mission.why, mission.third], given: session.given.length,
    sides: battle.sides.map(side => ({ core: side.core.hp, gold: side.gold, heads: side.count, tactics: side.tactics.map(o => o.charge) })), camps: battle.structs.map(s => [s.id, s.side, s.hp, s.crew, s.retool?.left]) }
}
/** Goes on until something is the case. */
function until(session: Session, when: (session: Session) => boolean, patience: number) {
  while (!when(session)) { assert.ok(!session.over, `over at ${session.battle.time.toFixed(1)} s`); assert.ok(session.battle.time < patience, 'it never came to that'); session.step() }
}
async function putAway(a: Session, later: readonly (readonly [seconds: number, order: (session: Session) => Order | null])[], seconds: number) {
  const text = await pack(capture(a)), b = restore(await unpack(text) as never), from = a.battle.time
  assert.equal(await pack(capture(b)), text, 'what comes out is what went in')
  assert.deepEqual(told(b), told(a))
  let next = 0
  while (!a.over && a.battle.time < from + seconds) {
    for (; next < later.length && a.battle.time >= from + later[next][0]; next++) { const order = later[next][1](a); if (order) assert.equal(a.give(order), b.give(order)) }
    a.step(); b.step()
    if (a.battle.ticks % 90 === 0) assert.equal(write(capture(b)), write(capture(a)), `at ${a.battle.time.toFixed(1)} s`)
  }
  assert.equal(b.over, a.over); assert.equal(write(capture(b)), write(capture(a))); assert.deepEqual(told(b), told(a))
}
const camp = (session: Session) => session.battle.structs.find(s => s.side === 0 && s.def?.crews && !s.retool)

test('built, but not begun', async () => {
  const a = new Session(planOf(8, 11), 'one')
  assert.equal(a.give({ k: 'build', id: 'barracks' }), null)
  assert.equal(a.battle.time, 0)
  await putAway(a, [[4, () => ({ k: 'build', id: 'barracks' })]], 25)
})
test('in the middle of a change of squads', async () => {
  const a = new Session(planOf(22, 5, ALL), 'one')
  until(a, a => a.battle.time > 40 && !!camp(a), 120)
  const s = camp(a)!
  assert.equal(a.give({ k: 'retool', s: s.id, crew: s.def!.crews!.findIndex((_, k) => k !== s.crew) }), null)
  for (let k = 0; k < 40; k++) a.step()
  assert.ok(s.retool, 'it is still at it')
  await putAway(a, [[2, a => { const other = camp(a); return other ? { k: 'sell', s: other.id } : null }]], 25)
})
test('with somebody who fights for the other side', async () => {
  const a = new Session(planOf(42, 3, ALL), 'one'), { crowd } = a.battle, stray = () => { for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === 1 && crowd.turnedUntil[i] > a.battle.time) return true; return false }
  until(a, stray, 240)
  await putAway(a, [], 20)
  assert.ok(a.ledger.stolen.some(list => list.some(n => n > 0)))
})
test('with shots in the air and holes that still pull', async () => {
  const a = new Session(planOf(22, 5, ALL), 'one')
  until(a, a => a.battle.time > 45 && a.battle.shots.alive.reduce((n, on) => n + on, 0) > 30, 120)
  await putAway(a, [[1, a => { const [x, y] = [a.battle.sides[1].core.x - 30, a.battle.sides[1].core.y], tactic = a.battle.sides[0].tactics.find(o => o.charge >= 1); return tactic ? { k: 'cast', id: tactic.def.id, x, y } : null }]], 20)
})
test('with a ship under way that has to be kept safe', async () => {
  const a = new Session(planOf(60, 1, ALL), 'one')
  until(a, a => a.battle.escorts.list.some(o => !o.halt && a.battle.escorts.alive(o)) && a.battle.time > 70, 120)
  await putAway(a, [], 25)
})
test('in the last second at the gate', async () => {
  const a = new Session(planOf(53, 2, ALL), 'one'), hold = a.plan.config.hold!
  until(a, a => a.battle.time >= hold - 1, hold)
  await putAway(a, [], 5)
  assert.equal(a.end()?.won, true); assert.equal(a.end()?.why, 'hold')
})
test('between two waves, with one of three things to choose', async () => {
  const a = new Session(planOfEndless({ race: 'radiant', map: 'canopy', layout: 0, band: 'cadet', seed: 21 }, 1, ALL), 'one'), mission = a.mission as Endless
  until(a, () => mission.phase === 'rest' && mission.chosen < 0, 300)
  assert.equal(mission.offers.length, 3)
  await putAway(a, [[2, () => ({ k: 'mission', act: 'take', a: 1 })], [2.5, () => ({ k: 'mission', act: 'take', a: 0 })], [4, () => ({ k: 'mission', act: 'ready' })]], 30)
  assert.equal(mission.taken.length, 1, 'one thing for each rest, however often somebody comes back')
})
test('in the last watch, when one shift hands over to the next', async () => {
  const a = new Session(planOf(80, 2, ALL), 'one'), mission = a.mission as unknown as { told: number; seals: number[]; stands: unknown[] }
  until(a, () => mission.told >= 3 && mission.stands.length > 1, 240)
  await putAway(a, [[1, () => ({ k: 'mission', act: 'beam', a: 1 })], [6, () => ({ k: 'mission', act: 'beam', a: 0 })]], 40)
})
