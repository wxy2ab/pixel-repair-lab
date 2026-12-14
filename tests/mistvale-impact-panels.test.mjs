import assert from 'node:assert/strict'
import test from 'node:test'
import { click, offline, saved } from './mistvale-browser.mjs'

test('the time control exposes phase advantage and base evasion on a narrow phone', async t => {
  const page = await offline(t, true)
  if (!page) return
  await page.setViewportSize({width:320,height:650})
  for (const lang of ['zh','en']) {
    await page.evaluate(lang => localStorage.setItem('mistvale:prefs',JSON.stringify({lang})),lang)
    await page.reload()
    await page.waitForFunction(() => window.MV?.board?.s && MV.board.scale > 0)
    const state = await saved(page)
    await click(page,'daylight')
    const panel = page.locator('dialog[open]')
    assert.equal(await panel.locator('.day-cycle .current').count(),1)
    assert.deepEqual(await panel.locator('.day-cycle span').allTextContents(),
      lang==='zh' ? ['平势','我方','平势','敌方'] : ['Even','Allies','Even','Foes'])
    assert.deepEqual(await panel.locator('.ground-rates b').allTextContents(),['15%','13%','20%','22%','24%','8%'])
    assert.match(await panel.innerText(),lang==='zh'?/择时伏击/:/Timed ambush/)
    assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth))
    assert.deepEqual(await saved(page),state)
  }
})

test('mobile planning and combat agree on the chance and damage for every attack and counter', async t => {
  const page = await offline(t, true)
  if (!page) return
  async function tile(x, y) {
    const point = await page.evaluate(([x, y]) => {
      const board = MV.board, rect = board.el.getBoundingClientRect(), center = MV.center(x, y)
      return [rect.left + board.x + center.x * board.scale, rect.top + board.y + center.y * board.scale]
    }, [x, y])
    await page.touchscreen.tap(...point)
  }
  const rates = () => page.locator('dialog .impact-roll').allTextContents()
  const initial = await saved(page)
  await tile(4, 6)
  await click(page, 'formation')
  const projected = await rates()
  assert.equal(projected.length, 2)
  await page.locator('[data-place]').tap()
  await page.waitForFunction(() => !MV.board.effect && MV.board.targets.includes(6))
  await tile(9, 6)
  assert.deepEqual(await rates(), projected)
  const odds = await page.evaluate(() => MV.preview(MV.board.s, 2, 6))
  for (const [i, a] of [odds.attacker, odds.defender].entries()) {
    const cells = await page.locator('.impact-roll').nth(i).locator('span').allTextContents()
    assert.equal(cells[1], a.crit ? a.crit + '% · ' + a.critDamage + ' 点' : '0%')
    assert.equal(cells[2], a.precision ? a.precision + '% · ' + a.precisionDamage + ' 点' : '0%')
  }
  await page.setViewportSize({width:320, height:665})
  await page.locator('dialog .impact-table summary').tap()
  assert.match(await page.locator('.impact-breakdown').innerText(), /百分点/)
  assert.ok(await page.locator('dialog').evaluate(el => el.scrollWidth <= el.clientWidth))
  assert.equal((await saved(page)).state.rng, initial.state.rng)
})

test('a chain spell, a buff and a guardian each show only the applicable impact rolls', async t => {
  const page = await offline(t)
  if (!page) return
  const preview = await page.evaluate(() => {
    const dialog = document.createElement('div')
    const ui = {
      s:MV.newGame(0, 2026), dialog, T:(_, en) => en, L:v => v.en,
      portrait:() => '', icon:() => '', token:() => '', btn:() => '',
      box:(_, title, html) => {dialog.innerHTML = html},
    }
    const rows = () => [...dialog.querySelectorAll('.impact-roll')].map(el => el.textContent.trim())
    const s = ui.s
    const primary = s.units.find(u => u.id === 6)
    Object.assign(primary, {x:4, y:5})
    Object.assign(s.units.find(u => u.id === 7), {x:5, y:5})
    s.hired = ['kolan']
    const hero = MV.spawn(s, {x:2, y:5, z:0, side:0, type:'tempest',
      hero:{id:'kolan', origin:100, level:1, xp:0, talents:{}}})
    MV.confirmSkill(ui, hero, 'art_kolan', primary)
    const chain = rows()
    const cover = dialog.querySelector('.impact-breakdown').textContent
    MV.confirmSkill(ui, s.units[0], 'rally', s.units[2])
    const buff = rows()
    ui.s = MV.createExpedition({seed:2026, mode:'war', guarding:'varied'})
    const guard = MV.wildUnits(ui.s)[0]
    ui.selected = ui.s.units[1]
    const adjacent = MV.neighbors(guard.x, guard.y, guard.z).find(p => MV.canStand(ui.s, p, ui.selected))
    Object.assign(ui.selected, adjacent)
    MV.showWild(ui, guard.wild)
    return {chain, cover, buff, encounter:rows()}
  })
  assert.equal(preview.chain.length, 2)
  assert.match(preview.chain[0], /^Primary/)
  assert.match(preview.chain[1], /^Chain/)
  assert.match(preview.cover, /Woodland cover/)
  assert.deepEqual(preview.buff, [])
  assert.match(preview.encounter[0], /^Attack/)
})
