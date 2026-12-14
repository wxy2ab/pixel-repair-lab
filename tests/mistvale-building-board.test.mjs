import assert from 'node:assert/strict'
import test from 'node:test'
import { offline } from './mistvale-browser.mjs'

test('battlefield paints visible structures by rank and branch without covering garrisons', async t => {
  const page = await offline(t)
  if (!page) return
  const result = await page.evaluate(() => {
    const board = MV.board, ctx = board.ctx, initial = board.s
    function city(fog) {
      const s = MV.createExpedition({ seed: 74, mode: 'city', sides: 2, race: 0, frontier: 'sanctums', fog })
      const plots = MV.mapOf(s).economy.plots
      s.round = 5
      s.eco.capitals = [{ type: 'citadel', level: 4, round: 3 }, { type: 'guild', level: 3, round: 3 }]
      s.eco.sites = plots.map(({ type, home }, i) => {
        const level = 1 + Math.floor(i / 2) % 4
        // Legacy ranks one and two only recorded the choice of branch.
        return { type, side: home, branch: level === 1 ? 0 : level === 3 ? 1 : 2, ...(level > 2 ? { level } : {}) }
      })
      s.domains = [null, { side: 0, level: 3, branch: 2 }, { side: 1, level: 2, branch: 1 }]
      s.eco.forts['0:' + plots[0].x + ',' + plots[0].y] = { side: 0, level: 3 }
      return s
    }

    // Record which sprites actually reach the battlefield canvas, including
    // the scale applied around a garrison. Do not replace any painted artwork.
    const images = new WeakMap(), art = MV.buildingArt, draw = ctx.drawImage
    let painted
    MV.buildingArt = (type, level, branch = 0) => {
      const image = art(type, level, branch)
      images.set(image, [type, level, branch].join('/'))
      return image
    }
    ctx.drawImage = function (image, ...args) {
      if (images.has(image)) painted.push({ key: images.get(image), size: args.at(-1) * this.getTransform().d })
      return draw.call(this, image, ...args)
    }
    function render(s, overview = false, layer) {
      if (!MV.valid(s)) throw Error('Invalid city save')
      const before = JSON.stringify(s)
      painted = []
      if (MV.mapOf(s) !== board.chapter) board.load(s)
      else board.select(s, null)
      if (layer != null) board.setLayer(layer)
      for (const p of board.keeps) if (p.art) images.set(p.art, 'keep/' + p.side)
      board.overviewing = overview
      board.scale = Math.min(board.w / board.bg.width, board.h / board.bg.height)
      board.x = board.y = 0
      board.draw(300)
      if (before !== JSON.stringify(s)) throw Error('Rendering changed the save')
      return painted
    }
    try {
      const fog = city('all'), masked = render(fog)
      const visible = city('off'), all = render(visible)
      const moved = structuredClone(visible)
      const { x, y, z } = MV.mapOf(moved).economy.plots[0]
      Object.assign(moved.units[0], { x, y, z })
      const afterMove = render(moved)
      const fort = board.forts[0]?.level
      // Enemy occupation changes the banner temporarily, not the keep's path.
      const invaded = structuredClone(moved), home = visible.units[0]
      Object.assign(invaded.units.find(u => u.side && u.type !== 'leader'), { x: home.x, y: home.y, z: home.z })
      const duringRaid = render(invaded), banner = MV.keepSide(invaded, home, 0)
      const upgraded = structuredClone(moved)
      upgraded.eco.sites[0] = { type: 'mill', side: 0, level: 2, branch: 1 }
      upgraded.domains[0] = { side: 0, level: 3, branch: 1 }
      delete upgraded.eco.capitals
      const legacy = render(upgraded)
      const overview = render(visible, true)
      const sky = MV.newGame(7, 2026)
      sky.round = 5
      sky.eco.capitals[0] = { type: 'haven', level: 4, round: 3 }
      const above = render(sky), below = render(sky, false, 0)
      return { masked, all, afterMove, duringRaid, banner, fort, legacy, overview, above, below }
    } finally {
      MV.buildingArt = art
      ctx.drawImage = draw
      board.load(initial)
    }
  })
  const keys = entries => entries.map(p => p.key).sort()
  const buildings = ['mill/1/0', 'quarry/2/2', 'market/3/1', 'forge/4/2',
    'academy/1/0', 'sanctum/2/2', 'hall/3/1', 'armory/4/2']
  assert.deepEqual(keys(result.masked), [...buildings, 'capital/4/citadel', 'harvest/0/0'].sort())
  assert.deepEqual(keys(result.all), [...keys(result.masked), ...buildings, 'capital/3/guild', 'bastion/3/2', 'spring/2/1'].sort())
  assert.deepEqual(keys(result.afterMove), keys(result.all))
  const size = (entries, key) => entries.find(p => p.key === key).size
  assert.ok(size(result.all, 'capital/4/citadel') < size(result.afterMove, 'capital/4/citadel'))
  assert.ok(size(result.all, 'mill/1/0') > size(result.afterMove, 'mill/1/0'))
  assert.equal(result.banner, 1)
  assert.equal(size(result.all, 'capital/4/citadel'), size(result.duringRaid, 'capital/4/citadel'))
  assert.equal(result.fort, 3)
  assert.ok(keys(result.legacy).includes('mill/2/1'))
  const capitals = entries => keys(entries).filter(key => /^(keep|capital)\//.test(key))
  assert.deepEqual(capitals(result.legacy), ['keep/0', 'keep/1'])
  assert.ok(keys(result.legacy).includes('harvest/3/1'))
  assert.deepEqual(keys(result.overview), ['keep/0', 'keep/1'])
  assert.deepEqual(capitals(result.above), ['capital/4/haven', 'keep/1'])
  assert.deepEqual(capitals(result.below), [])
})

test('separating capital sprites preserves static terrain and minimaps across layer changes', async t => {
  const page = await offline(t)
  if (!page) return
  const result = await page.evaluate(() => {
    const board = MV.board, initial = board.s
    const pixels = canvas => new Uint32Array(canvas.getContext('2d')
      .getImageData(0, 0, canvas.width, canvas.height).data.buffer)
    try {
      return [0, 7].map(chapter => {
        const state = MV.newGame(chapter, 2026)
        const z = state.units.find(u => u.type === 'leader' && !u.side).z
        const map = MV.atLayer(state, z)
        const whole = pixels(MV.terrain(map))
        board.load(state)
        const ground = pixels(board.bg), width = board.bg.width
        const centers = board.keeps.map(p => MV.center(p.x, p.y))
        let changed = 0, outside = 0
        for (let i = 0; i < whole.length; i++) {
          if (whole[i] === ground[i]) continue
          const x = i % width, y = Math.floor(i / width)
          changed++
          if (!centers.some(p => Math.abs(x - p.x) <= 48 && y >= p.y - 96 && y <= p.y + 32)) outside++
        }
        const before = board.thumbnail.toDataURL()
        const plain = document.createElement('canvas')
        plain.width = board.thumbnail.width
        plain.height = board.thumbnail.height
        const ctx = plain.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(board.bg, 0, 0, plain.width, plain.height)
        if (z) board.setLayer(0)
        board.setLayer(z)
        return { detached: changed > 0, outside, hasKeep: plain.toDataURL() !== before,
          restored: board.thumbnail.toDataURL() === before }
      })
    } finally {
      board.load(initial)
    }
  })
  for (const layer of result) assert.deepEqual(layer, { detached: true, outside: 0, hasKeep: true, restored: true })
})
