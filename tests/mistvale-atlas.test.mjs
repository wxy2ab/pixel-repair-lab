import assert from 'node:assert/strict'
import test from 'node:test'
import { chromium } from '@playwright/test'

const bundled = process.env.MISTVALE_BUNDLE === '1'
const entry = new URL(bundled ? '../release/Mistvale.html' : '../games/mistvale/index.html', import.meta.url)
const saveKey = 'mistvale:campaign:v1'
const click = (page, name) => page.locator('[data-do="' + name + '"]:visible').first().click()
const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), saveKey)

async function offline(t, mobile = false) {
  const channels = process.env.PLAYWRIGHT_CHANNEL ? [process.env.PLAYWRIGHT_CHANNEL] : [undefined, 'chrome', 'msedge']
  let browser
  for (const channel of channels) {
    try {
      browser = await chromium.launch({ channel })
      break
    } catch (error) {
      if (!/executable doesn't exist|distribution .* is not found/i.test(error.message)) throw error
    }
  }
  if (!browser) return t.skip('Install a local Chromium, Chrome or Edge to exercise the chapter atlas')
  const errors = []
  t.after(async () => {
    await browser.close()
    assert.deepEqual(errors, [])
  })
  const page = await browser.newPage({
    offline: true, hasTouch: mobile, isMobile: mobile,
    viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 880 },
  })
  page.setDefaultTimeout(15000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('requestfailed', request => errors.push(request.url().slice(0, 100)))
  page.on('request', request => {
    if (!/^(file|data|blob):/.test(request.url())) errors.push(request.url().slice(0, 100))
  })
  await page.goto(entry.href)
  await page.waitForFunction(() => window.MV?.board?.s && MV.board.scale > 0)
  assert.equal(await page.evaluate(() => navigator.onLine), false)
  return page
}

test('chapter atlas draws only the playable realms and follows gates without changing campaign progress', async t => {
  const page = await offline(t)
  if (!page) return
  const original = await saved(page)
  await click(page, 'menu')
  await click(page, 'levels')
  const modal = page.locator('dialog.chapters')
  assert.equal(await modal.locator('[data-do^="trial:"]').count(), 12)
  for (let i = 0; i < 12; i++) {
    const realms = await page.evaluate(i => MV.realms(MV.chapters[i]), i)
    await modal.locator('[data-atlas-preview="' + i + '"]').click()
    const view = await modal.evaluate(async (dialog, i) => {
      const chapter = MV.chapters[i]
      const game = MV.startClassic(i, 1, 2026)
      const start = chapter.spawns.find(u => !u.side && u.type === 'leader').z ?? 0
      const cover = dialog.querySelector('.atlas-cover')
      const photo = getComputedStyle(cover, '::before').backgroundImage
      const thumb = dialog.querySelectorAll('.atlas-thumb')[i]
      const images = [...dialog.querySelectorAll('.atlas-raster img')]
      await Promise.all(images.map(img => img.decode()))
      const layer = z => dialog.querySelector('.atlas-layer.plane-' + z)
      return {
        matches: cover.dataset.atlasTheme === chapter.theme && cover.innerText.includes(chapter.title.zh) &&
          cover.innerText.includes(chapter.motif.zh) && dialog.querySelector('.atlas-route').innerText.includes(chapter.routes.zh),
        painted: photo !== 'none' && getComputedStyle(thumb, '::before').backgroundImage === photo &&
          images.every(img => img.naturalWidth && img.naturalHeight),
        embedded: photo.includes('data:image/'),
        distinct: new Set(images.map(img => img.src)).size,
        startsHere: layer(start).offsetWidth > 0,
        realms: [0,1,2].filter(layer),
        gates: dialog.querySelectorAll('.atlas-pin.passage').length === chapter.portals.length * 2,
        guardians: game.wild.length === 1 + game.wards.length && MV.wildInfo(game, 0).item === chapter.treasure.item &&
          game.wards.every((ward, j) => MV.wildSite(game, j + 1)?.kind === ward.kind),
        points: chapter.landmarks.every(p => layer(p.z).textContent.includes(p.name.zh)),
      }
    }, i)
    assert.deepEqual(view, {
      matches: true, painted: true, embedded: bundled, distinct: realms.length, startsHere: true, realms, gates: true, points: true, guardians: true,
    }, 'Preview for chapter ' + (i + 1))
    assert.equal(await modal.locator('.atlas-tab').count(), realms.length === 1 ? 0 : realms.length)
    if (realms.length === 1) continue
    // A real pointer click catches an overlapping pin blocking the gate.
    const gate = modal.locator('.atlas-layer:visible .atlas-pin.passage').first()
    const destination = await gate.getAttribute('for')
    await gate.click()
    assert.equal(await modal.locator('.atlas-radio:checked').getAttribute('id'), destination)
    for (const z of realms) {
      await modal.locator(`.atlas-tab[for="atlas-${i}-${z}"]`).click()
      assert.ok(await modal.locator('.plane-' + z).isVisible())
    }
  }
  assert.deepEqual(await saved(page), original)
  assert.equal(await page.evaluate(() => MV.board.z), 0)
})

test('the surface tutorial tracks all three fragments and keeps the practice ford separate', async t => {
  const page = await offline(t, true)
  if (!page) return
  const original = await saved(page)
  assert.equal(await page.locator('#layers [data-do]').count(), 0)
  assert.ok(await page.locator('#layers').isHidden())
  for (const key of ['2','3']) {
    await page.keyboard.press(key)
    assert.equal(await page.evaluate(() => MV.board.z), 0)
  }
  const shards = await page.evaluate(() => MV.board.chapter.loot.filter(p => p.item === 'fragment'))
  assert.equal(shards.length, 3)
  for (const [i, shard] of shards.entries()) {
    await click(page, 'chart')
    assert.equal(await page.locator('#modal .link').count(), 0)
    assert.equal(await page.locator('#modal .wild-record').count(), 1)
    await page.locator('#modal .shard-list button').nth(i).tap()
    assert.deepEqual(await page.evaluate(() => MV.board.hover), shard)
  }
  await click(page, 'menu')
  await click(page, 'levels')
  await page.locator('[data-do="oldFord"]').tap()
  await page.locator('dialog.story').waitFor()
  assert.equal(await page.locator('.atlas-brief .atlas-tab').count(), 3)
  await click(page, 'close')
  await click(page, 'layer:1')
  assert.equal(await page.evaluate(() => MV.board.z), 1)
  await click(page, 'chart')
  assert.equal(await page.locator('#modal .wild-record').count(), 3)
  await click(page, 'close')
  await click(page, 'menu')
  await click(page, 'campaign')
  assert.deepEqual(await page.evaluate(() => MV.board.s), original.state)
  assert.ok(await page.locator('#layers').isHidden())
})

test('battle previews link deployments and supplies to the map and the live army cap', async t => {
  const page = await offline(t)
  if (!page) return
  const original = await saved(page)
  await click(page, 'menu')
  await click(page, 'levels')
  await page.locator('[data-atlas-preview="1"]').click()
  const layer = page.locator('#modal .atlas-layer:visible')
  const sizes = await page.evaluate(() => {
    const map = MV.chapters[1]
    return [map.spawns.length, map.loot.length, map.economy.sources.length]
  })
  await layer.locator('[data-survey="army"]').click()
  assert.equal(await layer.locator('.atlas-signal:visible').count(), sizes[0])
  const foe = layer.locator('.atlas-roster [data-intel^="foe-"][title*="克制招式"]').first()
  await foe.click()
  assert.match(await layer.locator('.atlas-readout').innerText(), /克制招式.*\+\d+%/)
  assert.ok(await layer.locator('.atlas-signal.foe.lit').count())
  await layer.locator('[data-survey="stock"]').click()
  assert.equal(await layer.locator('.atlas-signal.lit').count(), 0)
  assert.equal(await layer.locator('.atlas-signal.loot:visible').count(), sizes[1])
  assert.equal(await layer.locator('.atlas-signal.source:visible').count(), sizes[2])
  const fragments = layer.locator('.atlas-roster button').filter({hasText:'碎片'})
  await fragments.click()
  assert.equal(await layer.locator('.atlas-signal.loot.lit').count(), 3)
  await page.locator('[data-atlas-play]').click()
  await page.locator('dialog.story').waitFor()
  assert.match(await page.locator('#modal .atlas-limit').innerText(), /6\/7/)
  await click(page, 'close')
  await click(page, 'recruit')
  assert.match(await page.locator('.recruit-limit').innerText(), /6\/7/)
  await click(page, 'hire:infantry')
  const point = await page.evaluate(() => {
    const b = MV.board, {x,y} = b.recruits[0], center = MV.center(x,y), rect = b.el.getBoundingClientRect()
    return [rect.left + b.x + center.x*b.scale, rect.top + b.y + center.y*b.scale]
  })
  await page.mouse.click(...point)
  await page.waitForFunction(() => MV.atCapacity(MV.board.s) && !MV.board.effect)
  assert.equal(await page.locator('.army-cap.full').textContent(), '7/7')
  await click(page, 'recruit')
  assert.match(await page.locator('#notice').innerText(), /满编 7\/7/)
  assert.deepEqual(await saved(page), original)
})

test('touch free play starts in the sky and the depths and keeps the main save separate', async t => {
  const page = await offline(t, true)
  if (!page) return
  const original = await saved(page)
  await click(page, 'menu')
  await click(page, 'lang')
  for (const [i, z] of [[7, 2], [9, 1]]) {
    await click(page, 'levels')
    const modal = page.locator('#modal')
    await modal.locator('[data-atlas-preview="' + i + '"]').tap()
    assert.ok(await modal.locator('.plane-' + z).isVisible())
    assert.ok(await modal.evaluate(m => m.scrollWidth <= m.clientWidth))
    await modal.locator('[data-atlas-play]').tap()
    if (i === 9) await click(page, 'confirm')
    await page.waitForFunction(i => MV.board.s.chapter === i, i)
    assert.equal(await page.evaluate(() => MV.board.z), z)
    assert.ok(await modal.locator('.atlas-brief .plane-' + z).isVisible())
    const title = await page.evaluate(() => MV.board.chapter.title.en)
    assert.ok((await modal.locator('h2').innerText()).includes(title))
    await modal.locator('.atlas-tab').first().tap()
    assert.ok(await modal.locator('.plane-0').isVisible())
    await click(page, 'close')
    assert.equal(await page.evaluate(() => MV.board.z), z)
    await page.keyboard.press(z === 2 ? '2' : '3')
    assert.equal(await page.evaluate(() => MV.board.z), z)
    assert.deepEqual(await page.locator('#layers [data-do]').evaluateAll(els => els.map(el => el.dataset.do)),
      ['layer:0','layer:' + z])
    assert.equal(await page.locator('#mission strong').textContent(), title)
    assert.ok(await page.locator('#mission').evaluate(el => el.dataset.atlasTheme === MV.board.chapter.theme &&
      getComputedStyle(el, '::before').backgroundImage !== 'none'))
    assert.deepEqual(await saved(page), original)
    await click(page, 'menu')
    await click(page, 'levels')
    await page.locator('.atlas-note [data-do="campaign"]').tap()
    assert.deepEqual(await page.evaluate(() => MV.board.s), original.state)
    await click(page, 'menu')
  }
})

test('a free game can recruit a custom village guardian and retain the pact on disk', async t => {
  const page = await offline(t)
  if (!page) return
  const original = await saved(page)
  await click(page, 'menu')
  await click(page, 'levels')
  await page.locator('[data-atlas-wards]').click()
  assert.equal(await page.locator('[data-ward-z]').count(), 0)
  await page.locator('[data-ward-clear]').click()
  await page.locator('[data-ward-kind="village"]').click()
  await page.locator('[data-ward-type="mistlynx"]').click()
  for (const choice of await page.locator('[data-ward-term]').all()) {
    if (await choice.isChecked()) await choice.uncheck()
  }
  assert.ok(await page.locator('[data-ward-launch]').isDisabled())
  const fee = page.locator('[data-ward-value="gold"]')
  await fee.fill('1000')
  assert.ok(await page.locator('[data-ward-launch]').isDisabled())
  await fee.fill('5')
  await page.locator('[data-ward-launch]').click()
  await page.locator('dialog.story').waitFor()
  await click(page, 'close')
  const trial = await page.evaluate(() => MV.board.s)
  await click(page, 'chart')
  assert.equal(await page.locator('#modal .wild-record').count(), 2)
  assert.match(await page.locator('#modal [data-do="wild:1"]').innerText(), /村庄/)
  await click(page, 'close')
  assert.deepEqual(trial.wards, [{kind:'village',x:4,y:2,z:0,type:'mistlynx',terms:{gold:5}}])
  const tile = async (x,y) => {
    const pos = await page.evaluate(([x,y]) => {
      const b = MV.board, rect = b.el.getBoundingClientRect(), p = MV.center(x,y)
      return [rect.left + b.x + p.x*b.scale, rect.top + b.y + p.y*b.scale]
    }, [x,y])
    await page.mouse.click(...pos)
  }
  await tile(3,4)
  await tile(4,3)
  await page.waitForFunction(() => !MV.board.effect && MV.board.s.units.find(u=>u.id===3).y===3 &&
    document.querySelector('[data-do=autoplay]:enabled'))
  await tile(4,2)
  await page.locator('dialog.wild').waitFor()
  assert.match(await page.locator('.wild-ok').innerText(), /金币 × 5/)
  assert.match(await page.locator('.wild-loot').innerText(), /村庄/)
  await page.locator('[data-do^="meet:"]').click()
  const guardian = await page.evaluate(() => MV.board.s.wild.findIndex((_,i) => MV.wildSite(MV.board.s,i)?.kind === 'village'))
  assert.ok(guardian >= 0)
  await page.waitForFunction(i => !MV.board.effect && MV.board.s.wild[i].phase === 'bound', guardian)
  await page.reload()
  await page.waitForFunction(() => window.MV?.board?.s)
  const state = await page.evaluate(() => MV.board.s)
  assert.deepEqual(state.wards,trial.wards)
  assert.equal(state.gold[0],trial.gold[0]-5)
  assert.equal(state.villages['4,2'],0)
  assert.equal(state.wild[guardian].phase,'bound')
  assert.ok(state.units.some(u=>!u.side&&u.type==='mistlynx'&&u.x===4&&u.y===2&&u.acted))
  assert.deepEqual(await saved(page), original)
})

test('a previous-atlas save retains its original map and difficulty choices on restart', async t => {
  const page = await offline(t)
  if (!page) return
  await page.evaluate(key => {
    const initial = MV.newGame(11, 2026, [], undefined, undefined, undefined, 1, 2)
    delete initial.atlas
    localStorage.setItem(key, JSON.stringify({ version: 1, landRules: 2, atlas: 2, initial, state: initial, log: [] }))
  }, saveKey)
  await page.reload()
  await page.waitForFunction(() => window.MV?.board?.s?.chapter === 11 && MV.board.scale > 0)
  assert.equal(await page.evaluate(() => MV.board.chapter === MV.previousChapters[11]), true)
  await click(page, 'menu')
  await click(page, 'difficulty')
  assert.match(await page.locator('[data-do="changeDifficulty:2"]').innerText(), /26 回合/)
  await click(page, 'changeDifficulty:2')
  await click(page, 'confirm')
  await page.locator('dialog.story').waitFor()
  assert.match(await page.locator('#modal .atlas-order').innerText(), /26 回合/)
  assert.equal((await saved(page)).state.atlas, 2)
})

test('an unversioned chapter-three atlas save reopens on the original Obsidian Citadel after reload', async t => {
  const page = await offline(t)
  if (!page) return
  // Assemble a pre-atlas checkpoint from the original layout. Play an actual
  // move before stripping the internal map selector that old saves never had.
  const unit = await page.evaluate(key => {
    const chapter = 2, seed = 557013, map = MV.legacyChapters[chapter]
    const initial = {
      vintage: true, chapter, round: 1, side: 0, nextId: 1, seed, rng: seed,
      gold: [...map.gold], units: [], villages: {}, phase: 'playing', reason: '',
    }
    for (const spawn of map.spawns) MV.spawn(initial, spawn)
    MV.initItems(initial)
    MV.initEconomy(initial)
    MV.initWild(initial)
    const state = structuredClone(initial)
    if (!MV.act(state, { kind: 'move', id: 2, x: 6, y: 12, z: 0 }) || !MV.valid(initial) || !MV.valid(state)) {
      throw Error('Invalid legacy checkpoint')
    }
    delete initial.vintage
    delete state.vintage
    localStorage.setItem(key, JSON.stringify({ version: 1, landRules: 2, initial, state, log: [] }))
    return state.units.find(u => u.id === 2)
  }, saveKey)
  for (let pass = 0; pass < 2; pass++) {
    await page.reload()
    await page.waitForFunction(() => window.MV?.board?.s && MV.board.scale > 0)
    const loaded = await saved(page)
    assert.ok(loaded.initial.vintage && loaded.state.vintage)
    assert.deepEqual(loaded.state.units.find(u => u.id === 2), unit)
    assert.ok(await page.evaluate(() => {
      const { s, chapter, map } = MV.board
      return MV.valid(s) && chapter === MV.legacyChapters[2] && map === chapter.layers[0] &&
        map.w === 26 && map.h === 18 && map.tiles[12][3] === 'k' && MV.chapters[2].tiles[12][3] !== 'k'
    }))
    assert.equal(await page.locator('#mission strong').textContent(), '黑曜王城')
    await click(page, 'story')
    assert.equal(await page.locator('#modal .atlas-brief').count(), 0)
    assert.match(await page.locator('#modal').innerText(), /黑曜王城/)
  }
})

for (const mobile of [false, true]) {
  const press = mobile ? 'tap' : 'click'
  test('gold icon grants 99,999 of every resource on each eleventh consecutive ' + press, async t => {
    const page = await offline(t, mobile)
    if (!page) return
    const gold = page.locator('#resources .ic.gold')
    const original = (await saved(page)).state
    const materials = ['wood', 'stone', 'metal', 'gem', 'crystal']
    async function check(grants) {
      const coins = [...original.gold]
      const stocks = structuredClone(original.eco.stocks)
      coins[0] += 99999 * grants
      for (const item of materials) stocks[0][item] += 99999 * grants
      const live = await page.evaluate(() => {
        const s = MV.board.s
        return { coins: s.gold, stocks: s.eco.stocks, valid: MV.valid(s) }
      })
      assert.deepEqual(live, { coins, stocks, valid: true })
      const { state } = await saved(page)
      assert.deepEqual(state.gold, coins)
      assert.deepEqual(state.eco.stocks, stocks)
    }

    // Interrupt a partial sequence with a different icon on the same bar.
    for (let i = 0; i < 5; i++) await gold[press]()
    await page.locator('#resources .ic.home')[press]()
    await check(0)
    for (let grants = 0; grants < 2; grants++) {
      for (let i = 0; i < 10; i++) {
        await gold[press]()
        await check(grants)
      }
      await gold[press]()
      await check(grants + 1)
    }
    await page.reload()
    await page.waitForFunction(() => window.MV?.board?.s && MV.board.scale > 0)
    await check(2)
  })
}
