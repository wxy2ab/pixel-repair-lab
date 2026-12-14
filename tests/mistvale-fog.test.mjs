import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

for(const module of ['campaign','grove','forge','sky','dusk','dusk-early','dusk-middle','dusk-finale',
  'tide-early','tide-middle','tide-finale','atlas-v2','legacy','units','creatures','abilities','heroes',
  'studies','hero-ai','items','scenarios','expeditions','puzzles','economy','tactics','engine','operations',
  'chronicles','tide','tide-ai','wild','missions','stories','library','transport','domains','world','fog-chapters','fog']){
  await import('../games/mistvale/'+module+'.js')
}
const M=globalThis.MV
const book=name=>JSON.parse(readFileSync(new URL('../games/mistvale/examples/'+name+'.json',import.meta.url)))
const fresh=(fog='all')=>M.createExpedition({...book('frontier'),fog})
const save=s=>JSON.parse(JSON.stringify(s))
const act=(s,a)=>{
  const events=M.act(s,a)
  assert.ok(events,JSON.stringify(a))
  assert.ok(M.valid(save(s)),'invalid save after '+JSON.stringify(a))
  return events
}
const move=(s,id,x,y,z=0)=>act(s,{kind:'move',id,x,y,z})
const closeRound=s=>{do{act(s,{kind:'end'})}while(s.side)}

test('an entire route stays explored across turns and reloads, undo and parallel games are isolated',()=>{
  const s=fresh(),undo=save(s),dest={x:20,y:7}
  const original=M.fogStatus(s)
  assert.ok(original.known>0&&original.known<original.total)
  assert.ok(!M.explored(s,dest))
  const [e]=move(s,3,dest.x,dest.y)
  assert.ok(e.path.every(p=>M.explored(s,p)))
  assert.ok(M.fogStatus(s).known>original.known)
  assert.deepEqual(M.fogStatus(fresh()),original)
  assert.deepEqual(M.fogStatus(undo),original)
  const continued=save(s)
  closeRound(continued)
  move(continued,3,20,12)
  assert.ok(M.explored(continued,dest))
  assert.ok(M.fogStatus(continued).known>=M.fogStatus(s).known)
})

test('full, custom and partial fog are per-layer, handpicked clearings stay lit and settings round-trip',()=>{
  const blueprint=book('fog'),s=M.createExpedition(blueprint)
  assert.equal(M.explored(s,{x:10,y:10}),false)
  assert.equal(M.explored(s,{x:12,y:9}),true)
  assert.equal(M.explored(s,{x:3,y:5}),true)
  assert.deepEqual(M.scenario(save(s.config)),s.config)
  const partial=M.createExpedition(blueprint,1)
  assert.deepEqual(M.realms(M.mapOf(partial)),[0,1,2])
  for(const z of [0,1,2]){
    const report=M.fogStatus(partial,z)
    assert.ok(report.known>0&&report.known<report.total)
  }
  const last=M.createExpedition(blueprint,2)
  const z=M.realms(M.mapOf(last)).find(i=>i>0)
  assert.equal(M.fogStatus(last,z).known,0)
  const pair=M.mapOf(last).portals.find(g=>g.a.z===z||g.b.z===z)
  const [origin,exit]=pair.a.z===z?[pair.b,pair.a]:[pair.a,pair.b]
  const scout=last.units[1]
  Object.assign(scout,origin)
  M.revealFog(last,scout)
  const surface=M.fogStatus(last,origin.z)
  act(last,{kind:'travel',id:scout.id})
  assert.ok(M.explored(last,exit)&&M.fogStatus(last,z).known>1)
  assert.deepEqual(M.fogStatus(last,origin.z),surface)
})

test('a summit blocks scouting until an event opens it, altitude and normal attack reach extend sight',()=>{
  const s=fresh({mode:'all',sight:2}),archer=s.units[2]
  assert.equal(M.visionRadius(s,archer),Math.max(2,M.stats(archer).reach))
  act(s,{kind:'transport',id:3,op:'air',dock:1})
  assert.equal(M.visionRadius(s,archer),4)
  act(s,{kind:'transport',id:3,op:'land'})
  assert.equal(M.visionRadius(s,archer,{x:12,y:9}),3)
  const map=M.mapOf(s),ridge={x:11,y:9,z:0},observer={x:11,y:8,z:0},beyond={x:11,y:10,z:0}
  assert.equal(map.tiles[ridge.y][ridge.x],'m')
  Object.assign(archer,observer)
  M.revealFog(s,archer)
  assert.ok(M.explored(s,ridge))
  assert.equal(M.explored(s,beyond),false)
  const config=book('frontier')
  config.world.events=[{round:2,name:'Quake',changes:[{...ridge,tile:'r'}]}]
  const after=M.createExpedition({...config,fog:'all'})
  Object.assign(after.units[2],observer)
  M.revealFog(after,after.units[2])
  assert.equal(M.explored(after,beyond),false)
  closeRound(after)
  assert.equal(M.explored(after,beyond),true)
})

test('enemy movement alone reveals nothing, attacking from the mist discloses the attacker',()=>{
  const s=fresh({mode:'all',sight:2}),foe=s.units.find(u=>u.side&&u.type==='thornbow'),target=s.units[1]
  Object.assign(target,{x:14,y:7})
  M.revealFog(s,target)
  const before=save(s.fog)
  act(s,{kind:'end'})
  const far=M.moves(s,foe.id).find(p=>!M.explored(s,p))
  const [moveEvent]=move(s,foe.id,far.x,far.y)
  assert.deepEqual(s.fog,before)
  assert.equal(M.fogVisible(s,moveEvent),false)
  // Place an enemy at the outer edge of an unobserved firing lane.
  Object.assign(foe,{x:13,y:4})
  assert.ok(!M.explored(s,foe)&&M.inReach(s,foe,target))
  act(s,{kind:'attack',id:foe.id,target:target.id})
  assert.ok(M.explored(s,foe))
})

test('a visible army fighting an uncharted third party does not name the hidden target',()=>{
  const s=M.createExpedition({seed:2026,sides:3,mode:'war',fog:'all'})
  const a=s.units.find(u=>u.side===1)
  const b=s.units.find(u=>u.side===2)
  M.revealFog(s,null,[],a)
  const strike={kind:'strike',id:a.id,target:b.id}
  assert.ok(M.explored(s,a)&&!M.explored(s,b))
  assert.equal(M.fogVisible(s,strike),false)
  M.revealFog(s,null,[],b)
  assert.equal(M.fogVisible(s,strike),true)
})

test('an unrevealed unit cannot be targeted directly, even with a valid id',()=>{
  const s=fresh(),caster=s.units[2],rival=s.units[6]
  // Keep the original mask to isolate targeting from the normal scout sweep.
  Object.assign(caster,{x:3,y:6,z:0})
  assert.ok(!M.explored(s,rival))
  assert.equal(M.preview(s,caster.id,rival.id),null)
  assert.deepEqual(M.skillTargets(s,caster.id,'mark'),[])
  const before=save(s)
  for(const kind of ['attack','skill']){
    assert.equal(M.act(s,{kind,id:caster.id,target:rival.id,skill:'mark'}),null)
  }
  assert.deepEqual(save(s),before)
  M.revealFog(s,caster)
  assert.ok(M.preview(s,caster.id,rival.id))
  assert.ok(M.skillTargets(s,caster.id,'mark').includes(rival.id))
})

test('the third scroll reveals the cache without disclosing the surrounding terrain',()=>{
  const s=fresh(),map=M.mapOf(s)
  s.taken=map.loot.flatMap((p,i)=>p.item==='fragment'&&p.x!==18?[i]:[])
  assert.ok(!M.explored(s,map.treasure))
  move(s,2,18,12)
  assert.ok(M.explored(s,map.treasure))
  assert.equal(M.fragments(s),3)
  assert.ok(M.neighbors(map.treasure.x,map.treasure.y).some(p=>!M.explored(s,p)))
})

test('new fog is optional for older campaigns, malformed regions and exploration data are refused',()=>{
  const old=fresh('off')
  assert.equal(old.fog,undefined)
  assert.ok(M.valid(old))
  const classic=M.newGame(8,79)
  assert.ok(classic.fog)
  delete classic.fog
  assert.ok(M.valid(classic))
  const s=fresh()
  for(const fog of [null,{},[],[s.fog[0].slice(1)],['1'.repeat(s.fog[0].length)],['a'.repeat(s.fog[0].length)],undefined]){
    assert.equal(M.valid({...s,fog}),false)
  }
  for(const fog of ['other',{mode:'areas',areas:[]},{mode:'all',sight:7},{mode:'all',clear:[{x:-1,y:4}]},
    {mode:'areas',areas:[{x:5,y:10,z:2,radius:1}]},{mode:'areas',areas:[{x:50,y:10}]},
    {mode:'all',script:'run()'}])assert.throws(()=>fresh(fog))
})

test('every campaign opens on all three difficulties, with matching fog in deployment and play',()=>{
  const books=[M.startClassic,M.startTide,...['grove','forge','sky','dusk'].map(id=>(...args)=>M.startBook(id,...args))]
  for(const difficulty of [0,1,2]){
    let mist=0
    for(const start of books)for(let i=0;i<12;i++){
      const s=start(i,difficulty,2026),map=M.mapOf(s)
      assert.ok(M.valid(save(s)),map.title.en)
      if(!s.fog)continue
      mist++
      assert.ok(s.units.some(u=>u.side&&!M.explored(s,u)),map.title.en)
      const preview=M.fogPreview(map)
      for(const p of [...map.landmarks,...map.portals.flatMap(g=>[g.a,g.b]),...map.docks??[],...map.sanctums??[]]){
        assert.ok(M.explored(s,p)&&M.explored(preview,p),map.title.en)
      }
    }
    assert.equal(mist,13)
  }
})
