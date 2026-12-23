import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { ENEMIES, ENEMY_UNLOCK, TRAIT_TEXT } from '../src/web/minigames/hero-towers/enemies'
import { endlessLevel, endlessWave } from '../src/web/minigames/hero-towers/endless'
import { DIFFICULTY_ORDER, getLevel, LEVEL_COUNT } from '../src/web/minigames/hero-towers/levels'
import type { Shapes } from '../src/web/minigames/hero-towers/models'
import type { WaveDef } from '../src/web/minigames/hero-towers/types'

const special = (kind: string) => kind === 'absorbguard' || kind === 'wardweaver'
const counters = (wave: WaveDef) => wave.groups.filter(g => special(g.kind))

// Compare individual spawns in queue order. Splitting a file can change floating-point rounding.
function slots(wave: WaveDef) {
  return wave.groups.flatMap(g => Array.from({ length: g.count }, (_, i) => ({
    kind: g.kind, path: g.path, at: g.delay + Math.floor(i / (g.ranks ?? 1)) * g.gap,
  })))
}

function compare(wave: WaveDef, old: WaveDef) {
  assert.equal(counters(old).length, 0)
  if (wave.boss || wave.elite || !counters(wave).length) {
    assert.deepEqual(wave, old)
    return
  }
  assert.ok(!old.boss && !old.elite)
  const now = slots(wave), then = slots(old)
  assert.equal(now.length, then.length)
  for (const [i, slot] of now.entries()) {
    assert.equal(slot.path, then[i].path)
    assert.ok(Math.abs(slot.at - then[i].at) < 1e-8)
    assert.ok(special(slot.kind) || slot.kind === then[i].kind)
  }
  const fixed = (w: WaveDef) => w.groups.filter(g => g.drop || (g.ranks ?? 1) > 1 || ENEMIES[g.kind].flying)
  assert.deepEqual(fixed(wave), fixed(old))
  assert.ok(counters(wave).every(g => g.count === 1))
  assert.ok(counters(wave).length <= 3)
}

test('splash specialists are ground troops with bilingual counters and distinct low-poly models', () => {
  const models: Shapes = JSON.parse(readFileSync(new URL('../src/web/minigames/hero-towers/sculpts.generated.json', import.meta.url), 'utf8'))
  for (const id of ['absorbguard', 'wardweaver']) {
    const d = ENEMIES[id]
    assert.ok(!d.boss && !d.flying && d.blurb?.zh && d.blurb.en)
    assert.ok(d.traits.every(t => TRAIT_TEXT[t].zh && TRAIT_TEXT[t].en))
    assert.equal(d.model, id)
    const body = models[id].root
    assert.ok(body.some(p => p.glow))
    assert.ok(body.reduce((sum, p) => sum + p.faces.length / 3, 0) <= 360)
    const y = body.flatMap(p => p.xyz.filter((_, i) => i % 3 === 1))
    assert.equal(Math.min(...y), 0)
    assert.ok(Math.abs(Math.max(...y) - d.height) <= .01)
  }
})

test('story introduces Blastguards at 17 and Wardweavers at 33 without moving spawns or changing boss waves', () => {
  assert.equal(ENEMY_UNLOCK.absorbguard, 17)
  assert.equal(ENEMY_UNLOCK.wardweaver, 33)
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    // Compare rules 3 against rules 2, before the extra ranks introduced in rules 4.
    const level = getLevel(n, 'normal', false, true, false)
    const seen = new Set(level.waves.flatMap(counters).map(g => g.kind))
    assert.equal(seen.has('absorbguard'), n >= 17, 'level ' + n)
    assert.equal(seen.has('wardweaver'), n >= 33, 'level ' + n)
    assert.ok(level.waves.slice(0, 2).every(w => !counters(w).length))
    if (n < 17) continue
    const old = getLevel(n, 'normal', false, false)
    assert.equal(old.antiSplash, false)
    assert.equal(level.antiSplash, true)
    assert.equal(level.waves.length, old.waves.length)
    level.waves.forEach((wave, i) => {
      compare(wave, old.waves[i])
      if (counters(wave).length) assert.equal(counters(level.waves[i - 1]).length, 0)
    })
  }
  assert.equal(getLevel(80, 'normal', true).waves.flatMap(counters).length, 0)
})

test('endless specialists mix into regular ground columns only, with an independent old-rules switch', () => {
  const options = { seed: 97, lanes: 3, biome: 'meadow' } as const
  assert.equal(endlessLevel(options, 'normal', false).antiSplash, false)
  for (const d of DIFFICULTY_ORDER) {
    const seen = new Set<string>()
    for (let i = 1; i <= 100; i++) {
      const wave = endlessWave(97, 3, d, i, true, false)
      compare(wave, endlessWave(97, 3, d, i, false))
      for (const { kind } of counters(wave)) {
        assert.ok(i >= (kind === 'wardweaver' ? 24 : 12))
        seen.add(kind)
      }
    }
    assert.equal(seen.size, 2)
  }
})
