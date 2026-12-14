import assert from 'node:assert/strict'
import test from 'node:test'

for (const file of ['campaign', 'units', 'creatures', 'abilities', 'heroes', 'studies', 'items',
  'scenarios', 'expeditions', 'puzzles', 'economy', 'tactics', 'engine', 'operations', 'wild',
  'world', 'domains', 'fog', 'gear-advisor']) await import('../games/mistvale/' + file + '.js')

const M = globalThis.MV
const equipment = Object.keys(M.items).filter(id => M.items[id].kind === 'equip')
const troop = (type, branch = 0) => ({ type, branch, side: 0 })
const hero = (id, type) => ({ ...troop(type), hero: { id, origin: 88, level: 12, xp: 0, talents: {} } })
const score = (item, unit, state) => M.gearAdvisor(state, unit, item).score

test('every wearable piece has a positive integer rating and a short bilingual reason', () => {
  const units = [...M.unitTypes.flatMap(type => [0, 1, 2].map(n => troop(type, n))), hero('mira', 'coral')]
  for (const unit of units) {
    for (const id of equipment) {
      const { score, reason } = M.gearAdvisor(null, unit, id)
      if (M.items[id].heroOnly && unit.type !== 'leader' && !unit.hero) assert.equal(score, 0)
      else {
        assert.ok(Number.isSafeInteger(score) && score > 0, unit.type + ' ' + id)
        assert.ok(reason.zh && reason.zh.length <= 24 && reason.en && reason.en.length <= 58, id)
      }
    }
  }
  for (const id of [undefined, null, 'unknown', 'potion', 'fragment', 'hourglass'])
    assert.equal(score(id, troop('leader')), 0)
  assert.equal(score('prism', null), 0)
  assert.equal(score('prism', { ...troop('archer'), side: 1 }), 0)
  assert.equal(score('prism', { ...troop('stormrook'), wild: 1 }), 0)
})

test('multi-strike, mobile, support and defensive units favor complementary equipment', () => {
  const rider = troop('rider'), archer = troop('archer'), healer = troop('priest'), tank = troop('ironwall')
  assert.ok(score('prism', archer) > score('prism', rider))
  assert.ok(score('boots', rider) > score('boots', archer))
  assert.ok(score('cloudstep', rider) > score('cloudstep', healer))
  assert.ok(score('bell', healer) > score('bell', tank))
  assert.ok(score('starlamp', healer) > score('starlamp', rider))
  assert.ok(score('drakeplate', tank) > score('drakeplate', archer))
  const support = hero('mira', 'coral'), guard = hero('odan', 'ironwall')
  assert.ok(score('starveil', support) > score('lionheart', support))
  assert.ok(score('lionheart', guard) > score('starveil', guard))
  assert.ok(score('mistorb', support) > score('mistorb', guard))
  assert.ok(score('oathblade', guard) > score('oathblade', support))
  const lord = troop('leader')
  for (const relic of ['crown', 'phoenix']) {
    assert.ok(score(relic, lord) > score('lionheart', lord))
    assert.ok(score(relic, lord) > score(relic, archer))
  }
  assert.ok(score('phoenix', { ...guard, hp: 1 }) > score('phoenix', guard))
})

test('replacing a hero attack, adding strikes and tempering alter the actual gains', () => {
  const heroUnit = hero('odan', 'ironwall')
  const bonded = { ...heroUnit, hero: { ...heroUnit.hero, bond: { type: 'archer', branch: 0 } } }
  const trained = { ...bonded, training: { skill: 'flurry' } }
  const tempered = { ...trained, training: { ...trained.training, temper: true } }
  assert.ok(score('prism', bonded) > score('prism', heroUnit))
  assert.ok(score('prism', trained) > score('prism', bonded))
  assert.ok(score('prism', tempered) > score('prism', trained))
  const { reason } = M.gearAdvisor(null, tempered, 'prism')
  assert.match(reason.zh, /5 击.*\+3/)
  assert.match(reason.en, /5 strikes.*\+3/)
})

test('a visible melee swarm helps drakeplate, a hidden attacker or bystander does not', () => {
  const s = M.newGame(0, 2026), unit = s.units[1], attacker = s.units[5], support = s.units[6]
  Object.assign(attacker, { x: 5, y: 6 })
  const isolated = score('drakeplate', unit, s)
  Object.assign(support, { x: 4, y: 5 })
  assert.ok(score('drakeplate', unit, s) > isolated)
  const map = M.atLayer(s, 0), mask = Array(map.w * map.h).fill('0')
  for (const foe of [attacker, support]) {
    const fog = mask.slice()
    fog[foe.x + foe.y * map.w] = '1'
    s.fog = [fog.join('')]
    assert.equal(score('drakeplate', unit, s), isolated)
  }
})

test('ratings ignore the old slot, respect nearby wounds, and never alter game state', () => {
  const s = M.newGame(0, 2026), unit = s.units[0], neighbor = s.units[3]
  const healthy = score('bell', unit, s)
  neighbor.hp = 1
  assert.ok(score('bell', unit, s) > healthy)
  const ratings = () => equipment.map(id => M.gearAdvisor(s, unit, id))
  const emptySlot = ratings()
  for (const item of ['bell', 'starveil', 'lionheart', 'crown']) {
    unit.gear = item
    const before = structuredClone(s)
    assert.deepEqual(ratings(), emptySlot)
    assert.deepEqual(ratings(), emptySlot)
    assert.deepEqual(s, before)
  }
})
