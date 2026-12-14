import test from 'node:test'
import assert from 'node:assert/strict'

for(const file of ['campaign','forge','atlas-v2','legacy','units','creatures','abilities','heroes',
  'studies','hero-ai','items','scenarios','expeditions','puzzles','economy','tactics','engine',
  'operations','chronicles','wild','missions','stories','library'])await import('../games/mistvale/'+file+'.js')
const M=globalThis.MV
const book=M.books.forge
const start=(chapter,d=1,seed=2026,party=[],pack={})=>M.startBook('forge',chapter-1,d,seed,party,pack)
const step=(s,a)=>{
  const events=M.act(s,a)
  assert.ok(events,'Rejected '+JSON.stringify(a))
  assert.ok(M.valid(s),'Invalid save after '+JSON.stringify(a))
  return events
}
const pass={kind:'end'}
const move=(id,x,y)=>({kind:'move',id,x,y})
const marks=s=>M.mapOf(s).landmarks
const place=(s,id,{x,y,z=0})=>Object.assign(s.units.find(u=>u.id===id),{x,y,z})
const hold=(s,i,side=0)=>{s.villages[M.villageKey(marks(s)[i])]=side}
const fort=(s,i)=>{
  const {x,y,z}=marks(s)[i]
  step(s,{kind:'economy',op:'fortify',type:'village',x,y,z})
}

test('All forge maps keep the old lord distinct and require more than a quick kill on every difficulty',()=>{
  assert.equal(book.chapters.length,12)
  assert.equal(new Set(book.chapters.map(m=>m.tiles.join(''))).size,12)
  for(const [i,m]of book.chapters.entries())for(const d of [0,1,2]){
    const s=start(i+1,d)
    const map=M.mapOf(s)
    assert.ok(M.valid(s))
    assert.equal(M.clanOf(s.units[0]),3)
    assert.equal(s.units[0].bookLord,'forge')
    assert.equal(map.loot.filter(p=>p.item==='fragment').length,3)
    assert.equal(map.treasure.item in M.items,true)
    assert.ok(map.goal.zh.includes(map.limit+' 回合'))
    assert.ok(map.goal.en.includes('round '+map.limit))
    assert.ok(map.waves.every(w=>w.round<=map.limit))
    const points=[...m.spawns,...m.veterans,...m.loot,m.treasure,...m.portals.flatMap(g=>[g.a,g.b])]
    assert.equal(new Set(points.map(M.villageKey)).size,points.length)
    const king=s.units.find(u=>u.type==='leader'&&u.side)
    M.fallen(s,king,[])
    M.bookAfter(s,{kind:'attack'},[])
    assert.equal(s.phase,'playing')
    assert.ok(M.valid(s))
    s.quest.untrusted=0
    assert.equal(M.valid(s),false)
  }
})

test('I and II — strength in pairs, a broken shield wall, and seven weighed in two different ways',()=>{
  const s=start(1)
  const p=marks(s)
  place(s,2,p[0]);place(s,3,{x:7,y:4})
  place(s,4,p[1]);place(s,5,{x:7,y:8})
  step(s,pass);step(s,pass)
  assert.equal(s.quest.formed,1)
  place(s,3,{x:5,y:4})
  step(s,pass);step(s,pass)
  assert.equal(s.quest.formed,0)
  const t=start(2),plates=marks(t)
  place(t,2,plates[0]);place(t,3,plates[2])
  book.turn(t,[]);book.turn(t,[])
  assert.equal(t.quest.weights,1)
  place(t,4,plates[1]);place(t,5,plates[3])
  book.turn(t,[])
  assert.equal(t.quest.weights,1,'Extra weight prevents a second weighing')
  place(t,2,{x:5,y:10});place(t,3,{x:12,y:7})
  book.turn(t,[])
  assert.equal(t.quest.weights,3)
})

test('A diagonal plate protects the other end against real ranged strikes',()=>{
  const s=start(2)
  place(s,3,marks(s)[2])
  place(s,9,{x:12,y:4})
  s.side=1
  const shot=()=>M.preview(s,9,3).attacker
  const exposed=shot()
  place(s,2,marks(s)[0])
  const screened=shot()
  assert.ok(screened.tactics.some(t=>t.label.en==='Diagonal cover'&&t.percent===-40))
  assert.ok(screened.damage<exposed.damage)
})

test('III and IV — gear order changes the result and a rope halves brake wear',()=>{
  function dial(presses){
    const s=start(3)
    for(const i of presses){
      const u=place(s,2,marks(s)[i])
      book.after(s,move(u.id,u.x,u.y),[])
      assert.equal(u.mp,0)
    }
    return s.quest
  }
  assert.deepEqual(dial([0,1,2,3]),{dial:6,opened:1})
  assert.deepEqual(dial([1,0,2,3]),{dial:3,opened:0})
  assert.equal(dial([2]).dial,12)
  const s=start(4)
  for(let n=0;n<4;n++)step(s,pass)
  assert.equal(s.quest.missed,1)
  place(s,3,{x:25,y:11})
  for(let n=0;n<4;n++)step(s,pass)
  assert.equal(s.reason,'quest')
  assert.equal(s.quest.missed,5)
})

test('IV — staffing the incline cuts the flank raid and moves the ballista bonus down the track',()=>{
  const s=start(4),empty=start(4)
  place(s,7,{x:17,y:8})
  place(s,12,marks(s)[1])
  const shot=()=>M.preview(s,7,12).attacker
  const before=shot()
  assert.equal(s.units[6].type,'boltguard')
  assert.equal(s.units[11].type,'skybow')
  place(s,2,marks(s)[0])
  for(const r of [s,empty])for(let n=0;n<4;n++)step(r,pass)
  assert.equal(s.quest.station,1)
  assert.equal(empty.quest.station,0)
  assert.equal(s.units.length+2,empty.units.length)
  assert.deepEqual(empty.units.slice(-2).map(u=>u.type),['wispwing','outrider'])
  assert.ok(shot().tactics.some(t=>t.label.en==='Track ballista'&&t.percent===35))
  assert.ok(shot().damage>before.damage)
})

test('V and VI — surface power gates the pumps, bridge casting needs both fortification and a tier II forge',()=>{
  const s=start(5)
  place(s,2,marks(s)[1]);place(s,3,marks(s)[2])
  book.turn(s,[])
  assert.equal(s.quest.water,0)
  hold(s,0)
  book.turn(s,[])
  assert.equal(s.quest.water,4)
  hold(s,3)
  book.turn(s,[])
  assert.equal(s.quest.water,9)
  hold(s,0,1)
  book.turn(s,[])
  assert.equal(s.quest.water,9)
  const r=start(6),stock=M.ecoStock(r,0)
  Object.assign(stock,{metal:8,wood:14,stone:14})
  hold(r,0)
  fort(r,0)
  step(r,{kind:'economy',op:'build',type:'forge'})
  book.turn(r,[])
  assert.equal(r.quest.spans,0)
  const index=r.eco.sites.findIndex(b=>b?.type==='forge')
  step(r,{kind:'economy',op:'upgrade',type:'forge',branch:1,index})
  const before={...stock}
  book.turn(r,[])
  assert.equal(r.quest.spans,1)
  assert.deepEqual(stock,{...before,metal:before.metal-2,stone:before.stone-3})
  book.turn(r,[])
  assert.equal(r.quest.spans,1)
  const breached=start(6)
  for(let i=0;i<3;i++)hold(breached,i,1)
  for(let n=0;n<4;n++)step(breached,pass)
  assert.equal(breached.reason,'quest')
})

test('Unpumped ice, heat cover and a unanimous veto are distinct threats',()=>{
  const flooded=start(5)
  for(let i=0;i<6;i++)step(flooded,pass)
  assert.equal(flooded.reason,'quest')
  const heat=start(8)
  const targets=heat.units.filter(u=>!u.side).map(u=>[u,u.hp,M.atLayer(heat,u.z).tiles[u.y][u.x]])
  book.shock(heat,[])
  assert.ok(targets.some(([u,hp])=>u.hp<hp))
  for(const [u,hp,t] of targets)assert.equal(u.hp,'hk'.includes(t)?hp:hp-9)
  const guilds=start(9)
  for(const i of [0,1,2])hold(guilds,i,1)
  assert.deepEqual(book.turn(guilds,[]),['lost','quest'])
  guilds.quest.votes=2
  assert.equal(book.turn(guilds,[]),undefined)
})

test('VII and VIII — only alternating neighbors unlock a pin, a hot key can be quenched or lost',()=>{
  const s=start(7),{x,y,z}=marks(s)[0],cells=M.neighbors(x,y,z)
  place(s,2,cells[0]);place(s,3,cells[2]);place(s,4,cells[3])
  book.turn(s,[])
  assert.equal(s.quest.pins,0)
  place(s,4,cells[4])
  book.turn(s,[])
  assert.equal(s.quest.pins,1)
  const t=start(8)
  step(t,move(2,8,6))
  assert.equal(t.quest.carrier,2)
  const u=t.units[1],hp=u.hp
  book.shock(t,[])
  assert.equal(u.hp,hp-9)
  u.hp=1
  place(t,2,marks(t)[2])
  book.after(t,move(2,u.x,u.y),[])
  assert.equal(t.quest.opened,0)
  place(t,2,marks(t)[1])
  book.after(t,move(2,u.x,u.y),[])
  assert.equal(t.quest.cold,1)
  M.fallen(t,u,[])
  book.after(t,{kind:'attack'},[])
  assert.deepEqual(t.quest,{carrier:0,cold:0,opened:0})
})

test('VII — paired hills only reinforce the same triangle until its pin is pulled',()=>{
  const s=start(7),{x,y,z}=marks(s)[0],cells=M.neighbors(x,y,z)
  place(s,2,cells[0])
  s.side=1
  const brace=()=>M.preview(s,9,2).attacker.tactics.find(t=>t.label.en==='Triangular brace')
  place(s,4,cells[1])
  assert.equal(brace(),undefined)
  place(s,4,cells[2])
  assert.equal(brace().percent,-30)
  s.quest.pins=1
  assert.equal(brace(),undefined)
})

test('VII — the lintel crew switches triangles when the treasure guardian blocks a vertex',()=>{
  const s=start(7),{x,y,z}=marks(s)[2],cells=M.neighbors(x,y,z)
  s.quest.pins=3
  place(s,2,cells[0]);place(s,3,cells[2])
  assert.ok(M.wildUnits(s).some(u=>!M.distance(u,cells[4])))
  assert.equal(book.reserved(s,s.units[1]),false)
  place(s,2,cells[5])
  assert.equal(book.reserved(s,s.units[1]),true)
})

test('IX and X — guild votes survive recapture and light may use a route without suggested corners',()=>{
  const s=start(9)
  hold(s,1);hold(s,2)
  const gold=s.gold[0]
  book.turn(s,[])
  assert.equal(s.gold[0],gold-24)
  assert.equal(s.quest.votes,2)
  book.turn(s,[])
  assert.equal(s.gold[0],gold-24)
  assert.equal(s.quest.votes,6)
  hold(s,1,1);hold(s,2,1);hold(s,3)
  book.turn(s,[])
  assert.equal(s.quest.sealed,1)
  hold(s,3,1)
  book.turn(s,[])
  assert.equal(s.quest.sealed,0)
  assert.equal(s.quest.votes,6)
  const t=start(10)
  t.units=t.units.slice(0,6)
  for(const [i,[x,y]] of [[6,11],[9,12],[12,12],[15,12],[18,11]].entries())place(t,i+2,{x,y})
  book.turn(t,[])
  assert.equal(t.quest.light,1)
  place(t,4,{x:5,y:5})
  book.turn(t,[])
  assert.equal(t.quest.light,0)
})

test('XI and XII — a second cage doubles the cost and the two stones share the same supplies',()=>{
  const s=start(11),stock=M.ecoStock(s,0)
  place(s,2,marks(s)[1])
  M.fallen(s,s.units.find(u=>u.side&&!M.distance(u,marks(s)[0])),[])
  hold(s,0);hold(s,2);fort(s,2)
  stock.wood=5
  book.turn(s,[])
  assert.equal(stock.wood,1)
  assert.equal(s.quest.saved,2)
  book.turn(s,[])
  assert.equal(s.quest.saved,2)
  assert.equal(s.quest.lost,0,'wood shortages do not add ice')
  place(s,2,{x:9,y:12})
  for(let i=0;i<4;i++)book.turn(s,[])
  assert.equal(s.quest.lost,4,'the town flag alone cannot keep the winch running')
  assert.deepEqual(book.turn(s,[]),['lost','quest'])
  const t=start(12),stones=marks(t)
  for(const i of [0,1]){
    place(t,2+2*i,stones[i])
    place(t,3+2*i,{...stones[i],y:stones[i].y+1})
  }
  const supply=M.ecoStock(t,0)
  supply.metal=2
  assert.equal(M.supplyArmor(t),0)
  book.turn(t,[])
  assert.equal(t.quest.stones,1)
  assert.equal(M.supplyArmor(t),0)
  supply.metal=2
  book.turn(t,[])
  assert.equal(t.quest.stones,3)
  assert.equal(M.supplyArmor(t),0)
  assert.equal(book.progress(t).current,2)
})

test('XII — the western shield turns a dwarf pincer into the best attack',()=>{
  const s=start(12)
  const king=s.units.find(u=>u.type==='leader'&&u.side)
  const around=M.neighbors(king.x,king.y)
  const strike=()=>M.preview(s,2,king.id).attacker
  place(s,2,around[4])
  const west=strike()
  assert.ok(west.tactics.some(t=>t.label.en==='West-facing shield'&&t.percent===-45))
  place(s,2,around[0])
  const north=strike()
  place(s,2,around[4]);place(s,3,around[1])
  const paired=strike()
  assert.ok(paired.tactics.some(t=>t.label.en==='Hammer and anvil'&&t.percent===45))
  assert.ok(paired.damage>north.damage&&north.damage>west.damage)
})

function replay(s,charge=0){
  const orders={style:'balanced',focus:0,heroMode:'full'}
  const castle=M.mapOf(s).spawns.find(u=>u.type==='leader'&&u.side)
  const moved=new Set()
  for(let n=0;n<900&&s.phase==='playing';n++){
    let command
    if(!s.side&&s.round<=charge){
      for(const u of s.units){
        if(u.side||u.type==='leader'||u.acted||moved.has(u.id))continue
        moved.add(u.id)
        command=M.pursue(s,u,castle)
        if(command)break
      }
    }
    command??=M.ai(s,s.side?undefined:orders)
    step(s,command)
    if(command.kind==='end'){
      moved.clear()
      s=JSON.parse(JSON.stringify(s))
      assert.ok(M.valid(s))
    }
  }
  assert.notEqual(s.phase,'playing')
  return s
}

test('II — swapping the two miners across the ridge beats marching at the keep',t=>{
  let prepared=0,rushed=0
  for(let seed=2026;seed<=2030;seed++){
    const s=start(2,1,seed)
    const exchange=orders=>{
      for(const order of orders)step(s,order)
      // Keep the scales at exactly seven pounds. The remaining pair
      // engage the infantry and mounted archer without leaving their posts.
      for(const [id,target] of [[4,12],[5,9]]){
        if(M.targets(s,id).includes(target))step(s,{kind:'attack',id,target,attack:0})
      }
      step(s,pass)
      while(s.side&&s.phase==='playing')step(s,M.ai(s))
    }
    exchange([
      move(2,5,10),{kind:'equip',id:2,item:'boots'},move(2,5,9),
      move(3,13,10),{kind:'equip',id:3,item:'cloak'},move(3,12,6),
      move(4,9,9),{kind:'equip',id:6,item:'bell'},move(5,8,6),move(6,12,7),move(4,9,8)
    ])
    assert.equal(s.quest.weights,1)
    exchange([move(2,13,9),move(3,6,6),move(6,13,8)])
    if(replay(s).phase==='won')prepared++
    if(replay(start(2,1,seed),2).phase==='won')rushed++
  }
  t.diagnostic('Five matched starts. Direct '+rushed+', prepared '+prepared)
  assert.ok(prepared>=4&&prepared>rushed)
})

test('VII — covering both pins with guards, miners and casters beats marching for the keep',t=>{
  let prepared=0,rushed=0
  for(let seed=2026;seed<=2030;seed++){
    const s=start(7,1,seed)
    for(const order of [
      move(3,5,8),move(5,13,8),move(2,4,10),move(4,14,10),
      move(6,8,10),{kind:'equip',id:6,item:'prism'},move(6,6,10),move(7,12,10),
      {kind:'equip',id:3,item:'bell'},{kind:'equip',id:5,item:'cloak'}
    ])step(s,order)
    if(replay(s).phase==='won')prepared++
    if(replay(start(7,1,seed),3).phase==='won')rushed++
  }
  t.diagnostic('Five matched starts. Direct '+rushed+', prepared '+prepared)
  assert.ok(prepared>=4&&prepared>rushed)
})

test('Forge route — marching at the enemy keep first can lose the anvils, the puzzle, or the bridge',()=>{
  for(const i of [1,3,6]){
    const planned=replay(start(i)),rushed=replay(start(i),3)
    assert.equal(planned.phase,'won','Planned opening '+i)
    assert.equal(rushed.phase,'lost','Direct opening '+i)
    if(i===6)assert.equal(rushed.reason,'quest')
  }
})

// Fixed victory routes with impact rolls. The paired rush comparison above
// keeps its independent seed and uses the same dice for both openings.
for(const [name,d,seeds] of [['Standard',1,{7:2027}],['Hard',2,{1:2028,7:2027}]]){
  test(name+' — follow the clues from the anvil to the court with a returning party',t=>{
    let party=[],pack={},rounds=0
    for(let i=1;i<=12;i++){
      const s=start(i,d,seeds[i]??2026,party,pack)
      const escorts=s.units.slice(M.mapOf(s).spawns.length)
      if(i>1)assert.deepEqual(M.veterans(s,escorts.map(u=>u.id)),party)
      assert.deepEqual(s.bag,pack)
      // The runist can cover the west pin from the prism ridge while the
      // two returning escorts fill the gaps behind the iron guards.
      if(i===7&&d===1){
        step(s,move(6,8,10))
        step(s,{kind:'equip',id:6,item:'prism'})
      }
      if(i===11&&d===1){
        // Above ground the arbalist screens the winch. The mine crew
        // equips separately so the two teams do not race for the same item.
        for(const [id,x,y,z,item] of [[6,11,10,0,'prism'],[14,13,11,1,'cloak'],[16,12,11,1,'bell']]){
          step(s,{...move(id,x,y),z})
          step(s,{kind:'equip',id,item})
        }
      }
      const result=replay(s)
      assert.equal(result.phase,'won','Chapter '+i+' on round '+result.round+' '+result.reason)
      assert.equal(result.reason,'chronicle')
      const next=result.units.filter(u=>!u.side&&u.type!=='leader')
        .sort((a,b)=>(b.hero?.level??0)-(a.hero?.level??0)||b.branch-a.branch||b.xp-a.xp).slice(0,2)
      party=M.veterans(result,next.map(u=>u.id))
      pack=M.carryItems(result)
      rounds+=result.round
    }
    t.diagnostic(name+' completed in '+rounds+' rounds')
  })
}
