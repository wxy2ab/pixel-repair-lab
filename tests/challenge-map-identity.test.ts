import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import type { ArenaLevel } from '../src/shared/advanced'
import { challengeMapIdentity as identity } from '../src/shared/challengeMapIdentity'
import type { RunnerLevel, TowerDefenseLevel } from '../src/shared/types'

function fixture<T>(file: string): T {
  return JSON.parse(readFileSync(new URL(`../levels/${file}.json`, import.meta.url), 'utf8'))
}

test('arena fingerprints use effective variants, visible item IDs, opponent priority and combat rules', () => {
  const main = fixture<ArenaLevel>('1939-neon-pinball-cup')
  const base: ArenaLevel = { ...main, variants: [{ maxTurns: 30 }] }
  const copy = structuredClone(base)
  copy.id = 'another-cup'
  copy.solutionCode = ''
  copy.opponents[0].title = { zh: '新名字', en: 'New name' }
  copy.variants![0].tiles = [...base.tiles]
  assert.equal(identity(copy), identity(base))
  assert.notEqual(identity(main), identity(base))
  copy.variants![0].maxTurns = 29
  assert.notEqual(identity(copy), identity(base))
  assert.notEqual(identity({ ...main, objective: { kind: 'score' } }), identity(main))
  assert.notEqual(identity({ ...main, opponents: [...main.opponents].reverse() }), identity(main))
  assert.notEqual(identity({ ...main, combat: { ...main.combat!, range: 2 } }), identity(main))
  const relocated = structuredClone(main)
  relocated.items[0].x++
  assert.notEqual(identity(relocated), identity(main))
  const dynamic = fixture<ArenaLevel>('1805-shifting-grounds')
  const altered = structuredClone(dynamic)
  altered.shifts![0].turn++
  assert.notEqual(identity(altered), identity(dynamic))
})

test('runner fingerprints ignore scenery and normalize separated obstacles while retaining collision priority', () => {
  const level = fixture<RunnerLevel>('7903-runner-skybridge-relay')
  const copy = structuredClone(level)
  copy.tracks[0].id = 'new-layout-id'
  copy.tracks[0].label = { zh: '港湾', en: 'Bay' }
  copy.tracks[0].setting = 'harbor'
  copy.tracks[0].orientation = 'horizontal'
  copy.tracks[0].obstacles.reverse()
  copy.tracks[0].cells.reverse()
  assert.equal(identity(copy), identity(level))
  copy.tracks[1].maxHits++
  assert.notEqual(identity(copy), identity(level))

  const track = level.tracks[0]
  assert.ok(track.orientation !== 'vertical')
  const obstacles = [{ x: 300, width: 22, kind: 'beam' }, { x: 300, width: 22, kind: 'crate' }] as const
  const overlap: RunnerLevel = { ...level, tracks: [{ ...track, obstacles: [...obstacles] }] }
  assert.notEqual(identity(overlap), identity({ ...level, tracks: [{ ...track, obstacles: [...obstacles].reverse() }] }))
  const vertical = fixture<RunnerLevel>('7906-runner-night-freight')
  const next = structuredClone(vertical)
  assert.equal(next.tracks[0].orientation, 'vertical')
  const first = next.tracks[0].obstacles[0]
  first.lane = first.lane === 0 ? 1 : 0
  assert.notEqual(identity(next), identity(vertical))
})

test('tower fingerprints ignore art, normalize the default loadout and retain path, wave, economy and firing order', () => {
  const level = fixture<TowerDefenseLevel>('8301-tower-river-relay')
  const { defense } = level
  const key = identity(level)
  assert.equal(identity({ ...level, defense: { ...defense, setting: 'night', allowedTowers: ['pulse', 'frost'] } }), key)
  for (const changes of [
    { core: defense.core + 1 }, { credits: defense.credits + 1 }, { allowedTowers: ['prism'] as ['prism'] },
    { path: [...defense.path].reverse() }, { pads: [...defense.pads].reverse() },
    { waves: defense.waves.map(wave => ({ ...wave, hp: wave.hp + 1 })) },
  ]) {
    assert.notEqual(identity({ ...level, defense: { ...defense, ...changes } }), key)
  }
})
