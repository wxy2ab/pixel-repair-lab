import test from 'node:test'
import assert from 'node:assert/strict'

for(const name of ['campaign','dusk','dusk-early','dusk-middle','atlas-v2','legacy','units',
  'creatures','abilities','heroes','studies','hero-ai','items','scenarios','expeditions',
  'puzzles','economy','tactics','engine','operations','chronicles','wild','missions','stories','library']){
  await import('../games/mistvale/'+name+'.js')
}
const M=globalThis.MV
const open=(chapter,d=1,seed=2026,party=[],bag={})=>M.startBook('dusk',chapter-1,d,seed,party,bag)
const move=(id,x,y)=>({kind:'move',id,x,y})
const end={kind:'end'}
const trade=(op,type,amount=1)=>({kind:'economy',op,type,amount})
function step(s,a){
  const events=M.act(s,a)
  assert.ok(events,'Illegal command '+JSON.stringify(a))
  assert.ok(M.valid(s),'Bad state after '+JSON.stringify(a))
  return events
}

test('The river bond takes real sale proceeds, capped per round. Unheld ports charge interest.',()=>{
  const s=open(5)
  step(s,trade('sell','gem'))
  step(s,trade('sell','crystal'))
  step(s,trade('sell','wood',5))
  assert.equal(s.quest.escrow,13)
  const before=s.gold[0]
  step(s,trade('sell','metal'))
  assert.equal(s.gold[0],before+2)
  assert.equal(s.quest.escrow,14)
  step(s,end)
  step(s,end)
  assert.deepEqual(s.quest,{debt:49,escrow:0})
  const loss=open(5)
  for(let i=0;i<4;i++)step(loss,end)
  assert.equal(loss.reason,'quest')
  assert.equal(loss.quest.debt,78)
})

test('A bridge hit supplies wet ink. Recall protects it, a dead attacker loses it.',()=>{
  const s=open(6)
  step(s,move(2,9,11))
  step(s,{kind:'attack',id:2,target:12})
  assert.deepEqual(s.quest,{mask:0,ink:3,bearer:2})
  const lost=structuredClone(s), events=[]
  M.fallen(lost,lost.units.find(u=>u.id===2),events)
  M.operationAfter(lost,{kind:'attack'},events)
  assert.ok(M.valid(lost))
  assert.deepEqual(lost.quest,{mask:0,bearer:0,ink:0})
  step(s,{kind:'recall',id:2})
  step(s,end)
  assert.equal(M.progress(s).current,0)
  step(s,end)
  assert.equal(s.quest.mask,4)
  assert.ok(M.landmarkDone(s,2))
  const loss=open(6)
  for(let i=0;i<6;i++)step(loss,end)
  assert.equal(loss.reason,'quest')
})

test('A die stays behind when its carrier recalls. A heavier die may never cover it.',()=>{
  const s=open(7)
  step(s,move(2,9,10))
  assert.equal(s.units.find(u=>u.id===2).mp,0)
  step(s,{kind:'recall',id:2})
  const first=[[3,2],[],[1]]
  assert.deepEqual(s.quest.stacks,first)
  assert.equal(M.progress(s).current,0)
  step(s,end)
  step(s,end)
  step(s,move(2,9,10))
  assert.deepEqual(s.quest.stacks,first)
  for(const stacks of [[[1,2,3],[],[]],[[3,2],[1],[1]],[[],[],[]]]){
    assert.ok(!M.valid({...s,quest:{stacks}}))
  }
})

test('A strike requires counterfeit wages as well as a shortfall in the actual treasury.',()=>{
  const s=open(8)
  step(s,move(2,8,12))
  step(s,move(5,24,12))
  const empty=structuredClone(s)
  step(empty,end)
  empty.gold[1]=0
  step(empty,end)
  assert.deepEqual(empty.quest,{paid:0,strikes:0})
  step(s,trade('build','forge'))
  step(s,trade('buy','metal'))
  step(s,trade('buy','metal'))
  const metal=M.ecoStock(s,0).metal
  step(s,end)
  assert.equal(s.gold[1],22)
  step(s,end)
  assert.deepEqual(s.quest,{paid:0,strikes:1})
  assert.equal(s.gold[1],0)
  assert.equal(M.ecoStock(s,0).metal,metal-2+M.economy.production(s,0).metal)
  const loss=open(8)
  for(let i=0;i<10;i++)step(loss,end)
  assert.equal(loss.reason,'quest')
  assert.equal(loss.quest.paid,5)
})

test('Workers can retrieve the aurora chalice after collecting all fragments and defeating its guardian.',()=>{
  const s=open(8)
  for(const a of [move(4,9,13),move(5,22,13),move(11,16,10)])step(s,a)
  assert.equal(M.fragments(s),3)
  assert.equal(s.opened,false)
  for(const id of [11,10])if(!s.opened)step(s,{kind:'encounter',id,den:0})
  assert.equal(s.opened,true)
  assert.equal(s.bag.aurora,1)
  assert.equal(M.lootAt(s,M.mapOf(s).treasure),undefined)
})

// All attacks, summons and purchases use the same policy in both arms.
// Only the opening deployment changes. Check each save and reload each turn.
function resolve(s,rush=false,opening=[]){
  const orders={style:'balanced',focus:0,heroMode:'full'}
  const keep=M.mapOf(s).spawns.find(u=>u.side&&u.type==='leader')
  const marched=new Set()
  for(let n=0;n<1200&&s.phase==='playing';n++){
    let a=opening[n]
    if(rush&&!s.side&&s.round<=3){
      for(const u of s.units){
        if(u.side||u.type==='leader'||u.acted||marched.has(u.id))continue
        marched.add(u.id)
        a=M.pursue(s,u,keep)
        if(a)break
      }
    }
    a??=M.ai(s,s.side?undefined:orders)
    step(s,a)
    if(a.kind==='end'){
      marched.clear()
      s=JSON.parse(JSON.stringify(s))
      assert.ok(M.valid(s))
    }
  }
  assert.notEqual(s.phase,'playing')
  return s
}

// Keep both archers on the resource banks. Recover the purse in the south,
// screen the northern approach with a cloaked guard and heal from the centre.
const riverOpening=[move(3,10,4),move(9,10,15),move(7,10,14),move(8,9,5),
  {kind:'equip',id:8,item:'cloak'},move(6,10,10),{kind:'equip',id:6,item:'bell'}]
for(const i of [5,6,7,8])test('Chapter '+i+' rewards planning over a three-round rush',t=>{
  const opening=i===5?riverOpening:[]
  const seeds=Array.from({length:i===5?12:3},(_,n)=>2026+n)
  const won=rush=>seeds.filter(seed=>resolve(open(i,1,seed),rush,rush?[]:opening).phase==='won').length
  const planned=won(false),direct=won(true)
  t.diagnostic(seeds.length+' matched seeds, planned '+planned+', direct '+direct)
  assert.ok(planned>=2*seeds.length/3&&planned-direct>=seeds.length/3)
})

for(const d of [1,2])test('Carry the same party from the bond to the walkout on difficulty '+d,t=>{
  let party=[],bag={},turns=0
  for(const i of [5,6,7,8]){
    const start=open(i,d,d===2&&i===5?2034:2026,party,bag)
    const map=M.mapOf(start)
    assert.equal(map.duskIndex,i)
    assert.deepEqual(start.bag,bag)
    if(i>5)assert.deepEqual(M.veterans(start,start.units.slice(map.spawns.length).map(u=>u.id)),party)
    const s=resolve(start,false,i===5?riverOpening:[])
    assert.equal(s.phase,'won','Chapter '+i)
    turns+=s.round
    const escorts=s.units.filter(u=>!u.side&&u.type!=='leader')
      .sort((a,b)=>(b.hero?.level??0)-(a.hero?.level??0)||b.branch-a.branch||b.xp-a.xp).slice(0,2)
    party=M.veterans(s,escorts.map(u=>u.id))
    bag=M.carryItems(s)
  }
  t.diagnostic('Chapters 5–8, '+turns+' rounds')
})
