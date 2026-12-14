import assert from 'node:assert/strict'
import test from 'node:test'
import { offline } from './mistvale-browser.mjs'

function town(lang) {
  const initial = MV.createExpedition({ seed: 74, mode: 'city', sides: 2, race: 0, project: 'either' })
  const state = structuredClone(initial)
  state.gold[0] = 5000
  const stock = MV.ecoStock(state)
  for (const key of Object.keys(stock)) stock[key] = 400
  for (const type of Object.keys(MV.ecoBuildings)) {
    if (type !== 'mill' && !MV.act(state, { kind: 'economy', op: 'build', type })) throw Error(type)
  }
  if (!MV.valid(initial) || !MV.valid(state)) throw Error('Invalid town save')
  localStorage.setItem('mistvale:mode', 'expedition')
  localStorage.setItem('mistvale:prefs', JSON.stringify({ lang, fast: true }))
  localStorage.setItem('mistvale:expedition:v1', JSON.stringify({ version: 1, landRules: 2, initial, state }))
}

function checkArt(dialog) {
  const errors = []
  for (const el of [dialog, ...dialog.querySelectorAll('*')]) {
    if (el.clientWidth && el.scrollWidth > el.clientWidth + 1) errors.push([el.className, 'overflow'])
  }
  for (const c of dialog.querySelectorAll('.eco-building')) {
    const { building, level, branch, state } = c.dataset
    const path = building === 'capital' && branch !== '0' ? branch : Number(branch)
    const image = MV.buildingArt(building, Number(level), path)
    const rect = c.getBoundingClientRect()
    if (rect.width !== rect.height || rect.width < (state === 'current' ? 56 : 44))
      errors.push([building, level, 'size', rect.width, rect.height])
    if (c.toDataURL() !== image.toDataURL()) errors.push([building, level, branch, 'wrong image'])
  }
  return errors
}

for (const [lang, path, branch, project] of [['zh', 'haven', 1, 'trade'], ['en', 'guild', 2, 'beacon']]) {
  test(`the ${lang} ledger shows the selected branch at every tier in town and in the field`, async t => {
    const page = await offline(t, true)
    if (!page) return
    await page.setViewportSize({ width: 320, height: 710 })
    await page.evaluate(town, lang)
    await page.reload()
    await page.locator('[data-do="economy"]:visible').first().tap()
    const dialog = page.locator('dialog.economy[open]')
    const check = async () => assert.deepEqual(await dialog.evaluate(checkArt), [])
    const tap = key => dialog.locator(`[data-eco="${key}"]`).tap()
    const image = (type, level, branch = 0, state = 'current') =>
      `canvas[data-building="${type}"][data-level="${level}"][data-branch="${branch}"][data-state="${state}"]`
    const pixels = locator => locator.evaluate(c => c.toDataURL())
    const mill = dialog.locator('[data-plan="mill"]')

    await dialog.locator(image('capital', 1)).waitFor()
    assert.equal(await dialog.locator('[data-plan] > .eco-illustrated').count(), 8)
    assert.equal(await mill.locator('.eco-unbuilt').innerText(), lang === 'zh' ? '未建' : 'Unbuilt')
    const planned = await pixels(mill.locator(image('mill', 1, 0, 'unbuilt')))
    await tap('build:mill')
    assert.equal(await pixels(mill.locator(image('mill', 1))), planned)
    assert.equal(await dialog.locator('.eco-branch canvas[data-state=preview]').count(), 16)
    const forks = await mill.locator('.eco-branch canvas').evaluateAll(nodes => nodes.map(c => c.toDataURL()))
    assert.notEqual(forks[0], forks[1])
    await check()

    await tap('tab:capital')
    await dialog.locator('.eco-districts details').evaluateAll(nodes => nodes.forEach(d => { d.open = true }))
    assert.equal(await dialog.locator('.eco-districts canvas[data-state=preview]').count(), 9)
    await check()
    for (const level of [2, 3, 4]) {
      const preview = await pixels(dialog.locator(image('capital', level, path, 'preview')))
      await tap('capital:' + path)
      assert.equal(await pixels(dialog.locator('.eco-hall ' + image('capital', level, path))), preview)
    }
    await check()
    await tap('tab:city')
    const tiers = new Set([planned])
    for (const level of [2, 3, 4]) {
      const preview = await pixels(mill.locator(image('mill', level, branch, 'preview')))
      await mill.locator(`[data-eco^="upgrade:mill:"][data-eco$=":${branch}"]`).tap()
      assert.equal(await pixels(mill.locator(image('mill', level, branch))), preview)
      tiers.add(preview)
    }
    assert.equal(tiers.size, 4)
    await tap('tab:map')
    const site = dialog.locator('.eco-site').filter({ has: page.locator(image('mill', 4, branch)) })
    for (const level of [1, 2, 3]) {
      const preview = await pixels(site.locator(image('fort', level, 0, 'preview')))
      await site.locator('[data-eco^="fortify:building:"]').tap()
      assert.equal(await pixels(site.locator(image('fort', level))), preview)
      await check()
    }
    await tap('tab:project')
    assert.equal(await dialog.locator('.eco-stage canvas[data-state=preview]').count(), 6)
    for (const level of [1, 2, 3]) {
      const preview = await pixels(dialog.locator(image(project, level, 0, 'preview')))
      await tap('project:' + project)
      assert.equal(await pixels(dialog.locator('.eco-stage ' + image(project, level))), preview)
      await check()
    }
    assert.equal(await page.evaluate(() => MV.valid(MV.board.s)), true)
  })
}
