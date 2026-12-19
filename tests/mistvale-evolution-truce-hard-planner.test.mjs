import test from 'node:test'
import assert from 'node:assert/strict'
import {lanes,roles,progress} from '../scripts/mistvale-evolution-truce-hard-policy.mjs'
import {corner} from '../scripts/mistvale-evolution-truce-hard-flank.mjs'
import {target} from '../scripts/mistvale-evolution-truce-hard-wing.mjs'
import {aggregate} from '../scripts/mistvale-evolution-truce-hard-exchange.mjs'
import {plan} from '../scripts/mistvale-evolution-truce-hard-games.mjs'
const M={distance:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)}
const chief={x:0,y:0}
const near={x:0,y:12,side:2,type:'leader'},far={x:20,y:0,side:1,type:'leader'}
const unit=(id,x,y,acted=false)=>({id,x,y,hp:20,mp:5,acted})
const c={chief,map:{spawns:[near,far],w:21,h:13},
  line:[unit(1,10,1),unit(2,1,10),unit(3,1,1),unit(4,15,1,true)],
  ranked:[{side:1,goal:far},{side:2,goal:near,lord:near}]}
test('a reserve is recalled only from the opposite axis, excluding spent and home units',()=>{
  const spec=plan([22,5,3,25])
  assert.deepEqual([spec.begin,spec.raid,spec.span],[4,7,3])
  assert.deepEqual(lanes(M,c),{near,far})
  assert.ok(progress(M,c.line[0],chief,far)>progress(M,c.line[0],chief,near))
  assert.deepEqual(roles(M,c,spec,new Set()).map(t=>t.id),[1])
  assert.deepEqual(roles(M,c,{...spec,all:true},new Set([1])).map(t=>t.id),[2])
  assert.deepEqual(roles(M,{...c,map:{spawns:[near]}},spec,new Set()),[])
})
test('target lock uses a known goal and permits reselection once no goal exists',()=>{
  assert.equal(target(M,c,'visible').side,2)
  assert.equal(target(M,c,'far').side,1)
  assert.equal(target(M,c,'visible',1).side,1)
  assert.equal(target(M,{...c,ranked:[{side:1},c.ranked[1]]},'far',1).side,2)
  assert.deepEqual(corner(M,c,{x:20,y:12},1,.25),{x:20,y:0,z:0})
  assert.deepEqual(corner(M,c,{x:20,y:12},-1,.25),{x:0,y:12,z:0})
})
test('directed attacks do not count the counter as a second attack',()=>{
  const t=r=>({r,attacks:{'2>0':1},damage:{'2>0':15,'0>2':11},dead:{'0>2':1}})
  assert.deepEqual(aggregate([t(20),t(21),t(30),t(31)],21,30),
    {attacks:{'2>0':2},damage:{'2>0':30,'0>2':22},dead:{'0>2':2}})
})
