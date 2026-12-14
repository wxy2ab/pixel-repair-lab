import test from 'node:test'
import assert from 'node:assert/strict'
import { offline } from './mistvale-browser.mjs'

function academySave(lang) {
  const learned = ['sunmantle', 'starpath', 'ashbind', 'moonmist', 'battlecry',
    'sidestep', 'shieldcrack', 'feint', 'swiftshot', 'cinderfall']
  const party = [['heisa', 'tidelance', 73], ['enno', 'priest', 24]].map(([id, type, origin]) => ({
    type, branch: 1, xp: 0, learned, hero: { id, origin, level: 60, xp: 0, talents: {} },
  }))
  const initial = MV.startClassic(2, 1, 2026, party)
  const state = structuredClone(initial)
  state.gold[0] += 99999
  const stock = MV.ecoStock(state)
  for (const k of Object.keys(stock)) stock[k] += 99999
  const play = action => {
    if (!MV.act(state, action)) throw Error(JSON.stringify(action))
  }
  play({ kind: 'economy', op: 'build', type: 'hall' })
  const veterans = state.units.filter(u => u.hero && u.type !== 'leader')
  for (const { id, hero } of veterans) {
    for (const talent of ['strength', 'strength', 'force', 'force', 'onslaught', 'footwork',
      'footwork', 'stride', 'farshot', hero.id + '0', hero.id + '1', 'insight'])
      play({ kind: 'talent', id, talent })
    for (const skill of ['skybolt', 'impact', 'eclipse']) play({ kind: 'learn', id, skill })
  }
  if (!MV.valid(initial) || !MV.valid(state)) throw Error('Invalid academy roster')
  localStorage.setItem('mistvale:campaign:v1', JSON.stringify({ version: 1, atlas: 3, landRules: 2, initial, state }))
  localStorage.setItem('mistvale:prefs', JSON.stringify({ lang }))
  return veterans.map(u => u.id)
}

function layoutIssues(dialog) {
  const issues = []
  const all = selector => [...dialog.querySelectorAll(selector)]
  // The unit picker scrolls horizontally on purpose. Its selected card must fit.
  const roster = dialog.querySelector('.ac-roster')
  if (roster) {
    const box = roster.getBoundingClientRect()
    const card = roster.querySelector('[aria-pressed=true]').getBoundingClientRect()
    if (card.left < box.left - 1 || card.right > box.right + 1) issues.push('selected card clipped')
  }
  for (const el of [dialog, ...all('*')]) {
    if (el !== roster && el.clientWidth && el.scrollWidth > el.clientWidth + 1)
      issues.push('overflow ' + el.className)
  }
  const ctx = document.createElement('canvas').getContext('2d')
  for (const el of all('button,summary,select,input')) {
    if (!el.getClientRects().length) continue
    if (el.offsetHeight < 44 || el.offsetWidth < 44) issues.push('small control ' + el.outerHTML.slice(0, 80))
    // Native controls can clip the value without reporting scrollWidth.
    if (el.options || el.placeholder) {
      const css = getComputedStyle(el)
      ctx.font = css.fontWeight + ' ' + css.fontSize + ' ' + css.fontFamily
      const width = el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) - (el.options ? 20 : 0)
      for (const label of el.options ? [...el.options].map(o => o.text) : [el.placeholder])
        if (ctx.measureText(label).width > width + 1) issues.push('clipped option ' + label)
    }
  }
  for (const block of all('.ac-choice,.ac-card,.ac-node,.ac-profile,.ac-finder,.ac-filters,.ac-tabs,.ac-caption,.ac-odds,.ac-section,.ac-upgrade,.ac-stock')) {
    const box = block.getBoundingClientRect()
    if (!box.height) continue
    const parts = []
    function check(r, label) {
      if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1)
        issues.push('outside ' + block.className + ' ' + label)
      for (const other of parts) {
        const dx = Math.min(other.r.right, r.right) - Math.max(other.r.left, r.left)
        const dy = Math.min(other.r.bottom, r.bottom) - Math.max(other.r.top, r.top)
        if (dx > 1 && dy > 1) issues.push(['overlap', other.label, label])
      }
      parts.push({ r, label })
    }
    const hidden = 'details:not([open]) > :not(summary)'
    for (const el of block.querySelectorAll('.portrait,svg:not(.portrait svg),canvas,select,input'))
      if (el.getClientRects().length && !el.closest(hidden)) check(el.getBoundingClientRect(), el.getAttribute('class') || el.tagName)
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
    const range = document.createRange()
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.data.trim() || n.parentElement.closest('option,' + hidden)) continue
      range.selectNodeContents(n)
      const lines = range.getClientRects()
      if (n.parentElement.matches('.ac-learned') && lines.length !== 1) issues.push('split skill ' + n.data)
      for (const line of lines) check(line, n.data)
    }
  }
  return issues
}

for (const [width, height] of [[320, 568], [375, 667]]) {
  test('academy tabs and all candidates fit both languages at ' + width + 'px', async t => {
    const page = await offline(t, true)
    if (!page) return
    await page.setViewportSize({ width, height })
    const dialog = page.locator('dialog.academy')
    const tap = key => dialog.locator('[data-academy="' + key + '"]').tap()
    for (const lang of ['zh', 'en']) {
      const ids = await page.evaluate(academySave, lang)
      assert.equal(ids.length, 2)
      await page.reload()
      await page.locator('[data-do="academy"]:visible').first().tap()
      const check = async label => assert.deepEqual(await dialog.evaluate(layoutIssues), [], lang + ' ' + label)
      await check('level up')
      for (const id of ids) {
        await tap('unit:' + id)
        assert.equal(await dialog.locator('.ac-profile .ac-grade[data-quality="4"]').count(), 1)
        assert.equal(await dialog.locator('.ac-profile .ac-perk').count(), 4)
        assert.match(await dialog.locator('.ac-profile').innerText(), /13\/13/)
        await check('talents ' + id)
      }
      await tap('tab:bond')
      await check('bond')
      await tap('bond:archer:0')
      await dialog.locator('.ac-owned [data-academy="bond:archer:0"]').waitFor()
      await tap('tab:study')
      assert.equal(await dialog.locator('.ac-learned').count(), 13)
      await check('study')
      await tap('filter:magic-attack')
      await check('filtered study')
      await tap('tab:hire')
      await dialog.locator('.ac-odds summary').tap()
      const cards = dialog.locator('.ac-offer')
      assert.equal(await cards.count(), 50)
      await cards.first().evaluate(el => el.scrollIntoView({ block: 'start' }))
      assert.ok(await dialog.evaluate(el => {
        const bar = el.querySelector('.ac-finder').getBoundingClientRect()
        const card = el.querySelector('.ac-offer').getBoundingClientRect()
        return card.top >= bar.bottom - 1 && card.top < el.getBoundingClientRect().bottom
      }), 'candidate hidden behind filters')
      await cards.first().locator('summary').tap()
      await dialog.locator('.ac-origin').evaluateAll(rows => rows.forEach(r => { r.open = true }))
      await check('all candidate traits, attacks and talents')
      await dialog.locator('[data-candidates="quality"]').selectOption('tier2')
      await check('quality')
      await tap('reset')
      assert.equal(await cards.count(), 50)
    }
  })
}
