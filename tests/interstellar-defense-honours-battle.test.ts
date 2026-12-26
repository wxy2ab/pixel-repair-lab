// Whole battles, fought by the helper: what has been earned does not depend on whether somebody looks on, on breaks in between, or on
// whether the battle is fought for the first time. And a battle that is shown again pays nobody.
import assert from 'node:assert/strict'
import test from 'node:test'
import { blankLaurels, settle, summaryOf } from '../src/web/minigames/interstellar-defense/honours/laurels'
import { ALL } from '../src/web/minigames/interstellar-defense/plan'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { capture, read, restore, seal, write, type Snapshot } from '../src/web/minigames/interstellar-defense/snapshot'
import { Player, Recorder } from '../src/web/minigames/interstellar-defense/tape'
import { planOf } from '../src/web/minigames/interstellar-defense/tasks'
import { stage } from './interstellar-defense-honours-stage'

const begin = () => new Session(planOf(18, 1, ALL), 'whole')
const stored = (session: Session) => restore(read(write(capture(session))) as Snapshot)
const judged = ({ deeds }: Session) => ({ earned: deeds.earned, gathered: deeds.gathered, best: deeds.best })

test('the same battle earns the same, whoever looks on, however often it is put away, and when it is shown again', () => {
  // Somebody looks on and never turns the page: effects pile up to the brim.
  const first = begin(), recorder = new Recorder(first); first.battle.drawing = true
  while (!first.over) { first.step(); recorder.step() }
  const { earned } = first.deeds, known = Object.keys(earned)
  assert.ok(known.length >= 10, known.join(' ')); assert.ok(first.battle.fx.length > 100)
  for (const id of known) { const { t, note } = earned[id]; assert.ok(Number.isInteger(t) && t > 0 && t <= first.battle.ticks, id); assert.match(note!.zh, /^\d+:\d\d/, id); assert.match(note!.en, /^\d+:\d\d/, id) }

  // Nobody looks on; the page is hidden and catches up in uneven bites, and the battle is stored and taken up again now and then.
  let second = begin(), bites = 0; second.battle.drawing = false
  while (!second.over) { for (let k = [1, 2, 7, 60, 301][bites % 5]; k > 0 && !second.over; k--) second.step(); if (++bites % 9 === 0 && !second.over) { second = stored(second); second.battle.drawing = false } }
  assert.ok(bites > 20); assert.equal(seal(second), seal(first)); assert.deepEqual(judged(second), judged(first)); assert.equal(second.battle.fx.length, 0)

  // Shown again from the tape, from some point in it onwards.
  const tape = recorder.tape(1000), player = new Player(tape); player.seek(Math.floor(tape.ticks * .7)); while (!player.over) player.step()
  assert.ok(player.true); assert.deepEqual(judged(player.session), judged(first))

  const won = { 18: { stars: 1 } }, { laurels, fresh } = settle(blankLaurels(), first, won, 5000)
  assert.ok(fresh.length >= known.length)
  for (const session of [first, second, player.session]) assert.deepEqual(settle(laurels, session, won, 9000), { laurels, fresh: [] })
  assert.deepEqual(summaryOf(second), summaryOf(first))
})

test('a battle that is taken up again keeps one list of orders, and its own books of achievements', () => {
  const s = stage(), { session } = s; s.give({ k: 'build', id: 'barracks', crew: 0 }).run(3)
  const other = stored(session), given = (o: Session) => (o.deeds as unknown as { given: Session['given'] }).given
  assert.equal(given(session), session.given); assert.equal(given(other), other.given); assert.notEqual(other.given, session.given)
  assert.equal(other.give({ k: 'build', id: 'armory', crew: 0 }), null); assert.equal(given(other).length, 2); assert.equal(given(session).length, 1)
})
