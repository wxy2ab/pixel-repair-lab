import test from 'node:test'
import assert from 'node:assert/strict'

for (const file of ['campaign','legacy','units','creatures','abilities','heroes','studies','hero-ai','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library']) {
  await import('../games/mistvale/' + file + '.js')
}
const M = globalThis.MV
const move = (id,x,y) => ({kind:'move',id,x,y})
import { openings as plannedOrders } from './mistvale-openings.mjs'

// Each pair changes only the opening orders. Same map, starting company,
// standard difficulty, seed and follow-up policy. No veterans or free items.
const openings = [
  {
    chapter:2, name:'hold both bridges under covering fire instead of charging the banks',
    direct:[move(2,2,6),move(3,12,6),move(4,3,6),move(6,11,6)],
    // Reserve a line unit on the northern wall to protect the lord.
    planned:[...plannedOrders[2],{kind:'recruit',type:'infantry',x:7,y:5,z:0}],
  },
  {
    chapter:3, name:'send the rune apprentice with the prism around the canyon crossfire',
    direct:[move(4,9,7),move(2,8,7),move(3,7,7),move(6,6,7)],
    planned:plannedOrders[3],
  },
  {
    chapter:4, name:'collect the cloak for the exposed courier before picking up the dispatch',
    direct:[move(2,6,9),move(3,7,5)],
    planned:plannedOrders[4],
  },
  {
    chapter:7, name:'arm the siren before approaching the guarded Clay bell',
    direct:[move(2,9,7),move(3,7,7),move(4,8,7)],
    planned:plannedOrders[7],
  },
]

function begin(chapter,seed,orders) {
  const s = M.startClassic(chapter-1,1,seed)
  for (const cmd of orders) assert.ok(M.act(s,cmd),JSON.stringify(cmd))
  assert.equal(s.round,1)
  assert.equal(s.side,0)
  assert.ok(M.valid(s))
  return s
}

function finish(s,idle=false) {
  for (let i=0; i<700 && s.phase==='playing'; i++) {
    const command = s.side ? M.ai(s) : idle ? {kind:'end'} :
      M.ai(s,{style:'balanced',focus:0,heroMode:'manual'})
    assert.ok(M.act(s,command),JSON.stringify(command))
  }
  assert.notEqual(s.phase,'playing')
  assert.ok(M.valid(s))
  return s.phase==='won'
}

test('Moonshade separates the lamp guard on the bridge from the time bonus on the ridge',()=>{
  const s=begin(2,2026,plannedOrders[2])
  const guard=s.units.find(u=>u.id===3),bow=s.units.find(u=>u.id===6)
  assert.equal(guard.type,'lamplancer')
  assert.equal(M.distance(guard,bow),1)
  const dawn=M.preview(s,bow.id,11,0).attacker
  s.round=2
  assert.equal(M.watchBonus(s,guard),0)
  assert.equal(M.watchBonus(s,bow),2)
  const day=M.preview(s,bow.id,11,0).attacker
  assert.equal(day.crit,dawn.crit+2)
  assert.ok(day.damage>dawn.damage)
})

test('Redglass forces a choice between assaulting an air screen and flanking it with a caster',()=>{
  const s=begin(3,2026,plannedOrders[3])
  const guard=s.units.find(u=>u.type==='boltguard'&&u.side)
  const wall=s.units.find(u=>u.type==='ironwall'&&u.x===10)
  const mage=s.units.find(u=>u.type==='runist'&&!u.side)
  assert.equal(M.distance(guard,wall),2)
  assert.equal(mage.gear,'prism')
  const wing=M.spawn(s,{x:9,y:7,z:0,side:0,type:'rider'})
  const forecast=(a,b)=>M.forecast(s,a,b,M.stats(a).attacks[0]).attacker
  const cover=p=>p.tactics.find(r=>r.label.en==='Sky cover')?.percent
  assert.equal(cover(forecast(wing,wall)),-20)
  assert.equal(cover(forecast(mage,guard)),undefined)
  assert.equal(M.preview(s,mage.id,guard.id,0).attacker.damageType,'magic')
  assert.equal(M.mapOf(s).tiles[guard.y][guard.x],'h')
})

test('Moonshade has two bridge choke points with uphill bow positions covering both riders', () => {
  const s = begin(2,2026,openings[0].planned)
  for (const [line,archer,rider] of [[2,4,8],[3,6,11]]) {
    const u = s.units.find(v=>v.id===line)
    assert.equal(M.mapOf(s).tiles[u.y][u.x],'b')
    const duel = M.preview(s,archer,rider,0)
    assert.ok(duel.attacker.ground>0)
    assert.ok(duel.attacker.counter>0)
    assert.equal(duel.defender,null)
  }
})

test('a lone Sunwing cannot fly straight through the ambush with the dispatch', () => {
  const s = begin(4,2026,[{kind:'recruit',type:'sunwing',x:3,y:9}])
  const wing = s.units.find(u=>u.type==='sunwing')
  function skipToNextTurn() {
    assert.ok(M.act(s,{kind:'end'}))
    for (let i=0; i<50 && s.side; i++) assert.ok(M.act(s,M.ai(s)))
    assert.equal(s.side,0)
  }
  skipToNextTurn()
  assert.ok(M.act(s,move(wing.id,6,9)))
  assert.equal(s.dispatch.carrier,wing.id)
  assert.ok(wing.acted)
  skipToNextTurn()
  assert.equal(s.units.includes(wing),false)
  assert.deepEqual(s.dispatch,{carrier:0,step:0})
  assert.ok(M.valid(s))
})

for (const {chapter,name,direct,planned} of openings) {
  test('chapter '+chapter+' on standard difficulty — '+name, t => {
    const idle = begin(chapter,2026,[])
    assert.equal(finish(idle,true),false)
    assert.ok(idle.round < M.mapOf(idle).limit,'An undefended company must fall before timeout')
    const seeds = [2026,2027,2028,2029,2030]
    const wins = orders => seeds.filter(seed=>finish(begin(chapter,seed,orders))).length
    const rushWins = wins(direct), tacticalWins = wins(planned)
    t.diagnostic('Wins in '+seeds.length+' paired games, direct '+rushWins+', planned '+tacticalWins)
    assert.ok(tacticalWins>=3,'A planned opening must be reproducible')
    assert.ok(tacticalWins>rushWins,'The tactical opening should outperform a direct rush')
  })
}
