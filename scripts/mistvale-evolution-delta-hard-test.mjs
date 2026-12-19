import assert from 'node:assert/strict'
import test from 'node:test'
import {loss,ledger,gate,rank,plans} from './mistvale-evolution-delta-hard-policy.mjs'
import {cost,opening} from './mistvale-evolution-delta-hard-reply.mjs'
import {extend} from './mistvale-evolution-delta-hard-index.mjs'

test('No kill or attrition is inferred from disappearance or a new observer contact',()=>{
  const prev=ledger({foes:[{u:{id:2,side:1,hp:30}},{u:{id:3,side:2,hp:31}}]})
  assert.equal(loss(prev,{id:2,side:1,hp:21}),9)
  assert.equal(loss(prev,{id:9,side:1,hp:1}),0)
  assert.equal(loss(prev,{id:2,side:2,hp:2}),0)
  assert.equal(loss(prev,{id:3,side:2,hp:38}),0)
})
test('Damage on a visible commander changes target priority at the next observation',()=>{
  const lord={x:0},a={type:'leader',side:1,id:10,x:9,hp:45},b={...a,side:2,id:11,x:12}
  const P={distance:(a,b)=>Math.abs(a.x-b.x),stats:t=>({hp:45,mp:4,reach:2}),
    v7Context:()=>({ranked:[a,b].map(lord=>({lord,side:lord.side,goal:lord}))})}
  const view={s:{},lord,friends:[],foes:[a,b].map(u=>({u,r:P.stats(u)}))}
  const old=ledger(view)
  assert.equal(rank(P,view,old)[0].side,1)
  b.hp=8
  const best=rank(P,view,old)[0]
  assert.equal(best.side,2)
  assert.equal(best.suffered,37)
  view.foes.pop()
  assert.deepEqual(rank(P,view,old).map(t=>t.side),[1])
})
test('The shield waits when approached from two sides unless there is an immediate finishing window',()=>{
  const p=plans.citadel,t={ready:4,cross:0,seen:true,injured:0,suffered:0}
  assert.equal(gate(p,2,t,0),'prepare')
  assert.equal(gate(p,6,t,1),'window')
  assert.equal(gate(p,6,t,2),'block')
  assert.equal(gate(p,6,{...t,injured:18},2),'wounded')
  assert.equal(gate(p,9,null,1),'no-contact')
})
const shop={economy:{recipes:{elixir:{cost:{gem:2}},skyhorn:{cost:{gem:3,gold:7}}},
  has:s=>s.built,prices:()=>({buy:6,sell:2})},ecoStock:()=>({gem:3})}
test('Joint purchase charges for a shared ingredient exactly once',()=>{
  assert.equal(cost(shop,{bag:{},built:true},{elixir:1,skyhorn:1}),3*2+2*6+7)
  assert.equal(cost(shop,{bag:{elixir:1},built:true},{elixir:1,skyhorn:1}),3*2+7)
  assert.equal(cost(shop,{bag:{elixir:1},built:false},{elixir:1}),0)
  assert.equal(cost(shop,{bag:{},built:false},{elixir:1}),Infinity)
})
test('A ranged fighter can exploit an affordable refill but an unaffordable plan is rejected',()=>{
  const P={...shop,distance:(a,b)=>Math.abs(a.x-b.x),stats:()=>({mp:4,reach:2}),v11Orders:{funds:s=>s.cap}}
  const b={s:{bag:{},built:true,cap:30},friends:[{x:0,mp:4}],foes:[{u:{side:1,type:'leader',hp:12,x:10}}]}
  const targets=[{side:1,score:1,seen:true,suffered:12,injured:8,cross:0}]
  assert.equal(opening(P,b,targets).refills,1)
  b.s.cap=10
  assert.equal(opening(P,b,targets),undefined)
  b.s.cap=40
  targets[0].seen=false
  assert.equal(opening(P,b,targets),undefined)
})
test('A duplicate path has a separate receipt without gaining a second victory',()=>{
  const row={wins:[],attempts:1,distinct:1},old=[{score:{win:false,hash:'a'}}]
  const trial=(name,hash,rounds,losses)=>({name,link:name,score:{win:true,hash,rounds,losses}})
  const r=extend(row,old,[trial('one','b',8,2),trial('two','b',8,2),trial('three','c',10,1)])
  assert.deepEqual([r.attempts,r.distinct,r.wins.length,r.wins[0].sources.length],[4,3,2,2])
  assert.deepEqual([r.fastest,r.safest,r.front],['b','c',['b','c']])
  assert.throws(()=>extend(row,old,[trial('one','b',8,2),trial('two','b',9,2)]))
})
