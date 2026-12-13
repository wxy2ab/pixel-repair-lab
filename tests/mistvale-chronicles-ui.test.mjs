import assert from 'node:assert/strict'
import test from 'node:test'
import { offline, click, saved } from './mistvale-browser.mjs'

const ids = ['grove', 'forge', 'sky', 'dusk']
const key = id => 'mistvale:' + id + ':v1'

test('four independent campaigns retain their difficulty, lord, and old saves', async t => {
  const page = await offline(t)
  if (!page) return
  const river = await saved(page)
  const saves = {}
  await click(page, 'tide')
  await click(page, 'newTide')
  await click(page, 'close')
  const sea = await saved(page, key('tide'))
  for (const [i, id] of ids.entries()) {
    await click(page, 'chronicles')
    assert.equal(await page.locator('.book-card').count(), 4)
    await click(page, 'chronicle:' + id)
    await page.locator('[data-book-difficulty="' + (i % 3) + '"]').click()
    await click(page, 'beginChronicle:' + id)
    assert.ok(await page.locator('dialog.story .book-rule').isVisible())
    await click(page, 'close')
    const raw = saves[id] = await saved(page, key(id))
    assert.equal(raw.state.campaign, id)
    assert.equal(await page.evaluate(s => MV.difficultyOf(s), raw.state), i % 3)
    assert.equal(raw.state.units.find(u => !u.side && u.type === 'leader').bookLord, id)
  }
  await page.reload()
  assert.equal(await page.evaluate(() => MV.board.s.campaign), 'dusk')
  for (const id of ids) {
    await click(page, 'chronicles')
    await click(page, 'chronicle:' + id)
    await click(page, 'resumeChronicle:' + id)
    assert.equal(await page.evaluate(() => MV.board.s.campaign), id)
    assert.deepEqual(await saved(page, key(id)), saves[id])
  }
  assert.deepEqual(await saved(page, key('tide')), sea)
  assert.deepEqual(await saved(page), river)
})

test('mobile atlas previews every English objective and launches a separate custom game', async t => {
  const page = await offline(t, true)
  if (!page) return
  const tap = selector => page.locator(selector).tap()
  await tap('[data-do=menu]')
  await click(page, 'lang')
  await click(page, 'chronicles')
  await click(page, 'chronicle:forge')
  await click(page, 'beginChronicle:forge')
  await click(page, 'close')
  const campaign = await saved(page, key('forge'))
  await tap('[data-do=menu]')
  await click(page, 'levels')
  const modal = page.locator('dialog.chapters')
  for (const id of ['dusk', 'sky', 'grove', 'forge']) {
    await tap('[data-do="levels:' + id + '"]')
    assert.equal(await modal.locator('[data-atlas-preview]').count(), 12)
    for (let i = 0; i < 12; i++) {
      await tap('[data-atlas-preview="' + i + '"]')
      const ok = await modal.evaluate((el, [id, i]) => {
        const ch = MV.mapOf({ campaign: id, chapter: i, difficulty: 1 })
        const text = el.querySelector('.atlas-preview').textContent
        return el.scrollWidth <= el.clientWidth + 1 && text.includes(ch.title.en) &&
          text.includes(ch.goal.en) && text.includes(MV.books[id].rule.en) &&
          ch.landmarks.every(p => text.includes(p.name.en))
      }, [id, i])
      assert.ok(ok, id + ' chapter ' + (i + 1))
    }
  }
  await tap('[data-atlas-difficulty="0"]')
  await tap('[data-atlas-wards]')
  await tap('[data-ward-back]')
  assert.equal(await modal.locator('[data-atlas-preview="11"]').getAttribute('aria-pressed'), 'true')
  await tap('[data-atlas-wards]')
  await tap('[data-ward-clear]')
  await tap('[data-ward-launch]')
  await click(page, 'close')
  await page.reload()
  assert.ok(await page.evaluate(() => MV.valid(MV.board.s) && MV.board.s.campaign === 'forge' && MV.board.s.chapter === 11))
  const trial = await saved(page, key('forge:skirmish'))
  assert.equal(trial.trial, true)
  assert.equal(trial.state.difficulty, 0)
  assert.deepEqual(trial.state.wards, [])
  assert.deepEqual(await saved(page, key('forge')), campaign)
})

test('a played victory advances to the right chapter with the selected party and inventory', async t => {
  const page = await offline(t)
  if (!page) return
  for (const id of ids) {
    const phase = await page.evaluate(([id, key]) => {
      const initial = MV.startBook(id, 0, 1, 2026)
      const state = structuredClone(initial)
      for (let j = 0; j < 400 && state.phase === 'playing'; j++) {
        const a = MV.ai(state, state.side ? undefined : { style: 'balanced', heroMode: 'full', focus: 0 })
        if (!MV.act(state, a)) throw Error('Illegal action ' + JSON.stringify(a))
      }
      localStorage.setItem(key, JSON.stringify({ version: 1, atlas: 3, landRules: 2, initial, state, log: [] }))
      localStorage.setItem('mistvale:mode', id)
      return state.phase
    }, [id, key(id)])
    assert.equal(phase, 'won', id)
    await page.reload()
    const expected = await page.evaluate(() => {
      const ids = Array.from(document.querySelectorAll('dialog.result .chosen[data-do^="escort:"]'), el => Number(el.dataset.do.split(':')[1]))
      if (ids.length !== 2) throw Error('Expected two veterans')
      const s = MV.board.s
      return MV.startBook(s.campaign, 1, MV.difficultyOf(s), 2026, MV.veterans(s, ids), MV.carryItems(s))
    })
    await click(page, 'advance')
    const next = (await saved(page, key(id))).state
    assert.equal(next.chapter, 1)
    assert.equal(next.campaign, id)
    assert.deepEqual(next.units.filter(u => !u.side), expected.units.filter(u => !u.side))
    assert.deepEqual(next.bag, expected.bag)
  }
})
