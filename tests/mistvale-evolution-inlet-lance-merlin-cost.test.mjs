// Synthetic menus and commands only. No training archive or worker needed.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {continuation,extractCosts} from '../scripts/mistvale-evolution-inlet-lance-merlin-cost.mjs'
import {extras,fields} from '../scripts/mistvale-evolution-inlet-lance-merlin-cost-view.mjs'

const move={kind:'move',id:5},fire={kind:'attack',id:5,target:9}
const turn=(...actions)=>actions.map(a=>[2,7,a])
test('same actor only, a second move cuts off a stationary attack but not fire',()=>{
  const trace=turn(move,{...fire,id:1},{...move,id:1},{kind:'use',id:5},move,fire)
  assert.deepEqual(continuation(trace,0),{repeat:1,stationary:0,fire:1})
  assert.deepEqual(continuation(trace,4),{repeat:0,stationary:1,fire:1})
  assert.deepEqual(continuation(turn(move,fire,{kind:'use',id:5,item:'hourglass'},move),0),
    {repeat:1,stationary:1,fire:1})
})
test('excludes non-player targets, skills, later rounds and other physical seats',()=>{
  const start=turn(move,{...fire,target:0},{...fire,target:-3},{...fire,kind:'skill'})
  for(const [k,r] of [[2,8],[3,7]]){
    assert.deepEqual(continuation([...start,[k,r,move],[k,r,fire]],0),
      {repeat:0,stationary:0,fire:0})
  }
  assert.throws(()=>continuation(turn(fire),0))
  assert.throws(()=>extractCosts({}, {terrain:'A',players:2,config:{sides:2}},
    {data:{terrain:'B'}},[]))
})

function menu(){
  const u={id:5,x:0,y:0,side:0,hp:30,mp:5}
  const p={x:2,y:0,cost:3,path:[{x:1,y:0},{x:2,y:0}]}
  const v={side:0,fog:true,bag:{},units:[u],villages:{},
    get rng(){throw Error('private random state')}}
  const map={tiles:['...'],loot:[]}
  const M={stats:()=>({mp:6}),villageKey:q=>q.x+','+q.y,
    mapOf:()=>map,explored:(s,q)=>q.x!==1,distance:()=>2}
  const features=()=>Object.fromEntries(extras(M,v,u,p).map((t,i)=>[fields[i],t]))
  return {M,v,u,p,map,features}
}
test('actual movement cost distinguishes paths to the same hex without reading hidden tiles',()=>{
  const {v,p,map,features}=menu()
  Object.defineProperty(map.tiles,0,{get(){return {get 1(){throw Error('hidden tile')},2:'.'}}})
  const x=features()
  assert.deepEqual([x.knownPath,x.mp,x.steps,x.cost,x.terrainCost,x.remaining,x.spent],
    [0,.833,.333,.5,.25,.333,0])
  p.cost=4
  assert.equal(features().lastPoint,1)
  p.cost=5
  assert.equal(features().remaining,0)
  p.cost=6
  assert.throws(features,/legal visible/)
  p.cost=3;p.x=1
  assert.throws(features,/legal visible/)
  assert.equal(v.units[0].mp,5)
})
test('hostile village and fort stop movement, owned village does not',()=>{
  const {M,map,v,features}=menu()
  map.tiles[0]='..v'
  let x=features()
  assert.deepEqual([x.capture,x.remaining,x.spent],[1,0,1])
  v.villages['2,0']=0
  x=features()
  assert.deepEqual([x.capture,x.remaining,x.spent],[0,.333,0])
  M.defensePreview=()=>({damage:30,failed:true})
  v.bag.elixir=1
  x=features()
  assert.deepEqual([x.fort,x.fortDamage,x.fatal,x.remaining,x.refill],[1,1,1,0,0])
})
test('separates held or collected supplies, affordable recipes and after-action items',()=>{
  const {M,v,features}=menu()
  v.bag={hourglass:1,skyhorn:1,potion:1}
  let x=features()
  assert.deepEqual([x.hourglass,x.skyhorn,x.healing,x.refill],[1,1,1,0])
  M.economy={quote:(s,a)=>s===v&&a.op==='craft'&&a.type==='elixir'?{}:null}
  x=features()
  assert.deepEqual([x.refill,x.elixir,x.craftElixir,x.craftTailwind,x.reserveMoves],[1,0,1,0,.667])
  delete M.economy
  M.lootAt=()=>({item:'tailwind'})
  x=features()
  assert.deepEqual([x.pickup,x.tailwind,x.craftTailwind,x.refill],[1,1,0,1])
  assert.equal(v.bag.tailwind,undefined)
})
test('standalone encoder has identical names and numbers without a filesystem import',async()=>{
  const src=readFileSync(new URL('../scripts/mistvale-evolution-inlet-lance-merlin-cost-view.mjs',import.meta.url))
  const offline=await import('data:text/javascript;base64,'+src.toString('base64'))
  const {M,v,u,p}=menu()
  const x=extras(M,v,u,p)
  assert.equal(x.length,24)
  assert.equal(new Set(fields).size,x.length)
  assert.ok(x.every(Number.isFinite))
  assert.deepEqual(offline.fields,fields)
  assert.deepEqual(offline.extras(M,v,u,p),x)
})
