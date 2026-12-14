import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

for(const name of ['campaign','units','creatures','abilities','heroes','studies','hero-ai','items','scenarios',
  'expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','transport','domains','world']){
  await import('../games/mistvale/'+name+'.js')
}
const M=globalThis.MV
const sample=name=>JSON.parse(readFileSync(new URL('../games/mistvale/examples/'+name+'.json',import.meta.url)))
const reload=s=>JSON.parse(JSON.stringify(s))
function play(s,action){
  const events=M.act(s,action)
  assert.ok(events,JSON.stringify(action))
  assert.ok(M.valid(reload(s)),'Reload after '+JSON.stringify(action))
  return events
}
const march=(s,id,x,y)=>play(s,{kind:'move',id,x,y,z:0})
const end=s=>play(s,{kind:'end'})

test('a lord entering the miner’s hut opens sight lines only in this battle, once',()=>{
  const s=M.newGame(2,17)
  const view=state=>M.sight(state,{x:6,y:5,z:0},{x:6,y:7,z:0})
  const before=M.mapOf(s)
  march(s,3,4,5)
  assert.deepEqual(s.shifts.fired,[])
  march(s,3,4,6)
  const undo=reload(s)
  assert.equal(view(s),false)
  assert.ok(march(s,1,4,5).some(e=>e.kind==='terrain'&&e.index===0))
  assert.equal(M.mapOf(s).tiles[6][6],'h')
  assert.equal(view(reload(s)),true)
  for(const state of [undo,M.newGame(2,17)]){
    assert.equal(M.mapOf(state),before)
    assert.equal(view(state),false)
  }
  end(s);end(s)
  march(s,1,4,4)
  assert.ok(march(s,1,4,5).every(e=>e.kind!=='terrain'))
  assert.deepEqual(s.shifts.fired,[0])
})

test('timed collapse removes two real recruitment positions before the fifth player turn',()=>{
  const s=M.newGame(2,25)
  const slots=()=>M.recruitCells({...s,side:1}).length
  const previous=slots()
  while(s.round<4||!s.side)end(s)
  assert.deepEqual(s.shifts.fired,[])
  assert.equal(slots(),previous)
  assert.equal(end(s).filter(e=>e.kind==='terrain').length,1)
  assert.equal(slots(),previous-2)
  assert.equal(s.round,5)
  assert.deepEqual(s.shifts.fired,[1])
  for(const fired of [[],[1,1],[9],['1']])assert.equal(M.valid({...s,shifts:{fired,waiting:[]}}),false)
  assert.equal(M.valid({...s,shifts:{fired:[1],waiting:['17,7']}}),false)
  assert.equal(M.valid({...s,shifts:undefined}),true) // old classic saves
})

test('an occupied hex is flooded once its occupant leaves, including after reload',()=>{
  const config={...sample('frontier'),world:{events:[{name:'Flood',round:2,changes:[{x:20,y:12,tile:'w'}]}]}}
  const state=M.createExpedition(config)
  end(state);end(state)
  const s=reload(state)
  assert.deepEqual(s.shifts.waiting,['20,12'])
  assert.equal(M.mapOf(s).tiles[12][20],'r')
  assert.ok(march(s,3,20,11).some(e=>e.kind==='terrain'))
  assert.equal(M.mapOf(s).tiles[12][20],'w')
  assert.deepEqual(s.shifts.waiting,[])
  assert.equal(M.mapOf(state).tiles[12][20],'r')
})

test('Bellpeak imports per-class combat modifiers and a bridge operated by the lord',()=>{
  const s=M.createExpedition(sample('frontier'))
  assert.equal(M.mapOf(s).tiles[10].slice(9,11),'ww')
  play(s,{kind:'transport',op:'air',id:3,dock:1})
  assert.equal(M.travelBuff(s,s.units[2]).accuracy,12)
  march(s,1,21,10)
  assert.equal(M.mapOf(reload(s)).tiles[10].slice(9,11),'bb')
  assert.equal(M.valid({...s,shifts:undefined}),false)
  assert.equal(M.valid({...s,domains:undefined}),false)
})

test('sites, buffs, flight and SP survive reload and reset between chapters',()=>{
  const s=M.createExpedition({seed:74,mode:'war',sides:2,size:0,frontier:'all',length:2})
  march(s,5,14,2)
  play(s,{kind:'transport',id:5,op:'air',dock:1})
  march(s,5,13,0)
  march(s,1,13,1)
  play(s,{kind:'skill',id:1,skill:'rally',target:5})
  const resume=reload(s)
  assert.equal(resume.domains[0].side,0)
  assert.deepEqual(resume.shifts.fired,[0])
  assert.equal(M.skillPoints(resume.units[0]),6)
  assert.equal(M.travelMode(resume,resume.units[4]),'air')
  assert.ok(resume.units[4].effects.length)
  const next=M.nextChapter({...resume,phase:'won'},[5])
  assert.ok(M.valid(next))
  assert.ok(next.units.every(u=>!u.transport&&!u.effects&&M.skillPoints(u)===M.skillCap(u)))
  assert.ok(next.domains.every(d=>d===null))
  assert.deepEqual(next.shifts,{fired:[],waiting:[]})
})

test('custom sites cannot overlap homes, invent prices or inject markup',()=>{
  const start=world=>M.createExpedition({...sample('frontier'),world})
  const e=sample('frontier').world.events[0]
  for(const event of [{...e,round:2},{...e,by:'enemy'},{...e,name:'<b>bell</b>'},
    {...e,changes:[{x:50,y:0,tile:'h'}]},{...e,changes:[{x:1,y:0,tile:'v'}]},
    {...e,enter:{x:21,y:13}},{...e,changes:[e.changes[0],e.changes[0]]}])
    assert.throws(()=>start({events:[event]}))
  for(const cost of [{gold:-2},{wrong:1},{}])assert.throws(()=>start({docks:[{x:12,y:18,kind:'ship',cost}]}))
  assert.throws(()=>start({docks:[{x:12,y:18,kind:'air',buffs:{bow:{power:6}}}]}))
})

test('the AI Writer can opt a puzzle chapter into events and gold-only transport',()=>{
  const raw=sample('story-map')
  raw.chapters[0].frontier='all'
  const s=M.createExpedition(M.storyConfig(raw))
  assert.ok(M.valid(reload(s)))
  assert.equal(s.domains,undefined)
  assert.equal(M.mapOf(s).docks.length,2)
  assert.equal(M.mapOf(s).terrainEvents.length,1)
  assert.equal(M.mapOf(s).terrainEvents[0].by,'lord')
  raw.chapters[0].world={docks:[{...M.mapOf(s).docks[0],cost:{wood:2}}]}
  assert.throws(()=>M.createExpedition(M.storyConfig(raw)))
})

test('classic caches avoid new sites while pre-site guardian records keep their coordinates',()=>{
  for(const [chapter,seed,p] of [[2,160,{x:4,y:5}],[8,100,{x:28,y:2}]]){
    const state=M.newGame(chapter,seed)
    const old={...state,shifts:undefined,domains:undefined}
    const hits=drop=>!M.distance(p,drop)
    assert.ok(M.openingCaches(old).caches.some(hits))
    assert.ok(!state.eco.caches.some(hits))
    assert.deepEqual(M.openingCaches(state).caches,state.eco.caches)
    assert.ok(M.valid(reload(state)))
  }
})
