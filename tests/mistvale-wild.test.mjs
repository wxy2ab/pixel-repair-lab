import assert from 'node:assert/strict'
import test from 'node:test'
import '../games/mistvale/atlas-v2.js'
import { readFileSync } from 'node:fs'
for(const name of ['campaign','units','creatures','abilities','items','scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library']){
  await import('../games/mistvale/'+name+'.js')
}
const M=globalThis.MV
const clone=s=>JSON.parse(JSON.stringify(s))
const envoy=s=>s.units.find(u=>u.type==='leader'&&!u.side)
const info=(s,i)=>M.wildInfo(s,i,envoy(s).id)
function stand(s,i){
  const v=info(s,i).unit,u=envoy(s)
  const p=M.neighbors(v.x,v.y,v.z).find(q=>M.canStand(s,q,u)&&M.atLayer(s,q.z).tiles[q.y][q.x]!=='v'&&!s.units.some(a=>!M.distance(q,a))&&!M.wildAt(s,q))
  assert.ok(p)
  Object.assign(u,p)
  assert.ok(M.valid(s))
  return u
}
const challenge=(s,i,attack=0)=>({kind:'encounter',id:envoy(s).id,den:i,attack})
function accept(s,action){
  const events=M.act(s,action)
  assert.ok(events,JSON.stringify(action))
  assert.ok(M.valid(clone(s)))
  return events
}
function reject(s,action){
  const before=structuredClone(s)
  assert.equal(M.act(s,action),null)
  assert.deepEqual(s,before)
}
function chart(s){
  for(const [i,p] of M.mapOf(s).loot.entries())if(p.item==='fragment')s.taken.push(i)
}
function claimVillages(s){
  for(const layer of M.mapOf(s).layers)for(const [y,row] of layer.tiles.entries())
    for(const [x,c] of [...row].entries())if(c==='v')s.villages[M.villageKey({x,y,z:layer.z})]=0
}

test('three distinct species protect the chest and two other caches without covering scrolls or mission sites',()=>{
  const seen=new Set()
  const worlds=M.previousChapters.map((_,i)=>M.newGame(i,7,[],undefined,undefined,undefined,1,2))
  for(let seed=0;seed<18;seed++)for(const mode of ['mixed','puzzle','city','war'])
    worlds.push(M.createExpedition({seed,mode,size:seed%3,sides:seed%3+2}))
  for(const s of worlds){
    const all=M.wildUnits(s),beasts=all.slice(0,3),map=M.mapOf(s)
    assert.ok(M.valid(s))
    assert.equal(all.length,3+(s.wards?.length??0))
    assert.equal(new Set(all.map(M.villageKey)).size,all.length)
    assert.deepEqual([...new Set(beasts.map(p=>p.z))].sort(),M.realms(map))
    assert.equal(new Set(beasts.map(p=>p.type)).size,3)
    assert.equal(M.distance(beasts[0],map.treasure),0)
    const forbidden=[...map.loot.filter(p=>p.item==='fragment'), ...map.portals.flatMap(p=>[p.a,p.b]),
      ...map.puzzles??[], ...map.sites??[], ...map.waves?.flatMap(w=>w.spawns)??[], ...M.ecoMarkers(s)]
    for(const v of beasts){
      seen.add(v.type)
      assert.ok(M.canStand(s,v,v))
      assert.ok(!forbidden.some(p=>M.distance(v,p)===0))
      assert.ok(info(s,v.wild).checks.length>=3)
      assert.ok(!info(s,v.wild).qualified)
    }
    assert.deepEqual(M.wildUnits(clone(s)),all)
  }
  assert.equal(seen.size,6)
})

test('guarded caches reject direct pickups, landing, remote and malformed attempts without rolling RNG',()=>{
  const s=M.oldFord(1,5)
  const {unit}=info(s,1)
  const before=structuredClone(s)
  M.pickup(s,{...unit,side:0},[])
  assert.deepEqual(s,before)
  reject(s,challenge(s,1))
  const u=stand(s,1)
  assert.ok(!M.moves(s,u.id).some(p=>!M.distance(unit,p)))
  reject(s,{kind:'move',id:u.id,x:unit.x,y:unit.y,z:unit.z})
  reject(s,challenge(s,1,999))
  reject(s,challenge(s,-1))
  reject(s,challenge(s,'1'))
  reject(s,{...challenge(s,1),id:s.units.find(v=>v.side).id})
  u.acted=true
  u.mp=0
  reject(s,challenge(s,1))
})

test('a failed pact leaves tribute intact, persists wounds and causes one hostile exchange per turn',()=>{
  const s=M.oldFord(1,5)
  const u=stand(s,0),n=s.units.length
  const money=s.gold[0],stock=structuredClone(M.ecoStock(s))
  const events=accept(s,challenge(s,0))
  assert.equal(s.gold[0],money)
  assert.deepEqual(M.ecoStock(s),stock)
  assert.ok(events.some(e=>e.kind==='strike'&&e.id===-1))
  assert.ok(u.acted&&u.mp===0)
  assert.equal(s.wild[0].phase,'angry')
  assert.ok(s.wild[0].hp<M.stats(info(s,0).unit).hp)
  assert.equal(s.units.length,n)
  const resumed=clone(s)
  const end=accept(s,{kind:'end'})
  assert.deepEqual(end,accept(resumed,{kind:'end'}))
  assert.equal(end[0].id,-1)
  assert.ok(end.filter(e=>e.kind==='strike'&&e.id===-1).length<=3)
  assert.ok(!end.some(e=>e.kind==='rout'))
  assert.equal(s.opened,false)
})

test('a distant kill leaves the sealed chest intact, then fragments permit exactly one pickup',()=>{
  const s=M.oldFord(1,5)
  const u=envoy(s)
  Object.assign(u,{x:5,y:5})
  s.wild[0]={phase:'angry',hp:1}
  assert.equal(info(s,0).previews[0],null)
  assert.equal(info(s,0).previews[1].defender,null)
  reject(s,challenge(s,0,0))
  const ids=s.units.map(a=>a.id)
  const events=accept(s,challenge(s,0,1))
  assert.ok(events.some(e=>e.kind==='fallen'))
  assert.deepEqual(s.units.map(a=>a.id),ids)
  assert.equal(s.opened,false)
  assert.equal(s.bag.crown,undefined)
  chart(s)
  u.acted=false
  u.mp=M.stats(u).mp
  accept(s,{kind:'move',id:u.id,x:6,y:4,z:0})
  assert.equal(s.bag.crown,1)
  M.pickup(s,u,[])
  assert.equal(s.bag.crown,1)
  reject(s,challenge(s,0))
})

test('a promoted and equipped envoy can bind the chest guardian, then bring it into the next chapter',()=>{
  const s=M.oldFord(1,5)
  const u=stand(s,0)
  chart(s)
  assert.ok(!info(s,0).qualified)
  u.xp=M.stats(u).xp
  accept(s,{kind:'promote',id:u.id,branch:1})
  assert.ok(!info(s,0).qualified)
  s.bag.boots=1
  accept(s,{kind:'equip',id:u.id,item:'boots'})
  assert.ok(info(s,0).tamed)
  const rng=s.rng
  const events=accept(s,M.ai(s))
  assert.equal(s.rng,rng)
  assert.ok(s.opened&&s.bag.crown===1&&u.acted)
  const v=s.units.find(a=>a.id===events.find(e=>e.kind==='bound').ally)
  assert.equal(v.type,'briarhart')
  assert.ok(v.acted&&!v.mp&&!v.side)
  reject(s,challenge(s,0))
  const next=M.newGame(1,45,M.veterans(s,[v.id]),M.carryItems(s))
  assert.ok(next.units.some(a=>a.type===v.type&&!a.acted&&a.side===0))
  assert.ok(M.valid(next))
  assert.ok(next.wild.every(g=>g.phase==='waiting'))
})

test('tribute uses only the displayed price and can calm a wounded beast, with no double payment',()=>{
  const s=M.oldFord(1,2)
  stand(s,1)
  const costs=info(s,1).checks.filter(c=>c.spend)
  assert.equal(costs.length,4)
  for(const c of costs)if(c.spend==='gold')s.gold[0]=c.required
    else M.ecoStock(s)[c.spend]=c.required
  s.wild[1]={phase:'angry',hp:5}
  M.ecoStock(s)[costs[1].spend]--
  const poor=clone(s)
  assert.ok(!info(poor,1).tamed)
  const funds=structuredClone(M.ecoStock(poor))
  assert.ok(accept(poor,challenge(poor,1)).some(e=>e.kind==='strike'))
  assert.deepEqual(M.ecoStock(poor),funds)
  M.ecoStock(s)[costs[1].spend]++
  assert.ok(info(s,1).tamed)
  assert.equal(M.wildAI(s),undefined)
  const item=info(s,1).item
  const events=accept(s,challenge(s,1))
  assert.ok(events.every(e=>e.kind!=='strike'))
  assert.equal(s.gold[0],0)
  for(const price of costs.slice(1))assert.equal(M.ecoStock(s)[price.spend],0)
  assert.equal(s.bag[item],1)
  assert.equal(s.wild[1].phase,'bound')
  reject(s,challenge(s,1))
})

test('capital and territory are separate checks, with a gold alternative in a puzzle-only map',()=>{
  const s=M.createExpedition({mode:'city',seed:74,sides:2})
  s.gold[0]=150
  for(const k of Object.keys(M.ecoStock(s)))M.ecoStock(s)[k]=60
  for(const type of ['mill','quarry','citadel','academy','citadel','forge']){
    accept(s,{kind:'economy',op:type==='citadel'?'capital':'build',type})
    do{accept(s,{kind:'end'})}while(s.side)
  }
  stand(s,2)
  assert.equal(M.capitalLevel(s),3)
  assert.ok(!info(s,2).tamed)
  claimVillages(s)
  assert.ok(info(s,2).tamed)
  accept(s,challenge(s,2))
  assert.equal(s.wild[2].phase,'bound')
  const p=M.createExpedition({mode:'puzzle',seed:4})
  assert.ok(!p.eco)
  stand(p,2)
  chart(p)
  claimVillages(p)
  p.gold[0]=40
  assert.ok(info(p,2).tamed)
  accept(p,challenge(p,2))
  assert.equal(p.wild[2].phase,'bound')
})

test('legacy imports relocate unsupported water stops and never restore a looted guard',()=>{
  const s=M.oldFord(1,5)
  const u=envoy(s)
  const loot=info(s,1).unit
  s.taken.push(M.mapOf(s).loot.findIndex(p=>!M.distance(p,loot)))
  Object.assign(u,{x:7,y:0})
  delete s.wild
  M.upgradeTravel(s)
  assert.equal(s.wild[1].phase,'fallen')
  assert.ok(M.canStand(s,u,u)&&u.mp===0)
  assert.ok(M.valid(s))
  for(const patch of [{phase:'waiting',hp:0},{phase:'fallen',hp:5},{phase:'angry',hp:999},{phase:'unknown',hp:1}]){
    const bad=clone(s)
    bad.wild[2]=patch
    assert.equal(M.valid(bad),false)
  }
  const bad=clone(s)
  bad.units[0].wild=1
  assert.equal(M.valid(bad),false)
})

// Keep the three treasure dens in their original slots. Extra guards start
// at index 3 and can occupy independent villages, nodes, scrolls and supplies.
const extra=3
const kinds=['village','node','fragment','cache']
const same=(a,b)=>M.distance(a,b)===0
const point=({x,y,z=0})=>({x,y,z})
const ward=(p,terms={hp:100},type='stormrook')=>({kind:p.kind,...point(p),type,terms})
function guarded(kind,terms){
  const s=M.oldFord(1,2026),p=M.guardTargets(s).find(q=>q.kind===kind)
  assert.ok(p,kind)
  assert.equal(M.setWards(s,[ward(p,terms)]),true)
  const u=stand(s,extra)
  assert.ok(same(p,info(s,extra).unit))
  assert.ok(!M.moves(s,u.id).some(q=>same(q,p)))
  reject(s,{kind:'move',id:u.id,...point(p)})
  return {s,p,u}
}
function settle(s,bind){
  const u=envoy(s)
  if(!bind){
    u.hp--
    s.wild[extra]={phase:'angry',hp:1}
  }
  const rng=s.rng,n=s.units.length
  assert.ok(M.valid(clone(s)))
  assert.equal(info(s,extra).tamed,bind)
  const events=accept(s,challenge(s,extra))
  const phase=bind?'bound':'fallen'
  const result=events.find(e=>e.kind===phase)
  assert.equal(result.den,extra)
  assert.deepEqual(s.wild[extra],{phase,hp:0})
  assert.equal(M.wildAt(s,result),undefined)
  assert.equal(s.units.length,n+Number(bind))
  assert.equal(s.rng===rng,bind)
  assert.ok(u.acted&&!u.mp)
  if(bind){
    const ally=s.units.find(a=>a.id===result.ally)
    assert.ok(ally.acted&&!ally.mp&&!ally.side&&same(ally,result))
    assert.equal(ally.type,'stormrook')
  }
  reject(s,challenge(s,extra))
  return events
}

test('custom guard targets, default terms and site names survive a save without changing the three treasure dens',()=>{
  const s=M.oldFord(1,2026),targets=M.guardTargets(s)
  const before=clone(M.wildUnits(s)),rng=s.rng
  assert.equal(s.wild.length,3)
  assert.deepEqual([...new Set(targets.map(p=>p.kind))].sort(),kinds.slice().sort())
  assert.equal(new Set(targets.map(M.villageKey)).size,targets.length)
  for(const p of targets){
    assert.ok(p.title.zh&&p.title.en)
    assert.ok(!before.some(v=>same(v,p)))
    const mark=M.ecoInspect(s,p)
    if(p.kind==='village')assert.equal(M.atLayer(s,p.z).tiles[p.y][p.x],'v')
    if(p.kind==='fragment')assert.equal(M.lootAt(s,p).item,'fragment')
    if(p.kind==='node'||p.kind==='cache'){
      assert.equal(mark.kind,p.kind)
      assert.equal(p.resource,mark.type)
      if(p.kind==='cache')assert.equal(p.amount,mark.amount)
    }
  }
  const sample=kinds.map(kind=>targets.find(p=>p.kind===kind))
  const wards=sample.map(p=>M.defaultWard(s,p))
  assert.equal(M.setWards(s,wards),true)
  assert.equal(s.rng,rng)
  assert.equal(s.wild.length,7)
  assert.deepEqual(M.wildUnits(s).slice(0,3),before)
  for(const current of [s,clone(s)]){
    assert.ok(M.valid(current))
    for(const [j,p] of sample.entries()){
      const i=extra+j,site=M.wildSite(current,i),description=info(current,i)
      assert.equal(site.kind,p.kind)
      assert.ok(same(site,p)&&same(description.site,p)&&same(description.unit,p))
      assert.equal(description.unit.type,wards[j].type)
      assert.ok(M.creatures[wards[j].type])
      assert.equal(M.wildAt(current,p).wild,i)
      assert.ok(description.checks.length>0)
      for(const check of description.checks)assert.ok(check.label.zh&&check.label.en)
    }
  }
  assert.equal(M.setWards(s,[]),true)
  assert.deepEqual(M.wildUnits(s),before)
  assert.ok(M.valid(s))
  assert.equal(M.setWards(s,targets.map(p=>M.defaultWard(s,p))),true)
  assert.equal(M.wildUnits(s).length,before.length+targets.length)
  assert.ok(M.valid(clone(s)))
})

test('the pact spends every quoted material and gold exactly once, only after envoy checks pass',()=>{
  const costs={gold:20,wood:2,stone:2,metal:1,gem:1,crystal:1}
  const terms={...costs,hp:100,promoted:1,equipped:1,attack:26,fragments:2}
  const {s,u}=guarded('node',terms)
  s.gold[0]=costs.gold+3
  s.taken=M.mapOf(s).loot.flatMap((p,i)=>p.item==='fragment'?[i]:[]).slice(0,2)
  assert.equal(info(s,extra).qualified,false)
  const power=()=>info(s,extra).checks.find(c=>c.label.en===M.wardLabels.attack.en).value
  assert.ok(power()<terms.attack)
  u.xp=M.stats(u).xp
  accept(s,{kind:'promote',id:u.id,branch:1})
  assert.ok(power()>=terms.attack)
  assert.equal(info(s,extra).qualified,false)
  s.bag.boots=1
  accept(s,{kind:'equip',id:u.id,item:'boots'})
  const payment=info(s,extra).checks.filter(c=>c.spend)
  assert.deepEqual(Object.fromEntries(payment.map(c=>[c.spend,c.required])),costs)
  const poor=clone(s)
  M.ecoStock(poor).crystal=0
  const untouched=clone(M.ecoStock(poor)),gold=poor.gold[0]
  assert.ok(!info(poor,extra).tamed)
  assert.ok(accept(poor,challenge(poor,extra)).some(e=>e.kind==='strike'))
  assert.deepEqual(M.ecoStock(poor),untouched)
  assert.equal(poor.gold[0],gold)
  const stock=clone(M.ecoStock(s))
  settle(s,true)
  assert.equal(s.gold[0],3)
  for(const [k,value] of Object.entries(stock))assert.equal(M.ecoStock(s)[k],value-costs[k])
  assert.equal(u.gear,'boots')
  assert.equal(M.fragments(s),2)
})

test('binding claims a village or production node, defeating its guardian requires a separate move',()=>{
  for(const kind of ['village','node'])for(const bind of [true,false]){
    const {s,p,u}=guarded(kind)
    const owner=()=>kind==='village'?s.villages[M.villageKey(p)]:M.ecoInspect(s,p).side
    assert.equal(owner(),undefined)
    const events=settle(s,bind)
    const claimed=events.some(e=>kind==='village'?e.kind==='capture':e.kind==='economy'&&e.op==='occupy')
    assert.equal(claimed,bind)
    assert.equal(owner(),bind?0:undefined)
    if(!bind){
      accept(s,{kind:'end'})
      accept(s,{kind:'end'})
      assert.equal(owner(),undefined)
      accept(s,{kind:'move',id:u.id,...point(p)})
    }
    assert.equal(owner(),0)
    assert.ok(s.units.some(a=>!a.side&&same(a,p)))
  }
})

test('capital, building and village thresholds are independent and consume no property',()=>{
  const {s}=guarded('fragment',{capital:2,buildings:2,villages:1})
  s.gold[0]=120
  for(const key of Object.keys(M.ecoStock(s)))M.ecoStock(s)[key]=40
  for(const [op,type] of [['build','mill'],['capital','citadel'],['build','forge']]){
    accept(s,{kind:'economy',op,type})
    accept(s,{kind:'end'})
    accept(s,{kind:'end'})
    assert.ok(!info(s,extra).qualified)
  }
  const archer=s.units.find(u=>!u.side&&u.type==='archer')
  accept(s,{kind:'move',id:archer.id,x:4,y:2,z:0})
  assert.ok(info(s,extra).tamed)
  const gold=s.gold[0],materials=clone(M.ecoStock(s))
  settle(s,true)
  assert.equal(s.gold[0],gold)
  assert.deepEqual(M.ecoStock(s),materials)
  assert.equal(s.villages['4,2'],0)
  assert.equal(M.ecoCount(s),2)
  assert.equal(M.capitalLevel(s),2)
})

test('fragment and cache rewards arrive once on either a pact or a victory, even without a follow-up move',()=>{
  for(const kind of ['fragment','cache'])for(const bind of [true,false]){
    const {s,p,u}=guarded(kind)
    const state=clone(s),stock=clone(M.ecoStock(s))
    if(kind==='fragment')M.pickup(s,{...u,...point(p)},[])
    else M.ecoArrive(s,{...u,...point(p)},[])
    assert.deepEqual(s,state)
    const events=settle(s,bind)
    if(kind==='fragment'){
      assert.equal(M.fragments(s),1)
      assert.equal(M.lootAt(s,p),undefined)
      assert.equal(events.filter(e=>e.kind==='loot'&&e.item==='fragment').length,1)
      assert.deepEqual(M.ecoStock(s),stock)
    }else{
      assert.equal(M.ecoInspect(s,p),undefined)
      stock[p.resource]+=p.amount
      assert.deepEqual(M.ecoStock(s),stock)
      assert.equal(events.filter(e=>e.kind==='economy'&&e.op==='collect').length,1)
    }
    const after=clone(s)
    M.pickup(s,{...u,...point(p)},[])
    M.ecoArrive(s,{...u,...point(p)},[])
    assert.deepEqual(clone(s),after)
    assert.equal(s.units.some(a=>same(a,p)),bind)
  }
})

test('guard edits reject invalid sites, species, terms and duplicates atomically, including on import',()=>{
  const s=M.oldFord(1,2026)
  const p=M.guardTargets(s).find(q=>q.kind==='fragment')
  const base=ward(p),limits=M.wardLimits(s,p)
  assert.equal(M.setWards(s,[base]),true)
  const before=clone(s)
  const malformed=[
    [base,base],[{...base,kind:'node'}],[{...base,x:-1}],[{...base,z:3}],
    [{...base,type:'leader'}],[{...base,...point(M.mapOf(s).treasure)}],
    ...[{},null,{mystery:1},{gold:0},{gem:-1},{attack:2.5},{hp:'100'},
      {hp:limits.hp+1},{gold:limits.gold+1},{fragments:3}].map(terms=>[ward(p,terms)]),
  ]
  for(const wards of malformed){
    assert.equal(M.setWards(s,wards),false,JSON.stringify(wards))
    assert.deepEqual(clone(s),before)
    assert.equal(M.valid({...clone(s),wards}),false,JSON.stringify(wards))
  }
  const bad=clone(s)
  bad.taken.push(M.mapOf(s).loot.findIndex(q=>same(p,q)))
  assert.equal(M.valid(bad),false)
  for(const patch of [{wild:s.wild.slice(0,3)},{wards:[]},{wards:undefined},{wards:null}]){
    assert.equal(M.valid({...clone(s),...patch}),false)
  }
})

test('defeating the last fragment guard at range opens an already cleared chest under the envoy',()=>{
  const s=M.oldFord(1,2026),map=M.mapOf(s)
  const fragment=M.guardTargets(s).find(p=>p.kind==='fragment'&&!p.z)
  assert.ok(M.setWards(s,[ward(fragment)]))
  for(const p of map.loot)if(p.item==='fragment'&&p.z)M.pickup(s,{...p,side:0},[])
  assert.equal(M.fragments(s),2)
  const u=stand(s,0)
  s.wild[0]={phase:'angry',hp:1}
  accept(s,challenge(s,0))
  accept(s,{kind:'end'})
  accept(s,{kind:'end'})
  accept(s,{kind:'move',id:u.id,...point(map.treasure)})
  assert.equal(s.opened,false)
  s.wild[extra]={phase:'angry',hp:1}
  const events=accept(s,challenge(s,extra,1))
  assert.deepEqual(events.filter(e=>e.kind==='loot').map(e=>e.item),['fragment',map.treasure.item])
  assert.equal(M.fragments(s),3)
  assert.ok(s.opened)
  assert.equal(s.bag[map.treasure.item],1)
  assert.ok(same(u,map.treasure))
})

test('an active guardian excludes an owner or receipt and a spent cache stays spent across new supply drops',()=>{
  for(const kind of kinds){
    const {s,p}=guarded(kind)
    const changed=clone(s)
    const site=M.wildSite(s,extra)
    if(kind==='village')changed.villages[M.villageKey(p)]=0
    if(kind==='node')changed.eco.owners[site.index]=1
    if(kind==='fragment')changed.taken.push(M.mapOf(s).loot.findIndex(q=>same(p,q)))
    if(kind==='cache')changed.eco.caches.find(q=>same(p,q)).amount++
    assert.equal(M.valid(changed),false,kind)
    if(kind==='fragment'||kind==='cache'){
      const missing=clone(s)
      missing.wild[extra]={phase:'fallen',hp:0}
      assert.equal(M.valid(missing),false,kind)
    }
  }
  const {s,p}=guarded('cache')
  settle(s,false)
  while(s.round<4)accept(s,{kind:'end'})
  assert.equal(s.eco.refreshed,4)
  // Force the same chapter's catalogue to use a different seed before reload.
  M.guardTargets(M.oldFord(1,87))
  const restored=clone(s)
  assert.ok(M.valid(restored))
  assert.deepEqual(M.wildSite(restored,extra),p)
  assert.equal(M.wildAt(restored,p),undefined)
  const before=clone(restored)
  assert.equal(M.setWards(restored,[]),false)
  assert.deepEqual(restored,before)
})

test('limits exclude the guarded fragment or village and omit economic requirements on puzzle maps',()=>{
  const s=M.oldFord(1,2026)
  for(const p of M.guardTargets(s)){
    const limits=M.wardLimits(s,p)
    assert.equal(limits.fragments,p.kind==='fragment'?2:3)
    assert.equal(limits.villages,p.kind==='village'?1:2)
  }
  const puzzle=M.createExpedition({mode:'puzzle',seed:4})
  const targets=M.guardTargets(puzzle)
  assert.ok(targets.length&&targets.every(p=>['village','fragment'].includes(p.kind)))
  const limits=M.wardLimits(puzzle,targets[0])
  for(const key of ['wood','stone','gem','crystal','metal','capital','buildings']){
    assert.equal(limits[key],undefined)
    assert.equal(M.setWards(puzzle,[ward(targets[0],{[key]:1})]),false)
  }
  assert.equal(M.setWards(puzzle,[M.defaultWard(puzzle,targets[0])]),true)
  assert.ok(M.valid(puzzle))
})

test('second atlas chapter presets apply to new games while old three-den saves stay unchanged on migration',()=>{
  for(let i=1;i<M.chapters.length;i++){
    const s=M.newGame(i,2026,[],undefined,undefined,undefined,1,2)
    assert.ok(s.wards.length>0)
    assert.equal(s.wild.length,3+s.wards.length)
    assert.ok(M.valid(clone(s)))
    const legacy=clone(s)
    delete legacy.wards
    legacy.wild.length=3
    assert.ok(M.valid(legacy))
    M.upgradeTravel(legacy)
    assert.ok(M.valid(legacy))
    assert.equal(M.wildUnits(legacy).length,3)
    assert.deepEqual(M.wildUnits(legacy),M.wildUnits(s).slice(0,3))
  }
})

test('expedition and story guard styles survive JSON, honor chapter overrides and keep puzzle maps peaceful',()=>{
  const stages=[null,{guarding:'valor'},{guarding:'civic'},{guarding:'varied'},{mode:'puzzle'},{guarding:'treasure'}]
  const settings=M.scenario({mode:'mixed',length:6,seed:1729,guarding:'tribute',stages})
  for(let i=0;i<stages.length;i++){
    const s=M.createExpedition(clone(settings),i)
    assert.ok(M.valid(clone(s)))
    assert.deepEqual(s.wards,M.createExpedition(settings,i).wards)
    assert.deepEqual(s.wards.map(w=>w.kind),i===5?[]:i===4?['village','fragment']:['village','node','fragment','cache'])
    if(i===0)assert.ok(s.wards.every(w=>w.terms.gold>0&&w.terms.wood>0))
    if(i===1)assert.ok(s.wards.every(w=>w.terms.promoted&&w.terms.attack))
    if(i===2)assert.ok(s.wards.every(w=>w.terms.capital&&w.terms.buildings))
    if(i===3)assert.equal(new Set(s.wards.map(w=>JSON.stringify(w.terms))).size,4)
    if(i===4)assert.ok(s.wards.every(w=>Object.keys(w.terms).join() === 'gold,hp'))
  }
  assert.throws(()=>M.scenario({guarding:'anything'}))
  const book=JSON.parse(readFileSync(new URL('../games/mistvale/examples/story-campaign.json',import.meta.url)))
  book.chapters[0].guarding='tribute'
  const s=M.createExpedition(M.storyConfig(book))
  assert.ok(M.valid(clone(s)))
  assert.equal(s.wards.length,4)
  assert.ok(s.wards.every(w=>w.terms.gold))
})

test('autoplay can open mandatory villages without spending tribute or awakening optional guardians',()=>{
  const s=M.oldFord(1,2026)
  const wards=M.guardTargets(s).filter(p=>p.kind==='village').map(p=>({...M.defaultWard(s,p),terms:{gold:1,hp:100}}))
  assert.ok(M.setWards(s,wards))
  assert.equal(M.requiredGuards(s).size,2)
  for(let n=0;n<350&&s.phase==='playing';n++) {
    const action=M.ai(s,s.side?undefined:{style:'balanced',focus:0})
    if(action.kind==='encounter'){
      assert.ok(action.den>=3)
      if(M.wildInfo(s,action.den,action.id).tamed)assert.ok(action.decline)
    }
    const events=accept(s,action)
    assert.ok(!events.some(e=>e.kind==='bound'))
  }
  assert.equal(s.phase,'won')
  assert.ok(s.wild.slice(0,3).every(g=>g.phase==='waiting'))
  assert.ok(s.wild.slice(3).every(g=>g.phase==='fallen'))
})
