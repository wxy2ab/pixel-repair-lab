// The whole game from the first lesson to the last watch: the stored victories of all eighty tasks are settled one after the other, in an
// order nobody plays them in, and every lamp, every door, every star and the twenty achievements of the campaign have to come at their moment.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { conclude, type Outcome } from '../src/web/minigames/interstellar-defense/conclude'
import { readLaurels } from '../src/web/minigames/interstellar-defense/honours/shelf'
import { readSave } from '../src/web/minigames/interstellar-defense/save'
import { getLevel, LESSONS, LEVEL_COUNT } from '../src/web/minigames/interstellar-defense/levels'
import { OPENING, planOfLevel, TRIM } from '../src/web/minigames/interstellar-defense/plan'
import { Session, type End } from '../src/web/minigames/interstellar-defense/session'
import { memoryShelf, records, useShelf } from '../src/web/minigames/interstellar-defense/store'
import { Recorder } from '../src/web/minigames/interstellar-defense/tape'
import { FINALE, lit, open, planOf, TASK_COUNT, taskOf, TASKS } from '../src/web/minigames/interstellar-defense/tasks'

class Drawer { readonly all = new Map<string, string>(); get length() { return this.all.size } key(k: number) { return [...this.all.keys()][k] ?? null } getItem(key: string) { return this.all.get(key) ?? null } setItem(key: string, value: string) { this.all.set(key, String(value)) } removeItem(key: string) { this.all.delete(key) } }
const fresh = () => { Object.defineProperty(globalThis, 'localStorage', { value: new Drawer(), configurable: true }); useShelf(memoryShelf()) }
type Proof = { session: number; end: End }
const proofs = new Map(TASKS.map(n => [n, JSON.parse(readFileSync(join(import.meta.dirname, `../games/interstellar-defense/records/${n}.json`), 'utf8')) as Record<'win' | 'lose' | 'third' | 'full', Proof>]))
/** The end a session tells of here is the stored one: it is not fought again, and a tape cannot hold a function of its own. */
let told: End | null = null
Session.prototype.end = () => told
/** Settles the stored end of a task as the game does it. That fighting it again gives this end is what `scripts/interstellar-records.ts check` proves. */
function settle(n: number, { session: seed, end }: Proof, id = `proof-${n}`, trial = false): Outcome {
  const session = new Session(planOf(n, seed, undefined, trial), id)
  told = end
  return conclude(session, new Recorder(session), 1_800_000_000_000 + n)
}
const campaign = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, k) => 'A' + String(from + k).padStart(2, '0'))

test('all eighty tasks have a victory, a defeat, a third star and a victory with three stars on file', () => {
  assert.equal(proofs.size, TASK_COUNT)
  for (const [n, { win, lose, third, full }] of proofs) {
    assert.ok(win.end.won && win.end.stars >= 1, `${n} is won`)
    assert.ok(!lose.end.won && !lose.end.stars, `${n} is lost`)
    assert.ok(third.end.won && third.end.third, `${n} gives its third star`)
    assert.equal(full.end.stars, 3, `${n} with all three at once`)
  }
})

test('the fifty-five levels of the first version are what they were', () => {
  // People have stars and best times from them. Whoever tunes one on purpose fights its proofs again and puts the new digest here.
  const levels = Array.from({ length: LEVEL_COUNT }, (_, k) => getLevel(k + 1))
  assert.equal(levels.length, 55)
  assert.equal(createHash('sha256').update(JSON.stringify(levels)).digest('hex').slice(0, 16), '8a912cc54bb06c28')
})
test('what has been put right since then only concerns the opponent: its income, and in four battles what it opens with', () => {
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    const { config } = planOfLevel(n, 1), { config: old } = getLevel(n), [mine, theirs] = config.sides, [, before] = old.sides, by = theirs.eco / before.eco, open = OPENING[n] ?? {}
    assert.deepEqual({ ...config, sides: [mine, { ...theirs, eco: before.eco, gold: before.gold, ready: before.ready }] }, old)
    assert.equal(theirs.gold, open.gold ?? before.gold); assert.ok(theirs.gold! <= before.gold!, `${n} starts with ${theirs.gold}`)
    assert.deepEqual(theirs.ready?.map(({ level: _, ...camp }) => camp), before.ready?.map(({ level: _, ...camp }) => camp))
    theirs.ready?.forEach((camp, i) => { const was = before.ready![i].level ?? 1; assert.equal(camp.level ?? 1, Math.min(was, open.levels?.[i] ?? was)) })
    assert.ok(by > .3 && by < 2 && (n > LESSONS || by === 1), `${n}: ${by.toFixed(2)} times`)
  }
  assert.deepEqual(Object.keys(OPENING), ['9', '13', '15', '52'])
  for (const n of [...Object.keys(TRIM), ...Object.keys(OPENING)]) assert.ok(+n > LESSONS && +n <= LEVEL_COUNT)
})

test('the evening from beginning to end: lamps in any order, doors at their moment, 240 stars, twenty achievements', () => {
  fresh()
  const story = TASKS.filter(n => taskOf(n).kind === 'story'), races = [...new Set(story.map(n => taskOf(n).race))]
  assert.equal(story.length, 50); assert.equal(races.length, 5)
  // The peoples from the last to the first, each with its lessons, its battles and what branches off from them.
  const order = [...TASKS.filter(n => taskOf(n).kind === 'lesson'), ...races.reverse().flatMap(race => TASKS.filter(n => taskOf(n).race === race && ['story', 'side', 'trial'].includes(taskOf(n).kind)))]
  const lamps: string[] = [], got = new Map<string, number>(), all = [...order, ...TASKS.filter(n => n >= FINALE)]
  assert.equal(new Set(all).size, TASK_COUNT)
  let left = 50
  for (const n of all) {
    const { kind, race } = taskOf(n)
    if (n < FINALE && left) assert.equal(open(readSave().levels, FINALE), false, `the finale is still closed before ${n}`)
    const out = settle(n, proofs.get(n)!.full)
    assert.equal(out.counted, true); assert.equal(out.gained, 3)
    if (kind === 'story') left--
    const last = kind === 'story' && lit(readSave().levels, race!) && !lamps.includes(race!)
    assert.equal(out.lamp, last ? race : null, `the lamp after ${n}`)
    if (out.lamp) lamps.push(out.lamp)
    assert.equal(out.opened, kind === 'story' && !left ? FINALE : n >= FINALE && n < TASK_COUNT ? n + 1 : null, `what ${n} opens`)
    assert.equal(out.finished, n === TASK_COUNT)
    for (const id of out.honours) { assert.ok(!got.has(id), `${id} came twice`); got.set(id, n) }
  }
  assert.deepEqual(lamps, races)
  assert.equal(Object.values(readSave().levels).reduce((sum, o) => sum + o.stars, 0), 240)
  assert.deepEqual(campaign(1, 20).filter(id => !got.has(id)), [], 'every achievement of the campaign has come')
  assert.equal(got.get('A01'), 1)
  assert.equal(got.get('A12'), TASK_COUNT); assert.equal(got.get('A20'), TASK_COUNT)
  assert.equal(records.read().task.won, TASK_COUNT)
  // The same battles once more, as if they had been loaded again: nothing is counted or awarded twice.
  const before = JSON.stringify([readSave().levels, readLaurels(), records.read().task])
  for (const n of [5, 37, 60, 80]) { const again = settle(n, proofs.get(n)!.full); assert.equal(again.gained, 0); assert.deepEqual(again.honours, []); assert.equal(again.lamp, null); assert.equal(again.finished, false) }
  assert.equal(JSON.stringify([readSave().levels, readLaurels(), records.read().task]), before)
})

test('a defeat and a finale battle that was only tried out leave nothing behind', () => {
  fresh()
  const lost = settle(6, proofs.get(6)!.lose)
  assert.equal(lost.gained, 0); assert.deepEqual(readSave().levels, {}); assert.deepEqual(lost.honours, [])
  const tried = settle(80, proofs.get(80)!.full, 'only-tried', true)
  assert.equal(tried.counted, false); assert.equal(tried.finished, false); assert.deepEqual(tried.honours, [])
  assert.deepEqual(readSave().levels, {}); assert.equal(records.read().task.won, 0)
})
