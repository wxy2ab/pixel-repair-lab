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
const end={kind:'end'}
const hold=(s,i,side=0)=>{s.villages[M.villageKey(M.mapOf(s).landmarks[i])]=side}
const fort=(s,i)=>{
  const {x,y,z}=M.mapOf(s).landmarks[i]
  play(s,{kind:'economy',op:'fortify',type:'village',x,y,z})
}
const place=(s,id,p)=>{
  const u=s.units.find(u=>u.id===id)
  Object.assign(u,{x:p.x,y:p.y,z:p.z??0})
  return u
}

test('Twelve different maps stay reachable on land and by portal, including all three difficulty variants',()=>{
  const book=M.tideChapters
  assert.equal(book.length,12)
  for(const val of [m=>m.title.zh,m=>m.title.en,m=>m.theme,m=>m.tiles.join('')])
    assert.equal(new Set(book.map(val)).size,12)
  assert.deepEqual(book.flatMap((m,i)=>m.realms.length>1?[i+1]:[]),[5,8,12])
  for(const [i,m] of book.entries()){
    const s=M.startTide(i,1,2026)
    const key=M.villageKey
    const starts=[...m.spawns,...m.veterans,...m.loot,m.treasure,...m.portals.flatMap(g=>[g.a,g.b])]
    assert.equal(new Set(starts.map(key)).size,starts.length)
    assert.equal(m.loot.filter(p=>p.item==='fragment').length,3)
    const visited=new Set(),queue=[s.units[0]]
    for(const p of queue){
      if(visited.has(key(p))||!/[.hrkcfvb]/.test(m.layers[p.z].tiles[p.y]?.[p.x]??''))continue
      visited.add(key(p))
      queue.push(...M.neighbors(p.x,p.y,p.z))
      const gate=M.portalAt(s,p)
      if(gate)queue.push(gate.to)
    }
    for(const p of [...starts,...m.landmarks,...m.waves.flatMap(w=>w.spawns),...m.economy.sources,
      ...m.economy.plots,...m.economy.clearings])assert.ok(visited.has(key(p)),m.title.en+' '+key(p))
    for(const layer of m.layers)for(const [y,row] of layer.tiles.entries()){
      for(const [x,t] of [...row].entries())if(!'mw'.includes(t))
        assert.ok(visited.has(key({x,y,z:layer.z})),m.title.en+' isolated dry land')
    }
    for(const d of [0,1,2]){
      const r=M.retryClassic(s,d),map=M.mapOf(r)
      assert.ok(M.valid(JSON.parse(JSON.stringify(r))))
      assert.deepEqual(r.units,M.startTide(i,d,2026).units)
      assert.ok(map.goal.zh.includes(map.limit+' 回合')&&map.goal.en.includes('round '+map.limit))
      assert.ok(map.waves.every(w=>w.round<=map.limit))
      assert.ok(map.recruits.includes('tidelance')&&map.recruits.includes('siren'))
      assert.equal(M.clanOf(r.units[0]),4)
      assert.equal(r.units[0].tideLord,true)
      const king=r.units.find(u=>u.side&&u.type==='leader')
      M.fallen(r,king,[])
      M.tideAfter(r,{kind:'attack'},[])
      assert.equal(r.phase,'playing','Killing a lord alone must not win '+map.title.en)
    }
    assert.ok(M.mapOf(M.retryClassic(s,0)).limit>m.limit&&m.limit>m.hardLimit)
  }
})

test('Tide affects both armies, preserves transit-only shallows and affects actual strike previews',()=>{
  const s=M.startTide(11,1,2026)
  const land=s.units.find(u=>u.type==='archer'&&!u.side),lord=s.units[0]
  let shallow
  for(const [y,row] of M.mapOf(s).tiles.entries())for(const [x,t] of [...row].entries())
    if(t==='w'&&M.waterKind(s,x,y,0)==='shallow')shallow={x,y,z:0}
  assert.ok(shallow)
  const {x,y}=shallow
  for(const side of [0,1]){
    const u={...land,side}
    assert.equal(M.terrainInfo(s,x,y,u).cost,1)
    assert.equal(M.canStand(s,shallow,u),false)
  }
  assert.ok(M.canStand(s,{x:13,y:9,z:0},lord))
  assert.ok(!M.canStand(s,{x:13,y:9,z:0},land))
  place(s,2,{x:13,y:9})
  place(s,11,{x:13,y:8})
  const bonus=()=>M.preview(s,2,11,0).attacker.tactics.find(t=>t.label.en==='Rising tide')?.percent
  assert.equal(bonus(),undefined)
  s.round++
  assert.equal(bonus(),20)
  assert.ok(M.terrainInfo(s,x,y,land).cost>1)
  // A land-based attack in the same round does not receive the bonus.
  place(s,2,{x:13,y:7})
  assert.equal(bonus(),undefined)
  const classic=M.startClassic(0,1,2026)
  assert.ok(!classic.tide&&!classic.campaign&&!classic.units[0].tideLord)
  assert.equal(M.bellDamage(classic),0)
})

test('Malformed saves cannot transfer a Tidekeeper, claim an impossible task or reuse a missing courier',()=>{
  const classic=M.startClassic(0,1,2026)
  classic.units[0].tideLord=true
  assert.equal(M.valid(classic),false)
  delete classic.units[0].tideLord
  classic.tide={boats:[0,0]}
  assert.equal(M.valid(classic),false)
  for(const [i,forged] of [
    {boats:[2,2]},{locks:1},{letter:2,carrier:999},{ships:[3,2]},{proof:3,charts:1},
    {wall:1},{lights:1,answer:0},{bell:1,carrier:0},{cargo:[1,0,0]},{rays:0,mirrors:1},
    {saved:1,missed:0},{tuned:2}
  ].entries()){
    const s=M.startTide(i,1,2026)
    assert.ok(M.valid(s))
    s.tide=forged
    assert.equal(M.valid(s),false,'Forged night '+(i+1))
  }
})

test('I — a village escort takes a survivor from a neighboring boat without blocking the landing',()=>{
  const s=M.startTide(0,1,2026)
  const shelter=M.mapOf(s).landmarks[2]
  s.tide.boats[0]=5
  assert.equal(M.distance(s.units[4],shelter),1)
  assert.ok(M.valid(s))
  play(s,move(3,4,6))
  assert.deepEqual(s.tide.boats,[-1,0])
})

test('IV, VII and XI — a Reef Archer can take a legal opening shot from water across three distinct approaches',()=>{
  for(const [night,id,x,y,target] of [[4,7,11,16,16],[7,6,7,9,12],[11,8,20,8,18]]){
    const s=M.startTide(night-1,1,2026)
    play(s,move(id,x,y))
    const shot=M.preview(s,id,target,0).attacker
    assert.ok(shot.tactics.some(t=>t.label.en==='Tideline'&&t.percent===8))
    play(s,{kind:'attack',id,target,attack:0})
  }
})

test('IV — two sea volleys let a Surf Rider take the southern yard and stop the round four sortie',()=>{
  for(const south of [false,true]){
    const s=M.startTide(3,1,2026)
    play(s,move(2,8,5))
    if(south)play(s,move(7,11,16))
    for(let round=1;round<=3;round++){
      if(south&&round<=2)play(s,{kind:'attack',id:7,target:16,attack:0})
      if(south&&round===2)play(s,move(3,14,15))
      play(s,end)
      play(s,end)
    }
    assert.equal(s.round,4)
    assert.equal(s.villages['14,15'],south?0:1)
    assert.equal(s.units.some(u=>u.type==='outrider'&&u.x===10&&u.y===15),!south)
    assert.equal(s.units.some(u=>u.type==='groveblade'&&u.x===12&&u.y===15),!south)
  }
})

test('V — capturing a surface gate changes a Kiln Cantor’s forecast only on the linked ridge',()=>{
  const s=M.startTide(4,1,2026)
  place(s,12,{x:15,y:5,z:1})
  const forecast=()=>M.preview(s,12,15,0).attacker
  const baseline=forecast()
  hold(s,3)
  assert.deepEqual(forecast(),baseline)
  hold(s,2)
  assert.ok(forecast().damage>baseline.damage)
  assert.ok(forecast().tactics.some(t=>t.label.en==='Flush the salt'))
  assert.ok(M.valid(s))
})

test('VII — the squad striking beside a lamp must exploit a favorable matchup to spark it',()=>{
  const s=M.startTide(6,1,2026)
  place(s,4,{x:13,y:5})
  assert.ok(M.preview(s,4,16,0).attacker.counter>0)
  play(s,{kind:'attack',id:4,target:16,attack:0})
  assert.equal(s.tide.lights,13)
  const legacy=M.startTide(6,1,2026)
  legacy.tide.lights=0
  assert.ok(M.valid(legacy))
  play(legacy,move(3,14,10))
  assert.equal(legacy.tide.lights,7)
})

test('X — both unshielded mirrors scorch the central crossing, forest and a cloak block the light',()=>{
  const s=M.startTide(9,1,2026)
  assert.equal(M.tideGlare(s,s.units[2],{x:9,y:8,z:0}),40)
  play(s,move(3,9,8))
  const turtle=s.units[2],before=turtle.hp
  assert.equal(M.tideGlare(s,turtle),40)
  assert.equal(M.tideGlare(s,{...turtle,x:8,y:5}),0)
  assert.equal(M.tideGlare(s,{...turtle,gear:'cloak'}),0)
  const exposed=structuredClone(s)
  play(exposed,end)
  assert.equal(exposed.units[2].hp,before-40)
  play(s,move(4,6,12))
  assert.equal(M.tideGlare(s,turtle),20)
  play(s,move(5,6,4))
  assert.equal(M.tideGlare(s,turtle),0)
  assert.equal(M.tideGlare(s,s.units[4],{x:9,y:8,z:0}),20,'Leaving the lens exposes the destination again')
  play(s,end)
  assert.equal(turtle.hp,before)
})

test('IX — a Surf Rider can trade the southern purse for a beachhead attack on the northern cavalry',()=>{
  const s=M.startTide(8,1,2026)
  play(s,move(9,14,6))
  const hit=M.preview(s,9,11,0).attacker
  assert.ok(hit.tactics.some(t=>t.label.en==='Beachhead'&&t.percent===18))
  play(s,{kind:'attack',id:9,target:11,attack:0})
})

test('IX — contracts consume exact cargo, pause on shortage or recapture, then stop charging at three',()=>{
  const s=M.startTide(8,1,2026),stock=M.ecoStock(s,0)
  for(const i of [0,1,2])hold(s,i)
  Object.assign(stock,{wood:20,stone:3,metal:12})
  const settle=round=>{s.round=round;return M.tideTurn(s,[])}
  settle(1)
  assert.deepEqual(s.tide.cargo,[1,0,0])
  hold(s,0,1)
  stock.stone=20
  settle(2)
  settle(3)
  assert.deepEqual(s.tide.cargo,[1,1,1])
  hold(s,0)
  for(let r=4;r<=7;r++)settle(r)
  assert.deepEqual(s.tide.cargo,[3,3,3])
  assert.deepEqual(settle(8),['won','tide'])
  assert.deepEqual([stock.wood,stock.stone,stock.metal],[8,8,3])
})

test('X — an uncharged mirror admits an ambush, a missed beam expires, and the opposite pair can still connect',()=>{
  const s=M.startTide(9,1,2026),p=M.mapOf(s).landmarks
  play(s,move(5,6,4))
  play(s,move(7,5,11)) // vacate the southern ambush tile
  play(s,end)
  const events=play(s,end)
  assert.equal(s.tide.rays,1)
  assert.ok(events.some(e=>e.op==='intercept'&&e.index===0))
  assert.equal(events.filter(e=>e.kind==='recruit').length,2)
  place(s,2,p[3])
  M.tideTurn(s,[])
  assert.deepEqual(s.tide,{rays:0,mirrors:0})
  place(s,4,p[1])
  s.round=3
  M.tideTurn(s,[])
  assert.equal(s.tide.rays,3)
  s.round=4
  M.tideTurn(s,[])
  assert.deepEqual(s.tide,{rays:0,mirrors:2})
})

test('XI — flags alone lose the ferries, a fort allows an empty landing to keep working',()=>{
  const s=M.startTide(10,1,2026)
  for(let i=0;i<3;i++)hold(s,i)
  for(let i=0;i<12;i++)play(s,end)
  assert.equal(s.reason,'drowned')
  assert.deepEqual(s.tide,{saved:0,missed:4})
  const r=M.startTide(10,1,2026)
  hold(r,1)
  fort(r,1)
  play(r,move(2,6,9))
  for(let i=0;i<12;i++)play(r,end)
  assert.deepEqual(r.tide,{saved:3,missed:1})
  assert.ok(r.phase==='playing')
})

test('XII — the exposed channel costs HP, shore cover and the lower realm are safe, and bell projects cut enemy waves',()=>{
  const s=M.startTide(11,1,2026)
  play(s,move(2,13,9))
  play(s,move(4,10,12))
  const [lord,swimmer,,bridge]=s.units,miner=s.units.find(u=>!u.side&&u.z===1)
  const before=s.units.map(u=>u.hp)
  bridge.hp=6
  const events=play(s,end)
  assert.ok(events.some(e=>e.op==='tide'))
  assert.equal(swimmer.hp,before[1]-14)
  assert.equal(bridge.hp,1)
  for(const u of [lord,miner])assert.equal(u.hp,before[s.units.indexOf(u)])
  play(s,end)
  assert.equal(M.bellDamage(s),0)
  const r=M.startTide(11,1,2026),stock=M.ecoStock(r,0)
  for(const i of [0,1])hold(r,i)
  assert.equal(M.supplyArmor(r),50)
  fort(r,0)
  fort(r,1)
  stock.crystal=4
  const round=()=>{play(r,end);return play(r,end)}
  round()
  assert.equal(r.tide.tuned,1)
  assert.equal(M.supplyArmor(r),25)
  assert.equal(stock.crystal,2)
  round()
  assert.equal(r.tide.tuned,3)
  assert.equal(M.supplyArmor(r),0)
  assert.equal(stock.crystal,0)
  assert.equal(M.bellDamage(r),0)
  round()
  assert.ok(round().some(e=>e.op==='intercept'&&e.index===0))
  round()
  assert.ok(round().some(e=>e.op==='intercept'&&e.index===1))
  assert.equal(r.phase,'playing')
})
