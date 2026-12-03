import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { challengeDifficulties } from '../src/shared/challengeDirectory'
import type { Level } from '../src/shared/types'
import { parseLevel } from '../src/shared/validate'
import { checkGameReference } from '../src/server/challengeReference'
import { buildTemplate, creatorKinds, creatorTemplates } from '../src/web/creatorTemplates'
import { findDuplicateMap, isMapChallenge } from '../src/shared/mapIdentity'
import { findSimilarWarehouse } from '../src/shared/warehouseSimilarity'

const folder = new URL('../levels/', import.meta.url)
const levels: Level[] = readdirSync(folder).filter(file => file.endsWith('.json'))
  .map(file => JSON.parse(readFileSync(new URL(file, folder), 'utf8')))
const challenges = levels.filter(isMapChallenge)

test('opening one wall keeps the starter solution playable and produces a one-square comparison at every difficulty', () => {
  for (const difficulty of challengeDifficulties) {
    for (const original of creatorTemplates(levels, 'warehouse', difficulty)) {
      const draft = buildTemplate(original, 'work-one-wall', true, 'wall')
      const match = findSimilarWarehouse(draft, [original])
      assert.equal(match?.kind, 'wall', original.id)
      assert.equal(match.changed.length, 1)
      assert.deepEqual(checkGameReference(draft, { path: '' }, levels), [], original.id)
    }
  }
})

for (const kind of creatorKinds) test('custom ' + kind + ' designs pass every reference scenario at every difficulty', () => {
  for (const difficulty of challengeDifficulties) {
    const designs = creatorTemplates(levels, kind, difficulty)
    assert.ok(designs.length >= 2, difficulty + ' needs distinct starting designs')
    for (const original of designs) {
      const design = buildTemplate(original, 'work-test', true)
      assert.notEqual(design.id, original.id)
      assert.equal(findDuplicateMap(design, challenges)?.id, undefined, original.id + ' should generate a new design')
      assert.deepEqual(parseLevel(JSON.stringify(design)).issues, [], original.id)
      assert.deepEqual(checkGameReference(design, { path: '' }, levels), [], original.id)
    }
  }
})

test('coloring an ordinary template follows its reference deliveries and creates a distinct design', () => {
  const original = levels.find(level => level.kind === 'grid' && level.warehouse?.boxes.length === 3 && level.id.startsWith('challenge-sokoban-'))
  assert.ok(original?.kind === 'grid')
  const draft = buildTemplate(original, 'work-color-match', true, 'colors')
  assert.ok(draft.kind === 'grid')
  assert.deepEqual(draft.warehouse!.boxes.map(box => box.color), ['red', 'blue', 'red'])
  assert.ok(original.warehouse!.boxes.every(box => !box.color))
  assert.equal(findDuplicateMap(draft, [original]), undefined)
  assert.deepEqual(checkGameReference(draft, { path: '' }, levels), [])
})
