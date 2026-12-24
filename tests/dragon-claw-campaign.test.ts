import { test } from 'node:test'
import assert from 'node:assert/strict'
import { campaignLevel, campaignInfo, objectiveState } from '../src/web/minigames/dragon-claw/campaign'
import { Battle } from '../src/web/minigames/dragon-claw/engine'
import { getLevel } from '../src/web/minigames/dragon-claw/levels'
import { generalFor } from '../src/web/minigames/dragon-claw/generals'
import { buildField, W } from '../src/web/minigames/dragon-claw/maps'
import { buildById } from '../src/web/minigames/dragon-claw/content'
import { missionReward } from '../src/web/minigames/dragon-claw/honors'

test('The two journals keep every classic scenario, each with an uninterrupted path and five distinct enemy commanders', () => {
  const stories = new Set<string>()
  for (let n = 1; n <= 55; n++) {
    const spec = campaignLevel(n), legacy = getLevel(n), page = campaignInfo(n)
    assert.deepEqual({ ...spec, story: legacy.story }, legacy)
    if (n <= 5) { assert.equal(page.kind, 'lesson'); continue }
    assert.equal(page.kind, 'main')
    assert.equal(page.unlock, spec.index === 1 ? 0 : n - 1)
    assert.equal(page.finale, spec.index % 5 === 0)
    assert.equal(page.chapter, Math.ceil(spec.index / 5))
    for (const lang of ['zh', 'en'] as const) {
      assert.ok(page.title[lang] && page.epilogue[lang] && page.story[lang])
      for (const line of [page.story[lang], page.epilogue[lang]]) {
        assert.ok(!stories.has(line), line)
        stories.add(line)
      }
    }
  }
  for (const start of [10,35]) {
    const names = Array.from({ length: 5 }, (_, i) => generalFor(campaignLevel(start + i * 5)).id)
    assert.equal(new Set(names).size, 5)
  }
})

test('Optional dispatches have distinct fields, legal slots, matching unlocks, rewards and self-contained objectives', () => {
  const maps = new Set<string>(), prizes = new Set<string>()
  for (let n = 56; n <= 75; n++) {
    const spec = campaignLevel(n), page = campaignInfo(n), gate = campaignLevel(page.unlock)
    assert.equal(page.kind, n < 66 ? 'side' : 'trial')
    assert.equal(gate.side, spec.side)
    assert.equal(gate.index % 5, n < 66 ? 2 : 4)
    assert.equal(gate.band, spec.band)
    const { map, sides } = spec.config
    const field = buildField(map, false, [sides[0].slots, sides[1].slots])
    maps.add(JSON.stringify([field.lanes,field.slots]))
    prizes.add(missionReward(n)!.id)
    for (const side of [0,1] as const) {
      assert.equal(field.slots[side].length, sides[side].slots)
      for (const [x,y] of field.slots[side]) assert.equal(field.rock[Math.floor(y) * W + Math.floor(x)], 0)
      for (const p of sides[side].prebuilt ?? []) assert.equal(buildById.get(p.build)?.side, side)
    }
    const b = new Battle(spec.config, spec.seed)
    const state = objectiveState(spec, b)
    assert.ok(state.progress.zh && state.progress.en && !state.failed)
    assert.deepEqual(objectiveState(spec,Battle.resume(b.checkpoint())), state)
  }
  assert.equal(maps.size,20)
  assert.equal(prizes.size,20)
  assert.throws(() => campaignLevel(76))
})

test('Damaging an original post is reversible, scrapping it is fatal and the reason survives a checkpoint', () => {
  for (const n of [56,62]) {
    const spec = campaignLevel(n)
    const b = new Battle(spec.config,spec.seed), s = b.slots[spec.side][0].struct!
    for (let i = 0; i < 250; i++) b.step()
    assert.ok(s.hp < s.max)
    assert.ok(!objectiveState(spec,b).failed)
    assert.equal(b.repair(s), null)
    assert.ok(!objectiveState(spec,b).failed)
    assert.equal(b.demolish(s), null)
    const verdict = objectiveState(spec,b)
    assert.equal(verdict.failed,true)
    assert.ok(verdict.reason.zh && verdict.reason.en)
    assert.deepEqual(objectiveState(spec, Battle.resume(b.checkpoint())), verdict)
  }
})
test('Air restrictions are enforced by Battle and a second aid fails the quiet crossing', () => {
  for (const n of [67,73]) {
    const spec = campaignLevel(n), b = new Battle(spec.config, spec.seed)
    for (const id of (spec.side ? ['bats','drakes','bones','emperors'] : ['falcons','wyverns','frosts','blacks'])) {
      assert.equal(b.build(spec.side,0,id),'locked')
    }
  }
  const spec = campaignLevel(69), b = new Battle(spec.config,spec.seed)
  assert.equal(b.summon(spec.side,'airdrop'), null)
  assert.ok(!objectiveState(spec,b).failed)
  assert.equal(b.summon(spec.side,'wolfpack'), null)
  assert.ok(objectiveState(spec,b).failed)
})
