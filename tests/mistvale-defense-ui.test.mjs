import assert from 'node:assert/strict'
import test from 'node:test'
import { click, offline } from './mistvale-browser.mjs'

// This hero can switch between physical and magical attacks in the same duel.
function defenseSave() {
  const initial = MV.newGame(0, 2026), state = structuredClone(initial)
  const unit = state.units.find(u => u.id === 2), target = state.units.find(u => u.id === 6)
  Object.assign(unit, {
    type: 'tempest', hero: { id: 'kolan', level: 19, origin: 88, xp: 0, talents: {}, bond: { type: 'stormrook', branch: 2 } },
    learned: ['soulshard', 'deadeye', 'swiftshot'],
  })
  state.hired = ['kolan']
  Object.assign(target, { type: 'ironwall', branch: 2, x: 5, y: 6 })
  for (const u of [unit, target]) Object.assign(u, { hp: MV.stats(u).hp, mp: MV.stats(u).mp })
  unit.xp = MV.stats(unit).xp
  for (const item of ['unityseal', 'hawkbrew']) {
    state.bag[item] = 1
    if (!MV.act(state, { kind: MV.items[item].kind, id: unit.id, item })) throw Error('Item ' + item)
  }
  if (!MV.valid(state)) throw Error('Invalid combat fixture')
  localStorage.setItem('mistvale:campaign:v1', JSON.stringify({ version: 1, landRules: 2, atlas: initial.atlas, initial, state, log: [] }))
  return { profile: MV.combatProfile(state, unit), spell: MV.skillPreview(state, 2, 'soulshard', 6),
    gear: MV.items.unityseal.name, tonic: MV.items.hawkbrew.name }
}

for (const lang of ['zh', 'en']) test(`crit, defenses and growth stay legible in ${lang} and match the forecast`, async t => {
  const page = await offline(t, true)
  if (!page) return
  await page.setViewportSize({ width: 320, height: 710 })
  const fixture = await page.evaluate(defenseSave)
  await page.evaluate(lang => localStorage.setItem('mistvale:prefs', JSON.stringify({ lang, fast: true })), lang)
  await page.reload()
  const dialog = page.locator('dialog[open]')
  const tap = action => click(page, action)
  const tile = x => page.evaluate(x => MV.board.onTap({ x, y: 6, z: 0 }), x)
  const check = async () => {
    const issues = await dialog.evaluate(el => [el, ...el.querySelectorAll(
      '.combat-line,.combat-sheet,.crit-passive,.damage-breakdown,.combat-growth,.study-damage,.combat-line>*'
    )].filter(e => e.scrollWidth > e.clientWidth + 1 || /NaN|undefined/.test(e.innerText)).map(e => e.className))
    assert.deepEqual(issues, [])
  }
  await tile(4)
  await tap('profile')
  await check()
  const sheet = dialog.locator('.combat-sheet')
  for (const key of ['crit', 'magicCrit', 'physicalDefense', 'magicDefense']) {
    const value = fixture.profile[key] + '%'
    assert.equal(await sheet.locator(`[data-attribute=${key}]`).innerText(), value)
    assert.equal(await page.locator(`#details [data-attribute=${key}] b`).innerText(), value)
  }
  const text = await sheet.innerText()
  assert.ok(text.includes(fixture.gear[lang]) && text.includes(fixture.tonic[lang]))
  assert.match(text, /第 2 轮结束|Through round 2/)
  await dialog.locator('[data-skill=soulshard] summary').tap()
  await tap('castOn:soulshard:6')
  await check()
  const pure = dialog.locator('.damage-breakdown [data-damage=true]')
  assert.match(await pure.innerText(), /无视防御|Bypass defense/)
  assert.ok((await pure.locator('.cast-hit b').innerText()).includes(fixture.spell.chance+'%'))
  assert.match(await dialog.innerText(), /未命中也消耗|A miss still costs/)
  assert.ok((await pure.innerText()).includes('+' + fixture.spell.damageBonus + '%'))
  assert.equal(await dialog.locator('.impact-table').count(), 0)
  await tap('close')
  await tile(5)
  for (const [i, kind] of ['magic', 'physical'].entries()) {
    if (i) await tap('weapon:' + i)
    await check()
    const preview = await page.evaluate(i => MV.preview(MV.board.s, 2, 6, i), i)
    const rows = dialog.locator('.damage-breakdown > div')
    assert.equal(await rows.first().getAttribute('data-damage'), kind)
    assert.equal(await rows.count(), preview.defender ? 2 : 1)
    for (const [j, attack] of [preview.attacker, preview.defender].filter(Boolean).entries()) {
      const values = await rows.nth(j).locator('span').allInnerTexts()
      assert.ok(values[0].endsWith(attack.damageBonus + '%'))
      assert.ok(values[1].endsWith(attack.resistance + '%'))
    }
  }
  await tap('close')
  await tap('promote')
  await check()
  assert.equal(await dialog.locator('.combat-line [data-attribute=physicalDefense] i').count(), 2)
  await tap('close')
  await tap('clan:5')
  await tap('clan:0')
  await tap('codex:infantry:00')
  await tap('codex:infantry:02')
  await check()
  assert.match(await sheet.locator('.crit-passive').innerText(), /5 个百分点|5 extra/)
  await tap('close')
  await tap('academy:growth')
  await check()
  assert.equal(await dialog.locator('.combat-growth span').count(), 3)
  assert.ok((await dialog.locator('.combat-growth span').allInnerTexts()).every(s => s.includes('Lv.20')))
  await dialog.locator('[data-academy="tab:study"]').tap()
  await check()
  assert.ok(await dialog.locator('.study-damage[data-damage=true]').count() >= 2)
  await tap('close')
  await tap('profile')
  await dialog.locator('[data-skill=deadeye] summary').tap()
  await tap('castOn:deadeye:4')
  await tap('cast:deadeye:4')
  // The caster already has full promotion XP, so the game offers both paths again.
  await page.locator('dialog.upgrade[open]').waitFor()
  await tap('close')
  await tile(3)
  assert.equal(await page.locator('#details').getAttribute('data-unit'), '4')
  const crit = await page.evaluate(() => MV.combatProfile(MV.board.s, MV.board.s.units.find(u => u.id === 4)).crit)
  assert.equal(await page.locator('#details [data-attribute=crit] b').innerText(), crit + '%')
  assert.match(await page.locator('#details .effects').innerText(), /弱点瞄准|Deadeye/)
})
