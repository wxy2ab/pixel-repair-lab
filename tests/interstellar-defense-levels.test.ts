import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { Pupil } from '../scripts/interstellar-pupil'
import { Commander, playOut } from '../src/web/minigames/interstellar-defense/commander'
import { raceById, RACES, UNITS } from '../src/web/minigames/interstellar-defense/content'
import { Battle } from '../src/web/minigames/interstellar-defense/engine'
import { LESSON_STEPS, prepareLesson } from '../src/web/minigames/interstellar-defense/lessons'
import { CAMPAIGN, getLevel, LESSONS, LEVEL_COUNT, newcomers, scouted, TALES } from '../src/web/minigames/interstellar-defense/levels'
import { LAYOUTS, MAPS } from '../src/web/minigames/interstellar-defense/maps'
import { readSave, recordLevel } from '../src/web/minigames/interstellar-defense/save'
import { SKIES } from '../src/web/minigames/interstellar-defense/sky'
import { TASK_COUNT, taskOf } from '../src/web/minigames/interstellar-defense/tasks'
import { stageSections } from '../src/web/minigames/stageSections'

const LEVELS = Array.from({ length: LEVEL_COUNT }, (_, k) => getLevel(k + 1)), BATTLES = LEVELS.slice(LESSONS)
const open = (level: (typeof LEVELS)[number], try_ = 0) => new Battle(level.config, level.seed * 1000 + try_)

test('five lessons and ten battles for each race, every one with a name, a tale and a field of its own', () => {
  assert.equal(LEVEL_COUNT, LESSONS + CAMPAIGN * RACES.length)
  assert.equal(new Set(LEVELS.map(level => level.name.zh)).size, LEVEL_COUNT)
  assert.equal(new Set(LEVELS.map(level => level.name.en)).size, LEVEL_COUNT)
  // Lessons may share a field with a later battle, two battles never do.
  assert.equal(new Set(BATTLES.map(({ config }) => config.map + config.layout)).size, LEVEL_COUNT - LESSONS)
  for (const { n, race, foe, name, story, end, index, grade, config, par, wit, doctrine } of LEVELS) {
    // Only the last battle of a journey tells how it ends.
    assert.equal(!!end, grade !== 'lesson' && index === CAMPAIGN, name.zh)
    if (end) assert.ok(end.zh.length >= 12 && end.zh.length <= 48 && end.en.length <= 170, name.zh)
    assert.ok(name.zh.length >= 2 && name.zh.length <= 9 && name.en.length <= 32, name.zh)
    assert.ok(story.zh.length >= 12 && story.zh.length <= 48 && story.en.length <= 170 && !/undefined/.test(story.zh + story.en), name.zh)
    assert.ok(MAPS.some(map => map.id === config.map) && config.layout! >= 0 && config.layout! < LAYOUTS, name.zh)
    assert.deepEqual(config.sides.map(own => own.race), [race, foe])
    assert.ok((config.hold ? par >= 2 && par <= 14 : par >= 150 && par <= 720) && wit > 0 && wit <= 1 && doctrine, name.zh)
    if (n > LESSONS) assert.equal(race, TALES[Math.floor((n - LESSONS - 1) / CAMPAIGN)].race)
  }
  for (const n of [0, 56, 1.5, NaN]) assert.throws(() => getLevel(n), RangeError)
})

test('a campaign gets harder as it goes, meets every race and most maps, holds two gates and ends with a great battle', () => {
  const steep = ['easy', 'medium', 'hard', 'expert']
  for (const { race } of TALES) {
    const own = BATTLES.filter(level => level.race === race), grades = own.map(level => steep.indexOf(level.grade))
    assert.deepEqual(grades, [...grades].sort((a, b) => a - b), race)
    assert.equal(new Set(own.map(level => level.foe)).size, RACES.length, race)
    assert.ok(new Set(own.map(level => level.config.map)).size >= MAPS.length - 1, race)
    assert.deepEqual(own.filter(level => level.config.hold).map(level => level.index), [4, 8], race)
    assert.equal(own[9].grade, 'expert')
    assert.equal(own[9].config.sides[0].core, 3)
  }
  // Every sky shows up somewhere, and an ion storm only once there is something in the air for it to strike.
  assert.equal(new Set(LEVELS.flatMap(({ config }) => config.sky ?? [])).size, SKIES.length)
  for (const { config, name } of LEVELS) if (config.sky === 'ion') assert.ok(!config.closed?.includes('wings'), name.zh)
})

test('the arsenal opens step by step, and whoever has played five battles has seen all of it', () => {
  for (const { race } of TALES) {
    const own = BATTLES.filter(level => level.race === race), seen = own.flatMap(newcomers)
    assert.equal(new Set(seen.map(def => def.id)).size, seen.length)
    assert.equal(seen.length, raceById.get(race)!.builds.length)
    assert.ok(own.slice(5).every(level => !level.config.closed?.length && !newcomers(level).length))
  }
})

test('every battle opens with exactly the base, the squads and the places its page speaks of', () => {
  for (const level of LEVELS) {
    const battle = open(level)
    level.config.sides.forEach(({ race, ready = [], holds = [], core = 1 }, side) => {
      const crewOf = (role: string, crew?: string) => crew ?? raceById.get(race)!.builds.find(def => def.role === role)!.crews?.[0].id ?? ''
      const built = battle.structs.filter(s => s.side === side && s.def).map(s => s.def!.role + s.level + (s.special ? '*' : '') + (battle.crewOf(s)?.id ?? '')).sort()
      assert.deepEqual(built, ready.map(({ role, level: at = 1, special, crew }) => role + at + (special ? '*' : '') + crewOf(role, crew)).sort(), level.name.zh)
      assert.deepEqual(battle.contest.held(side as 0 | 1).map(site => site.def.id).sort(), holds.map(({ kind }) => kind).sort(), `${level.name.zh}: ${level.config.map} ${level.config.layout}`)
      assert.equal(battle.sides[side].core.level, core, level.name.zh)
    })
  }
})

test('every battle asks how to beat somebody, and the player has troops that answer', () => {
  for (const level of BATTLES) {
    const faces = scouted(level)
    assert.ok(faces.length, `${level.name.zh} shows nobody`)
    assert.ok(faces.some(({ answers }) => answers.length), `${level.name.zh}: nobody in the own camps beats ${faces.map(({ unit }) => UNITS[unit].name.zh).join('、')}`)
  }
})

test('the level files carry the names of the game, and the headings cover all of them', () => {
  const folder = new URL('../levels/minigames/interstellar-defense/', import.meta.url), files = readdirSync(folder).sort()
  assert.equal(files.length, TASK_COUNT)
  files.forEach((file, k) => {
    const { scenario, order, title, game } = JSON.parse(readFileSync(new URL(file, folder), 'utf8'))
    assert.deepEqual([game, scenario, order, title], ['interstellar-defense', k + 1, k + 1, taskOf(k + 1).name], file)
  })
  let next = 1
  for (const { from, to } of stageSections['interstellar-defense']) { assert.equal(from, next); next = to + 1 }
  assert.equal(next, TASK_COUNT + 1)
})

test('whoever does what the lessons light up gets through every step and wins', () => {
  for (let n = 1; n <= LESSONS; n++) {
    const level = getLevel(n), battle = open(level), steps = LESSON_STEPS[n], pupil = new Pupil(battle, 0, n)
    prepareLesson(n, battle, 0)
    for (const step of steps) { const { zh, en } = step.text(battle, 0); assert.ok(zh.length >= 10 && zh.length <= 62 && en.length <= 190 && !/undefined|NaN/.test(zh + en), `${n}: ${zh}`) }
    const { winner, time } = playOut(battle, [pupil, new Commander(battle, 1, { wit: level.wit, doctrine: level.doctrine, seed: 1 })], 600)
    assert.deepEqual([...pupil.lost], [], `lesson ${n} points at something that is not there`)
    assert.equal(pupil.step, steps.length - 1, `lesson ${n} stops at step ${pupil.step + 1}: ${steps[pupil.step].text(battle, 0).zh}`)
    assert.equal(winner, 0, `lesson ${n} is lost after ${time.toFixed(0)} s`)
    assert.ok(time < level.par && time > pupil.passed.at(-1)!, `lesson ${n} takes ${time.toFixed(0)} s, or it is over before it has explained everything`)
  }
})

test('whoever stops to look around after a lesson is not overrun', () => {
  for (let n = 1; n <= LESSONS; n++) for (let try_ = 0; try_ < 2; try_++) {
    const level = getLevel(n), battle = open(level, try_)
    prepareLesson(n, battle, 0)
    const { winner, time } = playOut(battle, [new Pupil(battle, 0, n, true), new Commander(battle, 1, { wit: level.wit, doctrine: level.doctrine, fond: level.fond, seed: try_ + 1 })], 180)
    assert.notEqual(winner, 1, `lesson ${n} is lost after only ${time.toFixed(0)} s`)
  }
})

test('a gate that has been held is a victory, and its opponent may come again and again until then', () => {
  const level = BATTLES.find(({ config }) => config.hold)!, battle = open(level)
  while (battle.winner === null && battle.time < level.config.hold! + 2) { battle.sides[0].core.hp = battle.sides[0].core.max; battle.drawing = battle.time > level.config.hold! - 1; battle.step() }
  assert.equal(battle.winner, 0)
  assert.ok(Math.abs(battle.time - level.config.hold!) < .2)
  assert.equal(battle.fx.filter(e => e.k === 'lit').length, 1, 'the gate opens in front of everybody')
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
