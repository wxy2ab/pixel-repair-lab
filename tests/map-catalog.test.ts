import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { projectDirectory } from '../src/projectDirectory'
import { scanLevels } from '../src/server/catalog'
import type { GridLevel, Issue } from '../src/shared/types'

const originalPath = join(projectDirectory, 'levels', '2161-sokoban-first-nut-crate.json')
async function readWarehouse(): Promise<GridLevel> {
  return JSON.parse(await readFile(originalPath, 'utf8'))
}

test('directory validation reports the renamed map and allows new goals, changed rules and teaching reuse', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'pixel-map-catalog-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const original = await readWarehouse()
  const teaching: GridLevel = {
    ...original, id: 'lesson-reuse', order: 1, stage: 'exercise',
    unit: { id: 'foundations', order: 1, title: { zh: '基础', en: 'Foundations' } },
    topic: { id: 'sequence', order: 1, title: { zh: '顺序', en: 'Sequence' } },
  }
  delete teaching.prerequisites
  const changedGoal: GridLevel = { ...original, id: 'exit-too', objectives: [...original.objectives, { type: 'exit', x: 2, y: 1 }] }
  const rename = { ...original, id: 'copy', order: original.order + 1, title: { zh: '另一个名字', en: 'A different name' } }
  const oneWall = { ...original, id: 'one-wall', tiles: ['#.###', ...original.tiles.slice(1)] }
  const files = { 'original.json': original, 'copy.json': rename, 'lesson.json': teaching, 'one-wall.json': oneWall,
    'goal.json': changedGoal, 'timed.json': { ...original, id: 'timed', turnLimit: 1 } }
  await Promise.all(Object.entries(files).map(([name, level]) => writeFile(join(dir, name), JSON.stringify(level))))
  const scan = await scanLevels(dir)
  assert.deepEqual(scan.issues.map(({ code, path }) => ({ code, path })), [{ code: 'duplicate-map', path: 'levels/copy.json' }])
  assert.ok(scan.issues[0].message.includes(original.id))
  assert.ok(scan.issues[0].messageZh?.includes(original.title.zh))
  assert.deepEqual(scan.entries.map(({ level }) => level.id).sort(), [original.id, teaching.id, changedGoal.id, oneWall.id, 'timed'].sort())
})

test('the catalog admits only warehouse challenges whose solution clears every map, before choosing duplicate originals', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'pixel-warehouse-proof-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const original = await readWarehouse()
  delete original.prerequisites
  const wrongRoute = { ...original, id: 'broken-copy', order: 1, solutionCards: [{ cardId: 'up' }] }
  const failedVariant = { ...original, id: 'failed-variant', variants: [
    { start: { x: 3, y: 1 }, warehouse: { boxes: [{ x: 2, y: 1 }], targets: [{ x: 1, y: 1 }] } },
  ] }
  const impossible = { ...original, id: 'corner-crate', start: { x: 2, y: 1 },
    warehouse: { boxes: [{ x: 1, y: 1 }], targets: [{ x: 3, y: 1 }] } }
  const works = { 'valid.json': original, 'bad-copy.json': wrongRoute, 'variant.json': failedVariant, 'corner.json': impossible }
  await Promise.all(Object.entries(works).map(([file, level]) => writeFile(join(dir, file), JSON.stringify(level))))
  const scan = await scanLevels(dir)
  assert.deepEqual(scan.entries.map(entry => entry.level.id), [original.id])
  assert.deepEqual(scan.issues.map(issue => issue.path).sort(), [
    'levels/bad-copy.json/solutionCards', 'levels/corner.json/solutionCards', 'levels/variant.json/solutionCards',
  ])
  const variant = scan.issues.find(issue => issue.path === 'levels/variant.json/solutionCards')!
  assert.match(variant.message, /1 of 2 cases/)
  assert.match(variant.messageZh!, /1\/2/)
  const structure = await scanLevels(dir, { structureOnly: true })
  assert.ok(structure.entries.some(entry => entry.level.id === impossible.id))
  assert.equal(structure.issues.some(issue => issue.path.endsWith('/solutionCards')), false)
})

function checkFile(path: string, expectedExit: number) {
  const result = spawnSync(process.execPath, ['--import', 'tsx', 'src/server/check-levels.ts', path, '--json'], {
    cwd: projectDirectory, encoding: 'utf8', windowsHide: true,
  })
  if (result.error) throw result.error
  assert.equal(result.status, expectedExit, result.stderr + result.stdout)
  return JSON.parse(result.stdout) as { ok: boolean; issues: Issue[] }
}

test('single-file CLI validation checks external copies against the installed catalog and excludes the original file itself', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'pixel-map-import-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const original = await readWarehouse()
  const copy = join(dir, 'renamed.json')
  await writeFile(copy, JSON.stringify({ ...original, id: 'external-warehouse', order: original.order + 1 }))
  const duplicate = checkFile(copy, 1)
  assert.equal(duplicate.ok, false)
  assert.deepEqual(duplicate.issues.map(({ code, path }) => ({ code, path })), [{ code: 'duplicate-map', path: copy }])
  assert.ok(duplicate.issues[0].message.includes(original.id))
  const current = checkFile(originalPath, 0)
  assert.equal(current.ok, true)
  assert.deepEqual(current.issues, [])
})
