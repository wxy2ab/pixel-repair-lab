import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const root = new URL('../games/mistvale/',import.meta.url)
for(const [,file] of readFileSync(new URL('index.html',root),'utf8').matchAll(/script src="([\w-]+\.js)"/g)){
  if(file==='fog-ui.js')break
  await import(new URL(file,root))
}
const M=globalThis.MV
const load=s=>JSON.parse(JSON.stringify(s))
const turn={kind:'end'}
function act(s,action){
  const events=M.act(s,action)
  assert.ok(events,JSON.stringify(action))
  assert.ok(M.valid(load(s)),JSON.stringify(action))
  return events
}
const unit=(s,id)=>s.units.find(u=>u.id===id)
const den=s=>s.wild.length-1
const info=s=>M.wildInfo(s,den(s))
const strikes=(events,id)=>events.filter(e=>e.kind==='strike'&&e.id===id)
function ward(s,kind,type,order){
  const p=M.guardTargets(s,true).find(p=>p.kind===kind)
  assert.ok(p)
  const w={...M.defaultWard(s,p),type,terms:{gold:100}}
  if(order)w.order=order
  assert.ok(M.setWards(s,[w]))
  return w
}
function nearby(s,who,rank=0){
  const p=info(s).unit
  const free=M.neighbors(p.x,p.y,p.z).filter(q=>'.fhrc'.includes(M.atLayer(s,q.z).tiles[q.y]?.[q.x])&&
    !s.units.some(v=>!M.distance(q,v))&&!M.wildAt(s,q))
  assert.ok(free[rank])
  Object.assign(who,free[rank])
}
test('a passing army is safe and retribution tracks individual attackers, not their side',()=>{
  const s=M.startClassic(0,1,2026)
  ward(s,'village','prismguard')
  const id=info(s).unit.id,passer=unit(s,1),attacker=unit(s,2)
  nearby(s,passer)
  nearby(s,attacker)
  passer.hp=1
  const quiet=load(s),rng=quiet.rng
  assert.deepEqual(strikes(act(quiet,turn),id),[])
  assert.equal(quiet.rng,rng)
  const exchange=act(s,{kind:'encounter',id:attacker.id,den:den(s)})
  assert.ok(strikes(exchange,id).length)
  assert.deepEqual(info(s).aggressors,[attacker.id])
  const resumed=load(s)
  const response=act(s,turn)
  assert.deepEqual(response,act(resumed,turn))
  const hits=strikes(response,id)
  assert.ok(hits.length&&hits.every(e=>e.target===attacker.id))
  assert.equal(passer.hp,1)
  if(info(s).phase!=='fallen'){
    s.units=s.units.filter(u=>u.id!==attacker.id)
    act(s,turn)
    assert.deepEqual(strikes(act(s,turn),id),[])
    assert.equal(info(s).phase,'waiting')
  }
})
test('the rival army can provoke a sentry but cannot recruit it or collect the player’s map piece',()=>{
  const s=M.startClassic(0,1,2026)
  const w=ward(s,'fragment','prismguard')
  const enemy=unit(s,6)
  nearby(s,enemy)
  act(s,turn)
  const n=den(s),id=info(s).unit.id
  const command={kind:'encounter',id:enemy.id,den:n}
  s.gold[0]=200
  assert.ok(!M.wildInfo(s,n,enemy.id).tamed)
  const events=act(s,command)
  assert.ok(strikes(events,id).every(e=>e.target===enemy.id))
  assert.deepEqual(info(s).aggressors,[enemy.id])
  s.wild[n].hp=1
  enemy.acted=false
  const fallen=act(s,command)
  assert.ok(fallen.some(e=>e.kind==='fallen'&&e.byEnemy))
  assert.equal(M.lootAt(s,w).item,'fragment')
  assert.equal(M.fragments(s),0)
  assert.equal(info(s).abandoned,true)
  assert.equal(s.gold[0],200)
})
test('site orders check live thresholds, same-layer range and one explicit ID, then stand down',()=>{
  for(const [trigger,value] of [['round',2],['villages',1],['fragments',1],['near',1]]){
    const s=M.startClassic(0,1,2026)
    const sentry=ward(s,'village','stormrook',{trigger,value,target:6})
    const u=unit(s,6)
    assert.ok(!info(s).ordered)
    nearby(s,unit(s,1))
    if(trigger==='round')s.round=2
    if(trigger==='villages')s.villages['10,6']=0
    if(trigger==='fragments')s.taken.push(M.mapOf(s).loot.findIndex(p=>p.item==='fragment'))
    nearby(s,u)
    assert.ok(info(s).ordered)
    const hits=strikes(act(s,turn),-den(s)-1)
    assert.ok(hits.length&&hits.every(e=>e.target===6))
    assert.deepEqual(info(s).aggressors,[])
    assert.equal(M.distance(sentry,info(s).unit),0)
    s.units=s.units.filter(x=>x.id!==6)
    assert.ok(!info(s).ordered)
  }
})
test('all nine clans may set out against one rival and never stray outside camp or change sides',()=>{
  const types=new Set()
  for(let seed=0;seed<36;seed++){
    const s=M.createExpedition({seed,mode:'war',neutral:'random',hunt:'rival',guarding:'varied',frontier:'all'})
    const w=s.wards.at(-1),id=info(s).unit.id
    assert.equal(w.kind,'camp')
    assert.equal(M.neutralClan(w),M.neutralClan(s.wards[0]))
    assert.notEqual(w.type,s.wards[0].type)
    types.add(w.type)
    assert.equal(unit(s,w.order.target).side,1)
    let hit=false
    for(let i=1;i<=5&&!hit;i++){
      const events=act(s,turn)
      const moves=events.filter(e=>e.kind==='move'&&e.id===id)
      const blows=strikes(events,id)
      if(i<3)assert.equal(moves.length+blows.length,0)
      for(const e of moves)for(const p of e.path)assert.ok(M.distance(p,w)<=4)
      assert.ok(blows.every(e=>e.target===w.order.target))
      hit=blows.length>0
      while(s.phase==='playing'&&s.side)act(s,turn)
    }
    assert.ok(hit,'Order never reached the lord for seed '+seed)
  }
  assert.equal(types.size,18)
})
test('the playable Mistclaw episode targets the current courier and ends the order on delivery',()=>{
  const config=M.readStory(JSON.stringify(M.storySamples.neutral))
  let s=M.createExpedition(config)
  const i=den(s),guard=-i-1
  assert.equal(info(s).order.target,'carrier')
  assert.equal(info(s).ordered,false)
  const start=load(s)
  const sites=M.mapOf(s).sites
  const pickup={kind:'move',id:2,...sites[0]}
  act(start,pickup)
  assert.equal(M.orderedTarget(start,i).id,2)
  // Isolate a delivery from the full campaign replay below.
  const courier=unit(start,2)
  const before=M.neighbors(sites[1].x,sites[1].y,0).find(p=>M.canStand(start,p,courier)&&
    !M.wildAt(start,p)&&!start.units.some(u=>!M.distance(u,p)))
  Object.assign(courier,before,{mp:M.stats(courier).mp})
  act(start,{kind:'move',id:2,...sites[1]})
  assert.equal(info(start).ordered,false)
  assert.deepEqual(strikes(act(start,turn),guard),[])
  let pursued=false,hit=false
  for(let i=0;i<300&&s.phase==='playing';i++){
    const carrier=s.mission.carrier
    const events=act(s,M.ai(s,s.side?undefined:{style:'balanced',focus:0,heroMode:'full'}))
    for(const e of events){
      if(e.kind==='move'&&e.id===guard)pursued=true
      if(e.kind==='strike'&&e.id===guard){
        assert.equal(e.target,carrier)
        hit=true
      }
    }
    if(events.some(e=>e.kind==='scene'||e.id===guard))s=load(s)
  }
  assert.ok(hit&&pursued)
  assert.equal(s.phase,'won')
  assert.deepEqual(s.mission.done,[true,true])
})
test('corrupt orders, impossible patrol coordinates and fake grudges fail without changing the game',()=>{
  const s=M.startClassic(0)
  const w=ward(s,'camp','capwarden',{trigger:'near',value:3,target:2})
  const prior=structuredClone(s)
  for(const patch of [{target:0},{target:1.5},{target:s.nextId},{target:'carrier'},{target:'2'},{trigger:'run'},{value:9},{value:-1},{amount:2}]){
    assert.equal(M.setWards(s,[{...w,order:{...w.order,...patch}}]),false)
    assert.deepEqual(s,prior)
  }
  for(const extra of [{at:{x:0,y:0,z:0}},{at:{x:3,y:6,z:0}},{at:{x:1,y:2,z:3}},
    {aggressors:[1]},{phase:'angry',aggressors:[1,1]},{phase:'angry',aggressors:[999]}]){
    const bad=load(s)
    Object.assign(bad.wild.at(-1),extra)
    assert.equal(M.valid(bad),false)
  }
  const old=load(s)
  old.wild[0]={phase:'angry',hp:4}
  assert.ok(M.valid(old))
  const e=act(old,turn)
  assert.equal(strikes(e,-1).length,0)
  assert.equal(old.wild[0].phase,'waiting')
  assert.equal(old.wild[0].hp,4)
})
