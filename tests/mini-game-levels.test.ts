import assert from 'node:assert/strict'
import test from 'node:test'
import { projectDirectory } from '../src/projectDirectory'
import { readMiniGameCatalog } from '../src/server/miniGameCatalog'
import schema from '../level.schema.json'
import '../games/mistvale/campaign.js'
import doudizhu from '../src/web/minigames/cards/doudizhu'
import guandan from '../src/web/minigames/cards/guandan'
import shuangkou from '../src/web/minigames/cards/shuangkou'
import type { MiniGameLevel } from '../src/shared/miniGameLevel'
import type { CardEngine, TableState } from '../src/web/minigames/cards/table'

const library = readMiniGameCatalog(projectDirectory)
test('each finite game has a complete ordered catalog of independent levels', async () => {
  const { catalog, issues } = await library
  assert.deepEqual(issues, [])
  assert.deepEqual(Object.keys(catalog).sort(), [...schema.$defs['mini-game'].properties.game.enum].sort())
  // Story campaigns are told in chapters: twelve long ones instead of fifty short levels.
  const stories = ['mistvale', 'firefly-glen']
  for (const [game, levels] of Object.entries(catalog)) {
    assert.ok(levels.length >= (stories.includes(game) ? 12 : 50), game)
    assert.equal(new Set(levels.map(level => level.scenario)).size, levels.length)
  }
})

test('Mistvale levels open the corresponding campaign chapters in order', async () => {
  const { catalog } = await library
  const { MV } = globalThis as typeof globalThis & { MV: { chapters: Pick<MiniGameLevel, 'title'>[] } }
  assert.deepEqual(catalog.mistvale.map(({ scenario, title }) => ({ scenario, title })),
    MV.chapters.map(({ title }, i) => ({ scenario: i + 1, title })))
})

function replayDeals<S extends TableState>(engine: CardEngine<S>, levels: MiniGameLevel[]) {
  const hands = new Set<string>()
  for (const level of levels) {
    const initial = engine.stage(level.scenario, level.seed!)
    assert.deepEqual(engine.stage(level.scenario, level.seed!), initial)
    assert.equal(engine.won(initial), false)
    const ids = initial.hands.flat().map(card => card.id)
    assert.equal(new Set(ids).size, ids.length)
    hands.add(JSON.stringify(initial.hands.map(hand => hand.map(c => c.rank).sort((a, b) => a - b))))
    let state = initial
    for (let turn = 0; turn < 450 && state.phase !== 'finished'; turn++) state = engine.bot(state)
    assert.equal(engine.won(state), true, level.id)
  }
  assert.equal(hands.size, levels.length)
}

test('the actual card engines can win all 150 fixed deals', async () => {
  const { catalog } = await library
  replayDeals(doudizhu, catalog.doudizhu)
  replayDeals(guandan, catalog.guandan)
  replayDeals(shuangkou, catalog.shuangkou)
})
