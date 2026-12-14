import test from 'node:test'
import assert from 'node:assert/strict'

for (const module of ['campaign','sky','dusk','dusk-early','dusk-middle','dusk-finale','atlas-v2','legacy',
  'units','creatures','abilities','heroes','studies','hero-ai','items','scenarios','expeditions','puzzles','economy',
  'tactics','engine','operations','chronicles','wild','missions','stories','library','transport','domains','world','fog-chapters','fog']) {
  await import('../games/mistvale/'+module+'.js')
}
const M=globalThis.MV
const open=(book,n,d=1)=>M.startBook(book,n-1,d,2026)
const move=(id,x,y)=>({kind:'move',id,x,y})
const equip=(id,item)=>({kind:'equip',id,item})
const attack=(id,target)=>({kind:'attack',id,target,attack:0})
const recall=id=>({kind:'recall',id})
const end={kind:'end'}
const find=(s,id)=>s.units.find(u=>u.id===id)
const reload=s=>JSON.parse(JSON.stringify(s))
function play(s,...moves){
  return moves.flatMap(a=>{
    const events=M.act(s,a)
    assert.ok(events,'Rejected '+JSON.stringify(a))
    assert.ok(M.valid(reload(s)),'Invalid save after '+JSON.stringify(a))
    return events
  })
}
function reports(events,n){
  const pacts=events.filter(e=>e.op==='pact')
  assert.equal(pacts.length,n)
  for(const e of pacts)assert.ok(e.message.zh&&e.message.en)
}

test('all 24 chapters retain old saves and only the intended eight have a contract on each difficulty',()=>{
  const assignments={
    sky:{4:'galeowl',7:'shellback',8:'mistlynx',12:'sunscarab'},
    dusk:{2:'mistlynx',3:'tidewyrm',10:'slagboar',11:'glowmoth'},
  }
  for(const [book,plans] of Object.entries(assignments))for(const d of [0,1,2])for(let n=1;n<=12;n++){
    const s=open(book,n,d),info=M.pactInfo(s)
    assert.ok(M.valid(reload(s)),book+n)
    assert.equal(info?.type,plans[n])
    if(!info)continue
    assert.equal(info.unit.type,plans[n])
    assert.equal(info.phase,'waiting')
    assert.equal(!!M.pactPlan(s).stationary,book==='sky'?n===8:[2,10,11].includes(n))
    for(const field of ['used','progress']){
      const forged=reload(s)
      forged.pact[field]=9999
      assert.equal(M.valid(forged),false,book+n+' '+field)
    }
    for(const field of [info.title,info.task,info.reward,info.status])assert.ok(field.zh&&field.en)
    const old=reload(s)
    delete old.pact
    assert.ok(M.valid(old))
    assert.equal(M.pactInfo(old),undefined)
  }
})

test('Sky 4 — a flier must read upwind and save its action, even after paying the owl',()=>{
  for(const method of ['windward','leeward','bound','spent']){
    const s=open('sky',4)
    play(s,move(2,17,6),move(3,15,12),move(5,20,5),end,end)
    assert.deepEqual(s.quest.miles,[3,4])
    play(s,method==='leeward'?move(2,9,9):move(2,11,8))
    if(method==='bound'||method==='spent'){
      const gold=s.gold[0]
      if(method==='bound')play(s,move(3,11,9))
      play(s,{kind:'encounter',id:method==='bound'?3:2,den:s.pact.den})
      assert.equal(M.pactUnit(s).side,0)
      assert.equal(s.gold[0],gold-21)
    }
    const granted=method==='windward'||method==='bound'
    reports(play(s,end,end),Number(granted))
    assert.deepEqual(s.quest.miles,[granted?6:4,8])
    assert.equal(s.pact.used,Number(granted))
  }
})

test('Sky 4 — only a single reroute can exceed the four-port revenue ceiling',()=>{
  const s=open('sky',4)
  play(s,move(2,17,6),move(5,20,5),move(4,20,13),end,end,move(2,11,8),end,end)
  assert.deepEqual(s.quest.miles,[10,8])
  const forged=reload(s)
  forged.quest.miles[0]++
  assert.equal(M.valid(forged),false)
  delete s.pact
  assert.equal(M.valid(s),false)
})

test('Sky 7 — holding the grounding village doubles the first two metal charges but cannot create current',()=>{
  const fortify=y=>({kind:'economy',op:'fortify',type:'village',x:13,y})
  for(const link of [false,true]){
    const s=open('sky',7)
    play(s,move(2,13,5),move(3,13,14),move(9,17,link?9:8),fortify(5),fortify(14))
    assert.equal(M.ecoStock(s).metal,2)
    reports(play(s,end,end),Number(link))
    assert.equal(M.ecoStock(s).metal,Number(link))
    const next=reload(s)
    reports(play(next,end,end,end,end),Number(link))
    assert.equal(M.ecoStock(next).metal,0)
    assert.deepEqual(next.quest.charge,link?[2,2,0]:[1,1,0])
    assert.equal(next.pact.progress,link?2:0)
    assert.equal(next.pact.used,Number(link))
  }
})

test('Sky 8 — one cloaked flier safely draws a single hunter away, but killing the lynx breaks the decoy',()=>{
  for(const method of ['bare','veil','fallen']){
    const s=open('sky',8)
    play(s,move(3,7,10))
    if(method!=='bare')play(s,equip(6,'cloak'))
    play(s,move(6,7,6),move(4,4,5))
    if(method==='fallen'){
      play(s,move(5,9,7),{kind:'encounter',id:5,den:s.pact.den,decline:true,attack:0})
      assert.equal(M.pactInfo(s).phase,'fallen')
    }
    const hunter=find(s,9),rescuer=find(s,4)
    const strike=M.forecast(s,hunter,rescuer,M.stats(hunter).attacks[0]).attacker
    assert.equal(strike.tactics.some(t=>t.label.en==='Ice decoy'&&t.percent===-40),method==='veil')
    reports(play(s,end,end),Number(method==='veil'))
    assert.equal(s.quest.mask,Number(method==='veil'))
    assert.equal(s.pact.progress,s.quest.mask)
    assert.equal(s.pact.used,0)
    assert.ok(find(s,9))
  }
})

test('Sky 8 — the other reflection remains available after the first flock escapes',()=>{
  const s=open('sky',8)
  play(s,move(3,7,10),equip(6,'cloak'),move(6,7,6),move(4,4,5),move(5,14,8),end,end)
  assert.equal(s.pact.used,0)
  const next=reload(s)
  reports(play(next,move(6,8,5),move(5,14,5),end,end),1)
  assert.equal(next.pact.progress,3)
  assert.equal(next.pact.used,1)
  assert.equal(next.phase,'won')
  assert.ok(find(next,9)&&find(next,13))
})

test('Sky 12 — a surviving headwind hit in the woods earns one reflected beat unless the scarab was attacked',()=>{
  for(const mode of ['quiet','provoked','old']){
    const s=open('sky',12)
    if(mode==='old')delete s.pact
    play(s,move(3,15,10),move(7,17,11),end,end,move(7,23,9))
    if(mode==='provoked'){
      play(s,{kind:'encounter',id:7,den:s.pact.den,attack:0,decline:true})
      assert.equal(M.pactInfo(s).phase,'angry')
    }
    const events=play(s,move(3,20,10),attack(3,11))
    assert.ok(events.some(e=>e.kind==='strike'&&e.id===3&&e.damage>0))
    assert.ok(find(s,3))
    reports(events,Number(mode==='quiet'))
    assert.deepEqual(s.quest.beats,[0,Number(mode==='quiet')])
  }
})

test('Dusk 2 — Recall smuggles one phrase out of the alarm ring and leaves the ordinary listening turn intact',()=>{
  for(const cloaked of [false,true]){
    const s=open('dusk',2)
    play(s,move(2,8,5))
    if(cloaked)play(s,equip(5,'cloak'))
    play(s,move(5,11,11),end,end,move(5,12,10))
    assert.equal(s.quest.mask,1)
    reports(play(s,recall(5)),Number(cloaked))
    assert.equal(s.quest.mask,cloaked?5:1)
    play(s,move(2,9,5),end)
    assert.deepEqual(s.quest,{mask:cloaked?7:3,alarms:0})
    assert.equal(s.phase,cloaked?'won':'playing')
  }
})

test('Dusk 3 — a bell touching both the wyrm and Recall destination eases the wound while full healing still settles the debt',()=>{
  for(const beside of [false,true]){
    const s=open('dusk',3),mage=find(s,5),max=M.stats(mage).hp
    play(s,move(6,13,10),equip(beside?6:8,'bell'),move(5,11,6))
    assert.equal(mage.hp,max-16)
    reports(play(s,recall(5)),Number(beside))
    assert.equal(mage.hp,max-(beside?6:16))
    assert.deepEqual(s.quest.debt,[0,5,0])
    play(s,end,end)
    assert.equal(s.quest.debt[1],beside?-1:5)
  }
})

test('Dusk 10 — a Fire prism casts one extra shadow before cracks are tallied',()=>{
  for(const prism of [false,true]){
    const s=open('dusk',10)
    play(s,move(6,10,10))
    if(prism)play(s,equip(6,'prism'))
    reports(play(s,move(6,13,7),end,end),Number(prism))
    assert.deepEqual(s.quest.shade,[0,1,Number(prism),0])
    assert.equal(s.quest.cracks,prism?2:3)
    assert.equal(s.pact.used,Number(prism))
  }
})

test('Dusk 11 — the bell suppresses exactly one revival and can never block the Minute Hand waking',()=>{
  for(const bell of [false,true]){
    const s=open('dusk',11)
    play(s,move(2,9,5),equip(2,'prism'),move(2,11,4),attack(2,14),move(3,10,4),attack(3,14),move(8,8,14))
    assert.equal(find(s,14),undefined)
    if(bell)play(s,equip(7,'bell'))
    play(s,move(7,15,10))
    reports(play(s,...Array(8).fill(end)),Number(bell))
    assert.equal(s.quest.awake,true)
    assert.equal(s.quest.rewinds,bell?0:1)
    assert.equal(M.books.dusk.done(s,0),bell)
    assert.equal(M.books.dusk.done(s,1),false)
    reports(play(s,...Array(8).fill(end)),0)
    assert.equal(s.quest.rewinds,1)
    assert.equal(M.books.dusk.done(s,0),false)
  }
})
