import assert from 'node:assert/strict'
import test from 'node:test'
for(const name of ['campaign','dusk','dusk-early','dusk-middle','dusk-finale','atlas-v2','legacy','units',
  'creatures','abilities','heroes','studies','hero-ai','items','scenarios','expeditions','puzzles','economy',
  'tactics','engine','operations','chronicles','wild','missions','stories','library']){
  await import('../games/mistvale/'+name+'.js')
}
const M=globalThis.MV
const start=(i,bag)=>M.startBook('dusk',i-1,1,2026,[],bag)
const opts={style:'balanced',focus:0,heroMode:'full'}
const walk=(id,x,y)=>({kind:'move',x,y,id})
function step(s,a){
  const events=M.act(s,a)
  assert.ok(events,JSON.stringify(a))
  assert.ok(M.valid(s),'Bad save in chapter '+(s.chapter+1)+' after '+JSON.stringify(a))
  return events
}
function reload(s){
  const next=JSON.parse(JSON.stringify(s))
  assert.ok(M.valid(next))
  return next
}
test('I — Recall after an attack, blocked start, spent Recall and a normal item refresh',()=>{
  const s=start(1,{hourglass:1})
  step(s,walk(3,8,3))
  const archer=s.units.find(u=>u.id===3)
  const target=M.targets(s,archer.id)[0]
  assert.ok(target)
  step(s,{kind:'attack',id:3,target,attack:0})
  assert.ok(archer.acted)
  const recall={kind:'recall',id:archer.id}
  step(s,walk(4,5,4))
  assert.equal(M.act(s,recall),null)
  step(s,walk(4,4,5))
  step(s,recall)
  assert.deepEqual([archer.x,archer.y,archer.mp,archer.acted,s.quest.mask],[5,4,0,true,1])
  step(s,{kind:'use',item:'hourglass',id:3})
  step(s,walk(3,6,4))
  step(s,walk(2,9,9))
  const restored=reload(s)
  assert.equal(M.act(restored,{kind:'recall',id:2}),null)
  assert.equal(M.act(restored,recall),null)
  assert.equal(restored.quest.mask,1)
  const bad=structuredClone(s)
  bad.echo.starts[0].x=-1
  assert.equal(M.valid(bad),false)
  assert.equal(M.act(M.startClassic(),{kind:'recall',id:1}),null)
})

test('II — one scout hears two booths. An exposed companion cancels both unless recalled',()=>{
  const s=start(2)
  step(s,walk(2,9,5))
  const p=M.books.dusk.listening(s).find(q=>q.x===9&&q.y===5)
  assert.equal(p.bits,3)
  const alarm=M.moves(s,5).find(v=>M.books.dusk.listening(s).some(q=>q.danger&&!M.distance(q,v)))
  assert.ok(alarm)
  step(s,walk(5,alarm.x,alarm.y))
  const other=reload(s)
  step(s,{kind:'end'})
  assert.deepEqual(s.quest,{mask:0,alarms:1})
  step(other,{kind:'recall',id:5})
  step(other,{kind:'end'})
  assert.deepEqual(other.quest,{mask:3,alarms:0})
})

test('II — a hovering guest can listen on the river and set off the same alarms',()=>{
  const s=start(2)
  const river=()=>M.books.dusk.listening(s).filter(p=>M.mapOf(s).tiles[p.y][p.x]==='w')
  assert.equal(river().length,0)
  for(const k in M.ecoStock(s))M.ecoStock(s)[k]=100
  step(s,{kind:'economy',op:'build',type:'hall'})
  step(s,{kind:'hireHero',hero:'kiri'})
  step(s,{kind:'end'})
  step(s,{kind:'end'})
  const scout=s.units.find(u=>u.hero?.id==='kiri')
  const reachable=river().filter(p=>M.moves(s,scout.id,true).some(q=>!M.distance(q,p)))
  for(const danger of [true,false]){
    const p=reachable.find(c=>c.danger===danger)
    assert.ok(p)
    const copy=reload(s)
    step(copy,walk(scout.id,p.x,p.y))
    step(copy,{kind:'end'})
    assert.deepEqual(copy.quest,{mask:danger?0:p.bits,alarms:Number(danger)})
  }
})

test('III — a signature travels with the signer, survives Recall and is settled by actual healing',()=>{
  const s=start(3,{potion:1})
  step(s,walk(2,4,7))
  step(s,{kind:'recall',id:2})
  assert.deepEqual(M.books.dusk.carriers(s),[2])
  const u=s.units.find(v=>v.id===2)
  assert.equal(u.hp,M.stats(u).hp-16)
  const casualty=reload(s)
  M.fallen(casualty,casualty.units.find(v=>v.id===2),[])
  M.operationAfter(casualty,{kind:'attack'},[])
  assert.equal(casualty.quest.debt[0],0)
  step(s,{kind:'use',item:'potion',id:2})
  assert.equal(s.quest.debt[0],-1)
  assert.deepEqual(M.progress(s),{current:1,required:3})
})

test('IV — steam comes from furnace watches. Opposing dies stop independently at walls',()=>{
  let s=M.startBook('dusk',3,1,2027)
  assert.equal(M.act(s,{kind:'dial',dir:1}),null)
  for(let i=0;i<120&&s.quest.steam<2;i++)step(s,M.ai(s,s.side?undefined:opts))
  assert.ok(s.quest.steam>=2)
  const steam=s.quest.steam
  step(s,{kind:'dial',dir:1})
  assert.deepEqual(s.quest.pair,[1,33])
  step(s,{kind:'dial',dir:4})
  assert.equal(s.quest.steam,steam-1)
  assert.deepEqual(s.quest.pair,[0,34])
  s=reload(s)
  assert.equal(M.act(s,{kind:'dial',dir:4}),null)
  assert.equal(M.act(s,{kind:'dial',dir:-1}),null)
  assert.equal(M.valid({...s,quest:{...s.quest,pair:[3,34]}}),false)
  for(let i=0;i<400&&s.phase==='playing';i++)step(s,M.ai(s,s.side?undefined:opts))
  assert.equal(s.phase,'won')
  assert.deepEqual(s.quest.pair,[11,15])
})

for(const difficulty of [1,2])test('Borrowed Dawn — twelve linked chapters at difficulty '+difficulty,t=>{
  let party=[],bag={},rounds=0
  for(let i=0;i<12;i++){
    let s=M.startBook('dusk',i,difficulty,2027,party,bag)
    assert.equal(M.mapOf(s).duskIndex,i+1)
    assert.deepEqual(s.bag,bag)
    const old=s.units.slice(M.mapOf(s).spawns.length)
    if(i)assert.deepEqual(M.veterans(s,old.map(u=>u.id)),party)
    for(let j=0;j<1000&&s.phase==='playing';j++){
      const command=M.ai(s,s.side?undefined:opts)
      step(s,command)
      if(command.kind==='end')s=reload(s)
    }
    assert.equal(s.phase,'won','Chapter '+(i+1)+' '+s.reason+' round '+s.round)
    assert.equal(s.reason,'chronicle')
    rounds+=s.round
    party=M.veterans(s,s.units.filter(u=>!u.side&&u.type!=='leader')
      .sort((a,b)=>(b.hero?.level??0)-(a.hero?.level??0)||b.branch-a.branch||b.xp-a.xp).slice(0,2).map(u=>u.id))
    bag=M.carryItems(s)
  }
  t.diagnostic('Twelve chapters in '+rounds+' rounds')
})
