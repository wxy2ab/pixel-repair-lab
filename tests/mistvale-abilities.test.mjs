import assert from 'node:assert/strict'
import test from 'node:test'
import '../games/mistvale/units.js'
import '../games/mistvale/campaign.js'
import '../games/mistvale/items.js'
import '../games/mistvale/abilities.js'
import '../games/mistvale/engine.js'
const M=globalThis.MV

const game = () => M.newGame(0, 731)
const command = (id, skill, target) => ({ kind: 'skill', id, skill, target })
function play(s, action) {
  const events = M.act(s, action)
  assert.ok(events, JSON.stringify(action))
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))))
  return events
}
const end = s => play(s, { kind: 'end' })
function rejected(s, action) {
  const snapshot = structuredClone(s)
  assert.equal(M.skillPreview(s, action.id, action.skill, action.target), null)
  assert.equal(M.act(s, action), null)
  assert.deepEqual(s, snapshot)
}
function moveUnit(u, x, y, z = 0) {
  Object.assign(u, { x, y, z })
}

test('every healer can actively treat allies at all ranks, including gear-granted healing', () => {
  const factions = new Set(), abilities = new Set(), auras = new Set()
  for (const type of M.unitTypes) {
    for (const side of [0, 1]) {
      for (const branch of [0, 1, 2]) {
        const u = { type, side, branch }
        const active = M.abilities(u)
        if (M.stats(u).heal > 0) assert.ok(active.some(id => M.skills[id].kind === 'heal'))
        else assert.ok(M.abilities({ ...u, gear: 'bell' }).some(id => M.skills[id].kind === 'heal'))
        for (const id of active) {
          const skill = M.skills[id]
          assert.ok(skill.name.zh && skill.name.en && skill.description.zh && skill.description.en)
          assert.ok(skill.reach > 0)
          assert.equal(skill.enemy, skill.kind === 'debuff')
          abilities.add(id)
          factions.add(M.clanOf(u))
        }
        const aura = M.auraOf(u)
        if (aura) {
          assert.ok(aura.reach === 1 || aura.reach === 2)
          assert.ok(aura.description.zh && aura.description.en)
          auras.add(aura.stat)
        }
      }
    }
  }
  assert.equal(factions.size, 6)
  assert.deepEqual(abilities, new Set(Object.keys(M.skills)))
  assert.deepEqual(auras, new Set(['damage', 'guard', 'accuracy', 'evade', 'physicalDefense', 'magicDefense']))
})

test('healing consumes the action, clips at max HP and honors the city bonus without touching combat RNG', t => {
  const s = game()
  const [lord, foot, archer, priest] = s.units
  const rng = s.rng
  rejected(s, command(priest.id, 'heal', lord.id))
  lord.hp = 5
  priest.hp -= 4
  foot.hp -= 2
  const base = M.skillPreview(s, priest.id, 'heal', lord.id)
  const oldBonus = M.cityBonus
  M.cityBonus = (_, side) => ({ healing: side === 0 ? 4 : 0 })
  t.after(() => { if (oldBonus) M.cityBonus = oldBonus; else delete M.cityBonus })
  const boost = M.skillPreview(s, priest.id, 'heal', lord.id)
  assert.equal(boost.amount, base.amount + 4)
  assert.equal(M.skillPreview(s, priest.id, 'heal', foot.id).amount, 2)
  assert.deepEqual(M.skillTargets(s, priest.id, 'heal'), [lord.id, foot.id])
  for (const bad of [
    command(priest.id, 'heal', priest.id), command(priest.id, 'heal', 6),
    command(archer.id, 'heal', lord.id), command(priest.id, 'heal', -1),
    command(priest.id, '__proto__', lord.id), command(priest.id, ['heal'], lord.id),
  ]) rejected(s, bad)
  priest.mp = 0
  const action = command(priest.id, 'heal', lord.id)
  assert.deepEqual(play(s, action), [{ ...action, amount: boost.amount }])
  assert.equal(lord.hp, 5 + boost.amount)
  assert.equal(priest.acted, true)
  assert.equal(priest.mp, 0)
  assert.equal(s.rng, rng)
  assert.equal(M.targets(s, priest.id).length, 0)
  rejected(s, action)
  end(s)
  assert.equal(s.skillCasts, undefined)
  rejected(s, action)
})

test('skill range checks cover layers, obstructing peaks, acted units and distant targets', () => {
  const s = game()
  const [, foot, , priest] = s.units
  const heal = command(priest.id, 'heal', foot.id)
  foot.hp--
  moveUnit(foot, 4, 6, 1)
  rejected(s, heal)
  moveUnit(foot, 8, 6)
  rejected(s, heal)
  moveUnit(priest, 9, 8)
  moveUnit(foot, 11, 9)
  assert.equal(M.distance(foot, priest), 2)
  assert.equal(M.sight(s, priest, foot), false)
  rejected(s, heal)
  moveUnit(foot, 9, 7)
  priest.acted = true
  priest.mp = 0
  rejected(s, heal)
  priest.acted = false
  play(s, heal)
  assert.equal(foot.hp, M.stats(foot).hp)
})

test('live auras support hypothetical moves and choose the strongest source per stat', () => {
  const source = (id, type, x, y, branch = 0) => ({ id, type, x, y, branch, z: 0, hp: 10, side: 0 })
  const ally = source(1, 'ironwall', 2, 6)
  const weak = source(2, 'turtle', 3, 6)
  const strong = source(3, 'ironwall', 4, 6, 1)
  const others = [source(4, 'falcon', 2, 5), source(5, 'gryphon', 1, 6), source(6, 'dryad', 2, 7, 1)]
  const s = { round: 1, side: 0, units: [ally, weak, strong, ...others] }
  const effects = M.skillEffects(s, ally)
  assert.equal(effects.guard, M.auraOf(strong).power)
  assert.equal(effects.list.length, 4)
  assert.ok(effects.accuracy > 0 && effects.evade > 0 && effects.damage > 0)
  assert.equal(M.skillEffects(s, { ...ally, z: 1 }).list.length, 0)
  assert.equal(M.skillEffects(s, { ...ally, x: 11 }).list.length, 0)
  s.units = s.units.filter(u => u.id !== strong.id)
  assert.equal(M.skillEffects(s, ally).guard, M.auraOf(weak).power)
  weak.side = 1
  assert.equal(M.skillEffects(s, ally).guard, 0)
  assert.equal(M.skillEffects(s, { ...ally, y: 5 }).guard, 0)
})

test('bonuses and penalties feed real attack forecasts, cannot be doubled and expire by target turn', () => {
  const s = game()
  const [lord, foot, archer, , , foe] = s.units
  moveUnit(foe, 4, 5)
  const before = M.preview(s, foot.id, foe.id).attacker
  play(s, command(lord.id, 'rally', foot.id))
  play(s, command(archer.id, 'mark', foe.id))
  const after = M.preview(s, foot.id, foe.id).attacker
  assert.ok(after.damage > before.damage)
  assert.ok(after.chance > before.chance)
  assert.equal(M.skillEffects(s, foot).damage, 20)
  assert.equal(M.skillEffects(s, foe).evade, -12)
  end(s)
  assert.equal(M.skillEffects(s, foe).evade, -12)
  end(s)
  rejected(s, command(lord.id, 'rally', foot.id))
  rejected(s, command(archer.id, 'mark', foe.id))
  end(s)
  assert.equal(foe.effects, undefined)
  assert.equal(M.skillEffects(s, foot).damage, 20)
  end(s)
  assert.equal(foot.effects, undefined)
  play(s, command(lord.id, 'rally', foot.id))
})

test('the priest can cleanse a healthy ally without stripping its positive effects', () => {
  const s = game()
  const [lord, foot, , priest, enemy, , enemyBow] = s.units
  moveUnit(enemy, 5, 6)
  moveUnit(enemyBow, 4, 5)
  play(s, command(lord.id, 'rally', foot.id))
  end(s)
  play(s, command(enemy.id, 'weaken', foot.id))
  play(s, command(enemyBow.id, 'mark', foot.id))
  end(s)
  assert.equal(foot.hp, M.stats(foot).hp)
  assert.equal(M.skillEffects(s, foot).damage, 0)
  assert.equal(M.skillEffects(s, foot).evade, -12)
  assert.equal(M.skillPreview(s, priest.id, 'heal', foot.id).cleanses, 2)
  assert.equal(play(s, command(priest.id, 'heal', foot.id))[0].amount, 0)
  assert.equal(M.skillEffects(s, foot).damage, 20)
  assert.equal(M.skillEffects(s, foot).evade, 0)
  assert.deepEqual(foot.effects.map(e => e.skill), ['rally'])
})

test('a late hostile cast covers the next target action even after the source leaves', () => {
  const s = game()
  const target = s.units[1], caster = s.units[6]
  moveUnit(caster, 4, 5)
  s.gold.push(0, 0)
  s.side = caster.side = 3
  const action = command(caster.id, 'mark', target.id)
  assert.ok(M.skillCast(s, action, []))
  s.units.splice(s.units.indexOf(caster), 1)
  for (const [round, side] of [[2, 0], [2, 2], [2, 3]]) {
    Object.assign(s, { round, side })
    M.skillTurn(s)
    assert.ok(M.validSkills(s))
    assert.equal(M.skillEffects(s, target).evade, -12)
  }
  Object.assign(s, { round: 3, side: 0 })
  M.skillTurn(s)
  assert.equal(M.skillEffects(s, target).evade, 0)
  assert.equal(target.effects, undefined)
})

test('the AI saves a wounded leader, sets up allies and preserves the escort and direct attacks', () => {
  const s = game()
  const [lord, foot, archer, priest, , foe] = s.units
  assert.equal(M.skillAI(s), null)
  lord.hp = 5
  const heal = command(priest.id, 'heal', lord.id)
  assert.deepEqual(M.skillAI(s), heal)
  play(s, heal)
  assert.equal(M.skillAI(s), null)
  end(s)
  end(s)
  lord.hp = M.stats(lord).hp
  moveUnit(foot, 5, 6)
  moveUnit(foe, 4, 6)
  assert.deepEqual(M.skillAI(s), command(archer.id, 'mark', foe.id))
  s.mission = { carrier: archer.id, done: [true, false] }
  assert.equal(M.skillAI(s), null)
  delete s.mission
  moveUnit(foe, 4, 4)
  assert.equal(M.skillAI(s), null)
})

test('old saves are unchanged and invalid status payloads cannot forge a combat bonus', () => {
  const s = game()
  assert.ok(M.valid(s))
  assert.ok(s.units.every(u => !Object.hasOwn(u, 'effects')))
  play(s, command(1, 'rally', 2))
  for (const edit of [
    e => { e.skill = '__proto__' }, e => { e.skill = 'heal' }, e => { e.skill = 'haze' },
    e => { e.source = 5 }, e => { e.source = 2 }, e => { e.source = -1 },
    e => { e.until = 0 }, e => { e.until = 999 }, e => { e.power = 500 },
  ]) {
    const copy = structuredClone(s)
    edit(copy.units[1].effects[0])
    assert.equal(M.valid(copy), false, String(edit))
  }
  const clone = structuredClone(s)
  clone.units[1].effects.push({ ...clone.units[1].effects[0] })
  assert.equal(M.valid(clone), false)
  s.skillCasts = -1
  assert.equal(M.valid(s), false)
})
