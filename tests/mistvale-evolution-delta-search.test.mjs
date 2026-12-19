import test from 'node:test'
import assert from 'node:assert/strict'
import {combine} from '../scripts/mistvale-evolution-delta-archive.mjs'
import {distinct} from '../scripts/mistvale-evolution-delta-repeat.mjs'
import {plan,schedule} from '../scripts/mistvale-evolution-delta-portfolio.mjs'
import {stats} from '../scripts/mistvale-evolution-delta-final.mjs'
import {arms} from '../scripts/mistvale-evolution-delta-games.mjs'
const score=(hash,win,rounds=10,losses=3)=>({hash,win,rounds,losses,timeout:false})
test('an alternative from a different seat or family cannot fix a duplicate',()=>{
  const t={i:3,seat:1,family:'raid',hashes:['a','b']}
  const replies=[{j:{...t,seat:0},result:{hash:'c'}},{j:{...t,family:'guard'},result:{hash:'c'}}]
  assert.equal(distinct(t,replies),2)
  assert.equal(distinct(t,[...replies,{j:t,result:{hash:'b'}}]),2)
  assert.equal(distinct(t,[...replies,{j:t,result:{hash:'c'}}]),3)
})
test('retain multiple sources and both Pareto optima, never reward a duplicate',()=>{
  const a=[score('lost',false),score('fast',true,4,3),score('safe',true,5,2),score('slow',true,9,7),score('fast',true,4,3)]
  const r=combine({seat:1},a.map((score,j)=>({stage:'sample',name:'n'+j,link:'e'+j,score})))
  assert.deepEqual([r.attempts,r.distinct,r.wins.length,r.fastest,r.safest],[5,4,3,'fast','safe'])
  assert.deepEqual(r.front,['fast','safe'])
  assert.equal(r.wins[0].sources.length,2)
})
test('each execution family scores its union of recovered seats',()=>{
  const results=Object.fromEntries(['base',...arms].map(k=>[k,score(k,k==='pair'||k==='funded')]))
  const contact=Object.fromEntries(arms.map(k=>[k,{first:null}]))
  const a=stats([{results,contact}])
  assert.deepEqual([a.first,a.all,a.raid.rescued,a.guard.rescued],[0,1,1,0])
})
const x={cash:80,doses:1,pairs:2,contact:7,fog:0}
const example=(index,arms)=>({players:3,index,one:x,byArm:Object.fromEntries(['base','a','b','c']
  .map(arm=>[arm,{arm,...score(arm,arms.includes(arm))}]))})
test('a budget looks for complementary coverage, never using unpaid or same-batch labels',()=>{
  const history=[example(1,'ab'),example(1,'ab'),example(1,'c')]
  const r=example(2,'')
  const state={index:2,players:3,done:[r.byArm.base],one:x},domain=['a','b','c']
  const choice=plan(history,state,2,domain)
  assert.ok(choice.path.includes('c'))
  assert.throws(()=>plan([...history,r],state,2,domain))
  const viewed=[]
  r.byArm=new Proxy(r.byArm,{get(o,k){viewed.push(k);return o[k]}})
  const path=schedule(history,r,2,domain)
  assert.deepEqual(viewed,['base',...path.map(t=>t.arm)])
})
