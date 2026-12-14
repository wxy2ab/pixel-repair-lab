import assert from 'node:assert/strict'
import test from 'node:test'
import { offline, click, saved } from './mistvale-browser.mjs'

const tideKey = 'mistvale:tide:v1'
const trialKey = 'mistvale:tide:skirmish:v1'

test('Tidekin start, resume, difficulty and restart preserve the river army', async t => {
  const page = await offline(t)
  if (!page) return
  const river = await saved(page)
  await click(page, 'tide')
  assert.match(await page.locator('.tide-vista').innerText(), /潮汐海族/)
  await page.locator('[data-tide-difficulty="2"]').click()
  await click(page, 'newTide')
  assert.match(await page.locator('.story .tide-guide').innerText(), /20%/)
  assert.equal(await page.evaluate(() => MV.valid(MV.board.s) && MV.board.selected.tideLord && MV.clanOf(MV.board.selected)), 4)
  assert.equal((await saved(page, tideKey)).state.difficulty, 2)
  await click(page, 'difficulty')
  await click(page, 'changeDifficulty:0')
  await click(page, 'confirm')
  const first = await saved(page, tideKey)
  assert.equal(first.state.campaign, 'tide')
  assert.equal(first.state.difficulty, 0)
  assert.equal(first.state.atlas, 3)
  await click(page, 'close')
  await click(page, 'menu')
  await click(page, 'fast')
  await click(page, 'close')
  await click(page, 'end')
  await page.waitForFunction(() => !MV.board.s.side && MV.board.s.round === 2 && !document.querySelector('[data-do=end]')?.disabled)
  await page.reload()
  assert.equal(await page.locator('.tide-phase.high').innerText(), '涨潮')
  const second = await saved(page, tideKey)
  assert.equal(second.state.round, 2)
  await click(page, 'menu')
  await click(page, 'campaign')
  assert.deepEqual(await saved(page), river)
  await click(page, 'menu')
  await click(page, 'tide')
  await click(page, 'resumeTide')
  assert.deepEqual(await saved(page, tideKey), second)
  await click(page, 'menu')
  await click(page, 'retry')
  await click(page, 'confirm')
  assert.deepEqual((await saved(page, tideKey)).state, first.initial)
  await click(page, 'menu')
  await click(page, 'reset')
  await click(page, 'newDifficulty:1')
  await click(page, 'confirm')
  assert.equal(await page.evaluate(() => MV.board.s.campaign === 'tide' && MV.difficultyOf(MV.board.s)), 1)
  assert.deepEqual(await saved(page), river)
})

test('touch atlas previews all twelve chapters and starts a distinct custom Tidekin free game', async t => {
  const page = await offline(t, true)
  if (!page) return
  const river = await saved(page)
  const tap = selector => page.locator(selector).tap()
  await tap('[data-do=menu]')
  await tap('.tide-entry')
  await tap('[data-do=newTide]')
  await click(page, 'close')
  const tide = await saved(page, tideKey)
  await tap('[data-do=menu]')
  await tap('[data-do=levels]')
  const modal = page.locator('dialog.chapters')
  await tap('[data-do="levels:river"]')
  assert.equal(await modal.locator('[data-do^="trial:"]').count(), 12)
  await tap('[data-do="levels:tide"]')
  assert.equal(await modal.locator('[data-do^="tideTrial:"]').count(), 12)
  for (let i = 0; i < 12; i++) {
    await tap('[data-atlas-preview="' + i + '"]')
    const ok = await modal.evaluate((el, i) => {
      const ch = MV.tideChapters[i]
      const text = el.querySelector('.atlas-preview').textContent
      return el.scrollWidth <= el.clientWidth + 1 && text.includes(ch.title.zh) && text.includes(ch.routes.zh) &&
        ch.landmarks.every(p => text.includes(p.name.zh)) && text.includes('退潮') && text.includes('涨潮')
    }, i)
    assert.ok(ok, 'chapter ' + (i + 1))
  }
  await tap('[data-atlas-preview="2"]')
  await tap('[data-atlas-difficulty="0"]')
  await tap('[data-atlas-wards]')
  await tap('[data-ward-back]')
  assert.equal(await modal.locator('[data-atlas-preview="2"]').getAttribute('aria-pressed'), 'true')
  await tap('[data-atlas-wards]')
  await tap('[data-ward-clear]')
  await tap('[data-ward-launch]')
  assert.match(await page.locator('dialog.story .route-panel').innerText(), /密信/)
  await tap('.route-panel [data-do="pin:1"]')
  assert.ok(await page.evaluate(() => {
    const p = MV.mapOf(MV.board.s).landmarks[1]
    return MV.board.hover.x === p.x && MV.board.hover.y === p.y && MV.board.z === p.z
  }))
  await page.reload()
  assert.ok(await page.evaluate(() => MV.valid(MV.board.s) && MV.board.s.campaign === 'tide' && MV.board.s.chapter === 2))
  assert.match(await page.locator('#mission').textContent(), /自由/)
  const trial = await saved(page, trialKey)
  assert.equal(trial.trial, true)
  assert.equal(trial.state.difficulty, 0)
  assert.deepEqual(trial.state.wards, [])
  await tap('[data-do=menu]')
  await tap('[data-do=resumeTide]')
  assert.deepEqual(await saved(page, tideKey), tide)
  await tap('[data-do=menu]')
  await tap('[data-do=levels]')
  await tap('[data-do=tideTrial]')
  assert.deepEqual(await saved(page, trialKey), trial)
  assert.deepEqual(await saved(page), river)
  assert.equal(await saved(page, 'mistvale:skirmish:v1'), null)
})

test('rescue tracking and a played victory preserve the lord, chosen veterans and pack', async t => {
  const page = await offline(t)
  if (!page) return
  const river = await saved(page)
  const run = await page.evaluate(() => {
    const initial = MV.startTide(0, 1, 2027), state = structuredClone(initial)
    const save = () => JSON.stringify({ version: 1, atlas: 3, landRules: 2, initial, state, log: [] })
    // The southern Range Rider punishes a lone rescuer. Equip both
    // carriers and stage the turtle north and the siren south before AI.
    const move = (id,x,y) => ({kind:'move',id,x,y})
    const opening = [move(2,5,3),{kind:'equip',id:2,item:'cloak'},
      move(3,3,9),{kind:'equip',id:3,item:'bell'},move(3,7,9),move(5,6,3),move(4,6,8)]
    let rescue, id
    for (let j = 0; j < 300 && state.phase === 'playing'; j++) {
      const a = opening[j] ?? MV.ai(state, { style: 'balanced', heroMode: 'full', focus: 0 })
      if (!MV.act(state, a)) throw Error('Illegal action ' + JSON.stringify(a))
      if (!rescue && !state.side && state.tide.boats.some(v => v > 0)) {
        rescue = save()
        id = state.tide.boats.find(v => v > 0)
      }
    }
    return { rescue, id, win: save(), phase: state.phase }
  })
  assert.equal(run.phase, 'won')
  assert.ok(run.id)
  const load = async text => {
    await page.evaluate(([key, text]) => {
      localStorage.setItem(key, text)
      localStorage.setItem('mistvale:mode', 'tide')
    }, [tideKey, text])
    await page.reload()
  }
  await load(run.rescue)
  await page.locator('#objective').click()
  await click(page, 'dispatch:' + run.id)
  assert.equal(await page.evaluate(() => MV.board.selected?.id), run.id)
  await load(run.win)
  const expected = await page.evaluate(() => {
    const ids = Array.from(document.querySelectorAll('dialog.result .chosen[data-do^="escort:"]'), el => Number(el.dataset.do.split(':')[1]))
    if (ids.length !== 2) throw Error('Expected two veterans')
    const s = MV.board.s
    return MV.startTide(1, MV.difficultyOf(s), 2026, MV.veterans(s, ids), MV.carryItems(s))
  })
  await click(page, 'advance')
  const next = (await saved(page, tideKey)).state
  assert.equal(next.chapter, 1)
  assert.equal(next.campaign, 'tide')
  assert.deepEqual(next.units.filter(u => !u.side), expected.units.filter(u => !u.side))
  assert.deepEqual(next.bag, expected.bag)
  await page.reload()
  assert.ok(await page.evaluate(() => MV.valid(MV.board.s) && MV.board.s.campaign === 'tide' && MV.board.s.chapter === 1))
  assert.deepEqual(await saved(page), river)
})

test('save import checks the campaign identity and keeps free play separate', async t => {
  const page = await offline(t)
  if (!page) return
  const river = await saved(page)
  const tide = await page.evaluate(() => {
    const state = MV.startTide(6, 2, 2026)
    return { version: 1, atlas: 3, landRules: 2, initial: state, state, trial: true, log: [] }
  })
  const upload = data => page.locator('#savefile').setInputFiles({
    name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)),
  })
  await click(page, 'menu')
  const other = await page.evaluate(() => MV.startClassic(6, 2, 2026))
  await upload({ ...tide, initial: other })
  await page.getByText(/无法载入该存档/).waitFor()
  assert.equal(await saved(page, tideKey), null)
  await upload(tide)
  assert.match(await page.locator('dialog.confirm').innerText(), /海族自由局/)
  await click(page, 'confirm')
  assert.equal((await saved(page, trialKey)).state.chapter, 6)
  assert.equal(await saved(page, tideKey), null)
  assert.deepEqual(await saved(page), river)
})

test('a saved twelfth-night victory returns to the river and leaves the sea epilogue replayable', async t => {
  const page = await offline(t)
  if (!page) return
  const river = await saved(page)
  const ending = await page.evaluate(key => {
    const initial = MV.startTide(11, 1, 2026)
    const state = structuredClone(initial)
    state.round = 3
    state.tide.tuned = 3
    state.units = state.units.filter(u => !u.side || u.type !== 'leader')
    state.phase = 'won'
    state.reason = 'tide'
    if (!MV.valid(state)) throw Error('Bad finale fixture')
    localStorage.setItem(key, JSON.stringify({ version: 1, atlas: 3, landRules: 2, initial, state, log: [] }))
    localStorage.setItem('mistvale:mode', 'tide')
    return MV.mapOf(state).outro.zh
  }, tideKey)
  await page.reload()
  assert.ok((await page.locator('dialog.result').innerText()).includes(ending))
  assert.equal(await page.locator('[data-do=advance]').count(), 0)
  await click(page, 'campaign')
  assert.deepEqual(await saved(page), river)
  await click(page, 'tide')
  await click(page, 'resumeTide')
  assert.match(await page.locator('dialog.result').innerText(), /逆潮十二夜/)
  await click(page, 'levels:tide')
  assert.equal(await page.locator('[data-atlas-preview="11"]').getAttribute('aria-pressed'), 'true')
})
