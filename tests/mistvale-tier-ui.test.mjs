import assert from 'node:assert/strict'
import test from 'node:test'
import { offline } from './mistvale-browser.mjs'

function town({ race, lang, branch, reward }) {
  // Dusk is playable in its own campaign, outside the expedition roster.
  const mode = race === 1 ? 'dusk' : 'expedition'
  const initial = race === 1 ? MV.startBook('dusk', 0, 1, 2026) :
    MV.createExpedition({ seed: 74, mode: 'city', sides: 2, race, project: 'either' })
  const state = structuredClone(initial)
  const veteran = race === 2 && state.units.find(u => !u.side && u.type !== 'leader')
  if (veteran) veteran.training = { legacy: 'standard' }
  const { type, specialty, stages } = MV.heritagePlan(state)
  const cap = MV.buildingCap(state, specialty)
  const act = action => {
    if (!MV.act(state, { kind: 'economy', ...action })) throw Error(JSON.stringify(action))
  }
  state.gold[0] = 5000
  for (const key of Object.keys(MV.ecoStock(state))) MV.ecoStock(state)[key] = 400
  for (const type of Object.keys(MV.ecoBuildings)) act({ op: 'build', type })
  const index = MV.economy.plotIndex(state, specialty)
  if (race !== 0) {
    for (const level of [2, 3, 4]) act({ op: 'capital', type: 'haven', level })
    for (let level = 2; level < cap; level++) act({ op: 'upgrade', type: specialty, level, index, branch })
  }
  if (!MV.valid(initial) || !MV.valid(state)) throw Error('Invalid town save')
  localStorage.setItem('mistvale:mode', mode)
  localStorage.setItem('mistvale:' + mode + ':v1', JSON.stringify({
    version: 1, landRules: 2, atlas: state.atlas ?? 3, initial, state, log: [],
  }))
  localStorage.setItem('mistvale:prefs', JSON.stringify({ lang, fast: true }))
  const entry = MV.economy.courses[reward] ?? MV.items[reward] ?? MV.advancedStudies.find(s => s.id === reward)
  return { type, specialty, cap, index, name: entry.name[lang], effect: stages[2].effect[lang], veteran: veteran?.id }
}

function overflow(dialog) {
  return [dialog, ...dialog.querySelectorAll('*')].filter(e =>
    !e.closest('.eco-roster') && e.clientWidth && e.scrollWidth > e.clientWidth + 1
  ).map(e => [e.className, e.innerText.slice(0, 35)])
}

for (const [lang, races] of [['zh', [0, 3, 4]], ['en', [2, 5, 1]]]) {
  test(`heritage buildings and specialty tiers in the ${lang} mobile ledger`, async t => {
    const page = await offline(t, true)
    if (!page) return
    await page.setViewportSize({ width: 320, height: 710 })
    const dialog = page.locator('dialog.economy[open]')
    const button = key => dialog.locator(`[data-eco="${key}"]`)
    const tap = key => button(key).tap()
    const check = async () => {
      assert.deepEqual(await dialog.evaluate(overflow), [])
      assert.doesNotMatch(await dialog.innerText(), /undefined|NaN/)
    }
    for (const race of races) {
      const branch = lang === 'zh' ? 1 : 2
      const reward = ['standard', 'gravecurse', 'thornwatch', 'deepheart', 'tidalsanctuary', 'jetstream'][race]
      const { type, specialty, cap, index, name, effect, veteran } = await page.evaluate(town, { race, lang, branch, reward })
      await page.reload()
      await page.locator('[data-do="economy"]:visible').first().tap()
      const hall = dialog.locator(`[data-heritage="${type}"]`)
      const plan = dialog.locator(`[data-plan="${specialty}"]`)
      const build = 'heritage:' + type, upgrade = `upgrade:${specialty}:${index}:${branch}`
      assert.equal(await dialog.locator('[data-plan]').count(), 8)
      assert.ok((await hall.locator('.eco-unlock').innerText()).includes(name))
      for (const [key, base] of Object.entries({ mill: 4, academy: 6, forge: 5, armory: 5, sanctum: 6 })) {
        assert.equal(await dialog.locator(`[data-plan="${key}"] .eco-meter i`).count(), base + Number(key === specialty))
      }
      await tap(build)
      await check()
      if (race === 0) {
        const paths = await plan.locator('.eco-path').allTextContents()
        assert.match(paths[0], /Ⅴ 追猎/)
        assert.match(paths[1], /Ⅴ 列阵坚守/)
        assert.doesNotMatch(paths.join(''), /洞察弱点/)
        assert.ok(await button(build).isDisabled())
        await hall.locator('[data-eco="require:capital"]').tap()
        for (const level of [2, 3, 4]) {
          await tap('capital:haven')
          assert.equal(await page.evaluate(() => MV.capitalLevel(MV.board.s)), level)
        }
        await tap('jump:specialty')
        for (let level = 2; level < cap; level++) await tap(upgrade)
      }
      assert.ok(await button(upgrade).isDisabled())
      assert.ok((await plan.locator('.eco-branch .eco-unlock').innerText()).includes(name))
      await tap('jump:heritage')
      await tap(build)
      assert.ok(await button(upgrade).isDisabled())
      await tap('tab:capital')
      await tap(build)
      assert.ok((await hall.innerText()).includes(effect))
      assert.equal(await hall.locator('canvas[data-state=current][data-level="3"]').count(), 1)
      await check()
      await tap('jump:specialty')
      await tap(upgrade)
      assert.equal(await plan.locator('.eco-meter i.full').count(), cap)
      assert.equal(await plan.locator('.eco-branch').count(), 0)
      assert.equal(await page.evaluate(() => MV.ecoCount(MV.board.s, 0)), 8)
      await check()
      if (specialty === 'academy') {
        await tap('require:train')
        assert.equal(await button('train:' + (race ? 'standard' : 'thornwatch')).count(), 0)
        const mastery = branch === 1 ? 'pursuit' : 'bulwark'
        assert.ok(await button('train:' + (branch === 1 ? 'bulwark' : 'pursuit')).isDisabled())
        for (const id of ['vigor', mastery, 'exploit', reward]) await tap('train:' + id)
        const learned = await page.evaluate(() => MV.board.s.units.find(u => !u.side && u.training?.legacy).training)
        assert.deepEqual(learned, { attribute: 'vigor', mastery, drill: 'exploit', legacy: reward })
        if (veteran) {
          await tap('recipient:' + veteran)
          const retained = dialog.locator('[data-course="standard"].owned')
          assert.match(await retained.innerText(), /Dawnfolk/)
          assert.match(await retained.innerText(), /Learned/)
          assert.ok(await button('train:standard').isDisabled())
          assert.ok(await button('train:thornwatch').isDisabled())
        }
        await check()
      } else if (specialty === 'sanctum') {
        await tap('heroes:study')
        assert.ok((await page.locator('dialog.academy[open]').innerText()).includes(name))
      } else {
        await tap(specialty === 'armory' ? 'heroes:craft' : 'require:craft')
        assert.equal(await button('craft:' + (race === 3 ? 'jetstream' : 'deepheart')).count(), 0)
        await tap('craft:' + reward)
        assert.equal(await page.evaluate(id => MV.board.s.bag[id], reward), 1)
        await check()
      }
      assert.equal(await page.evaluate(() => MV.valid(MV.board.s)), true)
    }
  })
}
