import assert from 'node:assert/strict'
import test from 'node:test'
import '../games/mistvale/atlas-v2.js'
import '../games/mistvale/campaign.js'
import '../games/mistvale/units.js'
import '../games/mistvale/abilities.js'
import '../games/mistvale/items.js'
import '../games/mistvale/scenarios.js'
import '../games/mistvale/expeditions.js'
import '../games/mistvale/puzzles.js'
import '../games/mistvale/economy.js'
import '../games/mistvale/economy-ui.js'
import '../games/mistvale/tactics.js'
import '../games/mistvale/engine.js'

const M = globalThis.MV
const recipes = M.economy.recipes
const routes = [
  ['forge', 1, 'emberseal', 'drakeplate'],
  ['forge', 2, 'cloudstep', 'starlamp'],
  ['sanctum', 1, 'tailwind', 'skyhorn'],
  ['sanctum', 2, 'laurel', 'daybreak'],
]
const pack = Object.fromEntries(routes.flatMap(row => row.slice(2).map(type => [type, 1])))
const game = () => M.newGame(0, 731, [], pack)
const order = (op, type, extra) => ({ kind: 'economy', op, type, ...extra })
const craft = type => order('craft', type)
function play(s, action) {
  const events = M.act(s, action)
  assert.ok(events, JSON.stringify(action))
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))), JSON.stringify(action))
  return events
}
function reject(s, action) {
  const snapshot = structuredClone(s)
  assert.equal(M.act(s, action), null, JSON.stringify(action))
  assert.deepEqual(s, snapshot)
}
const equip = (s, u, item) => play(s, { kind: 'equip', id: u.id, item })
const use = (s, u, item) => play(s, { kind: 'use', id: u.id, item })
function town() {
  const s = M.createExpedition({ mode: 'city', seed: 74, sides: 2, race: 0 })
  s.gold[0] = 1000
  for (const k of Object.keys(M.ecoStock(s))) M.ecoStock(s)[k] = 200
  for (const type of Object.keys(M.ecoBuildings)) play(s, order('build', type))
  for (let tier = 2; tier <= 3; tier++) play(s, order('capital', 'citadel'))
  return s
}

test('each masterwork needs the matching branch, tier and full price on the same site', () => {
  for (const [type, branch, third, fourth] of routes) {
    const s = town()
    const upgrade = order('upgrade', type, { index: M.economy.plotIndex(s, type), branch })
    play(s, upgrade)
    reject(s, craft(third))
    for (const item of [third, fourth]) {
      if (item === fourth) reject(s, craft(item))
      play(s, upgrade)
      const cost = recipes[item].cost
      const stock = M.ecoStock(s)
      const material = Object.keys(cost).find(k => k !== 'gold')
      const full = stock[material]
      stock[material] = cost[material] - 1
      reject(s, craft(item))
      stock[material] = full
      const before = { ...stock, gold: s.gold[0] }
      play(s, craft(item))
      assert.equal(s.bag[item], 1)
      for (const [key, price] of Object.entries(cost)) {
        assert.equal(key === 'gold' ? s.gold[0] : stock[key], before[key] - price)
      }
    }
    play(s, craft(third))
    const other = routes.find(row => row[0] === type && row[1] !== branch)
    reject(s, craft(other[2]))
    reject(s, craft(other[3]))
    const second = M.mapOf(s).economy.plots.findIndex(p => p.type === type && p.home !== 0)
    s.eco.sites[second] = { type, side: 0, branch: other[1], level: 2 }
    reject(s, craft(other[2]))
  }
})

test('tempering follows gear swaps and changing armor never grants free HP', () => {
  const s = game(), [lord, foot] = s.units
  const base = M.stats(foot)
  for (const k of Object.keys(M.ecoStock(s))) M.ecoStock(s)[k] = 60
  play(s, order('build', 'forge'))
  equip(s, foot, 'emberseal')
  play(s, order('train', 'temper', { id: foot.id }))
  assert.equal(M.stats(foot).attacks[0].damage, base.attacks[0].damage + 4)
  assert.equal(M.stats(foot).mp, base.mp + 1)
  equip(s, foot, 'drakeplate')
  assert.equal(M.stats(foot).hp, base.hp + 16)
  assert.equal(M.stats(foot).evade, 10)
  assert.equal(foot.hp, base.hp)
  use(s, lord, 'daybreak')
  assert.equal(foot.hp, base.hp + 16)
  equip(s, foot, 'cloudstep')
  assert.equal(foot.hp, base.hp)
  assert.equal(M.stats(foot).mp, base.mp + 5)
  assert.equal(M.stats(foot).evade, 12)
  use(s, lord, 'tailwind')
  assert.equal(foot.mp, base.mp + 5)
  equip(s, foot, 'starlamp')
  assert.equal(foot.mp, base.mp)
  assert.equal(M.stats(foot).heal, base.heal + 17)
  assert.ok(M.abilities(foot).includes('aid'))
  play(s, { kind: 'move', id: lord.id, x: 3, y: 5, z: 0 })
  lord.hp = 1
  const healing = play(s, { kind: 'skill', id: foot.id, skill: 'aid', target: lord.id })
  assert.equal(healing[0].amount, M.skills.aid.power + 17)
  const next = M.newGame(1, 79, M.veterans(s, [foot.id]), M.carryItems(s))
  assert.deepEqual(next.bag, { emberseal: 1, drakeplate: 1, cloudstep: 1, starlamp: 1, skyhorn: 1, laurel: 1 })
  assert.ok(M.valid(next))
})

test('incense preserves spent actions, the horn grants one stationary action, and wreaths respect distance', () => {
  const s = M.newGame(0, 731, [], pack, undefined, undefined, 1, 2), [lord, foot, bow] = s.units
  reject(s, { kind: 'use', id: lord.id, item: 'tailwind' })
  reject(s, { kind: 'use', id: lord.id, item: 'skyhorn' })
  play(s, { kind: 'skill', id: lord.id, skill: 'rally', target: foot.id })
  foot.mp = 0
  const enemy = s.units.find(u => u.side)
  enemy.mp = 0
  const layer = M.atLayer(s, 1)
  bow.z = 1
  bow.y = layer.tiles.findIndex(row => row.includes('.'))
  bow.x = layer.tiles[bow.y].indexOf('.')
  bow.mp = 0
  use(s, foot, 'tailwind')
  assert.equal(foot.mp, M.stats(foot).mp)
  assert.equal(lord.mp, 0)
  assert.equal(bow.mp, 0)
  assert.equal(enemy.mp, 0)
  lord.hp -= 15
  use(s, lord, 'skyhorn')
  assert.equal(lord.hp, M.stats(lord).hp - 3)
  assert.equal(lord.acted, false)
  assert.equal(lord.mp, 0)
  const xp = s.units.map(u => u.xp)
  use(s, lord, 'laurel')
  s.units.forEach((u, i) => {
    const eligible = !u.side && !u.branch && M.distance(lord, u) <= 1
    assert.equal(u.xp, xp[i] + (eligible ? 8 : 0))
  })
})

test('dawn oil cleanses hostile skill effects at full HP, keeping friendly bonuses', () => {
  const s = game(), [lord, foot, , , enemy] = s.units
  reject(s, { kind: 'use', item: 'daybreak', id: foot.id })
  Object.assign(enemy, { x: 5, y: 6 })
  play(s, { kind: 'skill', id: lord.id, skill: 'rally', target: foot.id })
  play(s, { kind: 'end' })
  play(s, { kind: 'skill', id: enemy.id, skill: 'weaken', target: foot.id })
  play(s, { kind: 'end' })
  use(s, lord, 'daybreak')
  assert.deepEqual(foot.effects.map(effect => effect.skill), ['rally'])
  assert.equal(s.bag.daybreak, undefined)
})

test('both workshop languages list every recipe and the exact advanced specialization', () => {
  const s = town()
  for (const lang of ['zh', 'en']) {
    let html
    const ui = {
      s, T: (a,b) => lang === 'zh' ? a : b, L: entry => entry[lang],
      dialog: { querySelector: () => null, querySelectorAll: () => [] },
      icon: () => '', token: () => '', bind: () => {}, box: (_, title, body) => { html = body },
    }
    M.showEconomy(ui, 'craft')
    const expected = Object.keys(recipes).filter(id =>
      recipes[id].race == null || recipes[id].race === M.townRace(s))
    const offered = Array.from(html.matchAll(/data-eco="craft:([^"]+)"/g), match => match[1])
    assert.deepEqual(offered.sort(), expected.sort())
    assert.ok(offered.includes('trueglass'))
    assert.doesNotMatch(html, /NaN|undefined/)
    for (const [key, spec] of Object.entries(recipes)) {
      if (spec.race != null && spec.race !== M.townRace(s)) {
        assert.ok(!html.includes(M.items[key].name[lang]))
        continue
      }
      assert.ok(html.includes(M.items[key].name[lang]))
      if (spec.level) {
        // Shared tiers require a level of the base workshop, independent of its path.
        const rank = spec.branch ? M.economy.rankOf({ ...spec, type: spec.need }) : M.ecoBuildings[spec.need]
        const card = html.split('data-recipe="' + key + '"')[1].split('</article>')[0]
        assert.ok(card.includes(rank.name[lang] + ' ' + ['','Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ','Ⅵ'][spec.level]), key)
      }
    }
  }
})
