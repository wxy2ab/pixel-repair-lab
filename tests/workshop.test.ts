import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { parseLevel, validateLevel } from '../src/shared/validate'
import { runSorter } from '../src/shared/workshops/sorter'
import { runWorkshop } from '../src/shared/workshops'
import type { WorkshopLevel } from '../src/shared/workshops/types'
import { courseFor } from '../src/web/LearningCourse'
import { groupLevels, isCourseFinal } from '../src/web/lessonTools'
import { buildRoadmap } from '../src/web/roadmapModel'
import { isGradedPractice, reviewMaterialsFor } from '../src/web/learningRecordModel'

const dir = new URL('../levels/', import.meta.url)
const levels = readdirSync(dir).filter(name => /^9[2-8]\d\d-(sorter|town|traffic|training|bridge|orbit|glider|ecology|reaction|harmony)-.*\.json$/.test(name)).map(name => {
  const parsed = parseLevel(readFileSync(new URL(name, dir), 'utf8'))
  assert.deepEqual(parsed.issues, [], name)
  return parsed.level!
})
const labs = levels.filter((level): level is WorkshopLevel => level.kind === 'workshop')

test('workshop electives each include animated concepts, demonstrations, practice and a graded project', () => {
  const groups = groupLevels(levels)
  const subjects = ['bridge', 'orbit', 'glider', 'ecology', 'reaction', 'harmony']
  assert.deepEqual(groups.map(group => group.unit.id), ['sorter', 'town', 'traffic', 'training', ...subjects])
  assert.equal(levels.length, 94)
  assert.equal(new Set(levels.map(level => level.id)).size, levels.length)
  for (const group of groups) {
    const course = courseFor(group.levels[0])!
    assert.ok(course.elective && course.syllabus)
    const last = group.levels.at(-1)!
    assert.ok(isCourseFinal(last) && isGradedPractice(last))
    assert.equal(group.levels.filter(isCourseFinal).length, 1)
    for (const topic of new Set(group.levels.filter(level => level.topic).map(level => level.topic!.id))) {
      const lessons = group.levels.filter(level => level.topic?.id === topic)
      assert.deepEqual(lessons.map(level => level.stage), ['explain', 'demo', 'exercise', 'exercise'])
      assert.ok(lessons[0].kind === 'lecture' && lessons[0].animation)
      assert.equal(reviewMaterialsFor(lessons[2], levels).length, 1)
    }
  }
  const roadmap = buildRoadmap(groups, [levels[0].id])
  assert.equal(roadmap.total, 0)
  assert.equal(roadmap.tracks[0].done, 1)
  assert.equal(roadmap.resume?.level.id, 'sorter-cost-demo')
  const stem = buildRoadmap(groups, ['reaction-balance-notes'])
  assert.equal(stem.done, 0)
  assert.equal(stem.resume?.level.id, 'reaction-balance-demo')
  const tracks = stem.tracks.filter(track => track.course.stem)
  assert.deepEqual(tracks.map(track => track.course.stem!.mode), subjects)
  for (const { course, done, total, stages } of tracks) {
    assert.deepEqual(course.prerequisites, [])
    assert.deepEqual(stages.map(stage => stage.unit.id), [course.stem!.mode])
    assert.deepEqual(stages[0].unit.title, course.name)
    assert.equal(total, 9)
    assert.equal(done, course.id === 'reaction' ? 1 : 0)
  }
})

test('workshop solutions replay with the same engine used by the player', () => {
  for (const level of labs) {
    const { mode, initial, solution } = level.workshop
    const first = runWorkshop(mode, initial)
    assert.ok(first.frames.length > 1, level.id)
    if (level.stage === 'demo') continue
    assert.equal(first.passed, false, level.id)
    const settings = { ...initial, ...solution }
    const solved = runWorkshop(mode, settings)
    assert.ok(solved.passed, level.id)
    assert.deepEqual(solved, runWorkshop(mode, settings))
  }
})

test('imported workshops cannot change a target or expose an unusable control', () => {
  const level = labs.find(item => item.id === 'traffic-split-shipment')!
  const { workshop } = level
  const control = workshop.controls[0]
  const invalid = (patch: Partial<WorkshopLevel['workshop']>) =>
    validateLevel({ ...level, workshop: { ...workshop, ...patch } }).issues
  assert.ok(invalid({ solution: { green: 3, scenario: 1 } }).length)
  assert.ok(invalid({ solution: { green: 9 } }).length)
  assert.ok(invalid({ solution: undefined }).length)
  assert.ok(invalid({ controls: [{ ...control, key: 'scenario' }], solution: { scenario: 1 } }).some(issue => issue.path.endsWith('/key')))
  assert.ok(invalid({ controls: [control, control] }).length)
  assert.ok(invalid({ controls: [{ ...control, options: [...control.options, { value: 99, label: control.label }] }] }).length)
  assert.ok(invalid({ initial: { ...workshop.initial, green: 3 } }).length)
})

test('five sorts yield ordered rows, with actual key comparisons and finite bin capacity', () => {
  const run = (batch: number, method: number, bins = 9) => runSorter({ batch, method, budget: 100, bins })
  for (let batch = 0; batch < 14; batch++) {
    for (let method = 0; method < 5; method++) {
      const { frames, passed } = run(batch, method)
      assert.ok(passed)
      const final = frames.at(-1)!
      assert.deepEqual(final.values, [...frames[0].values].sort((a, b) => a - b))
      assert.equal(final.comparisons, frames.filter((frame, i) => i && frame.comparisons > frames[i - 1].comparisons).length)
      if (!method) assert.equal(final.comparisons, final.values.length * (final.values.length - 1) / 2)
      if (method === 4) assert.equal(final.comparisons, 0)
    }
  }
  assert.deepEqual([0, 1].map(batch => [0, 1].map(method => run(batch, method).frames.at(-1)!.comparisons)), [[15, 6], [15, 15]])
  assert.equal(run(8, 4, 3).passed, false)
  assert.equal(run(8, 4, 4).passed, true)
  const project = labs.find(item => item.id === 'sorter-dispatch')!.workshop
  const solved = { ...project.initial, ...project.solution }
  const result = runSorter(solved)
  assert.deepEqual(result.frames.filter(frame => frame.done).map(frame => frame.comparisons), [7, 19, 19])
  assert.equal(runSorter({ ...solved, budget: 18 }).passed, false)
})
