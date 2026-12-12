import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import type { MiniGameLevel } from '../src/shared/miniGameLevel'

const campaign = new URL('../levels/minigames/cinderwatch/', import.meta.url)
const biomes = [
  { zh: '灰烬隘口', en: 'Ashen Pass' },
  { zh: '霜落谷', en: 'Frostfall' },
  { zh: '迷雾沼泽', en: 'Mirefen' },
  { zh: '熔火裂谷', en: 'Emberscar' },
  { zh: '暮沙高地', en: 'Duskmesa' },
]

test('Cinderwatch visits each biome ten times with distinct seeds and bilingual scene names', () => {
  const files = readdirSync(campaign).filter(file => file.endsWith('.json')).sort()
  assert.equal(files.length, 50)
  const seeds = new Set<number>()
  const names = { zh: new Set<string>(), en: new Set<string>() }
  for (const [i, file] of files.entries()) {
    const number = i + 1
    const suffix = String(number).padStart(2, '0')
    assert.equal(file, suffix + '.json')
    const level: MiniGameLevel = JSON.parse(readFileSync(new URL(file, campaign), 'utf8'))
    assert.equal(level.kind, 'mini-game')
    assert.equal(level.game, 'cinderwatch')
    assert.equal(level.id, 'mini-cinderwatch-' + suffix)
    assert.equal(level.order, number, file)
    assert.equal(level.scenario, number, file)
    assert.ok(level.seed && Number.isInteger(level.seed) && level.seed > 0, file)
    if (number === 1) assert.equal(level.seed, 4)
    assert.ok(!seeds.has(level.seed), 'duplicate seed in ' + file)
    seeds.add(level.seed)

    const biome = biomes[i % biomes.length]
    for (const lang of ['zh', 'en'] as const) {
      const parts = level.title[lang].split(' · ')
      assert.equal(parts.length, 2, file)
      assert.equal(parts[0], biome[lang], file)
      const scene = parts[1].trim()
      assert.match(scene, lang === 'zh' ? /\p{Script=Han}/u : /[A-Za-z]/, file)
      assert.ok(!names[lang].has(scene), 'duplicate scene in ' + file)
      names[lang].add(scene)
    }
  }
})
