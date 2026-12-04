import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test, { before } from 'node:test'
import { runProgram } from '../src/engine/run'
import { initialSnapshot } from '../src/engine/snapshot'
import { scanLevels } from '../src/server/catalog'
import { cardsToPython } from '../src/shared/cards'
import { challengeDirectory } from '../src/shared/challengeDirectory'
import { prerequisiteIssues } from '../src/shared/coursePrerequisites'
import { boardMatrix } from '../src/shared/gridMapIdentity'
import type { GridLevel, Level, Position, Warehouse } from '../src/shared/types'
import { warehouseParked, warehouseRunPushes } from '../src/shared/warehouse'
import { buildChallengeCatalog, filterChallenges } from '../src/web/challengeModel'
import { buildChallengeRoutes, loadLastChallenge, resumeChallengeRoute } from '../src/web/challengeRoutes'
import { groupLevels } from '../src/web/lessonTools'

type WarehouseLevel = GridLevel & { warehouse: Warehouse }
let catalog: Level[]

before(async () => {
  const { entries } = await scanLevels()
  catalog = entries.map(entry => entry.level)
})

// Compare playable layouts independent of padding, facing and which box appears first in JSON.
function layoutKey(level: WarehouseLevel): string {
  const cell = (point: Position) => point.x + ',' + point.y
  const boxes = new Set(level.warehouse.boxes.map(cell))
  const targets = new Set(level.warehouse.targets.map(cell))
  const floor = level.tiles.flatMap((row, y) => Array.from(row, (tile, x) => {
    const key = cell({ x, y })
    return tile === '.' ? { x, y, mark: Number(boxes.has(key)) + 2 * Number(targets.has(key)) } : undefined
  }).filter(point => point !== undefined))
  const keys: string[] = []
  for (const swap of [false, true]) {
    for (const horizontal of [-1, 1]) {
      for (const vertical of [-1, 1]) {
        const rotated = floor.map(({ x, y, mark }) => ({
          x: horizontal * (swap ? y : x), y: vertical * (swap ? x : y), mark,
        }))
        const left = Math.min(...rotated.map(point => point.x))
        const top = Math.min(...rotated.map(point => point.y))
        keys.push(rotated.map(({ x, y, mark }) => [x - left, y - top, mark].join(',')).sort().join(' '))
      }
    }
  }
  return keys.sort()[0]
}

test('the warehouse route progresses from starter to expert with distinct layouts and working mouse cards', async () => {
  const pack = catalog.filter((level): level is WarehouseLevel => level.kind === 'grid' && !!level.warehouse && level.id.startsWith('challenge-sokoban-'))
  const challengeCatalog = buildChallengeCatalog(pack, groupLevels(catalog), [])
  const route = buildChallengeRoutes(challengeCatalog.entries, []).find(route => route.type === 'warehouse')
  assert.ok(route)
  const publishedOrders: number[] = []
  for (const [first, count, difficulty] of [[2161, 6, 'starter'], [2301, 24, 'starter'],
    [2167, 6, 'intermediate'], [2325, 48, 'intermediate'], [2409, 62, 'intermediate'], [2701, 120, 'intermediate'],
    [1981, 30, 'advanced'], [2101, 60, 'advanced'], [2373, 36, 'advanced'], [2471, 130, 'advanced'], [2821, 220, 'advanced'],
    [2601, 100, 'expert'], [3041, 160, 'expert']] as const) {
    const expected = Array.from({ length: count }, (_, i) => first + i)
    const freeChoice = filterChallenges(challengeCatalog.entries, { type: 'warehouse', difficulty })
    assert.deepEqual(freeChoice.map(entry => entry.level.order).filter(order => order >= first && order < first + count), expected)
    publishedOrders.push(...expected)
  }
  assert.deepEqual(route.entries.map(entry => entry.level.order).filter(order => publishedOrders.includes(order)), publishedOrders)
  assert.equal(new Set(pack.map(level => level.order)).size, pack.length)
  const layouts = new Map<string, string>()
  const pushesByOrder = new Map<number, number>()
  for (const level of pack) {
    const key = layoutKey(level)
    assert.ok(!layouts.has(key), level.id + ' repeats ' + layouts.get(key))
    layouts.set(key, level.id)
    assert.equal(level.unit?.id, 'challenge-zone', level.id)
    assert.equal(level.stage, 'challenge', level.id)
    assert.ok(level.difficulty, level.id)
    assert.ok(level.prerequisites?.length, level.id)
    assert.deepEqual(prerequisiteIssues(level, catalog), [], level.id)
    assert.ok(level.objectives.some(goal => goal.type === 'parkBoxes'), level.id)
    const { boxes, targets } = level.warehouse
    assert.ok(warehouseParked(boxes, targets) < targets.length, level.id)
    if (level.difficulty === 'advanced') assert.ok(boxes.length >= 3, level.id)
    if (level.difficulty === 'expert') assert.ok(boxes.length >= 4, level.id)
    if (level.order >= 2167 && level.order <= 2172) assert.ok(boxes.length >= 2, level.id)
    const result = runProgram(level, cardsToPython(level.cards, level.solutionCards))
    assert.equal(result.won, true, level.id + ' ' + JSON.stringify(result.issue))
    assert.equal(warehouseParked(result.final.boxes!, targets), targets.length, level.id)
    const pushes = warehouseRunPushes(initialSnapshot(level), result.frames)
    pushesByOrder.set(level.order, pushes)
    assert.ok(level.concept.zh.includes(`最少推 ${pushes} 次`), level.id)
    assert.match(level.concept.en, new RegExp(`\\b${boxes.length} ${boxes.length === 1 ? 'crate' : 'crates'}\\b`), level.id)
    assert.match(level.concept.en, new RegExp(`\\b${pushes} ${pushes === 1 ? 'push' : 'pushes'} minimum\\b`), level.id)
  }
  const openingPushes = Array.from({ length: 12 }, (_, i) => pushesByOrder.get(2161 + i)!)
  assert.equal(openingPushes[0], 1)
  assert.deepEqual(openingPushes, [...openingPushes].sort((a, b) => a - b))
  assert.ok(openingPushes[11] < pushesByOrder.get(1981)!)
  for (const [first, last, minimum] of [[2409, 2470, 16], [2471, 2600, 32], [2601, 2700, 58],
    [2701, 2820, 16], [2821, 3040, 32], [3041, 3200, 58]]) {
    const pushes = Array.from({ length: last - first + 1 }, (_, i) => pushesByOrder.get(first + i)!)
    assert.ok(pushes[0] >= minimum)
    assert.deepEqual(pushes, [...pushes].sort((a, b) => a - b))
  }
})

test('the verified Boxoban challenges reproduce all four upstream hard files in order', () => {
  // SHA-256 of the original hard/000.txt through hard/003.txt at google-deepmind/boxoban-levels
  // commit 78011d8c86ad423bfb2e1005012393b4c3c24409, including headers, padding and newlines.
  const upstream = [
    'c320e8b1f5a26be7a85dff18147a7decae3c5e765c38ff56e30ebf8551d331f4',
    '713f1b629f44e5203eb129948778439f4ab417680a4c65d58bb7c6530d4988fb',
    '4e151e4e45fa3d1b2f2863d170b66fa97e103436cef7b98fd9cc23d1ddeec8bc',
    'ed472bfcdcc06bb1c9a8ceeb2a6611842b182c019c04e95a4851fcdf70170e25',
  ]
  // scanLevels admits a warehouse after its reference program succeeds in the game engine.
  const pack = catalog.filter(level => level.id.startsWith('challenge-boxoban-hard-'))
  assert.equal(pack.length, 3332)
  for (const [file, expected] of upstream.entries()) {
    const digest = createHash('sha256')
    const levels = pack.slice(file * 1000, (file + 1) * 1000)
    for (const [number, level] of levels.entries()) {
      assert.equal(level.id, 'challenge-boxoban-hard-' + String(file).padStart(3, '0') + '-' + String(number).padStart(3, '0'))
      assert.ok(level.kind === 'grid' && level.warehouse, level.id)
      assert.equal(level.unit?.id, 'challenge-zone', level.id)
      assert.equal(level.stage, 'challenge', level.id)
      assert.equal(level.difficulty, 'expert', level.id)
      assert.equal(level.warehouse.collection, 'boxoban-hard', level.id)
      assert.equal(level.warehouse.boxes.length, 4, level.id)
      assert.equal(level.warehouse.targets.length, 4, level.id)
      digest.update('; ' + number + '\n' + boardMatrix(level).join('\n') + '\n\n')
    }
    assert.equal(digest.digest('hex'), expected, 'Original layouts in hard/' + String(file).padStart(3, '0') + '.txt')
  }
})

test('Boxoban is a separate challenge type across filtering, routes and the home continuation index', () => {
  const warehouses = catalog.filter((level): level is WarehouseLevel => level.kind === 'grid' && !!level.warehouse
    && level.unit?.id === 'challenge-zone')
  const boxoban = warehouses.filter(level => level.id.startsWith('challenge-boxoban-hard-')).map(level => level.id)
  const ordinary = warehouses.filter(level => !level.warehouse.collection).map(level => level.id).sort()
  const directory = challengeDirectory(warehouses)
  assert.deepEqual(directory.filter(entry => entry.type === 'warehouse-enhanced').map(entry => entry.id),
    warehouses.filter(level => level.warehouse.collection === 'enhanced').map(level => level.id))
  assert.deepEqual(directory.filter(entry => entry.type === 'warehouse-hard').map(entry => entry.id), boxoban)
  assert.deepEqual(directory.filter(entry => entry.type === 'warehouse').map(entry => entry.id).sort(), ordinary)
  const { entries } = buildChallengeCatalog(warehouses, [], [boxoban[0]])
  assert.deepEqual(filterChallenges(entries, { type: 'warehouse', difficulty: 'expert' })
    .map(entry => entry.level.id).sort(), warehouses.filter(level => !level.warehouse.collection && level.difficulty === 'expert')
    .map(level => level.id).sort())
  assert.deepEqual(filterChallenges(entries, { type: 'warehouse-hard', difficulty: 'expert' }).map(entry => entry.level.id), boxoban)
  const routes = buildChallengeRoutes(directory.map(level => ({ level, type: level.type, difficulty: level.difficulty,
    won: level.id === boxoban[0] })), [])
  const hardRoute = routes.find(route => route.type === 'warehouse-hard')
  assert.deepEqual(hardRoute?.entries.map(entry => entry.level.id), boxoban)
  assert.equal(hardRoute?.completed, 1)
  for (const [levelId, target, status] of [[boxoban[2], boxoban[2], 'resume'], [boxoban[0], boxoban[1], 'next']]) {
    const saved = loadLastChallenge(JSON.stringify({ levelId, routeType: 'warehouse-hard' }))
    const continuation = resumeChallengeRoute(routes, saved, [])
    assert.equal(continuation?.route.type, 'warehouse-hard')
    assert.equal(continuation?.target?.level.id, target)
    assert.equal(continuation?.status, status)
  }
})
