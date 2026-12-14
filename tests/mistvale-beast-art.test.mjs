import test from 'node:test'
import assert from 'node:assert/strict'
import { offline } from './mistvale-browser.mjs'

test('each wild companion and promotion has its own field sprite and codex portrait', async t => {
  const page = await offline(t)
  if (!page) return
  const { sprites, portraits, errors } = await page.evaluate(async () => {
    const sprites = new Set(), portraits = new Set(), errors = []
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 32
    const c = canvas.getContext('2d', { willReadFrequently: true })
    c.imageSmoothingEnabled = false
    const template = document.createElement('template')
    for (const [type, species] of Object.entries(MV.creatures)) {
      const ranks = []
      for (const branch of species.ranks.keys()) {
        const id = type + '/' + branch
        const wild = { type, branch, side: 4 }, ally = { ...wild, side: 0 }
        const { image, rect } = MV.frameFor(wild)
        if (image !== MV.beastSprite(ally)) errors.push('uncached sprite ' + id)
        if (image.width !== 80 || image.height !== 80 || rect.join() !== '0,0,80,80')
          errors.push('wrong sprite frame ' + id)
        const rgba = image.getContext('2d').getImageData(0, 0, 80, 80).data
        for (let i = 0; i < 80; i++) {
          if ([i, 79 * 80 + i, 80 * i, 80 * i + 79].some(index => rgba[index * 4 + 3])) {
            errors.push('clipped sprite ' + id)
            break
          }
        }

        // Downsample to a crowded battlefield. Check the promotion is still
        // visible even if a one-pixel shine or spark vanishes at this scale.
        c.clearRect(0, 0, 32, 32)
        c.drawImage(image, 0, 0, 32, 32)
        const pixels = new Uint32Array(c.getImageData(0, 0, 32, 32).data.buffer)
        if (pixels.filter(Boolean).length < 200) errors.push('mostly empty sprite ' + id)
        for (const previous of ranks) {
          if (pixels.filter((color, i) => color !== previous[i]).length < 24)
            errors.push('indistinct promotion ' + id)
        }
        ranks.push(pixels)
        sprites.add(pixels.join())

        template.innerHTML = MV.portrait(ally)
        const element = template.content.querySelector('.portrait.beast')
        const src = element?.style.backgroundImage.match(/data:image\/png;base64,[A-Za-z0-9+/=]+/)?.[0]
        if (!src || MV.beastPortrait(wild) !== MV.portrait(ally)) {
          errors.push('missing portrait ' + id)
          continue
        }
        const portrait = new Image()
        portrait.src = src
        await portrait.decode()
        if (portrait.naturalWidth !== 96 || portrait.naturalHeight !== 96) errors.push('wrong portrait frame ' + id)
        portraits.add(src)
      }
    }
    return { sprites: sprites.size, portraits: portraits.size, errors }
  })
  assert.deepEqual(errors, [])
  assert.equal(sprites, 54)
  assert.equal(portraits, 54)
})
