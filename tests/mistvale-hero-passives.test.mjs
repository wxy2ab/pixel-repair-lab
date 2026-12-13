import test from 'node:test'
import assert from 'node:assert/strict'
for (const name of ['campaign','legacy','units','creatures','abilities','heroes','studies','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library'])
  await import('../games/mistvale/'+name+'.js')

const M = globalThis.MV
// Pinned origins are also a check that existing veterans keep their birth traits.
function battle(origin) {
  const s = M.newGame(0, 2026)
  s.hired = ['odan']
  const u = M.spawn(s, {...M.recruitCells(s)[0], type:'ironwall', side:0,
    hero:{id:'odan', origin, level:1, xp:0, talents:{}}, learned:['impact']})
  const foe = s.units.find(v => v.side && v.type === 'infantry')
  Object.assign(foe, {x:3, y:5, hp:1})
  assert.equal(M.distance(u,foe),1)
  assert.ok(M.valid(s))
  return {s,u,foe}
}

test('three accuracy traits stack with combat protection in forecasts for both sides', () => {
  const {s,u,foe} = battle(354)
  const {attacker,defender} = M.forecast(s,u,foe,M.stats(u).attacks[0])
  assert.equal(attacker.accuracy,6+7+5)
  assert.equal(defender.guard,9)
  const reverse = M.forecast(s,foe,u,M.stats(foe).attacks[0])
  assert.equal(reverse.attacker.guard,9)
  assert.equal(reverse.defender.accuracy,18)
})

test('Moss breath and Oath of stone heal only at the start of the hero’s turn, capped at full HP', () => {
  const {s,u} = battle(365)
  const full = u.hp
  u.hp -= 11
  for (const n of [9,2,0]) {
    const before = u.hp
    M.act(s,{kind:'end'})
    assert.equal(u.hp,before)
    const events = M.act(s,{kind:'end'})
    assert.equal(u.hp,before+n)
    assert.deepEqual(events.filter(e=>e.id===u.id && e.kind==='heal').map(e=>e.amount),n ? [n] : [])
    assert.ok(M.valid(s))
  }
  assert.equal(u.hp,full)
})

test('Crimson pact heals on a killing cast and consumes the action', () => {
  const {s,u,foe} = battle(36)
  const full = u.hp
  u.hp -= 20
  const events = M.act(s,{kind:'skill',skill:'impact',id:u.id,target:foe.id})
  assert.deepEqual(events.map(e=>e.kind),['skill','death','heal'])
  assert.equal(events.at(-1).amount,16)
  assert.equal(u.hp,full-4)
  assert.ok(u.acted && M.valid(s))
})

test('Crimson pact works on a counter, respects max HP and ignores Phoenix revivals', () => {
  const hit = {strikes:1,damage:2,chance:100,range:'melee'}
  const {s,u,foe} = battle(36)
  const full = u.hp
  const events = []
  M.fight(s,foe,u,{attacker:hit,defender:hit},events)
  assert.equal(u.hp,full)
  assert.deepEqual(events.filter(e=>e.kind==='heal').map(e=>e.amount),[2])
  assert.ok(M.valid(s))
  const other = battle(36)
  other.foe.gear = 'phoenix'
  const before = other.u.hp -= 18
  const revived = []
  M.fight(other.s,other.u,other.foe,{attacker:hit,defender:null},revived)
  assert.ok(revived.some(e=>e.kind==='revive'))
  assert.ok(!revived.some(e=>e.kind==='heal'))
  assert.equal(other.u.hp,before)
})
