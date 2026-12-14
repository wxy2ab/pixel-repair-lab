import test from 'node:test'
import assert from 'node:assert/strict'
for (const name of ['campaign','grove','forge','atlas-v2','legacy','units','creatures','abilities','heroes',
  'studies','hero-ai','items','scenarios','expeditions','puzzles','economy','tactics','engine','operations',
  'chronicles','wild','stories','missions','library','fog']) await import('../games/mistvale/'+name+'.js')
const M=globalThis.MV
const start=(race,chapter,level=1,seed=2026)=>M.startBook(race,chapter-1,level,seed)
const move=(id,x,y,z=0)=>({kind:'move',id,x,y,z})
const equip=(id,item)=>({kind:'equip',id,item})
const meet=(s,id)=>({kind:'encounter',den:s.pact.den,id})
const end={kind:'end'}, round=[end,end]
const reload=s=>JSON.parse(JSON.stringify(s))
const report=event=>event.kind==='objective'&&event.op==='pact'

// Each side can pass. Keep enemy orders identical to isolate the difference
// made by the helper. All travel, equipment, costs and end checks run in MV.act.
function play(s,...actions){
  return actions.flatMap(a=>{
    const events=M.act(s,a)
    assert.ok(events,'Illegal action '+JSON.stringify(a))
    assert.ok(M.valid(reload(s)),'Invalid save after '+JSON.stringify(a))
    return events
  })
}

test('Pacts occur only on the eight selected boards, survive difficulty and seed changes, and leave old saves alone',()=>{
  const selected={grove:{1:'briarhart',4:'lanternbee',8:'shadefox',11:'sporeling'},
    forge:{4:'mistlynx',5:'shellback',8:'emberlizard',10:'shardling'}}
  for(const race in selected)for(let ch=1;ch<=12;ch++){
    for(const difficulty of [0,1,2])for(const seed of [2026,2027,2030]){
      const s=start(race,ch,difficulty,seed),info=M.pactInfo(s)
      assert.equal(info?.type,selected[race][ch])
      assert.ok(M.valid(reload(s)))
      if(!info)continue
      for(const key of ['title','task','reward','status'])for(const lang of ['zh','en'])assert.ok(info[key][lang])
      assert.equal(info.phase,'waiting')
      assert.equal(M.pactUnit(s).type,info.type)
      assert.equal(!!M.pactPlan(s).stationary,!M.pactPlan(s).camp)
      const forged=reload(s)
      forged.pact.used=1
      assert.equal(M.valid(forged),false,'Unearned objective credit on '+race+' '+ch)
    }
    if(!selected[race][ch])continue
    const old=reload(start(race,ch)),post=M.pactPost(old)
    if(post.kind==='camp'){
      old.wards.splice(old.wards.findIndex(w=>w.type===post.type),1)
      old.wild.splice(old.pact.den,1)
    }else if(post.type==='lanternbee'){
      old.wards.find(w=>w.type===post.type).type='mossbuck'
      old.wild[old.pact.den].hp=M.stats({side:0,type:'mossbuck',branch:0}).hp
    }
    delete old.pact
    assert.ok(M.valid(old))
    assert.equal(M.pactInfo(old),undefined)
    assert.ok(!play(old,...round).some(report))
  }
})

test('Grove I · a bell in the hart’s woods replaces the north singer only while the hart is peaceful',()=>{
  const s=start('grove',1)
  play(s,move(3,5,7),move(4,5,5),move(2,8,2))
  const plain=reload(s),angry=reload(s)
  play(plain,...round)
  assert.equal(plain.quest.mask,0)
  play(angry,equip(4,'bell'),meet(angry,4))
  assert.equal(M.pactInfo(angry).phase,'angry')
  play(angry,...round)
  assert.equal(angry.quest.mask,0)
  play(s,equip(4,'bell'),end)
  const reply=[]
  for(let i=0;s.side&&i<100;i++)reply.push(...play(s,M.ai(s)))
  assert.ok(reply.some(report))
  assert.equal(s.quest.mask,1)
  assert.equal(s.phase,'playing')
})

test('Grove IV · only the pollen courier can bring back the bonus, and it never matures an orchard',()=>{
  for(const courier of [true,false]){
    const s=start('grove',4)
    if(courier)play(s,move(5,9,7))
    else play(s,move(2,9,7),move(5,9,6))
    play(s,...round,move(5,14,8),...round)
    const events=play(s,move(5,18,11),...round)
    assert.equal(events.some(report),courier)
    assert.deepEqual(s.quest,{growth:[3,0,0],honey:courier?9:6})
    play(s,...round)
    assert.equal(s.quest.honey,courier?12:9)
  }
})

test('Grove VIII · the forest counter charges double for one east case and never takes the exchange',()=>{
  const s=start('grove',8)
  play(s,{kind:'economy',op:'build',type:'market'},move(4,8,12),move(2,10,9),move(8,14,14),move(8,15,15),move(3,12,14))
  const plain=reload(s)
  play(s,equip(8,'cloak'))
  for(const board of [s,plain]){
    play(board,...round,{kind:'economy',op:'buy',type:'gem',amount:3},move(8,18,15),...round,move(8,21,15))
    assert.deepEqual(board.quest.cases,[1,1,0])
    assert.equal(play(board,...round).some(report),board===s)
    assert.notEqual(board.villages[M.villageKey(M.mapOf(board).landmarks[2])],0)
  }
  assert.equal(M.ecoStock(plain,0).gem-M.ecoStock(s,0).gem,4)
  assert.deepEqual(s.quest.cases,[1,1,1])
  assert.deepEqual(plain.quest.cases,[1,1,0])
  play(s,{kind:'economy',op:'buy',type:'gem',amount:5},...round)
  assert.equal(s.quest.cases[2],1)
})

test('Grove XI · the same lone sporeling can quench the western fire only after filling up at the village',()=>{
  const s=start('grove',11)
  play(s,move(5,6,10),meet(s,5),...round)
  const id=s.pact.ally
  for(const wet of [true,false]){
    const board=reload(s)
    play(board,wet?move(id,8,12):move(id,6,11),...round)
    assert.equal(play(board,move(id,7,9),...round).some(report),wet)
    assert.equal(board.quest.mask,Number(wet))
    assert.equal(board.pact.used,Number(wet))
  }
})

test('Forge IV · a cloak on the shared hill clears the empty second stop instead of only braking',()=>{
  const s=start('forge',4)
  play(s,move(3,24,9),move(6,15,9))
  const plain=reload(s)
  play(s,equip(6,'cloak'))
  for(const board of [s,plain]){
    play(board,...round,...round)
    assert.equal(board.quest.station,1)
    assert.equal(play(board,...round).some(report),board===s)
  }
  assert.deepEqual(s.quest,{station:2,missed:0})
  assert.deepEqual(plain.quest,{station:1,missed:1})
})

test('Forge V · the river turtle doubles a single operating pump. A bridge or no operator gives no relief',()=>{
  const s=start('forge',5)
  play(s,move(4,10,7),move(14,9,10,1),move(5,8,7),meet(s,5),...round)
  const id=s.pact.ally
  play(s,move(id,9,6),...round)
  assert.equal(s.quest.water,4)
  const bridge=reload(s),empty=reload(s)
  play(bridge,move(id,11,7),...round)
  play(empty,move(14,9,9,1),move(id,10,6),...round)
  assert.ok(play(s,move(id,10,6),...round).some(report))
  assert.equal(s.quest.water,8)
  assert.equal(bridge.quest.water,6)
  assert.equal(empty.quest.water,4)
})

test('Forge VIII · spend four SP only on an adjacent bearer, without quenching the hot key',()=>{
  const s=start('forge',8)
  play(s,move(4,9,5),meet(s,4),move(2,8,6))
  const distant=reload(s),points=M.skillPoints(M.pactUnit(s))
  const hp=board=>board.units.find(u=>u.id===board.quest.carrier).hp
  play(distant,move(2,7,6),end)
  assert.ok(play(s,end).some(report))
  assert.equal(hp(s)-hp(distant),9)
  assert.equal(s.quest.cold,0)
  assert.equal(M.skillPoints(M.pactUnit(s)),points-4)
  assert.equal(M.skillPoints(M.pactUnit(distant)),points)
})

test('Forge X · with both short relays pulled back, the shardling alone bridges the gap for two rounds',()=>{
  const s=start('forge',10)
  play(s,move(3,6,11),move(9,18,11),move(6,8,13),meet(s,6),...round,move(5,7,8),move(7,17,8))
  const falcon=reload(s)
  play(falcon,move(6,12,12),...round,...round)
  assert.equal(falcon.quest.light,0)
  assert.ok(play(s,move(s.pact.ally,12,12),...round).some(report))
  assert.equal(s.quest.light,1)
  assert.equal(s.phase,'playing')
  play(s,...round)
  assert.equal(s.pact.used,2)
  assert.equal(s.phase,'won')
  assert.equal(s.reason,'chronicle')
})
