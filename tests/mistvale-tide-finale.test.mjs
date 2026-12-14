import test from 'node:test'
import assert from 'node:assert/strict'

for (const name of ['campaign','tide-early','tide-middle','tide-finale','atlas-v2','legacy',
  'units','creatures','abilities','heroes','studies','hero-ai','items','scenarios','expeditions',
  'puzzles','economy','tactics','engine','operations','tide','tide-ai','wild','missions','stories','library']) {
  await import('../games/mistvale/'+name+'.js')
}
const M = globalThis.MV
const move = (id,x,y) => ({kind:'move',id,x,y})
function play(s,action) {
  const events = M.act(s,action)
  assert.ok(events, 'Action rejected '+JSON.stringify(action))
  assert.ok(M.valid(s), 'Invalid save after '+JSON.stringify(action))
  return events
}

const equip = (id,item) => ({kind:'equip',id,item})
const plans = [
  ['IX — arm the northern ranger and fly straight to the iron mine', [
    move(2,7,6),move(3,8,7),equip(6,'prism'),move(4,9,14),move(5,6,12),equip(5,'boots'),
    // The ranger counters the northern rider. Send the guard for the purse
    // so the falcon can reach island iron before the east-pier push.
    move(6,10,5),move(7,13,15),move(8,16,9),move(9,9,13)
  ]],
  ['X — occupy both lenses under the cover of a bell and a ridge archer', [
    move(2,9,7),equip(2,'prism'),move(3,5,6),equip(3,'bell'),move(4,6,12),move(5,6,4),
    move(6,10,4),move(8,8,9)
  ]],
  ['XI — fortify the middle, split supplies between west and east, and take the timber', [
    move(2,7,11),equip(2,'cloak'),move(3,15,12),equip(3,'bell'),move(4,17,8),
    {kind:'economy',op:'fortify',type:'village',x:17,y:8,z:0},move(5,21,10),
    equip(5,'prism'),move(6,27,9),move(7,13,11),move(9,8,8)
  ]],
  ['XII — avoid the exposed bridge, control crystal production and reinforce the west mine', [
    move(6,10,6),move(2,7,10),equip(3,'prism'),move(5,10,15),move(7,8,17),equip(7,'boots'),
    move(7,7,16),{kind:'travel',id:7},move(21,9,14),equip(21,'bell'),
    // The guard, healer and prism carrier hold the bank together. This
    // avoids the 14 HP ebb pulse and leaves the siren free to cross at flood.
    move(4,7,11),move(9,6,14),move(3,8,10)
  ]]
]

// Use every mobile company. On the lower level, rush the bell instead of the court.
// After the initial movement both sides may correct mistakes with identical AI.
function advance(s) {
  for(const u of s.units.filter(u=>!u.side&&u.type!=='leader')) {
    const goal=s.units.find(v=>v.side&&v.type==='leader'&&v.z===u.z) ??
      M.mapOf(s).landmarks.find(p=>p.z===u.z)
    const dist=p=>M.distance(p,goal)
    const best=M.moves(s,u.id).sort((a,b)=>dist(a)-dist(b)||a.cost-b.cost)[0]
    if(best)play(s,move(u.id,best.x,best.y))
  }
}

function replay(chapter,seed,plan) {
  const s=M.startTide(chapter,1,seed)
  if(plan)for(const action of plan)play(s,action)
  else advance(s)
  assert.equal(s.round,1)
  assert.equal(s.side,0)
  for(let n=0;n<900&&s.phase==='playing';n++) {
    const action=M.ai(s,s.side?undefined:{style:'balanced',focus:0,heroMode:'full'})
    play(s,action)
  }
  assert.notEqual(s.phase,'playing')
  if(s.phase==='won'){
    assert.equal(s.reason,'tide')
    if(chapter===8)assert.deepEqual(s.tide.cargo,[3,3,3])
    if(chapter===9)assert.equal(s.tide.mirrors,3)
    if(chapter===10)assert.ok(s.tide.saved>=8 && s.tide.missed<=2)
    if(chapter===11){
      assert.equal(s.tide.tuned,3)
      assert.ok(!s.units.some(u=>u.side&&u.type==='leader'))
    }
  }
  return s.phase==='won'
}

for(const [i,[name,plan]] of plans.entries())test(name,t=>{
  const wins=steps=>[2026,2027,2028,2029,2030].filter(seed=>replay(i+8,seed,steps)).length
  const direct=wins(),prepared=wins(plan)
  t.diagnostic('Wins in five paired starts. Direct '+direct+', prepared '+prepared)
  assert.ok(prepared>=3)
  assert.ok(prepared>direct)
})
