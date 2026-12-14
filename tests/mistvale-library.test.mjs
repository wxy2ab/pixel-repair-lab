import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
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
import '../games/mistvale/library.js'
import '../games/mistvale/stories.js'
import '../games/mistvale/missions.js'

const M = globalThis.MV
const example = type => JSON.parse(readFileSync(new URL('../games/mistvale/examples/story-' + type + '.json', import.meta.url), 'utf8'))

test('the built-in story library and shareable bilingual JSON give players the same decisions', () => {
  const samples = { map: example('map'), campaign: example('campaign'), neutral: example('neutral') }
  assert.deepEqual(M.storySamples, samples)
  assert.equal(samples.map.chapters.length, 1)
  assert.equal(samples.campaign.chapters.length, 3)
  const perks = new Set()
  for (const book of Object.values(samples)) {
    const texts = [book.title, book.summary]
    for (const [index, chapter] of book.chapters.entries()) {
      const { title, opening, turning, ending, quest, choices } = chapter
      assert.equal(quest.sites.length, 2)
      assert.equal(choices.length, index === book.chapters.length - 1 ? 0 : 2)
      texts.push(title, opening, turning, ending, ...quest.sites.map(p => p.name))
      for (const choice of choices) {
        texts.push(choice.name, choice.next)
        perks.add(choice.perk)
      }
    }
    for (const text of texts) {
      assert.match(text.zh, /[\u4e00-\u9fff]/)
      assert.match(text.en, /[a-zA-Z]/)
    }
  }
  assert.equal(perks.size, 4)
})

// Use only player commands, including on the turn where a story event fires.
// Reload at each milestone to exercise saved escorts and occupied stations.
function play(s) {
  const chapter = M.storyChapter(s.config, s.chapter, s.lineage.at(-1))
  const map = M.mapOf(s)
  assert.deepEqual(map.quest, chapter.quest)
  const site = ({ name, z }) => ({ name, z })
  assert.deepEqual(map.sites.map(site), chapter.quest.sites.map(site))
  assert.equal(M.stageConfig(s.config, s.chapter).mode, chapter.mode)
  const scenes = []
  for (let i = 0; i < 1000 && s.phase === 'playing'; i++) {
    const command = M.ai(s, s.side ? undefined : { style: 'balanced', focus: 0 })
    const events = M.act(s, command)
    assert.ok(events, JSON.stringify(command))
    for (const event of events) {
      if (event.kind !== 'scene') continue
      scenes.push(event.step)
      s = JSON.parse(JSON.stringify(s))
      assert.ok(M.valid(s))
      assert.deepEqual(M.mapOf(s).sites, map.sites)
    }
  }
  assert.equal(s.phase, 'won', chapter.title.en + ' ' + s.lineage.join('/'))
  assert.deepEqual(scenes, [1, 2])
  assert.ok(M.objectives(s).every(o => o.current >= o.required))
  assert.ok(M.valid(s))
  return s
}

test('The Thirteenth Chime can be imported and completed without combat', () => {
  const config = M.readStory(JSON.stringify(example('map')), 1)
  const s = M.createExpedition(config)
  assert.ok(s.units.every(u => !u.side))
  assert.deepEqual(M.objectives(s).map(o => o.kind), ['mission', 'puzzle', 'orbits'])
  const completed = play(s)
  assert.throws(() => M.nextChapter(completed, [], 0), /No next chapter/)
})

test('all four routes through Letters Against the Current carry decisions, veterans and rewards to victory', () => {
  const config = M.readStory(JSON.stringify(example('campaign')), 3)
  const endings = []
  function follow(start) {
    const s = play(start)
    const chapter = M.storyChapter(config, s.chapter, s.lineage.at(-1))
    if (!chapter.choices.length) {
      endings.push(s.lineage)
      return
    }
    const ids = s.units.filter(u => !u.side && u.type !== 'leader')
      .sort((a, b) => b.branch - a.branch || b.xp - a.xp).slice(0, 2).map(u => u.id)
    const veterans = M.veterans(s, ids)
    const branches = chapter.choices.map((choice, i) => {
      const next = M.nextChapter(s, ids, i)
      assert.ok(M.valid(next))
      assert.equal(M.mapOf(next).quest.kind, choice.route.kind)
      assert.equal(M.storyChapter(config, next.chapter, i).crossing, choice.route.crossing)
      const decisions = [...M.decisions(s), choice]
      assert.deepEqual(M.decisions(next), decisions)
      for (const u of next.units.filter(u => !u.side)) {
        for (const { perk } of decisions) assert.equal(u.perks[perk], 1)
      }
      const positions = M.mapOf(next).veterans
      const escorts = next.units.filter(u => positions.some(p => M.distance(p, u) === 0))
      assert.deepEqual(M.veterans(next, escorts.map(u => u.id)), veterans)
      const reward = M.missionRewards[chapter.quest.kind]
      assert.equal(next.bag[reward], (M.carryItems(s)[reward] ?? 0) + 1)
      return next
    })
    const [first, second] = branches
    assert.notDeepEqual(M.mapOf(first).tiles, M.mapOf(second).tiles)
    const leader = state => state.units.find(u => !u.side && u.type === 'leader')
    if (s.chapter === 0) {
      assert.equal(leader(first).mp, leader(second).mp + 1)
      assert.equal(second.gold[0], first.gold[0] + 12)
    } else {
      assert.equal(leader(second).hp, leader(first).hp + 4)
    }
    branches.forEach(follow)
  }
  follow(M.createExpedition(config))
  assert.deepEqual(endings, [[0, 0], [0, 1], [1, 0], [1, 1]])
})
