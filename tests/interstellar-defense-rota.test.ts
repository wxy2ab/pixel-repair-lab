import assert from 'node:assert/strict'
import test from 'node:test'
import { BANDS } from '../src/web/minigames/interstellar-defense/bands'
import { RACES, researchById } from '../src/web/minigames/interstellar-defense/content'
import { conclude } from '../src/web/minigames/interstellar-defense/conclude'
import type { Endless } from '../src/web/minigames/interstellar-defense/endless'
import { MAPS } from '../src/web/minigames/interstellar-defense/maps'
import { ALL, planOfEndless, type EndlessRules } from '../src/web/minigames/interstellar-defense/plan'
import { LAST_ROUND, ORDERS, roundNow, ROUNDS, rulesOfShift, SHIFTS, shiftOf, shiftsOf, soundStamps, stamped, stampKey, WORDS } from '../src/web/minigames/interstellar-defense/rota'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { records } from '../src/web/minigames/interstellar-defense/store'
import { Recorder } from '../src/web/minigames/interstellar-defense/tape'

const kept = new Map<string, string>()
Object.assign(globalThis, { localStorage: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) } })

test('every round has one watch for each people, on ground of its own, with a night order of its own', () => {
  for (let round = 1; round <= 40; round++) {
    const sheet = shiftsOf(round)
    assert.equal(sheet.length, SHIFTS)
    assert.deepEqual(sheet.map(o => o.race).sort(), RACES.map(o => o.id).sort())
    assert.equal(new Set(sheet.map(o => o.map)).size, SHIFTS); assert.equal(new Set(sheet.map(o => o.order.id)).size, ORDERS.length); assert.equal(new Set(sheet.map(o => o.seed)).size, SHIFTS)
    for (const o of sheet) { assert.ok(MAPS.some(m => m.id === o.map)); assert.ok(BANDS.some(b => b.id === o.band)); assert.ok(o.goal > 0); assert.ok(WORDS[o.race].done.zh && WORDS[o.race].missed.en) }
    assert.equal(shiftsOf(round), sheet, 'the same sheet for everybody who looks')
  }
  // Nobody has the same order twice before he has had them all.
  for (const race of RACES) assert.equal(new Set([1, 2, 3, 4, 5].map(round => shiftsOf(round).find(o => o.race === race.id)!.order.id)).size, ORDERS.length)
  // Rounds never become easier.
  const hard = ([band, goal]: readonly [string, number]) => BANDS.findIndex(b => b.id === band) * 100 + goal
  for (let k = 1; k < ROUNDS.length; k++) assert.ok(hard(ROUNDS[k]) > hard(ROUNDS[k - 1]))
})

test('bent rules are no watch of the rota', () => {
  const rules = rulesOfShift(shiftsOf(3)[1])
  assert.equal(shiftOf(rules), shiftsOf(3)[1])
  for (const bent of [{ seed: rules.seed! + 1 }, { band: 'cadet' }, { layout: rules.layout + 1 }, { shift: undefined }, { shift: 0 }, { shift: 1.5 }, { shift: LAST_ROUND + 1 }] as Partial<EndlessRules>[]) assert.equal(shiftOf({ ...rules, ...bent }), null, JSON.stringify(bent))
})

test('the night order holds in the battle, and only there', () => {
  for (const shift of shiftsOf(1)) {
    const { battle } = new Session(planOfEndless(rulesOfShift(shift), 1)), own = battle.sides[0]
    for (const feature of shift.order.closed) assert.ok(battle.lacks(feature), `${shift.race}: ${feature}`)
    assert.ok(own.tactics.length >= 2, 'there are always two tactics left')
    for (const { def } of own.tactics) assert.ok(!shift.order.closed.includes(def.effect))
    for (const def of own.race.builds) if (shift.order.closed.includes(def.role)) assert.equal(battle.build(0, def.id), 'closed')
  }
  const free = new Session(planOfEndless({ race: 'human', map: 'causeway', layout: 0, band: 'cadet', seed: 4 }, 1)).battle
  assert.equal(free.config.closed, undefined); assert.equal(free.sides[0].tactics.length, 4)
  assert.ok(researchById.size > 0)
})

test('a round is over with its fifth stamp, and only sound stamps are read', () => {
  const stamps: Record<string, number> = {}
  assert.equal(roundNow(stamps), 1)
  for (const o of shiftsOf(1)) { assert.equal(roundNow(stamps), 1); stamps[stampKey(o)] = 5 }
  assert.equal(roundNow(stamps), 2); assert.equal(stamped(stamps, 1).length, SHIFTS); assert.equal(stamped(stamps, 2).length, 0)
  // A stamp of a later round does not turn the page.
  stamps[stampKey(shiftsOf(4)[0])] = 6
  assert.equal(roundNow(stamps), 2)
  assert.deepEqual(soundStamps({ '1|human': 12, '01|human': 12, '1|nobody': 12, '0|human': 1, '1000|dark': 1, '2|dark': '7', '3|dark': Infinity, '4|dark': -1, '1|human|x': 1, x: 3 }), { '1|human': 12 })
  assert.deepEqual(soundStamps(null), {}); assert.deepEqual(soundStamps('1|human'), {})
})

test('a stamp comes with the last wave of the goal, once, and not before', () => {
  kept.clear()
  const shift = shiftsOf(1)[0], plan = planOfEndless(rulesOfShift(shift), 7, ALL)
  const settle = (held: number, id: string) => { const session = new Session(plan, id), recorder = new Recorder(session); (session.mission as Endless).held = held; session.step(); session.give({ k: 'mission', act: 'leave' }); session.step(); assert.ok(session.end(), 'handing over ends a watch'); return conclude(session, recorder, 1000 + held) }
  const missed = settle(shift.goal - 1, 'rota-a')
  assert.deepEqual([missed.shift?.done, missed.shift?.fresh, missed.shift?.stamps], [false, false, 0]); assert.deepEqual(records.read().rota, {})
  const done = settle(shift.goal, 'rota-b')
  assert.deepEqual([done.shift?.done, done.shift?.fresh, done.shift?.stamps], [true, true, 1]); assert.deepEqual(records.read().rota, { [stampKey(shift)]: 1000 + shift.goal })
  const again = settle(shift.goal + 3, 'rota-c')
  assert.deepEqual([again.shift?.done, again.shift?.fresh, again.shift?.stamps], [true, false, 1]); assert.equal(records.read().rota[stampKey(shift)], 1000 + shift.goal, 'the first stamp stays')
})
