import assert from 'node:assert/strict'
import test from 'node:test'

for(const name of ['campaign','dusk','dusk-finale','atlas-v2','legacy','units','creatures','abilities','heroes','studies','hero-ai','items','scenarios','expeditions','puzzles','economy','tactics','engine','operations','chronicles','wild','missions','stories','library'])await import('../games/mistvale/'+name+'.js')
const M=globalThis.MV
const book=M.books.dusk
const ai={style:'balanced',focus:0,heroMode:'full'}
const start=(i,d=1,seed=2026,carry=[],bag={})=>M.startBook('dusk',book.chapters.findIndex(a=>a.duskIndex===i),d,seed,carry,bag)


function play(s,a){
  const events=M.act(s,a)
  assert.ok(events,'illegal order '+JSON.stringify(a))
  assert.ok(M.valid(s),'invalid state after '+JSON.stringify(a))
  return events
}
function replay(s,charge=0){
  const castle=M.mapOf(s).spawns.find(u=>u.side&&u.type==='leader')
  const used=new Set()
  for(let steps=0;steps<1300&&s.phase==='playing';steps++){
    let action
    if(!s.side&&s.round<=charge){
      for(const u of s.units){
        if(u.side||u.type==='leader'||u.acted||used.has(u.id))continue
        used.add(u.id)
        action=M.pursue(s,u,castle)
        if(action)break
      }
    }
    action??=M.ai(s,s.side?undefined:ai)
    play(s,action)
    if(action.kind==='end'){
      used.clear()
      s=JSON.parse(JSON.stringify(s))
      assert.ok(M.valid(s))
    }
  }
  assert.notEqual(s.phase,'playing')
  return s
}
for(const n of [9,10,11,12])test('Dusk '+n+' — three rounds of rushing lose ground to an objective opening',t=>{
  const victories=charge=>[2026,2027,2028].filter(seed=>replay(start(n,1,seed),charge).phase==='won').length
  const planned=victories(0),direct=victories(3)
  t.diagnostic('Tactical '+planned+'/3, rush '+direct+'/3')
  assert.ok(planned>=2&&planned>direct)
})

test('IX — every seating has exactly one solution per roll, and passing through a desk does not testify',()=>{
  for(let i=0;i<4;i++){
    const s=start(9,1,i),desks=[0,1,2,3]
    for(const truths of [2,1]){
      const claims=desks.map(j=>book.hint(s,j,(zh,en)=>en))
      const possible=desks.filter(j=>claims.filter(c=>
        c.includes('①②③④'[j])!==c.startsWith('Not')).length===truths)
      assert.equal(possible.length,1)
      const answer=possible[0],posts=M.mapOf(s).landmarks
      const u=s.units.find(v=>!v.side&&v.type==='rider'&&M.moves(s,v.id).some(q=>!M.distance(q,posts[answer])))
      assert.ok(u)
      const p=posts[answer]
      play(s,{kind:'move',id:u.id,x:p.x,y:p.y})
      assert.equal(s.quest.copies.length,2-truths)
      play(s,M.duskRecall(s,u))
      assert.equal(s.quest.copies.at(-1),answer)
      if(truths===2){play(s,{kind:'end'});play(s,{kind:'end'})}
    }
    assert.equal(s.phase,'won')
    assert.ok(!M.valid({...s,quest:{...s.quest,copies:[1,1]}}))
  }
})

test('IX — submitting two false statements burns the ledgers',()=>{
  const s=start(9,1,0)
  for(let i=0;i<2;i++){
    const p=M.mapOf(s).landmarks[0]
    const u=s.units.find(v=>!v.side&&v.type==='rider'&&M.moves(s,v.id).some(q=>!M.distance(q,p)))
    play(s,{kind:'move',id:u.id,x:p.x,y:p.y})
    play(s,M.duskRecall(s,u))
    assert.equal(s.quest.errors,i+1)
    if(i===0){play(s,{kind:'end'});play(s,{kind:'end'})}
  }
  assert.deepEqual([s.phase,s.reason],['lost','quest'])
})

test('X — beams turn as the sun moves, either side can cast shade, sealed wells are safe',()=>{
  const s=start(10),p=M.mapOf(s).landmarks[0]
  s.units=s.units.filter(u=>u.type==='leader')
  const beam=()=>book.rayCells(s).filter(c=>c.well===0)
  const source=beam()[0]
  assert.equal(source.x,p.x+1)
  M.spawn(s,{type:'infantry',side:1,...source})
  book.turn(s,[])
  assert.deepEqual(s.quest.shade,[1,0,0,0])
  assert.equal(s.quest.cracks,3)
  s.round=2
  assert.equal(beam()[0].x,p.x)
  M.spawn(s,{type:'infantry',side:0,...beam()[0]})
  book.turn(s,[])
  assert.ok(book.done(s,0))
  s.round=3
  assert.equal(beam()[0].x,p.x-1)
  assert.deepEqual(book.turn(s,[]),['lost','quest'])
  s.round=4
  assert.deepEqual(book.rayCells(s),[])
})

test('XI — the clock restores a fallen Hand, but a cloak can hide its mark',()=>{
  const s=start(11),p=M.mapOf(s).landmarks[0]
  const hand=()=>s.units.find(u=>u.guard&&!M.distance(u.guard,p))
  const old=hand()
  assert.equal(s.quest.awake,false)
  assert.equal(book.done(s,1),false)
  M.fallen(s,old,[])
  s.round=3
  book.turn(s,[])
  assert.ok(!hand())
  assert.equal(s.quest.awake,false)
  s.round=4
  const guard=M.spawn(s,{type:'infantry',side:0,...p})
  guard.gear='cloak'
  book.turn(s,[])
  assert.ok(!hand())
  assert.equal(s.quest.awake,true)
  assert.equal(book.done(s,1),false)
  assert.ok(s.units.some(u=>u.guard&&!M.distance(u.guard,M.mapOf(s).landmarks[1])))
  delete guard.gear
  s.round=8
  book.turn(s,[])
  assert.notEqual(hand().id,old.id)
  assert.ok(M.distance(hand(),p)>0)
  assert.equal(hand().hp,M.stats(hand()).hp)
  assert.equal(s.quest.rewinds,1)
})

function swear(s,index){
  const p=M.mapOf(s).landmarks[index]
  play(s,{kind:'move',id:1,x:p.x,y:p.y})
  assert.equal(s.quest.path,index+1)
  play(s,M.duskRecall(s,s.units[0]))
  assert.equal(s.quest.path,index+1)
  return s
}
test('XII — both outcomes are playable, and the choice survives recall and a save round trip',()=>{
  const endings=[]
  for(const i of [0,1]){
    const s=replay(JSON.parse(JSON.stringify(swear(start(12,1,2027),i))))
    assert.equal(s.phase,'won')
    assert.equal(s.quest.path,i+1)
    assert.deepEqual(s.quest.runes,Array(3).fill(i===0?1:3))
    assert.equal(s.units.some(u=>u.side&&u.type==='leader'),i===1)
    endings.push(book.outro(s))
  }
  for(const lang of ['zh','en'])assert.notEqual(endings[0][lang],endings[1][lang])
})
test('XII — breaking a pledge cannot claim the other ending',()=>{
  const s=swear(start(12),1)
  M.fallen(s,s.units.find(u=>u.side&&u.type==='leader'),[])
  M.operationAfter(s,{kind:'attack'},[])
  assert.deepEqual([s.phase,s.reason],['lost','quest'])
  assert.ok(M.valid(s))
})

for(const d of [1,2])test('Duskborn veteran replay through the four final chapters at difficulty '+d,t=>{
  let party=[],bag={},rounds=0
  for(let i=9;i<=12;i++){
    const s=start(i,d,2026,party,bag)
    assert.deepEqual(s.bag,bag)
    // Focus the armoured Hand with two mages. Use the prism from the north
    // instead of letting a veteran's cloak take the first mage's gear slot.
    if(i===11)for(const order of [
      {kind:'move',id:2,x:9,y:5},{kind:'equip',id:2,item:'prism'},
      {kind:'move',id:2,x:11,y:4},{kind:'attack',id:2,target:14,attack:0},
      {kind:'move',id:3,x:10,y:4},{kind:'attack',id:3,target:14,attack:0}
    ])play(s,order)
    const result=replay(s)
    assert.equal(result.phase,'won','chapter '+i)
    if(i===11)assert.ok(result.round>=5&&result.quest.awake&&result.quest.rewinds>0)
    rounds+=result.round
    const choices=result.units.filter(u=>!u.side&&u.type!=='leader')
      .sort((a,b)=>(b.hero?.level??0)-(a.hero?.level??0)||b.branch-a.branch||b.xp-a.xp)
    party=M.veterans(result,choices.slice(0,2).map(u=>u.id))
    bag=M.carryItems(result)
  }
  t.diagnostic('Rounds '+rounds)
})
