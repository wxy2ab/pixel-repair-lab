import test from 'node:test'
import assert from 'node:assert/strict'
import {edge,redirect} from '../scripts/mistvale-evolution-estuary-hard-trail.mjs'
import {rank} from '../scripts/mistvale-evolution-estuary-hard-wings.mjs'
import {rush,choose} from '../scripts/mistvale-evolution-estuary-hard-charge.mjs'
import {menu as withdraw} from '../scripts/mistvale-evolution-estuary-hard-withdraw.mjs'
import {menu as sweep} from '../scripts/mistvale-evolution-estuary-hard-sweep.mjs'

test('vacated forts lead scouts to the boundary but never become an attack target',()=>{
  const map={w:33,h:25,spawns:[{x:2,y:12,side:1,type:'leader'},{x:29,y:2,side:2,type:'leader'}],
    get tiles(){throw Error('Read unsurveyed tiles')}}
  const chief={id:8,x:26,y:8,side:2}
  const c={map,ranked:[{side:1,goal:null},{side:2,lord:chief,goal:chief}]}
  const q=redirect(c,new Set(),{bias:6,delay:true})
  assert.deepEqual(q.ranked[0].goal,{x:0,y:18,z:0})
  assert.equal(q.ranked[0].lord,undefined)
  assert.equal(q.ranked[1],c.ranked[1])
  assert.deepEqual(redirect(c,new Set([1,2]),{bias:6}).ranked,[c.ranked[1]])
  assert.equal(c.ranked[0].goal,null)
  assert.deepEqual(edge(map,map.spawns[1],0),{x:32,y:0,z:0})
  assert.deepEqual(edge(map,map.spawns[0],-30),{x:0,y:0,z:0})
})

test('budgeting for an attack order does not spend or alter the actual command pool',()=>{
  const M={moves(){},routes(){},explored(){},v11Orders:{}}
  const live={round:7,commands:[{points:2,used:false}]}
  let seen
  const base=v=>({next(w){seen=[v.commands[0].used,w.commands[0].used];return {kind:'end'}}})
  const turn=rush(M,{},base,{at:8,save:1,kind:'charge'})(live)
  assert.deepEqual(turn.next(live),{kind:'end'})
  assert.deepEqual(seen,[true,true])
  assert.deepEqual(live.commands,[{points:2,used:false}])
})

test('fallen enemies and spent units are excluded from the attack queue',()=>{
  const P={distance:(a,b)=>Math.abs(a.x-b.x)}
  const stats={mp:6,reach:2,attacks:[{reach:2,damage:8,strikes:3}]}
  const c={chief:{id:1,x:1},ranked:[{side:1,goal:{x:3},units:[]},{side:2,goal:{x:7},units:[]}],
    line:[{id:2,x:2,acted:true,hp:18},{id:3,x:1,hp:20,mp:4}]}
  c.range=new Map(c.line.map(u=>[u,stats]))
  const retired=new Set([1])
  assert.deepEqual(choose(P,c,{},retired).map(t=>[t.id,t.side]),[[3,2]])
  assert.deepEqual(rank(P,c,1,retired,{size:4}).group.map(t=>t.u.id),[3])
  assert.deepEqual(choose(P,c,{},new Set([1,2])),[])
})

test('retreat pivots follow incoming fire, not a fixed round',()=>{
  const prior=early=>[{proposal:{q:{arm:'pair'}},result:{hash:'x',losses:1},report:{alive:10,kills:1,own:[],early}}]
  const early=withdraw(prior(7)),late=withdraw(prior(10))
  assert.equal(early[0].move.start,6)
  assert.equal(late[0].move.start,9)
  assert.equal(new Set(early.map(t=>JSON.stringify(t))).size,8)
  assert.deepEqual(new Set(early.slice(0,4).map(t=>t.move.lane)),new Set(['lateral','conceal','column']))
})

test('scouting resumes from the longest surviving first kill and searches both flanks',()=>{
  const prior=[10,39].map(alive=>({arm:'estuary-reinvest-test',q:{alive},report:{kills:1,alive,own:[{removed:true,round:7}]}}))
  const plans=sweep(prior)
  assert.ok(plans.every(t=>t.focus.alive===39))
  assert.deepEqual(new Set(plans.map(t=>t.sign)),new Set([-1,1]))
  assert.deepEqual(new Set(plans.map(t=>t.at)),new Set([8,9]))
})
