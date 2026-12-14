import test from 'node:test'
import assert from 'node:assert/strict'
import { offline, saved } from './mistvale-browser.mjs'

function stage(lang) {
  const pack = { potion: 2, hourglass: 1, prism: 1, cloak: 1, boots: 4, cloudstep: 4, crown: 1, drakeplate: 1,
    lionheart: 1, oathblade: 1 }
  const initial = MV.startClassic(0, 1, 2026, [], pack)
  const state = structuredClone(initial)
  // Hold an item on a spent lord. All other troops are free to equip gear.
  if (!MV.act(state, { kind: 'equip', id: 1, item: 'oathblade' }) ||
      !MV.act(state, { kind: 'skill', id: 1, target: 2, skill: 'rally' }) ||
      !MV.gearLocked(state.units[0]) || !MV.valid(state)) throw Error('Invalid equipment fixture')
  localStorage.setItem('mistvale:campaign:v1', JSON.stringify({ version: 1, landRules: 2, atlas: 3, initial, state }))
  localStorage.setItem('mistvale:prefs', JSON.stringify({ lang, fast: true }))
  return pack
}

function overflow(dialog) {
  const issues = []
  if (dialog.scrollWidth > dialog.clientWidth + 1) issues.push('dialog')
  // Measure text and icons independently of the worn-item diamond below a portrait.
  const range = document.createRange()
  for (const button of dialog.querySelectorAll('button')) {
    const box = button.getBoundingClientRect()
    range.selectNodeContents(button)
    if ([...range.getClientRects()].some(r => r.width && r.height &&
      (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1)))
      issues.push(button.dataset.do)
  }
  return issues
}

for (const [lang, width] of [['zh', 375], ['en', 320]]) {
  test(`pack filters, suggestions and equipment changes on a ${width}px ${lang} phone`, async t => {
    const page = await offline(t, true)
    if (!page) return
    await page.setViewportSize({ width, height: 710 })
    const pack = await page.evaluate(stage, lang)
    await page.reload()
    const dialog = page.locator('dialog[open]')
    const action = key => dialog.locator(`[data-do="${key}"]`)
    const tap = key => action(key).tap()
    const check = async () => assert.deepEqual(await dialog.evaluate(overflow), [])
    const open = () => page.locator('#expedition [data-do=bag]').tap()
    const gear = async () => {
      await page.locator('dialog.bag[open]').waitFor()
      return (await saved(page)).state.units.filter(u => !u.side).map(u => u.gear)
    }
    await open()
    const before = await saved(page)
    assert.ok(await action('autoGear:unit').isDisabled())
    assert.equal(await action('gearMode').getAttribute('aria-checked'), 'false')
    const use = ['hourglass', 'potion'], normal = ['boots', 'cloak', 'cloudstep', 'crown', 'drakeplate', 'prism']
    for (const [tab, items] of [['use', use], ['hero', ['lionheart']], ['normal', normal],
      ['all', [...use, ...normal, 'lionheart']]]) {
      await tap('bagTab:' + tab)
      if (tab === 'hero') {
        await tap('recommend:lionheart')
        assert.equal(await dialog.locator('[data-do^="acceptGear:"]').count(), 0)
        await tap('backToBag')
      }
      assert.equal(await action('bagTab:' + tab).getAttribute('aria-pressed'), 'true')
      assert.ok(await action('unequip:oathblade').isDisabled())
      const visible = dialog.locator('[data-do^="equip:"]:visible, [data-do^="use:"]:visible')
      assert.deepEqual(await visible.evaluateAll(rows => rows.map(r => r.dataset.do.split(':')[1]).sort()), [...items].sort())
      await check()
    }
    await tap('recipient:2')
    assert.ok(await action('equip:lionheart').isDisabled())
    await tap('recommend:prism')
    const candidates = dialog.locator('[data-do^="acceptGear:"][data-do$=":prism"]:enabled')
    await candidates.first().waitFor()
    const ids = await candidates.evaluateAll(rows => rows.map(r => Number(r.dataset.do.split(':')[1])))
    assert.ok(new Set(ids).size >= 2 && ids.every(id => [2, 3, 4].includes(id)))
    const best = await page.evaluate(() => MV.gearCandidates(MV.board.s, 'prism')[0])
    assert.equal(ids[0], best.unit.id)
    assert.ok((await dialog.innerText()).includes(best.reason[lang]))
    await check()
    assert.deepEqual((await saved(page)).state, before.state)
    await candidates.first().tap()
    const first = await gear()
    assert.equal(first[ids[0] - 1], 'prism')
    assert.ok((await dialog.locator('.pack-receipt').innerText()).includes(best.reason[lang]))
    const next = [2, 3, 4].find(id => id !== ids[0])
    await tap('recipient:' + next)
    await tap('autoGear:unit')
    const single = await gear()
    assert.ok(single[next - 1])
    first[next - 1] = single[next - 1]
    assert.deepEqual(single, first)
    await tap('autoGear:all')
    const all = await gear()
    assert.equal(all[0], 'oathblade')
    assert.ok(all.slice(1).every(item => normal.includes(item)))
    assert.ok(single.every((item, i) => !item || all[i] === item), 'Default mode must only fill empty slots')
    assert.deepEqual(await page.evaluate(() => MV.carryItems(MV.board.s)), pack)
    await check()

    await page.reload()
    await open()
    assert.deepEqual(await gear(), all)
    // Downgrade the recommended unit by hand. The returned prism should
    // remain available to the opt-in upgrade mode after reloading.
    await tap('recipient:' + ids[0])
    await tap('equip:boots')
    await page.waitForFunction(id => MV.board.s.units.find(u => u.id === id).gear === 'boots', ids[0])
    const { state } = await saved(page)
    assert.equal(state.bag.prism, 1)
    assert.equal(state.units[ids[0] - 1].gear, 'boots')
    await page.reload()
    await open()
    await tap('gearMode')
    assert.equal(await action('gearMode').getAttribute('aria-checked'), 'true')
    await tap('autoGear:all')
    const upgraded = await gear()
    assert.equal(upgraded[0], 'oathblade')
    assert.ok(upgraded[ids[0] - 1] && upgraded[ids[0] - 1] !== 'boots')
    assert.deepEqual(await page.evaluate(() => MV.carryItems(MV.board.s)), pack)
  })
}
