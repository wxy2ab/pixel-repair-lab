import assert from 'node:assert/strict'
import test from 'node:test'
import { offline, saved, click } from './mistvale-browser.mjs'

test('the offline escort story and expedition editor expose camp orders on a phone',async t=>{
  const page=await offline(t,true)
  if(!page)return
  const tap=key=>click(page,key)
  const tile=(x,y)=>page.evaluate(([x,y])=>MV.board.onTap({x,y,z:0}),[x,y])
  const dialog=page.locator('dialog[open]')
  await tap('author')
  await page.locator('[data-write="neutral"]').tap()
  assert.equal(await page.locator('#chapter-hunt').inputValue(),'carrier')
  assert.equal(await page.locator('#chapter-clan').inputValue(),'mist')
  await page.locator('#chapter-clan').selectOption('prism')
  assert.match(await dialog.innerText(),/辉晶族/)
  await page.locator('#chapter-clan').selectOption('mist')
  assert.deepEqual(await dialog.evaluate(layout),[])
  await page.locator('[data-write="play"]').tap()
  await tap('post:0')
  await tile(3,11)
  await tile(3,8)
  await page.locator('dialog.journal[open] .clue').waitFor()
  await tap('carrier')
  await page.waitForFunction(()=>!MV.board.effect)
  await tile(6,7)
  const order=await dialog.locator('.wild-order.active').innerText()
  assert.match(order,/护送者.*#2/)
  assert.match(order,/交接/)
  assert.deepEqual(await dialog.evaluate(layout),[])
  await tap('close')
  await tap('autoplay')
  await tap('quiet:1')
  await tap('auto:all')
  await page.waitForSelector('dialog.result[open]',{timeout:45000})
  assert.deepEqual(await page.evaluate(()=>[MV.board.s.phase,MV.board.s.mission.carrier,MV.valid(MV.board.s)]),['won',null,true])
  await tap('close')
  await tap('random')
  await dialog.locator('select[name="neutral"]').selectOption('8')
  await dialog.locator('select[name="hunt"]').selectOption('2')
  assert.match(await dialog.locator('.map-preview').innerText(),/辉晶族/)
  assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
})

function layout(dialog) {
  return [dialog, ...dialog.querySelectorAll('button,.ward-family,.wild-body,.wild-order,.wild-label,.wild-ancestry,.people-group,.ward-detail')].filter(el =>
    el.clientWidth && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1 && el.tagName === 'BUTTON')
  ).map(el => [el.dataset.do ?? el.className, el.innerText.slice(0, 25)])
}

for (const lang of ['zh', 'en']) {
  test(`neutral clans, camp orders and a recruited guardian's profile on a ${lang} phone`, async t => {
    const page = await offline(t, true)
    if (!page) return
    await page.setViewportSize({ width: 320, height: 710 })
    const clans = await page.evaluate(lang => {
      localStorage.setItem('mistvale:prefs', JSON.stringify({ lang, fast: true }))
      return MV.neutralClans
    }, lang)
    await page.reload()
    const main = await saved(page)
    const dialog = page.locator('dialog[open]')
    const tap = key => dialog.locator(`[data-do="${key}"]`).first().tap()
    const shape = async () => {
      assert.deepEqual(await dialog.evaluate(layout), [])
      assert.doesNotMatch(await dialog.innerText(), /undefined|NaN/)
    }
    const tile = (x, y) => page.evaluate(([x, y]) => MV.board.onTap({ x, y, z: 0 }), [x, y])
    await page.locator('[data-do="menu"]:visible').first().tap()
    await tap('clan:0')
    assert.equal(clans.length, 9)
    assert.deepEqual(await dialog.locator('.people-group').evaluateAll(groups => groups.map(g => g.querySelectorAll('button').length)), [6, 9])
    for (const [i, clan] of clans.entries()) {
      await tap('clan:' + (i + 6))
      const details = dialog.locator(`[data-neutral="${clan.id}"]`)
      assert.ok((await details.innerText()).includes(clan.trait[lang]))
      assert.equal(await dialog.locator('.lookup').count(), 2)
      assert.deepEqual(await dialog.locator('.lookup').evaluateAll(entries => entries.map(b => b.dataset.do.split(':')[1])), clan.types)
      await shape()
    }
    const last = clans[8].types[1]
    await tap('codex:' + last + ':00')
    await tap('codex:' + last + ':02')
    await shape()
    await tap('clan:14')
    assert.equal(await dialog.locator('[data-neutral]').getAttribute('data-neutral'), clans[8].id)
    await tap('levels')
    const ward = selector => dialog.locator(`[data-ward-${selector}]`)
    await dialog.locator('[data-atlas-wards]').tap()
    await ward('clear').tap()
    assert.equal(await ward('type').count(), 18)
    await ward('kind="camp"').tap()
    await ward('type="prismguard"').tap()
    for (const key of ['round', 'fragments', 'villages', 'near']) {
      await ward('trigger').selectOption(key)
      assert.equal(await ward('threshold').getAttribute('max'), String(await page.evaluate(key => MV.wardTriggers(MV.board.s)[key].max, key)))
    }
    await ward('threshold').fill('9')
    assert.ok(await ward('launch').isDisabled())
    await shape()
    await ward('threshold').fill('8')
    const enemy = await page.evaluate(() => MV.board.s.units.find(u => u.side).id)
    await ward('victim').selectOption(String(enemy))
    assert.ok((await dialog.locator('.ward-victim-preview').innerText()).includes('#' + enemy))
    await ward('victim').selectOption('1')
    await ward('kind="village"').tap()
    await ward('type="mistlynx"').tap()
    assert.equal(await ward('trigger').inputValue(), '')
    for (const check of await ward('term').all()) if (await check.isChecked()) await check.uncheck()
    await ward('value="gold"').fill('5')
    await ward('kind="camp"').tap()
    assert.equal(await ward('threshold').inputValue(), '8')
    await shape()
    await ward('launch').tap()
    await page.locator('dialog.story').waitFor()
    await tap('close')
    assert.deepEqual(await page.evaluate(() => MV.board.s.wards.find(w => w.kind === 'camp').order),
      { trigger: 'near', value: 8, target: 1 })
    await page.locator('[data-do="chart"]:visible').first().tap()
    const camp = dialog.locator('.wild-record').filter({ has: page.locator('.wild-order.active') })
    assert.match(await camp.innerText(), /#1/)
    await shape()
    await camp.tap()
    assert.match(await dialog.locator('.wild-loot').innerText(), /4/)
    assert.match(await dialog.locator('.wild-order.active').innerText(), /8/)
    await shape()
    await dialog.locator('[data-do^="wildProfile:"]').tap()
    await dialog.locator('[data-do^="wild:"]').first().tap()
    await tap('close')

    await tile(3, 4)
    await tile(4, 3)
    await page.waitForFunction(() => !MV.board.effect && MV.board.s.units.find(u => u.id === 3).y === 3 &&
      document.querySelector('[data-do=autoplay]:enabled'))
    await tile(4, 2)
    await dialog.locator('.wild-ok').waitFor()
    await dialog.locator('[data-do^="meet:"]').tap()
    await page.waitForFunction(() => !MV.board.effect && MV.board.s.wild.some(g => g.phase === 'bound'))
    await tile(4, 2)
    const team = page.locator('#details .team')
    assert.equal(await team.getAttribute('data-do'), 'clan:7')
    await team.tap()
    assert.equal(await dialog.locator('[data-neutral]').getAttribute('data-neutral'), 'mist')
    await tap('close')
    await page.locator('[data-do="profile"]:visible').first().tap()
    await tap('clan:7')
    assert.equal(await dialog.locator('[data-neutral]').getAttribute('data-neutral'), 'mist')
    assert.deepEqual(await saved(page), main)
  })
}

test('an active order against an unseen enemy conceals the target and activation status', async t => {
  const page = await offline(t)
  if (!page) return
  await page.evaluate(() => {
    const initial = MV.startClassic(3, 1, 2026)
    const enemy = initial.units.find(u => u.side && !MV.explored(initial, u))
    const p = MV.guardTargets(initial).find(p => MV.explored(initial, p))
    const ward = MV.defaultWard(initial, p)
    ward.order = { trigger: 'round', value: 1, target: enemy.id }
    if (!MV.setWards(initial, [ward]) || !MV.valid(initial) || !MV.wildInfo(initial, initial.wild.length - 1).ordered)
      throw Error('Expected a valid hidden target')
    localStorage.setItem('mistvale:prefs', JSON.stringify({ lang: 'en', fast: true }))
    localStorage.setItem('mistvale:skirmish:v1', JSON.stringify({
      version: 1, landRules: 2, atlas: initial.atlas, initial, state: initial, trial: true, log: [],
    }))
    localStorage.setItem('mistvale:mode', 'trial')
  })
  await page.reload()
  await page.locator('[data-do="chart"]:visible').first().click()
  const order = page.locator('dialog[open] .wild-order')
  for (const step of ['list', 'encounter']) {
    if (step === 'encounter') await order.click()
    assert.match(await order.innerText(), /Unidentified/)
    assert.doesNotMatch(await order.innerText(), /#|Active order|Surface|Depths|Sky/)
    assert.equal(await page.locator('dialog[open] .wild-order.active').count(), 0)
  }
})

test('the map distinguishes a wounded guard’s attacker from a fragment left by an enemy', async t => {
  const page = await offline(t, true)
  if (!page) return
  await page.setViewportSize({ width: 375, height: 760 })
  await page.evaluate(() => {
    const initial = MV.startClassic(0, 1, 2026)
    const guard = kind => MV.defaultWard(initial, MV.guardTargets(initial).find(q => q.kind === kind))
    if (!MV.setWards(initial, [
      { ...guard('fragment'), type: 'glowmoth' },
      { ...guard('village'), type: 'prismguard', terms: { gold: 999 } },
    ])) throw Error('Invalid guardians')
    const state = structuredClone(initial)
    MV.act(state, { kind: 'move', id: 3, x: 4, y: 3, z: 0 })
    MV.act(state, { kind: 'encounter', id: 3, den: 2 })
    state.wild[1] = { phase: 'fallen', hp: 0, byEnemy: true }
    if (!MV.valid(state) || !MV.wildInfo(state, 1).abandoned) throw Error('Missing abandoned loot')
    localStorage.setItem('mistvale:prefs', JSON.stringify({ lang: 'zh', fast: true }))
    localStorage.setItem('mistvale:skirmish:v1', JSON.stringify({
      version: 1, landRules: 2, atlas: initial.atlas, initial, state, trial: true, log: [],
    }))
    localStorage.setItem('mistvale:mode', 'trial')
  })
  await page.reload()
  await page.locator('[data-do="chart"]:visible').first().tap()
  const site = page.locator('[data-do="wild:1"]')
  assert.match(await site.innerText(), /物资留在原地/)
  assert.doesNotMatch(await site.innerText(), /已领取/)
  const actor = page.locator('[data-do="wild:2"]')
  assert.match(await actor.locator('.wild-order.active').innerText(), /锁定袭击者.*#3/)
  await actor.tap()
  assert.match(await page.locator('.wild-order.active').innerText(), /#3/)
  assert.deepEqual(await page.locator('dialog[open]').evaluate(layout), [])
})
