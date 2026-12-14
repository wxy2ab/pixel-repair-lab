import assert from 'node:assert/strict'
import test from 'node:test'
import { offline, saved } from './mistvale-browser.mjs'

function checkPanel(dialog) {
  const nodes = [dialog, ...dialog.querySelectorAll('.pact-panel,.pact-panel *,.wild-pact,.wild-pact *')]
  return nodes.filter(e => e.clientWidth && (e.scrollWidth > e.clientWidth + 1 ||
    (e.tagName === 'BUTTON' && e.scrollHeight > e.clientHeight + 1))).map(e => e.className)
}

for (const [lang, campaign, type] of [['zh', 'river', 'capwarden'], ['en', 'tide', 'sporeling']]) {
  test(`the ${lang} pact follows the guard from the chapter preview to the field and negotiation`, async t => {
    const page = await offline(t, true)
    if (!page) return
    await page.setViewportSize({ width: 320, height: 710 })
    await page.evaluate(lang => localStorage.setItem('mistvale:prefs', JSON.stringify({ lang, fast: true })), lang)
    await page.reload()
    const main = await saved(page)
    const dialog = page.locator('dialog[open]')
    const panel = dialog.locator(`[data-pact="${type}"]`)
    const tap = selector => dialog.locator(selector).first().tap()
    const close = () => tap('[data-do="close"]')
    const check = async () => {
      assert.deepEqual(await dialog.evaluate(checkPanel), [])
      assert.doesNotMatch(await panel.innerText(), /undefined|NaN/)
    }
    await page.locator('[data-do="menu"]:visible').first().tap()
    await tap('[data-do="levels"]')
    await tap(`[data-do="levels:${campaign}"]`)
    await tap('[data-atlas-preview="1"]')
    await check()
    const heading = await panel.locator('strong').innerText()
    assert.ok(heading)
    assert.equal(await panel.locator('.pact-status').count(), 0)
    await tap('[data-survey="army"]:visible')
    await tap('[data-atlas-pact]')
    assert.ok(await dialog.locator('.atlas-layer[data-view=goals] .pact-post').isVisible())
    await tap('[data-survey="stock"]:visible')
    assert.ok(await dialog.locator('.pact-post').isHidden())
    assert.deepEqual(await saved(page), main)
    await tap('[data-atlas-play]')
    await page.locator('dialog.story').waitFor()
    const info = await page.evaluate(() => MV.pactInfo(MV.board.s))
    assert.equal(heading, info.title[lang])
    const live = async () => {
      await check()
      const body = await panel.innerText()
      for (const field of ['title', 'task', 'reward', 'status']) assert.ok(body.includes(info[field][lang]), field)
    }
    const located = () => page.evaluate(() => {
      const p = MV.pactInfo(MV.board.s).unit, hover = MV.board.hover
      return hover?.x === p.x && hover.y === p.y && MV.board.z === p.z
    })
    await live()
    await tap('[data-do="findPact"]')
    assert.ok(await located())
    await page.locator('#objective').tap()
    await live()
    await tap('.pact-terms')
    await page.locator('dialog.wild').waitFor()
    await live()
    assert.ok(await dialog.locator('.wild-terms').isVisible())
    await close()
    await page.locator('[data-do="chart"]:visible').first().tap()
    const compact = dialog.locator('.wild-pact')
    assert.equal(await compact.count(), 1)
    assert.ok((await compact.innerText()).includes(info.status[lang]))
    await compact.tap()
    await tap('[data-do="findPact"]')
    assert.ok(await located())

    if (campaign === 'river') {
      // Walk the archer onto the hill adjoining the village, without
      // recruiting the warden. The order itself must produce a field log.
      const tile = (x, y) => page.evaluate(([x, y]) => MV.board.onTap({ x, y, z: 0 }), [x, y])
      await tile(8, 5)
      await tile(8, 3)
      await page.waitForFunction(() => MV.board.s.pact.progress && !MV.board.effect && document.querySelector('[data-do=autoplay]:enabled'))
      await page.locator('#objective').tap()
      const status = await page.evaluate(() => MV.pactInfo(MV.board.s).status.zh)
      assert.notEqual(status, info.status.zh)
      assert.ok((await panel.locator('.pact-status').innerText()).includes(status))
      assert.match(await dialog.locator('.journal').allInnerTexts().then(lines => lines.join(' ')), /菌丝/)
      await tap('.pact-terms')
      assert.match(await dialog.locator('.pact-cost').innerText(), /支线协助/)
      await check()
      await close()
      await page.reload()
      await page.locator('#mission').tap()
      assert.ok((await panel.locator('.pact-status').innerText()).includes(status))
      await close()
    }
    await page.locator('[data-do="menu"]:visible').first().tap()
    await tap('[data-do="levels"]')
    await tap('[data-atlas-wards]')
    await tap('[data-ward-clear]')
    await tap('[data-ward-launch]')
    await tap('[data-do="confirm"]')
    await page.locator('dialog.story').waitFor()
    assert.equal(await dialog.locator('.pact-panel').count(), 0)
    assert.deepEqual(await saved(page), main)
  })
}

test('an allied guardian is located at its new position after leaving its original village', async t => {
  const page = await offline(t)
  if (!page) return
  await page.evaluate(() => {
    const initial = MV.startClassic(1, 1, 2026)
    const state = structuredClone(initial)
    MV.ecoStock(state).wood = 10
    const play = action => {
      if (!MV.act(state, action)) throw Error(JSON.stringify(action))
    }
    play({ kind: 'move', id: 6, x: 8, y: 3, z: 0 })
    play({ kind: 'encounter', id: 6, den: state.pact.den })
    play({ kind: 'end' })
    play({ kind: 'end' })
    play({ kind: 'move', id: state.pact.ally, x: 7, y: 1, z: 0 })
    if (!MV.valid(state)) throw Error('Invalid recruited guard')
    localStorage.setItem('mistvale:mode', 'trial')
    localStorage.setItem('mistvale:skirmish:v1', JSON.stringify({
      version: 1, landRules: 2, atlas: initial.atlas, initial, state, trial: true, log: [],
    }))
  })
  await page.reload()
  await page.locator('#objective').click()
  const panel = page.locator('.pact-panel[data-phase=bound]')
  assert.equal(await panel.locator('.pact-terms').count(), 0)
  await panel.locator('[data-do=findPact]').click()
  assert.ok(await page.evaluate(() => MV.board.hover.x === 7 && MV.board.hover.y === 1 &&
    MV.board.s.pact.ally === Number(document.querySelector('#details').dataset.unit)))
})

test('the ridge skink reveals its temporary road target only while the decoy is in place', async t => {
  const page = await offline(t)
  if (!page) return
  await page.evaluate(() => {
    const initial = MV.startClassic(2, 1, 2026)
    const state = structuredClone(initial)
    // Start one step before the miner reaches the hill beside the skink.
    for (const action of [{ kind: 'move', id: 4, x: 8, y: 10, z: 0 }, { kind: 'end' }, { kind: 'end' }]) {
      if (!MV.act(state, action)) throw Error(JSON.stringify(action))
    }
    if (!MV.valid(state)) throw Error('Invalid ridge deployment')
    localStorage.setItem('mistvale:mode', 'trial')
    localStorage.setItem('mistvale:skirmish:v1', JSON.stringify({
      version: 1, landRules: 2, atlas: initial.atlas, initial, state, trial: true, log: [],
    }))
  })
  await page.reload()
  const inspect = async expected => {
    await page.locator('#objective').click()
    assert.match(await page.locator('.pact-panel .pact-status').innerText(), expected)
    await page.locator('.pact-panel[data-pact=emberlizard] .pact-terms').click()
    return page.locator('dialog.wild .wild-profile')
  }
  const idle = await inspect(/守候/)
  assert.equal(await idle.locator('.wild-order').count(), 0)
  await page.locator('dialog.wild [data-do=close]').first().click()
  await page.evaluate(() => MV.board.onTap({ x: 8, y: 10, z: 0 }))
  await page.evaluate(() => MV.board.onTap({ x: 10, y: 10, z: 0 }))
  await page.waitForFunction(() => MV.wildInfo(MV.board.s, MV.board.s.pact.den).ordered && !MV.board.effect)
  const profile = await inspect(/执行中/)
  assert.match(await profile.locator('.wild-order.active').innerText(), /#10\s+高地诱敌 · 本回合/)
})

test('the six campaign atlases match their default posts and conceal uncharted pact guards', async t => {
  const page = await offline(t, true)
  if (!page) return
  await page.setViewportSize({ width: 375, height: 760 })
  await page.locator('[data-do=menu]:visible').first().tap()
  await page.locator('[data-do=levels]').tap()
  const result = await page.evaluate(() => {
    const errors = [], count = {}
    const pick = selector => document.querySelector('dialog.chapters ' + selector).click()
    for (const key of ['river', ...Object.keys(MV.books), 'tide']) {
      const campaign = key === 'river' ? undefined : key
      pick(`[data-do="levels:${key}"]`)
      count[key] = 0
      for (let chapter = 0; chapter < 12; chapter++) {
        pick(`[data-atlas-preview="${chapter}"]`)
        const root = document.querySelector('dialog.chapters .atlas-preview')
        const setup = { campaign, chapter, atlas: 3, difficulty: 1 }
        const plan = MV.pactPlan(setup), post = MV.pactPost(setup)
        const entry = document.querySelector(`[data-atlas-preview="${chapter}"]`)
        const label = entry.querySelector('.atlas-pact-label')
        if (!!plan !== !!label || plan && !label.textContent.includes(MV.neutralClan(plan).name.zh))
          errors.push([key, chapter + 1, 'chapter list'])
        const card = root.querySelector('[data-pact]')
        if (plan) count[key]++
        if (card?.dataset.pact !== plan?.type || card &&
            (!card.innerText.includes(plan.title.zh) || /NaN|undefined/.test(card.innerText) || card.scrollWidth > card.clientWidth + 1))
          errors.push([key, chapter + 1, 'card'])
        const known = !!post && MV.explored(MV.fogPreview(MV.mapOf(setup)), post)
        if (!!root.querySelector('[data-atlas-pact]') !== known || !!root.querySelector('.pact-post') !== known)
          errors.push([key, chapter + 1, 'map'])
        if (known) {
          card.querySelector('[data-atlas-pact]').click()
          if (!root.querySelector('.pact-post')?.offsetWidth) errors.push([key, chapter + 1, 'layer'])
        }
      }
    }
    return { errors, count }
  })
  assert.equal(Object.keys(result.count).length, 6)
  assert.ok(Object.values(result.count).every(n => n > 0))
  assert.deepEqual(result.errors, [])
  const modal = page.locator('dialog[open]')
  await modal.locator('[data-atlas-preview="3"]').tap()
  assert.equal(await modal.locator('[data-atlas-pact],.pact-post').count(), 0)
  await modal.locator('[data-atlas-play]').tap()
  await page.locator('dialog.story').waitFor()
  const info = await page.evaluate(() => MV.pactInfo(MV.board.s))
  assert.equal(info.visible, false)
  const check = async () => {
    const card = modal.locator('.pact-panel')
    assert.ok((await card.innerText()).includes(info.title.zh))
    assert.equal(await card.locator('button').count(), 0)
    assert.doesNotMatch(await card.innerHTML(), /\d+\s*[,，]\s*\d+|findPact|wild:\d+/)
  }
  await check()
  await modal.locator('[data-do="close"]').first().tap()
  await page.locator('#objective').tap()
  await check()
  await modal.locator('[data-do="close"]').first().tap()
  await page.locator('[data-do=chart]:visible').first().tap()
  assert.equal(await modal.locator('.wild-pact').count(), 0)
})
