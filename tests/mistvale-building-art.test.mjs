import test from 'node:test'
import assert from 'node:assert/strict'
import { offline } from './mistvale-browser.mjs'

test('each settlement upgrade has distinct artwork and a clear edge at map size', async t => {
  const page = await offline(t)
  if (!page) return
  const { count, errors } = await page.evaluate(() => {
    const errors = [], pictures = new Map()
    const sample = document.createElement('canvas')
    sample.width = sample.height = 32
    const c = sample.getContext('2d', { willReadFrequently: true })
    c.imageSmoothingEnabled = false
    function sprite(type, level, path = 0) {
      const key = [type, level, path].join('/')
      const art = MV.buildingArt(type, level, path)
      if (art !== MV.buildingArt(type, level, path)) errors.push('uncached ' + key)
      if (art.width !== 64 || art.height !== 64) errors.push('wrong resolution ' + key)
      const rgba = art.getContext('2d').getImageData(0, 0, 64, 64).data
      for (let i = 0; i < 64; i++) {
        if ([i, 63 * 64 + i, i * 64, i * 64 + 63].some(pos => rgba[pos * 4 + 3])) {
          errors.push('clipped edge ' + key)
          break
        }
      }
      c.clearRect(0, 0, 32, 32)
      c.drawImage(art, 0, 0, 32, 32)
      const pixels = new Uint32Array(c.getImageData(0, 0, 32, 32).data.buffer)
      if (pixels.filter(Boolean).length < 60) errors.push('empty ' + key)
      const id = pixels.join(',')
      if (pictures.has(id)) errors.push('duplicate ' + key + ' and ' + pictures.get(id))
      pictures.set(id, key)
      return pixels
    }
    function branches(type, paths, max) {
      const base = sprite(type, 1)
      for (const path of paths) {
        let prev = base
        for (let level = 2; level <= max; level++) {
          const next = sprite(type, level, path)
          const shape = next.filter((pixel, i) => Boolean(pixel) !== Boolean(prev[i])).length
          if (shape < 10) errors.push('same silhouette ' + [type, level, path].join('/'))
          prev = next
        }
      }
    }
    // Exercise every reachable artwork key, including the extra tier
    // available only in the faction that specializes in that building.
    const factions = Array.from({ length: 6 }, (_, race) => ({ config: { race } }))
    for (const type of Object.keys(MV.ecoBuildings)) {
      const levels = factions.map(s => MV.buildingCap(s, type))
      branches(type, [1, 2], Math.max(...levels))
    }
    for (const s of factions) {
      const { type, stages } = MV.heritagePlan(s)
      branches(type, [0], stages.length)
    }
    branches('capital', Object.keys(MV.capitalPaths), 4)
    for (const type of ['fort', ...Object.keys(MV.projects)]) branches(type, [0], 3)
    for (const type of ['harvest', 'bastion', 'spring']) {
      sprite(type, 0)
      branches(type, [1, 2], 3)
    }
    return { count: pictures.size, errors }
  })
  assert.deepEqual(errors, [])
  assert.equal(count, 131)
})
