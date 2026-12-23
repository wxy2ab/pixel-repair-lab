import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { HEROES, FOUNDERS } from '../src/web/minigames/hero-towers/hero'
import { HERO_WEAPONS } from '../src/web/minigames/hero-towers/heroArmory'
import type { Shapes } from '../src/web/minigames/hero-towers/models'
import { isLegendary, REWARDS } from '../src/web/minigames/hero-towers/rewards'
import { skinShapes } from '../src/web/minigames/hero-towers/skins'

const source: Shapes = JSON.parse(readFileSync(new URL('../src/web/minigames/hero-towers/sculpts.generated.json', import.meta.url), 'utf8'))

test('all 36 named weapons have unique geometry, stay in the shoulder sweep and preserve the hand', () => {
  const geometry = new Set<string>(), zh = new Set<string>(), en = new Set<string>()
  for (const hero of FOUNDERS) {
    const key = HEROES[hero].model
    const base = source[key].arm
    const hand = base.filter(p => p.xyz.every((v,i) => i % 3 !== 2 || Math.abs(v) <= .112))
    assert.ok(hand.length && hand.length < base.length)
    for (const reward of REWARDS.filter(r => r.hero === hero)) {
      const name = HERO_WEAPONS[hero][reward.variant]
      assert.ok(name.zh && name.en)
      zh.add(name.zh)
      en.add(name.en)
      const { arm } = skinShapes(source, [reward])[key]
      for (const p of hand) assert.ok(arm.some(q => q.xyz === p.xyz && q.faces === p.faces))
      const weapon = arm.filter(p => !hand.some(q => q.xyz === p.xyz))
      assert.ok(weapon.some(p => p.glow), name.en)
      for (const { xyz } of weapon) {
        assert.ok(!base.some(p => p.xyz === xyz), name.en)
        for (let i = 0; i < xyz.length; i += 3) {
          assert.ok(Math.hypot(xyz[i], xyz[i+1], xyz[i+2]) <= .72, name.en)
        }
      }
      geometry.add(JSON.stringify(weapon.map(p => p.xyz)))
    }
  }
  assert.deepEqual([geometry.size, zh.size, en.size], [36,36,36])
})

test('each knight shield and ranger bow replaces its stock counterpart with a distinct silhouette', () => {
  for (const hero of ['knight','ranger'] as const) {
    const key = HEROES[hero].model
    const stock = source[key].body.find(p => p.color === (hero === 'ranger' ? 0xcc8a45 : 0x3375eb)
      && p.xyz.every((v,i) => i % 3 !== 0 || v < 0))
    assert.ok(stock)
    const rack = source[hero === 'ranger' ? 'regalia-bows' : 'regalia-shields']
    const faces = new Set(Object.values(rack).flat().map(p => p.faces))
    const shapes = new Set<string>()
    for (const reward of REWARDS.filter(r => r.hero === hero)) {
      const { body } = skinShapes(source, [reward])[key]
      assert.ok(!body.some(p => p.xyz === stock.xyz))
      const accessory = body.filter(p => faces.has(p.faces))
      assert.ok(accessory.length, reward.id)
      shapes.add(JSON.stringify(accessory.map(p => p.xyz)))
    }
    assert.equal(shapes.size, 6)
  }
})

test('class regalia has 13 distinct legendary silhouettes and each rider keeps the original wing joints', () => {
  const drake = source.herodrake
  const sword = drake.body.find(p => p.color === 0xfff2b8)
  assert.ok(sword)
  const mounted = new Set<string>()
  const regalia = new Set<string>()
  const rack = source['regalia-ascent']
  for (const reward of REWARDS) {
    if (!reward.hero) continue
    const dressed = skinShapes(source, [reward])
    const { body } = dressed[HEROES[reward.hero].model]
    const span = body.flatMap(p => p.xyz.filter((_,i) => i % 3 === 0))
    const width = Math.max(...span) - Math.min(...span)
    if (isLegendary(reward)) {
      const faces = new Set(rack[reward.hero].map(p => p.faces))
      const parts = body.filter(p => faces.has(p.faces))
      assert.equal(parts.length, faces.size, reward.id)
      if (reward.hero === 'knight' || reward.hero === 'ranger') {
        // Viewed from behind at the battle camera pitch, the wings must not collapse into lines.
        const projected = parts.flatMap(({xyz})=>xyz.flatMap((y,i)=>
          i%3 === 1 ? [y*Math.cos(.99)+xyz[i+1]*Math.sin(.99)] : []))
        assert.ok(Math.max(...projected)-Math.min(...projected) > .28,reward.id)
      }
      regalia.add(JSON.stringify(parts.map(p => p.xyz)))
      assert.ok(width > 1.8 && Math.max(...span.map(Math.abs)) <= 1, reward.id)
    } else assert.ok(width < 1.6, reward.id)
    const rider = dressed.herodrake
    assert.ok(!rider.body.some(p => p.xyz === sword.xyz))
    assert.deepEqual(rider.wing.map(p => p.xyz), drake.wing.map(p => p.xyz))
    mounted.add(JSON.stringify(rider.body.filter(p => !drake.body.some(q => q.xyz === p.xyz)).map(p => p.xyz)))
  }
  assert.equal(regalia.size, 13)
  assert.equal(mounted.size, 36)
})
