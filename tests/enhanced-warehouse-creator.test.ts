import assert from 'node:assert/strict'
import test from 'node:test'
import { createEnhancedState, enhancedObjects, enhancedTiles, isEnhancedSolved } from '../src/shared/enhancedWarehouse'
import { replayEnhanced } from '../src/shared/enhancedWarehouseSolver'
import { prepareEnhancedDraft } from '../src/shared/prepareEnhancedDraft'
import { parseDraft, playableRules } from '../src/shared/creatorDraft'
import { enhancedCells, enhancedStartingDesigns, joinEnhancedCells, paintEnhancedCell, readEnhancedDrawing } from '../src/web/enhancedWarehouseDesign'
import { buildTemplate } from '../src/web/creatorTemplates'

const [rail, portal] = enhancedStartingDesigns('starter')
const source = rail.warehouse!.enhanced!

test('customizing an enhanced template retains its rules and accounts for the extra approach step', () => {
  const customized = buildTemplate({ ...portal, turnLimit: 1 }, 'work-portal-start', true)
  assert.ok(customized.kind === 'grid')
  assert.equal(customized.turnLimit, 2)
  assert.deepEqual(customized.hints, portal.hints)
  const layout = customized.warehouse!.enhanced!
  const end = replayEnhanced(createEnhancedState(layout.design), layout.solution!)!
  assert.ok(isEnhancedSolved(end))
  assert.equal(end.steps, customized.turnLimit)
})

test('enhanced brushes change one layer at a time and retain mechanisms under occupants', () => {
  const board = enhancedCells(source.design)
  for (const tile of enhancedTiles) assert.equal(paintEnhancedCell(board, 3, 2, 'terrain', tile)[2][3], tile + '$H')
  for (const object of enhancedObjects) assert.equal(paintEnhancedCell(board, 3, 2, 'object', object)[2][3], '--' + object)
  const relocated = paintEnhancedCell(board, 3, 1, 'object', '@1')
  assert.equal(relocated[2][2], '____')
  assert.equal(relocated[1][3], '__@1')
  assert.equal(joinEnhancedCells(board), source.design)
})

test('the editor reads raw design, level JSON and the signed-in puzzle envelope', () => {
  assert.equal(readEnhancedDrawing(source.design.replaceAll('\n', '\r\n')).design, source.design)
  assert.deepEqual(readEnhancedDrawing(JSON.stringify(rail)), source)
  const fromSite = readEnhancedDrawing(JSON.stringify({ data: { puzzle: { design: source.design, puzzletype: 'modern' } } }))
  assert.equal(fromSite.design, source.design)
  assert.throws(() => readEnhancedDrawing(source.design.replace('--$H', 'XX$H')))
})

test('compact and complete enhanced AI responses rebuild playable geometry and a winning route', () => {
  const layout = portal.warehouse!.enhanced!
  for (const proposal of [
    { design: layout.design, title: { zh: '传送货箱', en: 'Crate portal' } },
    { ...portal, id: 'ai-invented-id', warehouse: { enhanced: { design: layout.design, solution: 'LLLL' } } },
  ]) {
    const draft = prepareEnhancedDraft(proposal, rail, 'advanced')
    assert.deepEqual(draft.issues, [])
    assert.ok(draft.level?.kind === 'grid')
    assert.equal(draft.level.id, rail.id)
    assert.equal(draft.level.difficulty, 'advanced')
    assert.deepEqual(draft.level.tiles, portal.tiles)
    const modern = draft.level.warehouse!.enhanced!
    assert.equal(isEnhancedSolved(replayEnhanced(createEnhancedState(modern.design), modern.solution!)!), true)
    assert.deepEqual(parseDraft(draft.level, 'warehouse-enhanced').issues, [])
    assert.ok(parseDraft(draft.level, 'warehouse').issues.length)
  }
  assert.ok(prepareEnhancedDraft({ design: 'bad' }, rail, 'starter').issues.length)
  assert.ok(playableRules['warehouse-enhanced'].includes('p^/p>/pv/p<'))
})
