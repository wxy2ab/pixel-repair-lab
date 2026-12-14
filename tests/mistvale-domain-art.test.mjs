import test from 'node:test'
import assert from 'node:assert/strict'
import { offline } from './mistvale-browser.mjs'

function saveExpedition({ lang, mist }) {
  const initial = MV.createExpedition({ seed: 74, mode: 'city', sides: 2, race: 0,
    frontier: 'sanctums', ...(mist ? { fog: 'all' } : {}) })
  const state = structuredClone(initial)
  if (!mist) {
    state.gold[0] = 100
    for (const key of Object.keys(MV.ecoStock(state))) MV.ecoStock(state)[key] = 50
    if (!MV.act(state, MV.domainAI(state)) || state.domains[0]?.level !== 1)
      throw Error('Expected the first scout to capture the tree')
  }
  if (!MV.valid(state)) throw Error('Invalid expedition')
  localStorage.setItem('mistvale:expedition:v1', JSON.stringify({ version: 1, atlas: 3, landRules: 2, initial, state }))
  localStorage.setItem('mistvale:mode', 'expedition')
  localStorage.setItem('mistvale:prefs', JSON.stringify({ lang }))
}

function imageIssues(panel) {
  const issues = []
  const dialog = panel.closest('dialog')
  if (dialog.scrollWidth > dialog.clientWidth + 1) issues.push('horizontal scroll')
  for (const canvas of panel.querySelectorAll('canvas.domain-art')) {
    const { kind, level, branch } = canvas.dataset
    const name = [kind, level, branch].join('/')
    const art = MV.buildingArt(kind, Number(level), Number(branch))
    if (canvas.toDataURL() !== art.toDataURL()) issues.push('wrong art ' + name)
    const row = canvas.parentElement
    const box = row.getBoundingClientRect()
    const pic = canvas.getBoundingClientRect()
    if (pic.width < 40 || pic.height < 40 || pic.left < box.left || pic.top < box.top ||
        pic.right > box.right || pic.bottom > box.bottom) issues.push('clipped ' + name)
    const range = document.createRange()
    const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.data.trim()) continue
      range.selectNodeContents(n)
      for (const r of range.getClientRects()) {
        if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1)
          issues.push('clipped ' + n.data)
        if (r.left < pic.right && r.right > pic.left && r.top < pic.bottom && r.bottom > pic.top)
          issues.push('overlap ' + n.data)
      }
    }
  }
  return issues
}

test('landmark images follow both evolution paths and never expose hidden locations', async t => {
  const page = await offline(t, true)
  if (!page) return
  const panel = page.locator('.domain-list')
  const tree = panel.locator('[data-domain=harvest]')
  const tap = key => page.locator('[data-do="' + key + '"]:visible').first().tap()
  const open = async (lang, mist = false) => {
    await page.evaluate(saveExpedition, { lang, mist })
    await page.reload()
    await page.waitForFunction(() => window.MV?.board?.s?.config?.seed === 74)
    await tap('world')
  }
  for (const [lang, width, branch] of [['zh', 320, 1], ['en', 375, 2]]) {
    await page.setViewportSize({ width, height: 667 })
    await open(lang)
    await tree.locator('summary').tap()
    await panel.locator('details').evaluateAll(rows => rows.forEach(row => { row.open = true }))
    assert.equal(await panel.locator('canvas.domain-art').count(), 17)
    assert.deepEqual(await panel.evaluate(imageIssues), [])
    const marker = () => page.evaluate(() => {
      const { level, branch } = MV.domainMarkers(MV.board.s)[0]
      return [level, branch]
    })
    assert.deepEqual(await marker(), [1, 0])
    for (const level of [2, 3]) {
      const next = 'domain:0:' + branch + ':' + level
      const preview = await tree.locator('[data-do="' + next + '"] canvas').evaluate(el => el.toDataURL())
      await tap(next)
      await page.waitForFunction(level => MV.board.s.domains[0].level === level, level)
      await tap('world')
      assert.deepEqual(await marker(), [level, branch])
      assert.ok(await tree.locator('.domain-locate canvas').evaluate((el, url) => el.toDataURL() === url, preview))
      assert.equal(await tree.locator('.domain-upgrade').count(), 3 - level)
    }
    await tap('domain:locate:0')
  }
  await open('zh', true)
  assert.equal(await panel.locator('article').count(), 1)
  assert.equal(await tree.locator('.domain-locate [data-level="0"][data-branch="0"]').count(), 1)
  assert.equal(await panel.locator('[data-kind="bastion"],[data-kind="spring"]').count(), 0)
})
