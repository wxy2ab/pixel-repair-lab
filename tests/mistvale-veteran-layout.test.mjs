import test from 'node:test'
import assert from 'node:assert/strict'
import { offline } from './mistvale-browser.mjs'

test('victory cards keep mythic rank, level and skills inside the button on phones', async t => {
  const page = await offline(t, true)
  if (!page) return
  await page.evaluate(() => {
    // Origin 166 rolls Mythic Herro with three skills, returning to Redglass Canyon.
    const hero = { id: 'herro', level: 25, xp: 0, origin: 166, talents: {} }
    const initial = MV.startClassic(2, 1, 2026, [{ type: 'smith', hero, branch: 0, xp: 0 }])
    const state = structuredClone(initial)
    for (let i = 0; i < 600 && state.phase === 'playing'; i++) MV.act(state, MV.ai(state))
    if (state.phase !== 'won' || !MV.valid(state)) throw Error('Expected a chapter three victory')
    localStorage.setItem('mistvale:campaign:v1', JSON.stringify({ version: 1, atlas: 3, landRules: 2, initial, state }))
  })
  const cards = page.locator('dialog.result [data-do^="escort:"]')
  for (const [lang, width, name, tier, skill] of [
    ['zh', 375, '赫沃', '神话', '战地铆甲'],
    ['en', 320, 'Herro', 'Mythic', 'Field plating'],
  ]) {
    await page.setViewportSize({ width, height: 844 })
    await page.evaluate(lang => localStorage.setItem('mistvale:prefs', JSON.stringify({ lang })), lang)
    await page.reload()
    const smith = cards.filter({ hasText: name })
    await smith.waitFor()
    assert.ok(await cards.filter({ hasText: /XP/ }).count())
    for (const selected of [true, false]) {
      assert.equal(await smith.evaluate(el => el.classList.contains('chosen')), selected)
      const text = await smith.innerText()
      for (const label of [tier, skill, 'Lv.25']) assert.ok(text.includes(label), text)
      const overflow = await cards.evaluateAll(rows => rows.flatMap(row => {
        const box = row.getBoundingClientRect()
        const range = document.createRange()
        range.selectNodeContents(row)
        const outside = [...range.getClientRects()].some(r =>
          r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1)
        return outside || box.left < 0 || box.right > innerWidth ? [row.innerText] : []
      }))
      assert.deepEqual(overflow, [], lang + ' selected=' + selected)
      if (selected) await smith.tap()
    }
  }
})

// Exercise both veteran slots with real, fully studied heroes. Their different
// innate abilities also produce different line breaks beside the portraits.
function longRoster() {
  const learned = ['sunmantle', 'starpath', 'ashbind', 'moonmist', 'battlecry',
    'sidestep', 'shieldcrack', 'feint', 'swiftshot', 'cinderfall']
  const party = [['heisa', 'tidelance', 73], ['enno', 'priest', 24]].map(([id, type, origin]) => ({
    type, branch: 1, xp: 0, learned, hero: { id, origin, level: 60, xp: 0, talents: {} },
  }))
  const initial = MV.startClassic(2, 1, 2026, party)
  const state = structuredClone(initial)
  for (let i = 0; i < 600 && state.phase === 'playing'; i++) MV.act(state, MV.ai(state))
  if (!MV.valid(initial) || !MV.valid(state) || state.phase !== 'won') throw Error('Invalid veteran victory')
  localStorage.setItem('mistvale:campaign:v1', JSON.stringify({ version: 1, atlas: 3, landRules: 2, initial, state }))
  return Object.fromEntries(state.units.filter(u => u.hero && u.type !== 'leader')
    .map(u => ['escort:' + u.id, MV.abilities(u).map(id => MV.skills[id].name)]))
}

function rosterIssues(rows, { lang, chosen, skills }) {
  const problems = []
  // Compare the skill text with every stop in the selected card's gold gradient.
  function luminance(rgb) {
    const [r, g, b] = rgb.match(/\d+/g).map(n => Number(n) / 255)
      .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
    return .2126 * r + .7152 * g + .0722 * b
  }
  const dialog = document.querySelector('dialog.result')
  if (dialog.scrollWidth > dialog.clientWidth + 1 || dialog.scrollLeft)
    problems.push(['horizontal scroll', dialog.scrollWidth, dialog.clientWidth, dialog.scrollLeft])
  if (rows.length !== 2) problems.push(['expected two heroes', rows.length])
  rows.forEach((row, i) => {
    const name = row.querySelector('b').innerText
    const labels = skills[row.dataset.do].map(s => s[lang])
    const check = row.querySelector('.check')
    if (row.classList.contains('chosen') !== chosen[i] || !!check !== chosen[i] ||
        row.getAttribute('aria-pressed') !== String(chosen[i]))
      problems.push([name, 'selection mismatch'])
    for (const label of [lang === 'zh' ? '神话' : 'Mythic', 'Lv.60', ...labels]) {
      if (!row.innerText.includes(label)) problems.push([name, 'missing', label])
    }
    if (chosen[i]) {
      const colors = getComputedStyle(row).backgroundImage.match(/rgb\([^)]+\)/g)
      const foreground = luminance(getComputedStyle(row.querySelector('.card-talents')).color)
      if (!colors || colors.some(c => (luminance(c) + .05) / (foreground + .05) < 4.5))
        problems.push([name, 'low contrast on selected card'])
    }
    const box = row.getBoundingClientRect()
    const parts = []
    const add = (rect, label) => {
      if (!rect.width || !rect.height || rect.left < box.left - 1 || rect.right > box.right + 1 ||
          rect.left < 0 || rect.right > innerWidth || rect.top < box.top - 1 || rect.bottom > box.bottom + 1)
        problems.push([name, 'clipped', label])
      for (const other of parts) {
        const w = Math.min(rect.right, other.rect.right) - Math.max(rect.left, other.rect.left)
        const h = Math.min(rect.bottom, other.rect.bottom) - Math.max(rect.top, other.rect.top)
        if (w > 1 && h > 1) problems.push([name, 'overlap', label, other.label])
      }
      parts.push({ rect, label })
    }
    // Use the actual ink lines, excluding parent boxes that contain their own
    // descendants and the decorative coat of arms on top of the portrait.
    for (const icon of row.querySelectorAll('.portrait, svg:not(.portrait svg)'))
      add(icon.getBoundingClientRect(), icon.getAttribute('class'))
    const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT)
    const range = document.createRange()
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.data.trim()) continue
      range.selectNodeContents(n)
      const lines = range.getClientRects()
      if (!lines.length) problems.push([name, 'hidden', n.data])
      for (const rect of lines) add(rect, n.data)
      for (const skill of labels) {
        const start = n.data.indexOf(skill)
        if (start < 0) continue
        range.setStart(n, start)
        range.setEnd(n, start + skill.length)
        if (range.getClientRects().length !== 1) problems.push([name, 'split skill', skill])
      }
    }
  })
  return problems
}

for (const [width, height, mobile] of [[913, 750, false], [320, 700, true]]) {
  test(`two fully trained mythic veterans fit before and after toggling in both languages at ${width}×${height}`, async t => {
    const page = await offline(t, mobile)
    if (!page) return
    await page.setViewportSize({ width, height })
    const skills = await page.evaluate(longRoster)
    const heroes = page.locator('dialog.result [data-do^="escort:"]').filter({ hasText: 'Lv.60' })
    for (const lang of ['zh', 'en']) {
      await page.evaluate(lang => localStorage.setItem('mistvale:prefs', JSON.stringify({ lang })), lang)
      await page.reload()
      await heroes.first().waitFor()
      const chosen = [true, true]
      for (const index of [null, 0, 1, 0, 1]) {
        if (index !== null) {
          if (mobile) await heroes.nth(index).tap()
          else await heroes.nth(index).click()
          chosen[index] = !chosen[index]
        }
        const issues = await heroes.evaluateAll(rosterIssues, { lang, chosen, skills })
        assert.deepEqual(issues, [], lang + ' selected=' + chosen.join(','))
      }
    }
  })
}
