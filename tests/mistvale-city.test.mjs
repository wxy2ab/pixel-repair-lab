import assert from 'node:assert/strict'
import test from 'node:test'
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
const newCity = options => M.createExpedition({ mode: 'city', sides: 2, seed: 74, race: 0, buildings: 5, ...options })
const action = (op, type, data) => ({ kind: 'economy', op, type, ...data })
const capital = type => action('capital', type)
const build = type => action('build', type)
const upgrade = (s, type, branch) => action('upgrade', type, { index: M.economy.plotIndex(s, type), branch })
const clone = s => JSON.parse(JSON.stringify(s))
function accept(s, command) {
  const events = M.act(s, command)
  assert.ok(events, JSON.stringify(command))
  assert.ok(M.valid(s))
  return events
}
function reject(s, command) {
  const before = structuredClone(s)
  assert.equal(M.act(s, command), null)
  assert.deepEqual(s, before)
}
function nextRound(s) {
  const round = s.round
  while (s.round === round) accept(s, { kind: 'end' })
}
function funded() {
  const s = newCity()
  s.gold[0] = 120
  for (const type in M.ecoStock(s)) M.ecoStock(s)[type] = 60
  return s
}

test('each of the three capital paths reaches tier IV on a scarce map using only legal income and trade', () => {
  for (const [type, path] of Object.entries(M.capitalPaths)) {
    const s = newCity({ richness: 1, townLimits: { build: 1 } })
    assert.equal(M.capitalLevel(s), 1)
    reject(s, capital(type))
    const tasks = ['mill', 'quarry', type, 'academy', type, 'sanctum', 'forge', type]
    while (tasks.length && s.round <= 12) {
      const task = tasks[0], level = M.capitalLevel(s)
      const plan = task === type ? path.stages[level - 1] : M.ecoBuildings[task]
      for (const [k, n] of Object.entries(plan.cost)) {
        if (k !== 'gold' && M.ecoStock(s)[k] < n && !M.economy.production(s)[k]) {
          accept(s, action('buy', k))
        }
      }
      const command = task === type ? capital(type) : build(task)
      if (M.economy.quote(s, command)) {
        const before = { ...M.ecoStock(s), gold: s.gold[0] }
        const [event] = accept(s, command)
        for (const [resource, n] of Object.entries(before)) {
          assert.equal(resource === 'gold' ? s.gold[0] : M.ecoStock(s)[resource], n - (plan.cost[resource] ?? 0))
        }
        if (task === type) {
          assert.equal(event.level, level + 1)
          assert.equal(M.capitalLevel(s), level + 1)
          assert.deepEqual(M.cityBonus(s, 0), plan.bonus)
          assert.equal(M.capitalLevel(s, 1), 1)
          const plain = clone(s)
          plain.eco.capitals[0] = null
          const expected = M.economy.production(plain)
          for (const [k, v] of Object.entries(plan.output)) expected[k] += v
          assert.deepEqual(M.economy.production(s), expected)
          reject(s, capital(type))
          reject(s, build('market'))
        }
        tasks.shift()
      }
      nextRound(s)
      if (M.capitalLevel(s) > 1) reject(s, capital(type === 'haven' ? 'guild' : 'haven'))
    }
    assert.deepEqual(tasks, [], type)
    assert.equal(M.capitalLevel(s), 4)
    reject(s, capital(type))
  }
})

test('all sixteen building paths reach tier IV and fall back to the base building after capture', () => {
  for (const type of Object.keys(M.ecoBuildings)) for (const branch of [1, 2]) {
    const s = funded()
    accept(s, build(type))
    const cmd = upgrade(s, type, branch)
    const plot = M.mapOf(s).economy.plots[cmd.index]
    const names = new Set([M.ecoInspect(s, plot).title.en])
    for (const level of [2, 3, 4]) {
      nextRound(s)
      if (level > 2) {
        reject(s, cmd)
        if (level === 4) {
          for (const other of Object.keys(M.ecoBuildings).filter(k => k !== type).slice(0, 2)) {
            accept(s, build(other))
            nextRound(s)
          }
        }
        accept(s, capital('citadel'))
        reject(s, { ...cmd, branch: 3 - branch })
      }
      reject(s, { ...cmd, level: level + 1 })
      const before = M.economy.production(s), stock = { ...M.ecoStock(s) }
      const old = M.economy.rankOf(s.eco.sites[cmd.index])
      const [event] = accept(s, cmd)
      const current = M.economy.rankOf(s.eco.sites[cmd.index])
      assert.equal(event.level, level)
      assert.equal(M.ecoInspect(s, plot).level, level)
      names.add(current.name.en)
      assert.ok(M.economy.has(s, 0, type, branch))
      assert.ok(!M.economy.has(s, 0, type, 3 - branch))
      for (const [k, n] of Object.entries(current.cost)) assert.equal(M.ecoStock(s)[k], stock[k] - n)
      for (const [k, n] of Object.entries(M.economy.production(s))) {
        assert.equal(n, before[k] - (old.output[k] ?? 0) + (current.output[k] ?? 0))
      }
    }
    assert.equal(names.size, 4)
    nextRound(s)
    reject(s, cmd)
    const foreign = M.economy.production(s, 1)
    M.ecoArrive(s, { ...plot, id: 11, side: 1 }, [])
    assert.equal(M.ecoInspect(s, plot).level, 1)
    assert.equal(s.eco.sites[cmd.index].branch, 0)
    assert.ok(M.economy.has(s, 1, type))
    assert.ok(!M.economy.has(s, 1, type, branch))
    for (const [k, n] of Object.entries(M.ecoBuildings[type].output)) foreign[k] += n
    assert.deepEqual(M.economy.production(s, 1), foreign)
    assert.ok(M.valid(clone(s)))
  }
})

test('unmodified old saves can invest, bad ranks and unpaid or occupied capital orders cannot', () => {
  const s = funded()
  accept(s, build('mill'))
  delete s.eco.capitals
  const cmd = upgrade(s, 'mill', 1)
  const mill = () => s.eco.sites[cmd.index]
  delete mill().level
  assert.ok(M.valid(clone(s)))
  nextRound(s)
  accept(s, cmd)
  delete mill().level
  assert.ok(M.valid(clone(s)))
  nextRound(s)
  const invest = capital('citadel')
  const before = clone(s)
  reject(s, capital('__proto__'))
  reject(s, { ...invest, level: 4 })
  s.gold[0] = 0
  reject(s, invest)
  s.gold[0] = before.gold[0]
  M.ecoStock(s).stone = 0
  reject(s, invest)
  M.ecoStock(s).stone = M.ecoStock(before).stone
  const occupied = clone(s)
  const { x, y, z } = M.economy.keep(s, 0)
  Object.assign(occupied.units.find(u => u.side === 1), { x, y, z })
  reject(occupied, invest)
  accept(s, invest)
  for (const patch of [{ type: 'unknown' }, { level: 1 }, { level: 5 }, { round: 10 }, { round: -1 }]) {
    const bad = clone(s)
    Object.assign(bad.eco.capitals[0], patch)
    assert.equal(M.valid(bad), false)
  }
  nextRound(s)
  reject(s, invest)
  accept(s, cmd)
  for (const patch of [{ level: 0 }, { level: 1 }, { branch: 0 }, { level: null }, { level: 5 }]) {
    const bad = clone(s)
    Object.assign(bad.eco.sites[cmd.index], patch)
    assert.equal(M.valid(bad), false)
  }
  assert.equal(M.capitalLevel(newCity({ mode: 'puzzle' })), 0)
})

test('haven spells and citadel combat previews use the caster and target realms independently', () => {
  for (const type of ['citadel', 'haven']) {
    const s = funded()
    for (const op of [build('mill'), capital(type), build('quarry'), build('academy'), capital(type)]) {
      accept(s, op)
      nextRound(s)
    }
    const lord = s.units.find(u => !u.side && u.type === 'leader')
    if (type === 'haven') {
      const priest = s.units.find(u => !u.side && u.type === 'priest')
      lord.hp = 1
      const expected = M.stats(priest).heal + M.skills.heal.power + 4
      assert.equal(M.skillPreview(s, priest.id, 'heal', lord.id).amount, expected)
      accept(s, { kind: 'skill', id: priest.id, skill: 'heal', target: lord.id })
      assert.equal(lord.hp, 1 + expected)
    } else {
      const enemy = s.units.find(u => u.side === 1 && u.type === 'leader')
      const open = M.neighbors(lord.x, lord.y).find(p => !s.units.some(u => M.distance(u, p) === 0))
      Object.assign(enemy, open)
      const plain = clone(s)
      plain.eco.capitals[0] = null
      const actual = M.preview(s, lord.id, enemy.id), base = M.preview(plain, lord.id, enemy.id)
      assert.equal(actual.attacker.base, base.attacker.base + 1)
      assert.equal(actual.defender.guard, base.defender.guard + 5)
      assert.equal(actual.attacker.guard, base.attacker.guard)
    }
  }
})

test('four AI realms preserve construction goals and fund their own paths, workshops and three project stages', () => {
  const s = newCity({ sides: 4, seed: 73, project: 'either', richness: 1,
    townLimits: { actions: 2, build: 1, project: 1 } })
  while (s.round < 19) {
    for (let command; (command = M.ecoAI(s));) {
      if (command.op === 'capital') {
        assert.ok(s.round >= 4)
        assert.ok(M.ecoCount(s) >= 5)
        assert.equal(M.projectLevel(s, s.side), 3)
      }
      accept(s, command)
    }
    accept(s, { kind: 'end' })
  }
  for (const side of s.gold.keys()) {
    assert.equal(M.capitalLevel(s, side), 4)
    assert.ok(s.eco.sites.some(b => b?.side === side && b.level >= 3))
  }
  assert.equal(new Set(s.eco.capitals.map(c => c.type)).size, 3)
})

test('the Chinese and English ledger uses real orders, shows locked tiers and refreshes after spending', () => {
  for (const lang of ['zh', 'en']) {
    const s = funded()
    accept(s, build('mill'))
    nextRound(s)
    let html, dispatch
    const ui = {
      s, T: (zh, en) => lang === 'zh' ? zh : en, L: entry => entry[lang], icon: () => '',
      dialog: { querySelector: () => null, querySelectorAll: () => [], scrollTop: 0 },
      box: (_, title, content) => { html = title + content },
      bind: callback => { dispatch = callback },
      act: (command, refresh) => { accept(s, command); refresh(ui) },
    }
    const click = eco => {
      assert.ok(html.includes('data-eco="' + eco + '"'))
      const button = { dataset: { eco } }
      dispatch({ target: { closest: () => button }, stopPropagation() {} })
    }
    M.showEconomy(ui)
    click('tab:capital')
    assert.ok(!/undefined|NaN/.test(html))
    assert.match(html, lang === 'zh' ? /选定并升级/ : /Choose & upgrade/)
    for (const route of Object.values(M.capitalPaths)) {
      assert.ok(html.includes(route.name[lang]))
      for (const stage of route.stages) assert.ok(html.includes(stage.name[lang]))
    }
    click('capital:haven')
    assert.ok(html.includes(M.capitalPaths.haven.stages[0].name[lang]))
    assert.match(html, lang === 'zh' ? /主动治疗 \+2/ : /\+2 HP per healing spell/)
    assert.match(html, /2\/4/)
    assert.ok(!html.includes('data-eco="capital:citadel"'))
    nextRound(s)
    click('tab:city')
    click('upgrade:mill:' + M.economy.plotIndex(s, 'mill') + ':1')
    assert.ok(html.includes(M.ecoBuildings.mill.choices[0].upgrades[0].name[lang]))
    nextRound(s)
    M.ecoStock(s).stone = 0
    M.showEconomy(ui)
    assert.match(html, lang === 'zh' ? /还缺石料 6/ : /Short by Stone 6/)
    M.ecoStock(s).stone = 20
    M.showEconomy(ui)
    click('upgrade:mill:' + M.economy.plotIndex(s, 'mill') + ':1')
    assert.match(html, lang === 'zh' ? /需要主城 Ⅲ 级/ : /Requires capital Ⅲ/)
    click('require:capital')
    assert.match(html, /eco-skyline/)
  }
})
