import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import type { Shapes } from '../src/web/minigames/hero-towers/models'
import { REWARDS } from '../src/web/minigames/hero-towers/rewards'
import { skinShapes, TOWER_MODEL } from '../src/web/minigames/hero-towers/skins'
import { TOWER_WEAPONS } from '../src/web/minigames/hero-towers/towerArmory'
import { TOWER_ORDER } from '../src/web/minigames/hero-towers/towers'

const source: Shapes = JSON.parse(readFileSync(new URL('../src/web/minigames/hero-towers/sculpts.generated.json', import.meta.url), 'utf8'))

test('both tower rewards have distinct weapons on their original pivots and fit the pad and mesh budget', () => {
  const titles = { zh: new Set<string>(), en: new Set<string>() }
  const original = JSON.stringify(source)
  for (const tower of TOWER_ORDER) {
    const model = TOWER_MODEL[tower]
    const plain = source[model]
    const silhouettes = new Set<string>()
    const turrets = new Set<string>()
    for (const reward of REWARDS.filter(r => r.tower === tower)) {
      const name = TOWER_WEAPONS[tower]?.[reward.variant]
      assert.ok(name?.zh && name.en, reward.id)
      titles.zh.add(name.zh)
      titles.en.add(name.en)
      const kit = source['bastion-' + tower + '-' + (reward.variant + 1)]
      const dressed = skinShapes(source, [reward])[model]
      assert.ok(kit.base.length, reward.id)
      assert.deepEqual(dressed.base.slice(plain.base.length), kit.base)
      for (const tier of ['tier2', 'tier3', 'tier4']) {
        assert.deepEqual(dressed[tier].map(p => p.xyz), (kit[tier] ?? plain[tier]).map(p => p.xyz))
      }
      silhouettes.add(JSON.stringify(kit.base.map(p => p.xyz)))
      if (plain.head) {
        assert.ok(kit.head.length, reward.id)
        assert.deepEqual(dressed.head.slice(-kit.head.length), kit.head)
        turrets.add(JSON.stringify(dressed.head.map(p => p.xyz)))
        if (tower === 'elemental') {
          for (const stone of plain.head.filter(p => p.glow)) assert.ok(dressed.head.includes(stone))
        }
      }
      const triangles = Object.values(dressed).flat().reduce((sum, part) => sum + part.faces.length / 3, 0)
      assert.ok(triangles <= 1400, reward.id + ' has ' + triangles + ' triangles')
      // The treadmill and the riders' standard stand a little behind the pad centre.
      const headBack = tower === 'ratnest' ? -.05 : tower === 'outriders' ? -.1 : 0
      for (const [joint, parts] of Object.entries(kit)) {
        const offset = joint === 'head' ? headBack : 0
        for (const { xyz } of parts) for (let i = 0; i < xyz.length; i += 3) {
          assert.ok(Math.hypot(xyz[i], xyz[i + 2] + offset) <= 1, reward.id)
        }
      }
    }
    assert.equal(silhouettes.size, 2, tower)
    if (plain.head) {
      turrets.add(JSON.stringify(plain.head.map(p => p.xyz)))
      assert.equal(turrets.size, 3, tower)
    }
  }
  assert.equal(titles.zh.size, 36)
  assert.equal(titles.en.size, 36)
  assert.ok(original === JSON.stringify(source))
})
