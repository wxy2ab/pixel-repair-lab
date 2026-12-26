import assert from 'node:assert/strict'
import test from 'node:test'
import { RACES, UNITS, unitById } from '../src/web/minigames/star-claw/content'
import { SITES } from '../src/web/minigames/star-claw/sites'
import { SKIES } from '../src/web/minigames/star-claw/sky'
import { added, collect, collection, gleaned, since, tallyOf } from '../games/star-claw/codex/collection'
import { ENTRIES, entryBy, sift, SHELVES, sourcesOf } from '../games/star-claw/codex/entries'
import { countersOf, duel, edge, preyOf, punch } from '../games/star-claw/codex/paper'
import type { SideReport } from '../games/star-claw/chronicle'

test('the codex has a page for everything in the game, once', () => {
  assert.equal(entryBy.size, ENTRIES.length)
  for (const unit of UNITS) assert.ok(entryBy.get('unit:' + unit.id)?.unit, unit.id)
  for (const race of RACES) {
    for (const build of race.builds) assert.ok(entryBy.get('build:' + build.id), build.id)
    for (const { id } of [...race.tactics, race.resort]) assert.ok(entryBy.get('tactic:' + id), id)
    assert.ok(entryBy.get('core:' + race.id))
  }
  for (const { id } of SITES) assert.ok(entryBy.get('site:' + id), id)
  for (const { id } of SKIES) assert.ok(entryBy.get('sky:' + id), id)
  for (const { name, tip, key } of ENTRIES) for (const text of [name, tip]) assert.ok(text.zh && text.en, key)
})
test('every soldier of a race and every hired one has a place it comes from', () => {
  for (const unit of UNITS) if (!['sentry', 'warder'].includes(unit.id)) assert.ok(sourcesOf(unit.id).length, unit.id)
  const late = ENTRIES.filter(entry => entry.unit && entry.from === 3)
  assert.ok(late.length >= 5)
  for (const { id } of late) assert.ok(sourcesOf(id).filter(o => o.entry.build).every(o => o.from === 3), id)
})
test('counters follow from the guns: nobody counters what it cannot hit, and both sides tell the same story', () => {
  for (const unit of UNITS) {
    assert.ok(punch(unit.guns) > 0, unit.id)
    for (const { unit: foe, gives } of countersOf(unit)) { assert.ok(gives > 0); assert.equal(edge(foe.guns, unit.armor), gives); assert.equal(duel(foe, unit).verdict, 'a'); assert.equal(duel(unit, foe).verdict, 'b') }
    for (const { unit: prey } of preyOf(unit)) assert.equal(duel(unit, prey).verdict, 'a')
    assert.equal(duel(unit, unit).verdict === 'a', false)
  }
  assert.ok(UNITS.filter(unit => countersOf(unit).length).length > UNITS.length * .8)
})
const side = (race: SideReport['race'], units: string[]) => ({ race, units: units.map(id => ({ id, made: 3 })) }) as unknown as SideReport
const report = { at: 1000, sides: [side('human', ['rifle']), side('swarm', [UNITS.find(unit => unit.race === 'swarm')!.id])], raised: ['0:' + RACES[0].builds[0].id, '1:' + RACES[1].builds[0].id], moments: [{ t: 1, k: 'cast', side: 0, id: 'orbital' }, { t: 2, k: 'capture', side: 0, id: 'ore' }, { t: 3, k: 'cast', side: 1, id: RACES[1].tactics[0].id }] } as unknown as Parameters<typeof collect>[0]
test('a battle marks what was met, built and used', () => {
  const { met, built, used } = gleaned(report, ['ore', 'well'], 'belt')
  for (const key of ['unit:rifle', 'core:human', 'core:swarm', 'build:' + RACES[1].builds[0].id, 'tactic:orbital', 'site:well', 'site:outpost', 'unit:sentry', 'sky:belt']) assert.ok(met.has(key), key)
  assert.deepEqual([...built].sort(), ['build:' + RACES[0].builds[0].id, 'core:human'].sort())
  assert.deepEqual([...used].sort(), ['site:ore', 'tactic:orbital', 'unit:rifle'])
  for (const key of met) assert.ok(entryBy.has(key))
})
test('the first day stays, also when two histories are joined', () => {
  const front = { battle: { contest: { sites: [{ def: { id: 'ore' } }] } }, plan: { config: { sky: 'belt' } } } as unknown as Parameters<typeof collect>[1]
  collect(report, front)
  const first = collection.read(), later = added(first, gleaned(report, ['ore']), 9000)
  assert.equal(since(first.met, 'unit:rifle'), 1000); assert.equal(since(later.met, 'unit:rifle'), 1000); assert.equal(since(later.met, 'unit:tank'), null)
  assert.ok(Math.max(-1000, -9000) === first.met['unit:rifle'])
  const { all, met, own } = tallyOf('human', later)
  assert.ok(all > met && met >= own && own >= 3)
})
test('the list can be narrowed down and searched in both languages', () => {
  const none = () => false, all = { only: null, state: 'all', text: '' } as const
  assert.equal(SHELVES.reduce((sum, shelf) => sum + sift({ ...all, shelf }, none).length, 0), ENTRIES.length)
  assert.ok(sift({ ...all, shelf: 'human', only: 'air' }, none).every(entry => entry.unit?.armor === 'air'))
  assert.equal(sift({ ...all, shelf: 'human', state: 'met' }, none).length, 0)
  const { name } = unitById.get('rifle')!
  for (const text of [name.zh, name.en.toUpperCase()]) assert.ok(sift({ ...all, shelf: 'dark', text }, none).some(entry => entry.id === 'rifle'), text)
})
