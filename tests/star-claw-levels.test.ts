import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { Pupil } from '../scripts/star-claw-pupil'
import { stageSections } from '../src/web/minigames/stageSections'
import { Commander, playOut } from '../src/web/minigames/star-claw/commander'
import { raceById, RACES } from '../src/web/minigames/star-claw/content'
import { Battle } from '../src/web/minigames/star-claw/engine'
import { LESSON_STEPS, prepareLesson } from '../src/web/minigames/star-claw/lessons'
import { CAMPAIGN, getLevel, LESSONS, LEVEL_COUNT, newcomers, TALES } from '../src/web/minigames/star-claw/levels'
import { LAYOUTS, MAPS } from '../src/web/minigames/star-claw/maps'
import { readSave, recordLevel } from '../src/web/minigames/star-claw/save'
import { SKIES } from '../src/web/minigames/star-claw/sky'

const LEVELS = Array.from({ length: LEVEL_COUNT }, (_, k) => getLevel(k + 1))
const open = (level: (typeof LEVELS)[number], try_ = 0) => new Battle(level.config, level.seed * 1000 + try_)

test('five lessons and ten battles for each race, every one with a name, a tale and a field of its own', () => {
  assert.equal(LEVEL_COUNT, LESSONS + CAMPAIGN * RACES.length)
  assert.equal(new Set(LEVELS.map(level => level.name.zh)).size, LEVEL_COUNT)
  assert.equal(new Set(LEVELS.map(level => level.name.en)).size, LEVEL_COUNT)
  // Lessons may share a field with a later battle, two battles never do.
  assert.equal(new Set(LEVELS.slice(LESSONS).map(({ config }) => config.map + config.layout)).size, LEVEL_COUNT - LESSONS)
  for (const { n, race, foe, name, story, end, index, grade, config, par, wit, doctrine } of LEVELS) {
    // Only the last battle of a journey tells how it ends.
    assert.equal(!!end, grade !== 'lesson' && index === CAMPAIGN, name.zh)
    if (end) assert.ok(end.zh.length >= 12 && end.zh.length <= 48 && end.en.length <= 160, name.zh)
    assert.ok(name.zh.length >= 3 && name.zh.length <= 6 && name.en.length <= 28, name.zh)
    assert.ok(story.zh.length >= 12 && story.zh.length <= 48 && story.en.length <= 160 && !/undefined/.test(story.zh + story.en), name.zh)
    assert.ok(MAPS.some(map => map.id === config.map) && config.layout! >= 0 && config.layout! < LAYOUTS, name.zh)
    assert.deepEqual(config.sides.map(own => own.race), [race, foe])
    assert.ok(par >= 150 && par <= 720 && wit > 0 && wit <= 1 && doctrine, name.zh)
    if (n > LESSONS) assert.equal(race, TALES[Math.floor((n - LESSONS - 1) / CAMPAIGN)].race)
  }
  for (const n of [0, 56, 1.5, NaN]) assert.throws(() => getLevel(n), RangeError)
})

test('a campaign gets harder as it goes, meets every race and most maps, and ends with a great battle', () => {
  const steep = ['easy', 'medium', 'hard', 'expert']
  for (const { race } of TALES) {
    const own = LEVELS.filter(level => level.race === race && level.grade !== 'lesson'), grades = own.map(level => steep.indexOf(level.grade))
    assert.deepEqual(grades, [...grades].sort((a, b) => a - b), race)
    assert.equal(new Set(own.map(level => level.foe)).size, RACES.length, race)
    assert.ok(new Set(own.map(level => level.config.map)).size >= MAPS.length, race)
    assert.equal(own[9].grade, 'expert')
    assert.equal(own[9].config.sides[0].core, 3)
  }
  // Every sky shows up somewhere, and an ion storm only once there is something in the air for it to strike.
  assert.deepEqual(new Set(LEVELS.flatMap(({ config }) => config.sky ?? [])).size, SKIES.length)
  for (const { config, name } of LEVELS) if (config.sky === 'ion') assert.ok(!config.closed?.includes('wings'), name.zh)
})

test('the arsenal opens step by step, and whoever has played five battles has seen all of it', () => {
  for (const { race } of TALES) {
    const own = LEVELS.filter(level => level.race === race && level.grade !== 'lesson'), seen = own.flatMap(newcomers)
    assert.equal(new Set(seen.map(def => def.id)).size, seen.length)
    assert.equal(seen.length, raceById.get(race)!.builds.length)
    assert.ok(own.slice(5).every(level => !level.config.closed?.length && !newcomers(level).length))
  }
  for (const level of LEVELS) for (const { ready = [] } of level.config.sides) for (const { role } of ready) assert.ok(!level.config.closed?.includes(role), `${level.name.zh}: ${role} stands there although it is closed`)
})

test('every battle opens with exactly the base and the places its page speaks of', () => {
  for (const level of LEVELS) {
    const battle = open(level)
    level.config.sides.forEach(({ ready = [], holds = [], core = 1 }, side) => {
      const built = battle.structs.filter(s => s.side === side && s.def).map(s => s.def!.role + s.level + (s.special ? '*' : '')).sort()
      assert.deepEqual(built, ready.map(({ role, level: at = 1, special }) => role + at + (special ? '*' : '')).sort(), level.name.zh)
      assert.deepEqual(battle.contest.held(side as 0 | 1).map(site => site.def.id).sort(), holds.map(({ kind }) => kind).sort(), level.name.zh)
      assert.equal(battle.sides[side].core.level, core, level.name.zh)
    })
  }
})

test('the level files carry the names of the game, and the headings cover all of them', () => {
  const folder = new URL('../levels/minigames/star-claw/', import.meta.url), files = readdirSync(folder).sort()
  assert.equal(files.length, LEVEL_COUNT)
  files.forEach((file, k) => {
    const { scenario, order, title, game } = JSON.parse(readFileSync(new URL(file, folder), 'utf8'))
    assert.deepEqual([game, scenario, order, title], ['star-claw', k + 1, k + 1, LEVELS[k].name], file)
  })
  let next = 1
  for (const { from, to } of stageSections['star-claw']) { assert.equal(from, next); next = to + 1 }
  assert.equal(next, LEVEL_COUNT + 1)
})

test('whoever does what the lessons light up gets through every step and wins', () => {
  for (let n = 1; n <= LESSONS; n++) {
    const level = getLevel(n), battle = open(level), steps = LESSON_STEPS[n], pupil = new Pupil(battle, 0, n)
    prepareLesson(n, battle, 0)
    for (const step of steps) { const { zh, en } = step.text(battle, 0); assert.ok(zh.length >= 12 && zh.length <= 60 && en.length <= 170 && !/undefined|NaN/.test(zh + en), `${n}: ${zh}`) }
    const { winner, time } = playOut(battle, [pupil, new Commander(battle, 1, { wit: level.wit, doctrine: level.doctrine, seed: 1 })], 600)
    assert.deepEqual([...pupil.lost], [], `lesson ${n} points at something that is not there`)
    assert.equal(pupil.step, steps.length - 1, `lesson ${n} stops at step ${pupil.step + 1}: ${steps[pupil.step].text(battle, 0).zh}`)
    assert.equal(winner, 0, `lesson ${n} is lost after ${time.toFixed(0)} s`)
    assert.ok(time < level.par && time > pupil.passed.at(-1)!, `lesson ${n} takes ${time.toFixed(0)} s, or it is over before it has explained everything`)
  }
})

test('a level keeps its most stars and its quickest win, even when they come from two battles', () => {
  const kept = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value) } })
  assert.equal(recordLevel(7, 3, 400), undefined)
  assert.deepEqual(recordLevel(7, 1, 350), { stars: 3, seconds: 400 })
  assert.deepEqual(readSave().levels[7], { stars: 3, seconds: 350 })
  assert.deepEqual(readSave().best, {})
  Reflect.deleteProperty(globalThis, 'localStorage')
})
