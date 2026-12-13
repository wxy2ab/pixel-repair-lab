import test from 'node:test'
import assert from 'node:assert/strict'
import '../games/mistvale/campaign.js'
import '../games/mistvale/units.js'
import '../games/mistvale/abilities.js'
import '../games/mistvale/items.js'
import '../games/mistvale/scenarios.js'
import '../games/mistvale/expeditions.js'
import '../games/mistvale/puzzles.js'
import '../games/mistvale/economy.js'
import '../games/mistvale/tactics.js'
import '../games/mistvale/engine.js'
import '../games/mistvale/missions.js'
import '../games/mistvale/stories.js'
import '../games/mistvale/library.js'

const M = globalThis.MV
const copy = () => structuredClone(M.storySamples.campaign)
test('AI-authored town limits apply only to the requested chapter and survive story export', () => {
  const book = copy()
  book.chapters[0].mode = 'war'
  book.chapters[0].townLimits = { build: 1 }
  const config = M.readStory(JSON.stringify(book))
  assert.deepEqual(M.readStory(JSON.stringify(config.book)), config)
  assert.equal(config.stages[1].townLimits, undefined)
  const s = M.createExpedition(config)
  assert.ok(M.act(s, { kind: 'economy', op: 'build', type: 'mill' }))
  assert.equal(M.act(s, { kind: 'economy', op: 'build', type: 'quarry' }), null)
  assert.equal(M.townBlocked(s, 'capital'), 'build')
  assert.equal(M.townBlocked(s, 'train'), null)
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))))
  book.chapters[0].townLimits = { train: -1 }
  assert.throws(() => M.storyConfig(book), e => Boolean(e.storyError?.zh && e.storyError?.en))
})

test('writer accepts fenced JSON and keeps explicit seed, chapter length, mode and difficulty constraints', () => {
  const settings = { seed: 9, difficulty: '0', mode: 'war', theme: '钟声', count: 1 }
  const { system, prompt } = M.storyPrompt({ ...settings, apiKey: 'ignore-me', baseUrl: 'ignore-this', state: 'private' })
  assert.doesNotMatch(system + prompt, /ignore-me|ignore-this|private/)
  assert.equal(JSON.parse(prompt).chaptersRequired, 1)
  assert.equal(JSON.parse(prompt).creativeBrief, settings.theme)
  const response = '```json\n' + JSON.stringify(M.storySamples.map) + '\n```'
  assert.throws(() => M.readStory(response, 2), /chapters/)
  const config = M.readStory(response, 1, settings)
  assert.equal(config.seed, 9)
  assert.equal(config.stages[0].mode, 'war')
  assert.equal(config.stages[0].difficulty, 0)
  assert.deepEqual(M.readStory(JSON.stringify(config.book)), config)
})

test('untrusted drafts reject markup, invalid maps, bad branches and partial narratives', () => {
  assert.throws(() => M.readStory('not JSON'), /JSON/)
  assert.throws(() => M.readStory(' '.repeat(160001)), /JSON/)
  for (const edit of [
    b => b.title.zh = '<img src=x onerror=alert(1)>',
    b => b.summary.en = ' ',
    b => b.chapters[0].opening = {},
    b => b.chapters[1].ending = 'x'.repeat(601),
    b => b.chapters[0].quest.sites[1].name.en = '<script>',
    b => b.chapters[1].quest.sites[0].zone = 'external',
    b => b.chapters[1].quest.sites.pop(),
    b => b.chapters[1].quest.kind = 'run-code',
    b => b.chapters[0].choices[0].perk = 'steward',
    b => b.chapters[0].choices[0].route.kind = 'script',
    b => b.chapters[0].choices[0].route.crossing = 'invalid',
    b => b.chapters[0].choices[1].next = null,
    b => b.chapters[0].choices.pop(),
    b => b.chapters[2].sides = 9,
    b => b.chapters[2].race = 1,
    b => b.chapters = Array(9).fill(b.chapters[0]),
    b => b.seed = -1,
  ]) {
    const book = copy()
    edit(book)
    assert.throws(() => M.readStory(JSON.stringify(book)), e => Boolean(e.storyError?.zh && e.storyError?.en))
  }
  const book = copy()
  book.apiKey = 'never-export'
  book.chapters[0].url = 'never-export'
  book.chapters[0].quest.sites[0].html = 'never-export'
  assert.doesNotMatch(JSON.stringify(M.storyConfig(book)), /never-export/)
})

test('a chapter reconstructs the actual route and rejects inconsistent narrative and perk saves', () => {
  const config = M.storyConfig(copy())
  const escort = M.createExpedition(config, 2, [], undefined, [0, 0])
  const relay = M.createExpedition(config, 2, [], undefined, [0, 1])
  assert.equal(M.mapOf(escort).quest.kind, 'escort')
  assert.equal(M.mapOf(relay).quest.kind, 'visit')
  assert.equal(M.mapOf(structuredClone(escort)), M.mapOf(escort))
  assert.equal(M.mapOf(structuredClone(relay)), M.mapOf(relay))
  assert.deepEqual(config, M.storyConfig(copy()))
  for (const edit of [
    s => s.lineage = [0],
    s => s.lineage = [0, 2],
    s => s.lineage = [0, 0],
    s => s.units[0].perks.warden = 100,
    s => s.units.find(u => u.side).perks = { smith: 1 },
    s => s.config.book.chapters[2].title.zh = '<img>',
    s => s.config.stages[2].mode = 'puzzle',
    s => s.config.book.seed++,
    s => s.mission.done = [false, true],
  ]) {
    const s = structuredClone(relay)
    edit(s)
    assert.equal(M.valid(s), false)
  }
  assert.throws(() => M.nextChapter(escort, [], 0), /No next chapter/)
})

test('trained troops keep their skills in peaceful chapters and new allies inherit army bonuses', () => {
  const book = copy()
  book.chapters[1].mode = 'puzzle'
  book.chapters[0].choices[0].perk = 'smith'
  const config = M.storyConfig(book)
  const training = { attribute:'vigor', skill:'focus', temper:true }
  const carry = ['leader','infantry'].map(type => ({ type, branch:1, xp:0, training }))
  const s = M.createExpedition(config, 1, carry, {}, [0])
  assert.equal(s.eco, undefined)
  assert.ok(M.valid(s))
  const hired = s.units.find(u => u.type === 'infantry' && u.training)
  assert.deepEqual(M.veterans(s, [hired.id]), carry)
  assert.notEqual(hired.training, training)
  const base = M.stats({type:'infantry',side:0,branch:1})
  assert.equal(hired.hp, base.hp + 8)
  assert.equal(M.stats(hired).attacks[0].damage, base.attacks[0].damage + 3)
  hired.training.skill = 'steward'
  assert.equal(M.valid(s), false)
  const war = M.createExpedition(config, 2, [], undefined, [0,0])
  const cell = M.recruitCells(war)[0]
  const type = M.recruitTypes(war)[0]
  assert.ok(M.act(war, { kind:'recruit', type, ...cell }))
  const unit = war.units.at(-1)
  assert.deepEqual(unit.perks, {smith:1,healer:1})
  assert.ok(M.valid(war))
})

test('eight chapters compile along both approaches and passive ranks stop at three', () => {
  const book = copy()
  book.chapters = Array.from({length:8}, (_,i) => structuredClone(book.chapters[i === 7 ? 2 : 0]))
  const config = M.readStory(JSON.stringify(book), 8)
  const s = M.createExpedition(config, 7)
  assert.equal(M.legacy(s).scout, 3)
  assert.equal(s.units[0].mp, M.stats({type:'leader',side:0}).mp+3)
  assert.ok(M.valid(s))
})
