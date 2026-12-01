import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { challengeDifficulties } from '../src/shared/challengeDirectory'
import type { Level } from '../src/shared/types'
import { parseLevel } from '../src/shared/validate'
import { checkGameReference } from '../src/server/challengeReference'
import { buildTemplate, creatorKinds, creatorTemplates } from '../src/web/creatorTemplates'
import { findDuplicateMap, isMapChallenge } from '../src/shared/mapIdentity'

const folder = new URL('../levels/', import.meta.url)
const levels: Level[] = readdirSync(folder).filter(file => file.endsWith('.json'))
  .map(file => JSON.parse(readFileSync(new URL(file, folder), 'utf8')))
const challenges = levels.filter(isMapChallenge)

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
