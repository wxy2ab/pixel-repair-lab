import test from 'node:test'
import '../games/mistvale/atlas-v2.js'
import assert from 'node:assert/strict'
import '../games/mistvale/campaign.js'
import '../games/mistvale/units.js'
import '../games/mistvale/creatures.js'
import '../games/mistvale/abilities.js'
import '../games/mistvale/items.js'
import '../games/mistvale/engine.js'

const M = globalThis.MV
const kinds = [
  'briarhart', 'mossbuck', 'mistlynx', 'shadefox', 'tidewyrm', 'shellback',
  'slagboar', 'emberlizard', 'glowmoth', 'lanternbee', 'stormrook', 'galeowl',
  'prismguard', 'shardling', 'capwarden', 'sporeling', 'duneserpent', 'sunscarab',
]
const game = () => M.newGame(0, 731)
function companion(s, type, branch = 0) {
  const u = s.units.find(u => !u.side && u.type === 'infantry')
  Object.assign(u, { type, branch })
  const { hp, mp } = M.stats(u)
  Object.assign(u, { hp, mp })
  return u
}

test('creature roster adds independent bilingual companions without opening free recruitment', () => {
  assert.deepEqual(Object.keys(M.creatures), kinds)
  assert.equal(new Set(M.unitTypes).size, M.unitTypes.length)
  assert.equal(M.clanUnits.length, 16)
  const s = game()
  const cell = M.recruitCells(s)[0]
  assert.ok(cell)
  const original = structuredClone(s)
  const names = new Set()
  for (const type of kinds) {
    assert.ok(M.unitTypes.includes(type))
    assert.ok(!M.clanUnits.includes(type))
    assert.ok(!M.recruitTypes(s).includes(type))
    assert.equal(M.act(s, { kind: 'recruit', type, ...cell }), null)
    const species = M.creatures[type]
    assert.ok(species.lore.zh && species.lore.en)
    assert.deepEqual(species.name, species.ranks[0].name)
    assert.equal(species.colors.length, 3)
    assert.ok(species.colors.every(value => /^#[a-f0-9]{6}$/i.test(value)))
    for (const r of species.ranks) {
      assert.ok(r.name.zh && r.name.en)
      assert.ok(!names.has(r.name.en))
      names.add(r.name.en)
    }
  }
  assert.equal(names.size, 54)
  assert.deepEqual(s, original)
})

test('each rank keeps the designated formation and mobility but uses its own attacks and growth', () => {
  for (const type of kinds) {
    const { base, ranks } = M.creatures[type]
    assert.equal(ranks.length, 3)
    for (const branch of [0, 1, 2]) for (const side of [0, 1]) {
      const u = { type, side, branch }
      const model = { type: base, side, branch }
      const r = M.stats(u)
      assert.deepEqual(r, ranks[branch])
      assert.deepEqual(r.mobility, M.stats(model).mobility)
      assert.equal(r.role, M.formation(u))
      assert.equal(M.formation(u), M.formation(model))
      assert.equal(M.clanOf(u), M.clanOf(model))
      assert.deepEqual(M.groundFor(u), M.groundFor(model))
      for (const code of '.frhwkv') assert.equal(M.groundPower(u, code), M.groundPower(model, code))
      assert.equal(r.cost, 0)
      assert.equal(r.xp, 12)
      assert.equal(r.reach, Math.max(...r.attacks.map(a => a.reach)))
      assert.ok(!branch || r.hp > ranks[0].hp)
      assert.ok(M.abilities(u).length || M.auraOf(u))
      if (r.heal) assert.ok(M.abilities(u).some(id => M.skills[id].kind === 'heal'))
      for (const a of r.attacks) {
        assert.ok(a.name.zh && a.name.en && M.roles[a.school])
        assert.ok(a.strikes > 0 && a.damage > 0)
        assert.ok(a.range === 'melee' ? a.reach === 1 : a.range === 'ranged' && a.reach >= 2)
        assert.ok(Number.isInteger(M.matchup(a, model)))
      }
    }
  }
})

test('ground, amphibious and hovering creatures have distinct landing and crossing rules', () => {
  const s = M.oldFord(1, 731)
  const water = { x: 7, y: 0, z: 0 }
  assert.ok(M.waterKind(s, water.x, water.y))
  for (const type of kinds) {
    const u = { type, side: 0, branch: 0 }
    const holds = ['tidewyrm', 'shellback', 'glowmoth', 'lanternbee', 'stormrook', 'galeowl', 'shardling'].includes(type)
    assert.equal(M.canStand(s, water, u), holds)
  }
  const cave = M.atLayer(s, 1)
  const y = cave.tiles.findIndex(row => row.includes('w'))
  assert.ok(y >= 0)
  const x = cave.tiles[y].indexOf('w')
  assert.equal(M.terrainInfo(s, x, y, { type: 'glowmoth', side: 0 }, 1).transit, true)
  assert.equal(M.terrainInfo(s, x, y, { type: 'tidewyrm', side: 0 }, 1).cost, Infinity)
  assert.equal(M.terrainInfo(s, 4, 5, { type: 'mistlynx', side: 0 }).cost, 1)
})

test('all companions support promotion, save validation and regular attack previews', () => {
  for (const type of kinds) for (const branch of [1, 2]) {
    const s = game(), ally = companion(s, type)
    const target = s.units.find(u => u.side && u.type === 'infantry')
    Object.assign(target, { x: 4, y: 5 })
    ally.xp = 12
    assert.ok(M.promotable(ally))
    const events = M.act(s, { kind: 'promote', id: ally.id, branch })
    assert.ok(events)
    assert.equal(ally.hp, M.creatures[type].ranks[branch].hp)
    assert.equal(ally.branch, branch)
    for (const index of M.stats(ally).attacks.keys()) {
      assert.ok(M.preview(s, ally.id, target.id, index)?.attacker.damage > 0)
    }
    assert.ok(M.valid(JSON.parse(JSON.stringify(s))))
  }
})

test('a promoted companion can wear gear and join the next chapter as a veteran', () => {
  const s = game(), lynx = companion(s, 'mistlynx', 2)
  const original = M.stats(lynx).attacks[0].damage
  s.bag.prism = 1
  assert.ok(M.act(s, { kind: 'equip', id: lynx.id, item: 'prism' }))
  assert.equal(M.stats(lynx).attacks[0].damage, original + 2)
  const next = M.newGame(1, 732, M.veterans(s, [lynx.id]), M.carryItems(s))
  const veteran = next.units.find(u => !u.side && u.type === lynx.type)
  assert.equal(veteran.branch, 2)
  assert.equal(veteran.hp, M.stats(veteran).hp)
  assert.equal(M.stats(veteran).attacks[0].damage, original)
  assert.equal(next.bag.prism, 1)
  assert.ok(M.valid(next))
})

test('new creature spells interact with standard marks, active healing and passive protection', () => {
  const s = game(), wyrm = companion(s, 'tidewyrm')
  const enemy = s.units.find(u => u.side && u.type === 'infantry')
  Object.assign(enemy, { x: 4, y: 5 })
  const bow = s.units.find(u => !u.side && u.type === 'archer')
  assert.ok(M.skillTargets(s, bow.id, 'mark').includes(enemy.id))
  assert.ok(M.act(s, { kind: 'skill', skill: 'wake', id: wyrm.id, target: enemy.id }))
  assert.equal(M.skillEffects(s, enemy).evade, -10)
  assert.equal(M.skillPreview(s, bow.id, 'mark', enemy.id), null)
  assert.ok(M.valid(s))

  const t = game(), deer = companion(t, 'briarhart')
  const priest = t.units.find(u => !u.side && u.type === 'priest')
  priest.hp -= 6
  assert.equal(M.skillPreview(t, deer.id, 'dewdrop', priest.id).amount, 6)
  assert.ok(M.act(t, { kind: 'skill', skill: 'dewdrop', id: deer.id, target: priest.id }))
  assert.equal(priest.hp, M.stats(priest).hp)
  assert.ok(M.skillEffects(t, priest).evade > 0)
  assert.ok(M.valid(t))

  const q = game(), boar = companion(q, 'slagboar')
  assert.equal(M.skillEffects(q, boar).guard, 0)
  assert.equal(M.skillEffects(q, q.units.find(u => u.type === 'priest' && !u.side)).guard, 12)
})
