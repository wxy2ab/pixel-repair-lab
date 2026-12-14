import assert from 'node:assert/strict'
import test from 'node:test'
import { offline } from './mistvale-browser.mjs'
for (const file of ['campaign','dusk','dusk-early','dusk-middle','dusk-finale','atlas-v2','legacy','units',
  'creatures','abilities','heroes','studies','items','scenarios','expeditions','puzzles','economy','tactics',
  'engine','operations','chronicles','wild','missions','stories','library'])
  await import('../games/mistvale/' + file + '.js')

const M = globalThis.MV
const learn = (id, skill) => ({kind:'learn', id, skill})
const options = (s, u) => M.studyList(s, u, {includeLocked:true}).filter(a => a.sanctum)
function play(s, action) {
  const events = M.act(s, action)
  assert.ok(events, JSON.stringify(action))
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))), JSON.stringify(action))
  return events
}
function reject(s, action) {
  const before = structuredClone(s)
  assert.equal(M.act(s, action), null)
  assert.deepEqual(s, before)
}
function city(race, branch, level, townLimits = {}) {
  const s = race === 1 ? M.startBook('dusk', 0, 1, 2026) :
    M.createExpedition({mode:'city', sides:2, seed:74, race, buildings:6, townLimits})
  s.gold[0] = 500
  for (const k of Object.keys(M.ecoStock(s))) M.ecoStock(s)[k] = 200
  for (const type of ['mill','guild','sanctum','forge','guild','market','quarry','guild'])
    play(s, {kind:'economy', op:type === 'guild' ? 'capital' : 'build', type})
  const index = M.economy.plotIndex(s, 'sanctum')
  for (let tier = 2; tier <= level; tier++) {
    if (tier === 7) for (let n = 1; n <= 3; n++)
      play(s, {kind:'economy', op:'heritage', type:M.heritagePlan(s).type, level:n})
    play(s, {kind:'economy', op:'upgrade', type:'sanctum', branch, index})
  }
  return s
}

test('Sanctum choices use the live level, path and faction without changing the basic courses', () => {
  assert.equal(M.advancedStudies.length, 5)
  for (const {id, name, level, branch} of M.advancedStudies) {
    const spell = M.skills[id]
    assert.equal(spell.school, 'magic')
    assert.ok(name.zh && name.en && spell.description.zh && spell.description.en)
    assert.ok(Object.keys(spell.need).length && spell.spCost >= 4 && spell.spCost <= 6)
    assert.equal(branch === 0, level > 5)
  }
  const old = city(0, 1, 4)
  assert.equal(M.studyList(old, old.units[0]).length, 26)
  for (const a of options(old, old.units[0])) {
    assert.match(a.reason.en, /Requires Sanctum/)
    assert.match(a.reason.zh, /需要圣堂/)
    reject(old, learn(1, a.id))
  }
  for (const branch of [1, 2]) {
    const s = city(0, branch, 5)
    const skill = branch === 1 ? 'windwell' : 'valorchant'
    assert.deepEqual(options(s, s.units[0]).filter(a => a.unlocked).map(a => a.id), [skill])
    reject(s, learn(1, branch === 1 ? 'valorchant' : 'windwell'))
    reject(s, learn(4, 'cometfall'))
    play(s, learn(1, skill))
    reject(s, learn(1, skill))
  }
  for (const race of [0, 1, 2, 3, 4, 5]) {
    const s = city(race, 2, 6)
    const rows = options(s, s.units[3])
    assert.deepEqual(rows.filter(a => a.unlocked).map(a => a.id), ['valorchant', 'cometfall'])
    assert.deepEqual(rows.filter(a => a.sanctum.race).map(a => a.id),
      race === 1 ? ['gravecurse'] : race === 4 ? ['tidalsanctuary'] : [])
    reject(s, learn(4, 'gravecurse'))
    reject(s, learn(4, 'tidalsanctuary'))
  }
})

test('advanced training spends the listed materials and shares slots and training limits', () => {
  const s = city(0, 1, 6, {train:1})
  const stock = M.ecoStock(s), {cost} = M.skills.cometfall
  reject(s, learn(2, 'cometfall'))
  stock.gem = cost.gem - 1
  reject(s, learn(4, 'cometfall'))
  stock.gem++
  const before = {gold:s.gold[0], ...stock}
  play(s, learn(4, 'cometfall'))
  for (const [k, n] of Object.entries(cost)) assert.equal(k === 'gold' ? s.gold[0] : stock[k], before[k] - n)
  assert.equal(M.townCounts(s).train, 1)
  reject(s, learn(1, 'windwell'))
  const full = city(0, 1, 6)
  play(full, learn(4, 'starpath'))
  play(full, learn(4, 'windwell'))
  reject(full, learn(4, 'cometfall'))
})

test('both specialist spells survive a chapter change before the new Sanctum is built', () => {
  for (const [race, skill] of [[4, 'tidalsanctuary'], [1, 'gravecurse']]) for (const branch of [1, 2]) {
    const s = city(race, branch, 7)
    reject(s, learn(4, race === 4 ? 'gravecurse' : 'tidalsanctuary'))
    play(s, learn(4, skill))
    const carry = M.veterans(s, [4])
    const next = race === 1 ? M.startBook('dusk', 1, 1, 2026, carry) : M.createExpedition(s.config, 1, carry)
    assert.ok(M.valid(next))
    const veteran = next.units.find(u => u.learned?.includes(skill))
    assert.ok(!M.economy.has(next, 0, 'sanctum', 0, 7))
    assert.ok(M.abilities(veteran).includes(skill))
    assert.ok(M.studyList(next, veteran).find(a => a.id === skill).learned)
    reject(next, learn(veteran.id, skill))
  }
})

test('a veteran keeps the learned Tidekin spell when the next chapter changes faction', () => {
  const s = city(4, 1, 7)
  play(s, learn(4, 'tidalsanctuary'))
  const config = {...s.config, stages:[null, {race:0}, null]}
  const next = M.createExpedition(config, 1, M.veterans(s, [4]))
  assert.equal(M.townRace(next), 0)
  assert.ok(M.valid(next))
  const veteran = next.units.find(u => u.learned?.includes('tidalsanctuary'))
  assert.ok(M.abilities(veteran).includes('tidalsanctuary'))
  assert.ok(!options(next, next.units[0]).some(a => a.id === 'tidalsanctuary'))
  next.units[0].hp--
  assert.ok(M.skillPreview(next, veteran.id, 'tidalsanctuary', next.units[0].id)?.amount)
})

function castByAI(s, id, skill, target) {
  const order = {kind:'skill', id, skill, target}
  const u = s.units.find(a => a.id === id), before = M.skillPoints(u)
  const cost = M.skillCost(skill)
  u.sp = cost - 1
  assert.equal(M.skillPreview(s, id, skill, target), null)
  reject(s, order)
  u.sp = before
  assert.deepEqual(M.skillAI(s), order)
  const [event] = play(s, order)
  assert.equal(u.sp, before - cost)
  assert.ok(u.acted)
  return event
}

test('AI refuels a finisher, boosts an ally under attack and casts from five hexes', () => {
  const wind = city(0, 1, 6)
  play(wind, learn(1, 'windwell'))
  play(wind, learn(4, 'cometfall'))
  wind.units[3].sp = 0
  Object.assign(wind.units[6], {x:17, y:8, hp:18})
  assert.equal(castByAI(wind, 1, 'windwell', 4).sp, 6)
  assert.equal(M.skillPoints(wind.units[3]), 6)
  assert.equal(M.distance(wind.units[3], wind.units[6]), 5)
  const predicted=M.skillPreview(wind,4,'cometfall',7)
  assert.equal(predicted.damage,18)
  assert.equal(predicted.killChance,predicted.chance/100)
  const event=castByAI(wind,4,'cometfall',7)
  assert.equal(event.chance,predicted.chance)
  assert.equal(event.miss,true)
  assert.equal(wind.units[6].hp,18)

  const valor = city(0, 2, 5)
  play(valor, learn(1, 'valorchant'))
  Object.assign(valor.units[7], {x:16, y:5})
  castByAI(valor, 1, 'valorchant', 2)
  assert.equal(M.skillEffects(valor, valor.units[1]).damage, 36)
})

test('AI casts the Duskborn curse and the Tidekin heal actually cleanses a hostile spell', () => {
  const dusk = city(1, 1, 7)
  play(dusk, learn(4, 'gravecurse'))
  Object.assign(dusk.units[5], {x:7, y:4})
  castByAI(dusk, 4, 'gravecurse', 6)
  assert.equal(M.skillEffects(dusk, dusk.units[5]).guard, -42)

  const tide = city(4, 2, 7)
  play(tide, learn(4, 'tidalsanctuary'))
  Object.assign(tide.units[6], {x:18, y:1})
  play(tide, {kind:'end'})
  play(tide, {kind:'skill', id:7, skill:'weaken', target:1})
  play(tide, {kind:'end'})
  const lord = tide.units[0]
  lord.hp = 3
  assert.ok(M.skillEffects(tide, lord).damage < 0)
  const event = castByAI(tide, 4, 'tidalsanctuary', 1)
  assert.equal(event.cleanses, 1)
  assert.equal(M.skillEffects(tide, lord).damage, 0)
  assert.ok(event.amount >= 20 && lord.hp === event.amount + 3)
})

test('mobile study cards show the building, cost and only the local specialty', async t => {
  const page = await offline(t, true)
  if (!page) return
  const control = key => page.locator('[data-academy="' + key + '"]')
  for (const [lang, width] of [['zh', 375], ['en', 320]]) {
    await page.setViewportSize({width, height:700})
    await page.evaluate(({lang, state}) => {
      const initial = MV.createExpedition(state.config)
      localStorage.setItem('mistvale:expedition:v1', JSON.stringify({version:1, atlas:3, landRules:2, initial, state}))
      localStorage.setItem('mistvale:mode', 'expedition')
      localStorage.setItem('mistvale:prefs', JSON.stringify({lang}))
    }, {lang, state:city(4, 1, 7)})
    await page.reload()
    await page.locator('[data-do="academy"]:visible').first().tap()
    await control('tab:study').tap()
    await control('unit:4').tap()
    await control('filter:sanctum').tap()
    const cards = page.locator('.ac-study')
    assert.equal(await cards.count(), 4)
    assert.equal(await control('learn:gravecurse').count(), 0)
    const locked = cards.filter({has:control('learn:valorchant')})
    assert.match(await locked.innerText(), lang === 'zh' ? /圣堂 Lv.5 · 英灵殿/ : /Sanctum Lv.5 · Hall of valor/)
    assert.ok(await control('learn:valorchant').isDisabled())
    assert.match(await cards.filter({has:control('learn:tidalsanctuary')}).innerText(), /5 SP/)
    assert.ok(await page.locator('dialog.academy').evaluate(el => el.scrollWidth <= el.clientWidth + 1))
    await control('learn:tidalsanctuary').tap()
    await page.locator('.ac-owned [data-academy="learn:tidalsanctuary"]').waitFor()
  }
})
