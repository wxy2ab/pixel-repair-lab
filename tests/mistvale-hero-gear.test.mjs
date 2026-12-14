import test from 'node:test'
import assert from 'node:assert/strict'
for (const name of ['campaign','legacy','units','creatures','abilities','heroes','studies','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library'])
  await import('../games/mistvale/'+name+'.js')

const M = globalThis.MV
const bonuses = {
  oathblade: { damage: 2, hp: 5 }, mistorb: { heal: 6, evade: 5 },
  sunlance: { damage: 3, mp: 1, hp: 6 }, moonaegis: { heal: 9, hp: 12, evade: 5, physicalDefense: 5, magicDefense: 5 },
  lionheart: { damage: 5, hp: 22, evade: 5 }, starveil: { heal: 15, evade: 15, mp: 2 },
  daystar: { damage: 5, mp: 2, hp: 10 }, nightbloom: { heal: 18, hp: 16, evade: 8 },
  jetstream: { damage: 4, mp: 3, evade: 12 },
}
const gear = Object.fromEntries(Object.keys(bonuses).map(id => [id, 1]))
function start(extra = {}) {
  const troop = { type: 'ironwall', branch: 0, xp: 0 }
  const hero = { id: 'odan', level: 1, xp: 0, talents: {} }
  const s = M.newGame(1, 781, [{ ...troop, hero }, troop], { ...gear, ...extra })
  assert.ok(M.valid(s))
  return { s, lord: s.units[0], odan: s.units.find(u => u.hero?.id === 'odan'),
    guard: s.units.find(u => u.type === 'ironwall' && !u.hero),
    enemy: s.units.find(u => u.side && u.type === 'leader') }
}
function play(s, u, item, kind = 'equip') {
  assert.ok(M.act(s, { kind, id: u.id, item }), item)
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))), item)
}

test('hero gear distinguishes a named hero from the same troop type and the player lord from the enemy lord', () => {
  const { s, lord, guard, enemy } = start({ prism: 1 })
  play(s, guard, 'prism')
  for (const item of Object.keys(gear)) {
    assert.equal(M.items[item].heroOnly, true)
    assert.match(M.items[item].desc.zh, /英雄/)
    assert.match(M.items[item].desc.en, /heroes/i)
    const snapshot = structuredClone(s)
    for (const u of [guard, enemy]) {
      assert.equal(M.usable(s, u, item), false)
      assert.equal(M.act(s, { kind: 'equip', id: u.id, item }), null)
      const forged = structuredClone(s)
      forged.units.find(v => v.id === u.id).gear = item
      assert.equal(M.validItems(forged), false)
      assert.equal(M.valid(forged), false)
    }
    assert.equal(M.act(s, { kind: 'use', id: lord.id, item }), null)
    assert.deepEqual(s, snapshot)
  }
})

test('all nine pieces apply only their listed stats to the lord and a veteran hero', () => {
  const { s, lord, odan } = start()
  for (const u of [lord, odan]) {
    const base = M.stats(u)
    for (const [item, bonus] of Object.entries(bonuses)) {
      assert.equal(M.usable(s, u, item), true)
      play(s, u, item)
      assert.equal(s.bag[item], undefined)
      const expected = structuredClone(base)
      for (const [key, amount] of Object.entries(bonus)) {
        if (key === 'damage') for (const attack of expected.attacks) attack.damage += amount
        else expected[key] = (expected[key] ?? 0) + amount
      }
      assert.deepEqual(M.stats(u), expected, item)
      assert.equal(M.abilities(u).includes('aid'), !!bonus.heal)
      assert.equal(u.hp, base.hp)
      assert.equal(u.mp, base.mp)
      play(s, u, item, 'unequip')
      assert.deepEqual(M.stats(u), base)
      assert.deepEqual(s.bag, gear)
    }
  }
})

test('swaps preserve earned HP and movement up to the new cap without refilling either', () => {
  const { s, lord } = start({ potion: 1, elixir: 1 })
  const base = M.stats(lord)
  play(s, lord, 'moonaegis')
  play(s, lord, 'potion', 'use')
  play(s, lord, 'lionheart')
  assert.equal(lord.hp, base.hp + 12)
  play(s, lord, 'sunlance')
  assert.equal(lord.hp, base.hp + 6)
  play(s, lord, 'elixir', 'use')
  play(s, lord, 'starveil')
  assert.equal(lord.hp, base.hp)
  assert.equal(lord.mp, base.mp + 1)
  play(s, lord, 'starveil', 'unequip')
  assert.equal(lord.mp, base.mp)
  assert.deepEqual(s.bag, gear)
})

test('worn and spare equipment return once to the next chapter and can change hands there', () => {
  const { s, lord, odan } = start({ lionheart: 2 })
  play(s, lord, 'starveil')
  play(s, odan, 'lionheart')
  const next = M.newGame(2, 802, M.veterans(s, [odan.id]), M.carryItems(s))
  assert.deepEqual(next.bag, { ...gear, lionheart: 2 })
  assert.ok(next.units.every(u => !u.gear))
  play(next, next.units[0], 'lionheart')
  play(next, next.units.find(u => u.hero?.id === 'odan'), 'starveil')
  assert.equal(next.bag.lionheart, 1)
  assert.equal(next.bag.starveil, undefined)
})
