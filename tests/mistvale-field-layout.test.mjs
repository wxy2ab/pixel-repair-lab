import test from 'node:test'
import assert from 'node:assert/strict'
import { offline, click } from './mistvale-browser.mjs'

function fieldSave(lang) {
  const learned = ['sunmantle', 'starpath', 'ashbind', 'moonmist', 'battlecry', 'sidestep',
    'shieldcrack', 'feint', 'swiftshot', 'cinderfall']
  const party = [['heisa', 'tidelance', 73], ['enno', 'priest', 24]].map(([id, type, origin]) => ({
    hero: { id, level: 60, xp: 0, origin, talents: {} }, type, branch: 0, xp: 0, learned,
  }))
  const initial = MV.startClassic(2, 1, 2026, party)
  const state = structuredClone(initial)
  const stock = MV.ecoStock(state)
  state.gold[0] = 999999
  for (const k of Object.keys(stock)) stock[k] = 999999
  const [caster, hero] = state.units.filter(u => u.hero && u.type !== 'leader')
  hero.gear = 'moonaegis'
  hero.hp = MV.stats(hero).hp
  hero.xp = MV.stats(hero).xp
  hero.effects = ['sunmantle', 'starpath', 'battlecry', 'sidestep'].map(skill =>
    ({ skill, source: caster.id, until: 1 + MV.skills[skill].duration }))
  if (!MV.act(state, { kind: 'talent', id: hero.id, talent: 'insight' })) throw Error('Talent setup')
  for (const skill of ['skybolt', 'impact', 'eclipse'])
    if (!MV.act(state, { kind: 'learn', id: hero.id, skill })) throw Error(skill)
  if (!MV.valid(initial) || !MV.valid(state)) throw Error('Invalid field save')
  localStorage.setItem('mistvale:campaign:v1', JSON.stringify({ version: 1, atlas: 3, landRules: 2, initial, state }))
  localStorage.setItem('mistvale:prefs', JSON.stringify({ lang }))
  return hero.id
}

function inspectField() {
  const issues = []
  const all = selector => [...document.querySelectorAll(selector)]
  const box = e => e.getBoundingClientRect()
  const rail = document.querySelector('.ability-rail')
  for (const el of all('header,#resources,.resource,#actions,#actions .btn,#details,#details .values,#details .stat,#details .skills,#details .effects,#details button,#mission strong,#objective')) {
    if (el.scrollWidth > el.clientWidth + 1 ||
        (el.matches('button:not([data-do=focus]),#mission strong') && el.scrollHeight > el.clientHeight + 3))
      issues.push(el.dataset.do || el.id || el.className)
  }
  for (const group of ['#brand, .resource, #tools', '#actions .btn', '.unit-actions .btn', '.effects span', '.hero-link em']) {
    const items = all(group).map(box)
    for (const a of items) {
      if (a.left < -1 || a.right > innerWidth + 1) issues.push(group + ' out of view')
      if (items.some(b => b !== a && b.left < a.right - 1 && b.right > a.left + 1 &&
        b.top < a.bottom - 1 && b.bottom > a.top + 1)) issues.push(group + ' overlap')
    }
  }
  const bounds = box(rail)
  const partial = [...rail.children].map(box).filter(b => b.right > bounds.left + 1 && b.left < bounds.right - 1 &&
    (b.left < bounds.left - 1 || b.right > bounds.right + 1))
  if (partial.length) issues.push('partially visible skill')
  if (box(document.querySelector('#actions')).bottom > innerHeight + 1) issues.push('footer')
  return issues
}

for (const lang of ['zh', 'en']) test('field controls and complete skill pages after rotation · ' + lang, async t => {
  const page = await offline(t, true)
  if (!page) return
  const id = await page.evaluate(fieldSave, lang)
  await page.reload()
  await page.waitForFunction(id => window.MV?.board?.s?.units.some(u => u.id === id), id)
  await page.locator('[data-do="unit:' + id + '"]').evaluate(el => el.click())
  const rail = page.locator('.ability-rail')
  const details = page.locator('#details')
  const next = page.locator('[data-do="skills:next"]')
  const prev = page.locator('[data-do="skills:prev"]')
  const keys = await rail.locator('button').evaluateAll(buttons => buttons.map(btn => btn.dataset.do))
  assert.ok(keys.length >= 15)
  assert.equal(await details.locator('.effects span').count(), 4)
  for (const [width, height, scale = 100] of [[375, 812], [568, 320], [768, 1024], [913, 750], [375, 812, 125], [320, 568, 125], [320, 568]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(scale => { document.documentElement.style.webkitTextSizeAdjust = scale + '%' }, scale)
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
    assert.deepEqual(await page.evaluate(inspectField), [], width + 'px at ' + scale + '%')
    await prev.tap()
    assert.ok(await rail.evaluate(el => Math.abs(el.scrollWidth - el.scrollLeft - el.clientWidth) <= 1))
    await next.tap()
    assert.equal(await rail.evaluate(el => el.scrollLeft), 0)
  }
  const visible = new Set()
  for (let i = 0; i < keys.length; i++) {
    const group = await rail.evaluate(el => {
      const frame = el.getBoundingClientRect()
      return [...el.children].filter(b => {
        const r = b.getBoundingClientRect()
        return r.left >= frame.left - 1 && r.right <= frame.right + 1
      }).map(b => b.dataset.do)
    })
    assert.ok(group.length)
    group.forEach(k => visible.add(k))
    if (visible.has(keys.at(-1))) break
    await next.tap()
  }
  assert.deepEqual([...visible], keys)
  await rail.locator('button').last().tap()
  assert.ok(await page.locator('dialog.profile[open],.ability-rail button[aria-pressed=true]').count())
  await click(page, await page.locator('dialog[open]').count() ? 'close' : 'cancel')
  for (const [selector, dialog] of [['.worn', 'bag'], ['.promote', 'upgrade']]) {
    await details.locator(selector).tap()
    assert.equal(await page.locator('dialog[open].' + dialog).count(), 1)
    await click(page, 'close')
  }
  await click(page, 'next')
  assert.equal(await details.evaluate(el => el.scrollTop), 0)
})

test('narrow campaign and generator choices keep complete labels', async t => {
  const page = await offline(t, true)
  if (!page) return
  await page.setViewportSize({ width: 320, height: 568 })
  await page.evaluate(fieldSave, 'en')
  await page.reload()
  await page.evaluate(() => { document.documentElement.style.webkitTextSizeAdjust = '125%' })
  for (const [action, selector] of [['chronicles', '.book-more .btn,.book-copy .btn,.book-painting'],
    ['random', '.kinds button'], ['author', '.format .btn,#chapter-count']]) {
    await click(page, 'menu')
    await click(page, action)
    const modal = page.locator('dialog[open]')
    assert.ok(await modal.locator(selector).count() >= 3)
    assert.ok(await modal.evaluate((el, selector) => [el, ...el.querySelectorAll(selector)]
      .every(e => e.scrollWidth <= e.clientWidth + 1), selector))
    const clipped = await modal.locator('select:visible').evaluateAll(selects => {
      const ctx = document.createElement('canvas').getContext('2d')
      return selects.flatMap(el => {
        const css = getComputedStyle(el)
        ctx.font = css.font
        const width = el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) - 18
        return [...el.options].map(o => o.text).filter(text => ctx.measureText(text).width > width)
      })
    })
    assert.deepEqual(clipped, [])
    await click(page, 'close')
  }
})
