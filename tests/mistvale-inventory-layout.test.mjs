import test from 'node:test'
import assert from 'node:assert/strict'
import { offline } from './mistvale-browser.mjs'

// Chapter 5 has a chest with a guardian and enough room for two returning
// heroes. Chapter 12 has multiple gates of one type, so both ends need coordinates.
function prepare({ chapter, lang }) {
  const party = [['heisa', 'tidelance', 73], ['enno', 'priest', 24]].map(([id, type, origin]) => ({
    type, branch: 1, xp: 0, hero: { id, origin, level: 60, xp: 0, talents: {} },
  }))
  const bag = Object.fromEntries(Object.entries(MV.items)
    .filter(([, item]) => ['equip', 'use'].includes(item.kind)).map(([id]) => [id, 125]))
  const initial = MV.startClassic(chapter, 1, 2026, party, bag)
  const state = structuredClone(initial)
  const stock = MV.ecoStock(state)
  state.gold[0] = chapter === 4 ? 199999 : 999999999999
  for (const key of Object.keys(stock)) stock[key] = state.gold[0]
  const act = action => {
    if (!MV.act(state, action)) throw Error('Illegal setup: ' + JSON.stringify(action))
  }
  if (chapter === 4) {
    for (const type of ['armory', 'forge', 'hall', 'mill', 'quarry']) act({ kind: 'economy', op: 'build', type })
    act({ kind: 'economy', op: 'capital', type: 'citadel' })
    act({ kind: 'economy', op: 'upgrade', type: 'armory', branch: 1, index: MV.economy.plotIndex(state, 'armory') })
    act({ kind: 'equip', id: 1, item: 'oathblade' })
    act({ kind: 'move', id: 2, x: 9, y: 9 })
    act({ kind: 'move', id: 18, x: 8, y: 9 })
    act({ kind: 'equip', id: 18, item: 'drakeplate' })
    state.taken = MV.mapOf(state).loot.flatMap((p, i) => p.item === 'fragment' ? [i] : [])
  }
  if (!MV.valid(initial) || !MV.valid(state)) throw Error('Invalid equipment save')
  localStorage.setItem('mistvale:campaign:v1', JSON.stringify({ version: 1, atlas: 3, landRules: 2, initial, state }))
  localStorage.setItem('mistvale:prefs', JSON.stringify({ lang, fast: true }))
  return Object.keys(bag).length
}

function layout(dialog) {
  const errors = []
  const range = document.createRange()
  for (const el of [dialog, ...dialog.querySelectorAll('*')]) {
    if (!el.clientWidth || el instanceof SVGElement || el.closest('details:not([open])')) continue
    const label = el.dataset.do || el.dataset.eco || el.className || el.tagName
    if (el.scrollWidth > el.clientWidth + 1) errors.push([label, 'horizontal overflow'])
    if (el.tagName !== 'BUTTON') continue
    const box = el.getBoundingClientRect()
    range.selectNodeContents(el)
    if ([...range.getClientRects()].some(r => r.width && r.height &&
      (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1)))
      errors.push([label, 'content outside button'])
  }
  for (const entry of dialog.querySelectorAll('.entry')) {
    const detail = entry.querySelector('small').getBoundingClientRect()
    const action = entry.querySelector('button')
    if (detail.width < .8 * entry.clientWidth || (action && detail.top < action.getBoundingClientRect().bottom))
      errors.push([entry.innerText, 'crowded description'])
  }
  return errors
}

for (const width of [320, 375]) {
  test(`full pack, guardian choices, town and portal destinations fit a ${width}px phone`, async t => {
    const page = await offline(t, true)
    if (!page) return
    await page.setViewportSize({ width, height: 710 })
    const load = async (chapter, lang) => {
      const count = await page.evaluate(prepare, { chapter, lang })
      await page.reload()
      await page.waitForFunction(n => window.MV?.board?.s.chapter === n && MV.board.scale > 0, chapter)
      return count
    }
    const tap = selector => page.locator(selector).first().tap()
    const check = async name => {
      const dialog = page.locator('dialog[open].' + name)
      await dialog.waitFor()
      assert.deepEqual(await dialog.evaluate(layout), [], name)
    }
    const open = async (selector, name) => { await tap(selector); await check(name) }
    const pack = () => open('#expedition [data-do="bag"]', 'bag')
    const close = () => tap('dialog .heading [data-do="close"]')
    const tab = name => open(`[data-eco="tab:${name}"]`, 'economy')
    for (const lang of ['zh', 'en']) {
      const count = await load(4, lang)
      await pack()
      assert.equal(await page.locator('.bag .entry').count(), count + 1)
      assert.equal(await page.locator('.recipients button').count(), 10)
      await tap('[data-do="recipient:2"]')
      assert.ok(await page.locator('[data-do="equip:lionheart"]').isDisabled())
      await tap('[data-do="recipient:18"]')
      await tap('[data-do="equip:lionheart"]')
      await page.waitForFunction(() => MV.board.s.bag.drakeplate === 125)
      await pack()
      await page.locator('.equipped [data-do="unequip:lionheart"]').waitFor()
      await tap('[data-do="use:potion"]')
      await page.waitForFunction(() => MV.board.s.bag.potion === 124)
      await pack()
      await open('[data-do="collection"]', 'collection')
      await open('dialog [data-do="bag"]', 'bag')
      await open('dialog [data-do="chart"]', 'chart')
      assert.equal(await page.locator('.shard-list .found').count(), 3)
      await open('[data-do="wild:0"]', 'wild')
      assert.ok(await page.locator('.wild-footer .gold').isEnabled())
      await close()
      await pack()
      await tap('[data-do="recipient:2"]')
      await tap('dialog [data-do="chart"]')
      await tap('[data-do="wild:0"]')
      await page.locator('.wild-forecast').waitFor()
      await page.locator('.wild details').evaluateAll(rows => rows.forEach(r => { r.open = true }))
      await check('wild')
      await close()

      await open('[data-do="economy"]:visible', 'economy')
      await tap('[data-eco^="upgrade:armory:"]')
      await page.locator('[data-plan="armory"] .eco-meter[aria-label="3/5"]').waitFor()
      await tab('capital')
      await tap('[data-eco="capital:citadel"]')
      await page.waitForFunction(() => MV.capitalLevel(MV.board.s) === 3)
      await tab('map')
      await tap('[data-eco^="fortify:building:"]')
      await page.locator('.eco-fort.reinforced').first().waitFor()
      await check('economy')
      await tab('train')
      await open('[data-eco="recipient:19"]', 'economy')
      await tab('craft')
      await tap('[data-eco="craft:sunlance"]')
      await page.waitForFunction(() => MV.board.s.bag.sunlance === 126)
      await tab('trade')
      await open('[data-eco="amount:5"]', 'economy')

      await load(11, lang)
      await open('[data-do="economy"]:visible', 'economy')
      await close()
      await open('#expedition [data-do="chart"]', 'chart')
      assert.equal(await page.locator('.link [data-do^="gate:"]').count(), 10)
      await open('[data-do="wild:2"]', 'wild')
      await close()
    }
  })
}
