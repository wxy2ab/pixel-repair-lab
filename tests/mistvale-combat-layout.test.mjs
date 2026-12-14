import assert from 'node:assert/strict'
import test from 'node:test'
import { click, offline } from './mistvale-browser.mjs'

// A real mythic with all four perks, all ten study slots, a two-attack bond,
// a promotion available, and two targets within reach of Arc lightning.
function combatSave() {
  const initial = MV.newGame(0, 2026), state = structuredClone(initial)
  const unit = state.units.find(u => u.id === 2)
  const target = state.units.find(u => u.id === 6)
  const chain = state.units.find(u => u.id === 7)
  Object.assign(unit, {
    type: 'tempest', hero: { id: 'kolan', level: 60, origin: 88, xp: 0, talents: {}, bond: { type: 'stormrook', branch: 2 } },
    learned: ['sunmantle', 'starpath', 'ashbind', 'moonmist', 'battlecry', 'sidestep', 'shieldcrack', 'feint', 'swiftshot', 'cinderfall'],
  })
  state.hired = ['kolan']
  Object.assign(target, { type: 'ironwall', branch: 2, x: 5, y: 6 })
  Object.assign(chain, { type: 'dryad', branch: 2, x: 6, y: 6 })
  for (const u of [unit, target, chain]) Object.assign(u, { hp: MV.stats(u).hp, mp: MV.stats(u).mp })
  unit.xp = MV.stats(unit).xp
  if (!MV.valid(state) || MV.heroInfo(unit).perks.length !== 4 || MV.studySlots(unit) !== unit.learned.length)
    throw Error('Invalid combat fixture')
  localStorage.setItem('mistvale:campaign:v1', JSON.stringify({ version: 1, landRules: 2, atlas: initial.atlas, initial, state, log: [] }))
  return MV.abilities(unit).map(id => MV.skills[id].name)
}

function layoutIssues(dialog) {
  const problems = []
  const context = document.createElement('canvas').getContext('2d')
  if (dialog.scrollWidth > dialog.clientWidth + 1 || dialog.scrollLeft) problems.push('horizontal scroll')
  for (const el of dialog.querySelectorAll('button,summary,.fighter,.casting>div,.ac-perk,.troop-head,.impact-line>span,.plan-actor,.plan-opponent')) {
    if (!el.getClientRects().length) continue
    const name = el.dataset.do ?? (el.className || el.tagName)
    const box = el.getBoundingClientRect()
    if (box.left < 0 || box.right > innerWidth || el.scrollWidth > el.clientWidth + 1) problems.push([name, 'overflow'])
    const parts = [...el.querySelectorAll('.portrait, svg.ic')].map(icon => icon.getBoundingClientRect())
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    const range = document.createRange()
    for (let node; (node = walker.nextNode());) {
      if (!node.textContent.trim() || !node.parentElement.getClientRects().length) continue
      range.selectNodeContents(node)
      for (const r of range.getClientRects()) {
        if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 2 || r.bottom > box.bottom + 2)
          problems.push([name, node.textContent.trim(), 'clipped'])
        if (parts.some(p => Math.min(p.right, r.right) - Math.max(p.left, r.left) > 1 &&
            Math.min(p.bottom, r.bottom) - Math.max(p.top, r.top) > 1))
          problems.push([name, node.textContent.trim(), 'overlap'])
        parts.push(r)
      }
    }
  }
  // Native selects report no scroll overflow even when the arrow covers text.
  for (const el of dialog.querySelectorAll('select[data-plan]')) {
    const style = getComputedStyle(el)
    context.font = [style.fontWeight, style.fontSize, style.fontFamily].join(' ')
    const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 19
    for (const option of el.options)
      if (context.measureText(option.text).width > room + 1) problems.push([el.dataset.plan, option.text, 'truncated'])
  }
  for (const selector of ['.fighter .portrait', '.fighter small', '.fighter .roll', '.casting .portrait', '.casting small']) {
    const [left, right] = dialog.querySelectorAll(selector)
    if (left && Math.abs(left.getBoundingClientRect().top - right.getBoundingClientRect().top) > 1)
      problems.push([selector, 'misaligned'])
  }
  return problems
}

test('combat, planning, casting and recruitment fit narrow touch screens in both languages', async t => {
  const page = await offline(t, true)
  if (!page) return
  const skills = await page.evaluate(combatSave)
  await page.reload()
  await page.waitForFunction(() => window.MV?.board?.s?.hired?.includes('kolan'))
  const open = page.locator('dialog[open]')
  const touch = name => click(page, name)
  const tile = x => page.evaluate(x => MV.board.onTap({ x, y: 6, z: 0 }), x)
  const inspect = async name => {
    assert.equal(await open.getAttribute('class'), name)
    await open.evaluate(el => { for (const detail of el.querySelectorAll('details')) detail.open = true })
    assert.deepEqual(await open.evaluate(layoutIssues), [], name)
  }
  for (const lang of ['zh', 'en']) {
    if (lang === 'en') {
      await touch('menu')
      await touch('lang')
      await touch('close')
    }
    for (const [width, scale] of [[375, 100], [320, 100], [320, 125]]) {
      await page.setViewportSize({ width, height: 720 })
      await page.evaluate(n => { document.documentElement.style.webkitTextSizeAdjust = n + '%' }, scale)
      await tile(4)
      await touch('profile')
      await inspect('profile')
      assert.equal(await open.locator('.ac-perk').count(), 4)
      assert.equal(await open.locator('.ability-box').count(), skills.length)
      const names = await open.locator('.ability-box summary b').allInnerTexts()
      for (const skill of skills) assert.ok(names.some(label => label.includes(skill[lang])), skill[lang])
      await touch('castOn:art_kolan:6')
      await inspect('cast')
      assert.equal(await open.locator('.impact-roll').count(), 2)
      await touch('close')
      await tile(5)
      await inspect('combat')
      await touch('weapon:1')
      await inspect('combat')
      await touch('formation:6')
      await inspect('formation')
      await open.locator('[data-pin]').tap()
      await open.locator('[data-shift="1"]').tap()
      assert.equal(await open.locator('.plan-delta').count(), 1)
      await open.locator('[data-plan=target]').selectOption('0')
      await inspect('formation')
      await touch('close')
      await touch('promote')
      await inspect('upgrade')
      assert.equal(await open.locator('.recruit-pair').count(), 2)
      await touch('compare:1')
      await inspect('profile')
      await touch('close')
      await touch('recruit')
      await inspect('hire')
      await open.locator('[data-do^="prospect:"]').first().tap()
      await inspect('profile')
      await touch('close')
      await touch('clan:5')
      await touch('clan:3')
      await inspect('atlas')
      await touch('clan:6')
      await inspect('atlas')
      await open.locator('.lookup').first().tap()
      await inspect('profile')
      await touch('close')
    }
  }
})
