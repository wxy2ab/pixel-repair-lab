import assert from 'node:assert/strict'
import test from 'node:test'
import { Commander } from '../src/web/minigames/interstellar-defense/commander'
import { Battle } from '../src/web/minigames/interstellar-defense/engine'
import { prepareLesson } from '../src/web/minigames/interstellar-defense/lessons'
import { getLevel } from '../src/web/minigames/interstellar-defense/levels'
import { ALL, planOfFree, planOfWatch } from '../src/web/minigames/interstellar-defense/plan'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { capture, pack, restore, seal, unpack, write } from '../src/web/minigames/interstellar-defense/snapshot'
import { Player, Recorder } from '../src/web/minigames/interstellar-defense/tape'
import { planOf } from '../src/web/minigames/interstellar-defense/tasks'

const run = (session: Session, seconds: number) => { for (const until = session.battle.time + seconds; session.battle.time < until && !session.over;) session.step() }

for (const n of [1, 13, 38]) test(`a session fights level ${n} exactly as the bare battle does, books or no books`, () => {
  const spec = getLevel(n), bare = new Battle(planOf(n, 3, ALL).config, spec.seed * 1000 + 3)
  prepareLesson(n, bare, 0)
  const aide = new Commander(bare, 0, { wit: 1, seed: 20, duties: { ...ALL } }), general = new Commander(bare, 1, { wit: spec.wit, doctrine: spec.doctrine, fond: spec.fond, seed: 3 })
  const session = new Session(planOf(n, 3, ALL))
  for (let k = 0; k < 60 * 30 && bare.winner === null; k++) { general.update(); aide.update(); bare.step(); session.step() }
  assert.equal(seal(session), seal({ battle: bare } as unknown as Session))
  assert.ok(session.ledger.marks.length > 3)
})

test('a snapshot survives the way through a file, and a damaged one is refused', async () => {
  const session = new Session(planOf(22, 5, ALL))
  run(session, 30)
  const shot = capture(session), again = await unpack(await pack(shot))
  assert.equal(write(again), write(shot))
  assert.throws(() => restore({ ...shot, print: 'another' }), /another edition/)
  assert.throws(() => restore({ ...shot, nodes: [] }), /Damaged/)
})

test('a tape plays the same battle again, from the start and from the middle', () => {
  const session = new Session(planOf(8, 21, { ...ALL, base: false })), tape = new Recorder(session)
  const step = () => { session.step(); tape.step() }
  assert.equal(session.give({ k: 'build', id: 'barracks' }), null)
  while (session.battle.time < 70) { step(); if (session.battle.ticks % 200 === 0) session.give({ k: 'build', id: session.battle.ticks % 400 ? 'armory' : 'barracks' }) }
  const cut = tape.tape(0), player = new Player(cut)
  assert.equal(cut.keys.length, 3)
  while (!player.over) player.step()
  assert.ok(player.true)
  assert.equal(seal(player.session), seal(session))
  player.seek(1500)
  assert.equal(player.session.battle.ticks, 900)
  while (!player.over) player.step()
  assert.ok(player.true)
  assert.equal(write(capture(player.session)), write(capture(session)))
})

test('orders reach the own side only, refused ones are not kept, and the aide counts as help', () => {
  const session = new Session(planOf(8, 2)), foe = session.battle.structs.find(s => s.side === 1 && s.def?.crews)!
  assert.equal(session.give({ k: 'sell', s: foe.id }), 'unknown')
  assert.equal(session.give({ k: 'build', id: 'pit' }), 'unknown')
  assert.deepEqual([session.given.length, session.helped, session.chest], [0, false, false])
  session.give({ k: 'duty', duties: { ...ALL, tactics: false } }); session.give({ k: 'chest' })
  assert.deepEqual([session.given.length, session.helped, session.chest], [2, true, true])
})

test('battles that are only watched have two generals, and somebody can take over', () => {
  const rules = { race: 'dark', foe: 'dark', map: 'shards', layout: 3, band: 'captain', sky: 'none', doctrine: 'any' } as const
  const watched = new Session(planOfWatch(rules, 4, { wit: .7, doctrine: 'sky' }))
  run(watched, 25)
  assert.ok(watched.battle.sides[0].stats.spent > 100 && watched.battle.sides[1].stats.spent > 100)
  assert.equal(watched.counts, false)
  const taken = restore(capture(watched), { ...watched.plan, purpose: 'drill' }, 'practice')
  assert.equal(taken.give({ k: 'duty', duties: { base: false, sites: false, tactics: false, crews: false } }), null)
  const { spent } = taken.battle.sides[0].stats
  run(taken, 20)
  assert.equal(taken.battle.sides[0].stats.spent, spent)
  assert.deepEqual([taken.counts, new Session(planOfFree(rules, 1)).counts], [false, true])
})
