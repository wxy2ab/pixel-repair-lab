import test from 'node:test'
import assert from 'node:assert/strict'

for(const name of ['campaign','dusk','dusk-early','dusk-middle','dusk-finale','atlas-v2','legacy','units',
  'creatures','abilities','heroes','studies','hero-ai','items','scenarios','expeditions','puzzles','economy',
  'tactics','engine','operations','chronicles','wild','missions','stories','library','transport','domains',
  'world','fog-chapters','fog'])await import('../games/mistvale/'+name+'.js')

const M=globalThis.MV
const start=(i,seed=2026)=>M.startBook('dusk',i-1,1,seed)
const balanced={style:'balanced',focus:0,heroMode:'full'}
const unit=(s,id)=>s.units.find(u=>u.id===id)
const typeAt=(s,x,y)=>s.units.find(u=>u.x===x&&u.y===y)?.type
const order=s=>M.bookOf(s).ai(s)
function step(s,a){
  assert.ok(M.act(s,a),'Illegal action '+JSON.stringify(a))
  assert.ok(M.valid(s),'Invalid state after '+JSON.stringify(a))
}
const go=(s,id,x,y)=>step(s,{kind:'move',id,x,y})
const hit=(s,id,target)=>step(s,{kind:'attack',id,target})
const end=s=>step(s,{kind:'end'})
// Project a possible attack without moving the actual enemy or rolling a hit.
function approach(s,id,x,y,target){
  const u={...unit(s,id),x,y}
  const attack=M.stats(u).attacks[0], victim=unit(s,target)
  assert.ok(M.inReach(s,u,victim,attack.reach))
  return M.forecast(s,u,victim,attack)
}

test('II — the owl can reach a safe wooded listening point before the boltguard',()=>{
  const s=start(2)
  go(s,5,11,11)
  assert.equal(typeAt(s,11,11),'wispwing')
  assert.equal(M.mapOf(s).tiles[11][11],'f')
  const guard=s.units.find(u=>u.type==='boltguard')
  assert.ok(M.distance(guard,unit(s,5))>M.stats(guard).reach)
  end(s)
  assert.deepEqual(s.quest,{mask:4,alarms:0})
})

test('III — the village Sentinel shields the signer’s healer from a mounted bow',()=>{
  const s=start(3)
  go(s,7,16,10)
  go(s,8,16,11)
  assert.equal(M.mapOf(s).tiles[11][16],'f')
  assert.equal(unit(s,14).type,'outrider')
  const shot=approach(s,14,16,8,8).attacker
  assert.equal(shot.guard,10)
  assert.ok(shot.tactics.some(t=>t.percent<0))
})

test('IV — hold all three furnaces and station the nearest mage at the rear village',()=>{
  const s=start(4)
  for(let j=0;j<4;j++)step(s,order(s))
  assert.equal(typeAt(s,12,8),'gravepike')
  assert.equal(typeAt(s,11,10),'mage')
  assert.equal(unit(s,7).x,15,'keep the eastern mage on its flank')
  end(s)
  end(s)
  assert.equal(s.quest.steam,3)
})

test('V — secure both producers on the way to the ports and brace beside the quarry bow',()=>{
  const s=start(5)
  for(let j=0;j<4;j++)step(s,order(s))
  assert.deepEqual(s.eco.owners.slice(0,2),[0,0])
  assert.equal(typeAt(s,11,4),'archer')
  assert.equal(typeAt(s,10,15),'archer')
  assert.equal(typeAt(s,11,15),'gravepike')
  const reply=approach(s,11,12,15,7).defender
  assert.ok(reply.counter>0)
  assert.ok(reply.tactics.some(t=>t.percent===20))
})

test('VI — a spell beats four physical shots against the same armor from the same bridge',()=>{
  const s=start(6), bow=start(6)
  go(s,5,9,11)
  go(bow,2,9,11)
  const cold=M.preview(s,5,12).attacker, arrows=M.preview(bow,2,12).attacker
  assert.ok(cold.counter>0&&arrows.counter<0)
  assert.ok(cold.chance*cold.damage*cold.strikes>arrows.chance*arrows.damage*arrows.strikes)
  hit(s,5,12)
  assert.deepEqual(order(s),{kind:'recall',id:5})
  step(s,order(s))
  end(s)
  end(s)
  assert.equal(s.quest.mask,4)
})

test('VI — opening with the owl and handing off to the AI keeps all three rubbings attainable',()=>{
  for(let seed=2026;seed<=2033;seed++){
    const s=start(6,seed)
    go(s,5,9,11)
    hit(s,5,12)
    if(s.quest.bearer)step(s,order(s))
    for(let i=0;i<500&&s.phase==='playing';i++)step(s,M.ai(s,s.side?undefined:balanced))
    assert.equal(s.phase,'won','Bridge opening, seed '+seed)
    assert.equal(s.quest.mask,7)
  }
})

test('VI — saving the bridge until dusk rewards isolating the heavy guard',()=>{
  const s=start(6)
  // Stationary defenders isolate time of day from enemy movement.
  for(const [x,y,target] of [[8,4,10],[9,7,11]]){
    go(s,6,x,y)
    hit(s,6,target)
    step(s,order(s))
    end(s)
    end(s)
  }
  assert.equal(s.quest.mask,3)
  go(s,5,9,11)
  assert.ok(M.preview(s,5,12).attacker.tactics.some(t=>t.percent===16))
  hit(s,5,12)
  step(s,order(s))
  end(s)
  end(s)
  assert.equal(s.phase,'won')
})

test('VIII — the owl retires after raiding the armored inner toll guard',()=>{
  const s=start(8)
  go(s,11,16,9)
  assert.ok(M.preview(s,11,17).attacker.counter>0)
  hit(s,11,17)
  assert.deepEqual(order(s),{kind:'recall',id:11})
  step(s,order(s))
  assert.equal(typeAt(s,16,12),'wispwing')
})

test('X — the north village grants Soul anchor within Gravewatch range',()=>{
  const s=start(10)
  go(s,8,10,9)
  go(s,4,11,9)
  end(s)
  end(s)
  go(s,8,10,7)
  go(s,4,10,8)
  assert.equal(approach(s,14,10,6,8).attacker.guard,10)
  const mage=unit(s,8), foe={...unit(s,14),x:10,y:6}
  const spell=M.forecast(s,mage,foe,M.stats(mage).attacks[0]).attacker
  assert.ok(spell.tactics.some(t=>t.percent===12))
})

test('XI — intercept raiders while the Minute Hand sleeps and survive the rewind',()=>{
  const s=start(11)
  let interrupted=false
  for(let i=0;i<500&&s.phase==='playing';i++){
    const a=M.ai(s,s.side?undefined:balanced)
    if(!s.side&&!s.quest.awake&&a.kind==='attack'&&unit(s,a.target).type==='lamplancer'){
      assert.ok(M.landmarkDone(s,0)&&M.landmarkDone(s,2))
      interrupted=true
    }
    step(s,a)
  }
  assert.ok(interrupted&&s.quest.rewinds>0)
  assert.equal(s.phase,'won')
})

test('XII — flying back to the southern bridge preserves a previously broken seal',()=>{
  const s=start(12)
  go(s,1,7,8)
  go(s,7,13,10)
  go(s,8,14,15)
  hit(s,8,16)
  end(s)
  end(s)
  assert.equal(s.quest.runes[2],1)
  go(s,8,16,15)
  hit(s,8,17)
  step(s,{kind:'recall',id:8})
  assert.equal(typeAt(s,14,15),'wispwing')
  assert.equal(s.quest.runes[2],1)
})
