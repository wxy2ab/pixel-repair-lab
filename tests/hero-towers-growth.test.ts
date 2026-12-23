import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { HEROES, HERO_MAX_LEVEL, HERO_ORDER } from '../src/web/minigames/hero-towers/hero'
import { growthModel, heroGrowthStage } from '../src/web/minigames/hero-towers/heroGrowth'
import { ModelLibrary, type Shapes } from '../src/web/minigames/hero-towers/models'

const source: Shapes = JSON.parse(readFileSync(new URL('../src/web/minigames/hero-towers/sculpts.generated.json', import.meta.url), 'utf8'))

test('hero ornaments unlock cumulatively at levels 5, 10 and 15 and stop at the third rank', () => {
  for (let level = 0; level <= HERO_MAX_LEVEL; level++) {
    assert.equal(heroGrowthStage(level), [5,10,15].filter(n => n <= level).length)
  }
  assert.equal(heroGrowthStage(99), 3)
})

test('all nine heroes have distinct ornament meshes that clear the eyes and stay within the costume', () => {
  const library = new ModelLibrary(source)
  const ornaments = new Set<string>()
  for (const hero of HERO_ORDER) {
    const key = growthModel(hero)
    assert.deepEqual(library.joints(key).sort(), ['rank1','rank2','rank3'], hero)
    for (const joint of library.joints(key)) {
      const parts = source[key][joint]
      assert.ok(library.get(key,joint).solid?.boundingSphere?.radius, key)
      ornaments.add(JSON.stringify(parts.map(p => p.xyz)))
      for (const { xyz } of parts) {
        for (let i = 0; i < xyz.length; i += 3) {
          const x = Math.abs(xyz[i]), y = xyz[i+1], z = xyz[i+2]
          assert.ok(x <= .85 && y > 0 && y < 1.9 && Math.abs(z) <= .85, key)
          assert.ok(x > .18 || y < .89 || y > 1.1 || z < .18, key)
        }
      }
    }
  }
  assert.equal(ornaments.size, 27)
  library.dispose()
})

test('the three new heroes fit the standard shoulder mount and have luminous weapons', () => {
  const library = new ModelLibrary(source)
  for (const hero of ['dragonlord','flameblade','shadowlord'] as const) {
    const key = HEROES[hero].model
    assert.equal(key, hero)
    assert.deepEqual(library.joints(key).sort(), ['arm','body'])
    const { body, arm } = source[key]
    const height = body.flatMap(p => p.xyz.filter((_,i) => i % 3 === 1))
    assert.equal(Math.min(...height), 0, key)
    assert.ok(Math.max(...height) >= 1.5 && Math.max(...height) <= 1.7, key)
    assert.ok([...body,...arm].reduce((sum,p) => sum + p.faces.length / 3, 0) <= 700, key)
    for (const joint of ['body','arm']) {
      const mesh = library.get(key,joint)
      assert.ok(mesh.solid?.boundingSphere?.radius && mesh.glow?.boundingSphere?.radius, key)
    }
    for (const { xyz } of arm) {
      for (let i = 0; i < xyz.length; i += 3) {
        assert.ok(Math.hypot(xyz[i], xyz[i+1], xyz[i+2]) <= .72, key)
      }
    }
  }
  library.dispose()
})
