import assert from 'node:assert/strict'
import test from 'node:test'
import '../games/mistvale/atlas-v2.js'
import '../games/mistvale/units.js'
import '../games/mistvale/abilities.js'
import '../games/mistvale/campaign.js'
import '../games/mistvale/items.js'
import '../games/mistvale/engine.js'

const M = globalThis.MV
const start = bag => M.newGame(0, 2026, [], bag)
const byType = (s, type, side = 0) => s.units.find(u => u.type === type && u.side === side)
const roundTrip = s => JSON.parse(JSON.stringify(s))
function act(s, command) {
  const events = M.act(s, command)
  assert.ok(events, 'Unexpected rejection of ' + JSON.stringify(command))
  assert.ok(M.valid(roundTrip(s)), 'Invalid save after ' + JSON.stringify(command))
  return events
}
function reject(s, command) {
  const copy = roundTrip(s)
  assert.equal(M.act(s, command), null)
  assert.deepEqual(s, copy)
}
const move = (s, unit, x, y) => act(s, { kind: 'move', id: unit.id, x, y })
const travel = (s, unit) => act(s, { kind: 'travel', id: unit.id })
const equip = (s, unit, item) => act(s, { kind: 'equip', id: unit.id, item })
const use = (s, unit, item) => act(s, { kind: 'use', id: unit.id, item })
function waitRound(s) {
  act(s, { kind: 'end' })
  act(s, { kind: 'end' })
}

test('the three fragments reveal the chest, with or without a unit waiting there', () => {
  const chest = M.previousChapters[0].treasure
  for (const waitOnChest of [true, false]) {
    const s = M.oldFord(1, 2026)
    const guard = byType(s, 'infantry'), scout = byType(s, 'archer'), priest = byType(s, 'priest')
    move(s, guard, 5, 5)
    if (waitOnChest) move(s, guard, chest.x, chest.y)
    move(s, scout, 2, 4)
    travel(s, scout)
    move(s, scout, 5, 4)
    move(s, priest, 5, 7)
    travel(s, priest)
    waitRound(s)
    assert.equal(M.fragments(s), 2)
    assert.equal(M.lootAt(s, chest), undefined)
    assert.equal(s.opened, false)
    assert.deepEqual(s.bag, {})

    // The UI keeps the previous snapshot as the one-step movement undo.
    const undo = roundTrip(s)
    const last = move(s, priest, 6, 5)
    assert.equal(M.fragments(s), 3)
    assert.equal(s.opened, waitOnChest)
    assert.equal(M.fragments(undo), 2)
    assert.equal(undo.opened, false)
    assert.deepEqual(undo.bag, {})
    assert.deepEqual(move(undo, priest, 6, 5), last)
    assert.deepEqual(undo, s)
    if (!waitOnChest) {
      assert.deepEqual(M.lootAt(s, chest), chest)
      move(s, guard, chest.x, chest.y)
    } else {
      assert.equal(last.at(-1).id, guard.id)
      assert.equal(last.at(-1).item, 'crown')
    }
    assert.equal(M.lootAt(s, chest), undefined)
    assert.equal(s.opened, true)
    waitRound(s)
    move(s, guard, 5, 5)
    move(s, guard, chest.x, chest.y)
    assert.deepEqual(s.bag, { crown: 1 })
    assert.equal(M.fragments(s), 3)

    equip(s, guard, 'crown')
    const carry = M.carryItems(s)
    const next = M.newGame(1, 15, M.veterans(s, [guard.id]), carry)
    assert.deepEqual(next.bag, { crown: 1 })
    assert.equal(next.units.filter(u => u.gear).length, 0)
    assert.equal(next.opened, false)
    assert.equal(M.fragments(next), 0)
    assert.ok(M.valid(roundTrip(next)))
  }
})

test('a purse or potion is picked up only by an ally, at most once, on the right layer', () => {
  const s = start()
  const lord = byType(s, 'leader')
  move(s, lord, 2, 7)
  assert.deepEqual(s.bag, { potion: 1 })
  move(s, lord, 2, 6)
  move(s, lord, 2, 7)
  assert.deepEqual(s.bag, { potion: 1 })
  const purse = M.chapters[0].loot.find(p => p.item === 'purse')
  const foe = byType(s, 'infantry', 1)
  act(s, { kind: 'end' })
  move(s, foe, purse.x, purse.y)
  assert.equal(M.lootAt(s, purse), purse)
  assert.notEqual(M.lootAt(s, { ...purse, z: 1 }), purse)
  move(s, foe, 9, 6)
  act(s, { kind: 'end' })
  const guard = byType(s, 'infantry')
  Object.assign(guard, { x: 8, y: 6 })
  const balance = s.gold[0]
  move(s, guard, purse.x, purse.y)
  assert.equal(s.gold[0], balance + 12)
  assert.equal(M.lootAt(s, purse), undefined)
  assert.equal(s.bag.purse, undefined)
})

test('gear swaps, terrain evasion, healing and promotion respect current and maximum movement', () => {
  const s = start({ boots: 1, cloak: 1, bell: 1, medal: 2, prism: 1 })
  const guard = byType(s, 'infantry'), priest = byType(s, 'priest')
  const normal = M.stats(guard)
  equip(s, guard, 'boots')
  assert.equal(guard.mp, normal.mp)
  waitRound(s)
  assert.equal(guard.mp, normal.mp + 2)
  const before = M.terrainInfo(s, guard.x, guard.y, guard)
  equip(s, guard, 'cloak')
  assert.equal(guard.mp, normal.mp)
  assert.equal(s.bag.boots, 1)
  assert.equal(M.terrainInfo(s, guard.x, guard.y, guard).defense, before.defense + 15)
  equip(s, priest, 'bell')
  guard.hp -= 20
  waitRound(s)
  assert.equal(guard.hp, normal.hp - 9)
  act(s, { kind: 'unequip', id: priest.id })
  assert.equal(s.bag.bell, 1)
  assert.equal(M.stats(priest).heal, 5)
  use(s, guard, 'medal')
  use(s, guard, 'medal')
  assert.ok(M.promotable(guard))
  equip(s, guard, 'prism')
  act(s, { kind: 'promote', id: guard.id, branch: 2 })
  assert.equal(guard.gear, 'prism')
  assert.equal(M.stats(guard).attacks[0].damage, M.stats({ ...guard, gear: undefined }).attacks[0].damage + 2)
})

test('crowns do not stack, revive stops all strikes and death returns worn gear', () => {
  for (const gear of ['phoenix', 'prism']) {
    const s = start({ crown: 2, [gear]: 1 })
    const guard = byType(s, 'infantry'), foe = byType(s, 'infantry', 1)
    move(s, guard, 8, 6)
    equip(s, guard, gear)
    const base = M.preview(s, guard.id, foe.id)
    for (const u of [byType(s, 'leader'), byType(s, 'archer')]) {
      equip(s, u, 'crown')
      const actual = M.preview(s, guard.id, foe.id)
      assert.equal(actual.attacker.base, base.attacker.base + 2)
      assert.equal(actual.attacker.multiplier, base.attacker.multiplier)
      assert.equal(actual.attacker.damage, Math.round((base.attacker.base + 2) * base.attacker.multiplier / 100))
      assert.equal(actual.defender.damage, base.defender.damage)
    }
    guard.hp = 1
    act(s, { kind: 'end' })
    const events = act(s, { kind: 'attack', id: foe.id, target: guard.id })
    // The line on the bridge strikes first. The enemy's first hit ends the duel.
    assert.deepEqual(events.slice(0,2).map(e=>e.id),[guard.id,foe.id])
    assert.equal(events[0].first.zh,'据险先击')
    if (gear === 'phoenix') {
      assert.deepEqual(events.map(e => e.kind), ['strike', 'strike', 'revive'])
      assert.equal(guard.hp, Math.ceil(M.stats(guard).hp / 2))
      assert.equal(guard.gear, undefined)
      assert.equal(s.bag.phoenix, undefined)
    } else {
      assert.deepEqual(events.map(e => e.kind), ['strike', 'strike', 'death'])
      assert.ok(!s.units.includes(guard))
      assert.equal(s.bag.prism, 1)
    }
  }
})

test('consumables are atomic, respect action state and can heal across realms', () => {
  const s = M.newGame(0, 2026, [], { hourglass: 1, elixir: 1, potion: 1, aurora: 1 }, undefined, undefined, 1, 2)
  const guard = byType(s, 'infantry'), archer = byType(s, 'archer')
  for (const item of Object.keys(s.bag)) reject(s, { kind: 'use', id: guard.id, item })
  const atCave = move(s, archer, 2, 4)
  assert.equal(atCave[0].kind, 'move')
  travel(s, archer)
  use(s, archer, 'elixir')
  assert.equal(archer.mp, M.stats(archer).mp)
  move(s, guard, 8, 6)
  act(s, { kind: 'attack', id: guard.id, target: byType(s, 'infantry', 1).id })
  use(s, guard, 'hourglass')
  assert.equal(guard.acted, false)
  assert.ok(M.targets(s, guard.id).length)
  guard.hp = archer.hp = 1
  use(s, guard, 'potion')
  assert.equal(guard.hp, 19)
  const heals = use(s, guard, 'aurora').filter(e => e.kind === 'heal')
  assert.equal(heals.length, 2)
  assert.equal(guard.hp, M.stats(guard).hp)
  assert.equal(archer.hp, 25)
  assert.deepEqual(s.bag, {})
})

test('save validation rejects impossible item records', () => {
  for (const edit of [
    s => s.opened = true, s => s.bag = { potion: -1 }, s => s.bag = { fragment: 1 },
    s => s.bag = { invalid: 1 }, s => s.taken = [0, 0], s => s.taken = [999],
    s => s.units[0].gear = 'potion', s => byType(s, 'leader', 1).gear = 'prism',
  ]) {
    const s = start()
    edit(s)
    assert.equal(M.valid(s), false)
  }
})
