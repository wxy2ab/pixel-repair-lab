import test from 'node:test'
import assert from 'node:assert/strict'
import {pairPlans,timetable} from '../scripts/mistvale-evolution-concert-hard-policy.mjs'
import {local} from '../scripts/mistvale-evolution-concert-hard-games.mjs'
import {stock} from '../scripts/mistvale-evolution-concert-hard-wind.mjs'
const M={distance:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)}
test('one march cannot group incompatible actors or conflicting landing positions',()=>{
  const sites=[[1,1,4],[1,2,5],[2,1,6],[3,4,2]].map(([id,x,score])=>({move:{id,x,y:2},score}))
  const plans=pairPlans(M,sites)
  assert.equal(plans.length,6)
  assert.deepEqual(plans[0].moves.map(t=>t.id),[1,2])
  assert.deepEqual(plans[1].moves.map(t=>t.id),[2,1])
  assert.equal(plans[2].moves.length,1)
})
test('a valid order needs a real recipient and an adjacent rendezvous',()=>{
  const mock={...M,recipients:(v,i)=>i===1?[1]:[],v4Visible:v=>v}
  const u={id:1,x:0,y:0},v={id:2,x:1,y:0}
  assert.equal(timetable(mock,{},[v,u]),undefined)
  assert.equal(timetable(mock,{},[u,{...v,x:2}]),undefined)
  assert.deepEqual(timetable(mock,{},[u,v]),{kind:'order',order:'march',id:1})
})
test('reserve craft slot only when the right building branch is ready',()=>{
  const M={v11Orders:{build:()=>1,craft:()=>2}}
  const f={side:0,type:'sanctum',level:1,branch:0}
  const s={eco:{sites:[f]},bag:{}}
  assert.equal(stock(M,s),1)
  f.level=3;f.branch=1
  assert.equal(stock(M,s),2)
  s.bag.tailwind=1
  assert.equal(stock(M,s),undefined)
  f.branch=2;s.bag.tailwind=0
  assert.equal(stock(M,s),undefined)
})
test('the engine search at the saved decision reached lethal shots with both and single march recipients',()=>{
  const {plan,rows,data}=local()
  assert.equal(plan.cut,1233)
  assert.equal(data.trace[plan.cut][1],24)
  assert.equal(rows[0].moves.length,2)
  assert.equal(rows[0].leaves.length,21)
  assert.ok(rows[0].leaves.every(t=>t.hp===0))
  assert.ok(rows.some(t=>t.moves.length===1&&t.leaves.some(u=>u.hp>0)))
  assert.ok(rows.some(t=>t.moves.length===1&&t.leaves.some(u=>u.hp===0)))
})
