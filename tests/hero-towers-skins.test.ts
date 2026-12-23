import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { HEROES, FOUNDERS } from '../src/web/minigames/hero-towers/hero'
import { ModelLibrary, type Shapes } from '../src/web/minigames/hero-towers/models'
import { REWARDS } from '../src/web/minigames/hero-towers/rewards'
import { skinShapes, TOWER_MODEL } from '../src/web/minigames/hero-towers/skins'
import { TOWER_ORDER } from '../src/web/minigames/hero-towers/towers'

const source: Shapes = JSON.parse(readFileSync(new URL('../src/web/minigames/hero-towers/sculpts.generated.json', import.meta.url), 'utf8'))

test('six outfits per hero change body, weapons and dragon without altering faces, joints or source geometry', () => {
  const original = JSON.stringify(source)
  const faces = [0xf7c299, 0xf7c79e, 0xfaccad, 0xf7bd94, 0xfaccad, 0xc2804f]
  for (const [i,id] of FOUNDERS.entries()) {
    const model = HEROES[id].model
    const base = source[model]
    const silhouettes = new Set<string>()
    const face = base.body.find(p => p.color === faces[i])
    assert.ok(face)
    for (const reward of REWARDS.filter(r => r.hero === id)) {
      const looks = skinShapes(source, [reward])
      const dressed = looks[model]
      assert.deepEqual(Object.keys(dressed), Object.keys(base))
      assert.ok(dressed.body.includes(face))
      assert.ok(dressed.body.some(p => p.color === parseInt(reward.colors[0].slice(1), 16)))
      assert.ok(dressed.body.some(p => p.glow && !base.body.includes(p)))
      silhouettes.add(JSON.stringify(dressed.body.map(p => p.xyz)))
      assert.notDeepEqual(dressed.arm.map(p => p.xyz),base.arm.map(p => p.xyz))
      assert.notDeepEqual(looks.herodrake.wing.map(p => p.color), source.herodrake.wing.map(p => p.color))
      const lib = new ModelLibrary(looks)
      assert.ok(lib.get(model, 'body').solid?.boundingSphere?.radius)
      assert.ok(lib.get(model, 'body').glow?.boundingSphere?.radius)
      lib.dispose()
    }
    assert.equal(silhouettes.size, 6)
  }
  assert.equal(JSON.stringify(source) === original, true)
})

test('two kits per tower change the silhouette within its pad and keep crews and specialization markers', () => {
  const equipped = REWARDS.filter(r => r.tower && r.variant === 0)
  const all = skinShapes(source, equipped)
  for (const kind of TOWER_ORDER) {
    const model = TOWER_MODEL[kind], base = source[model]
    const choices = REWARDS.filter(r => r.tower === kind)
    assert.equal(choices.length, 2)
    const silhouettes = new Set<string>()
    assert.deepEqual(skinShapes(source, [choices[0]])[model], all[model])
    for (const reward of choices) {
      const dressed = skinShapes(source, [reward])[model]
      assert.equal(dressed.trim, base.trim)
      assert.equal(dressed.master, base.master)
      assert.equal(dressed.idle, base.idle)
      base.base.forEach((part,i) => assert.equal(dressed.base[i].xyz, part.xyz))
      silhouettes.add(JSON.stringify([...dressed.base,...(dressed.head ?? [])].map(p => p.xyz)))
      const extra = dressed.base.slice(base.base.length)
      assert.ok(extra.length && [...extra,...(dressed.head ?? [])].some(p => p.glow))
      for (const { xyz } of extra) for (let i = 0; i < xyz.length; i += 3) {
        assert.ok(Math.hypot(xyz[i], xyz[i+2]) <= 1, kind)
        assert.ok(xyz[i+1] >= 0 && xyz[i+1] <= 3.3,kind)
      }
    }
    assert.equal(silhouettes.size,2)
  }
  assert.equal(all.sentinel, source.sentinel)
  assert.equal(all.watchtower, source.watchtower)
  assert.equal(all.hero, source.hero)
  assert.equal(skinShapes(source, []), source)
})
