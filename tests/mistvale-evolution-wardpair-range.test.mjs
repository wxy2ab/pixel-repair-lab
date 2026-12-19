import test from 'node:test'
import assert from 'node:assert/strict'
import {estimate} from '../scripts/mistvale-evolution-wardpair-line.mjs'
import {indexAfter,summarize} from '../scripts/mistvale-evolution-wardpair-contact.mjs'
import {report} from '../scripts/mistvale-evolution-wardpair-range.mjs'
import {retry} from '../scripts/mistvale-evolution-wardpair-fit.mjs'
import {check} from '../scripts/mistvale-evolution-wardpair-cycle.mjs'
import {combine} from '../scripts/mistvale-evolution-wardpair-index.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'

test('cycle checks the exact frozen head, chosen action and ordering',()=>{
  const tasks=[{i:14,seat:1}]
  const forecast={model:digest({}),forecasts:[{id:'14/1',x:[1],
    prediction:{play:'pair',order:['pair','release','short']}}]}
  check(forecast,{},tasks)
  assert.throws(()=>check(forecast,{other:true},tasks))
  forecast.forecasts[0].prediction.order.reverse()
  assert.throws(()=>check(forecast,{},tasks))
})

test('only append new maps if the entire old seat rotation and wins are preserved',()=>{
  const old=[0,1].map(seat=>({i:1,seat,terrain:'a',players:2,attempts:4,wins:['a']}))
  const extended=old.concat(old.map(t=>({...t,i:2,terrain:'b'})))
  const updated=old.map(t=>({...t,attempts:5,wins:['a','b']}))
  assert.deepEqual(combine(old,extended,updated).map(t=>t.attempts),[5,5,4,4])
  assert.throws(()=>combine(old,extended.slice(0,-1),updated))
  assert.throws(()=>combine(old,extended,updated.map(t=>({...t,wins:['b']}))))
  assert.throws(()=>combine(old,extended.toReversed(),updated))
})

test('response horizon counts later seats and wraps earlier ones exactly once',()=>{
  assert.equal(indexAfter(8,3,8,2),0)
  assert.equal(indexAfter(9,0,8,2),0)
  assert.equal(indexAfter(12,1,8,2),3)
  assert.equal(indexAfter(12,2,8,2),4)
})

test('a public movement estimate can change with friendly intention, even in fog',()=>{
  const unit=(x,side=0)=>({x,y:1,mp:5,reach:2,side})
  const frame={w:25,h:3,tiles:Array(3).fill('....?????????????????....'),
    homes:[unit(0),unit(24,1)],units:[unit(1),unit(3)]}
  const lane={side:1,gate:{x:5,y:1}},copy=structuredClone(frame)
  const local=estimate(frame,lane,true),far=estimate(frame,lane,false)
  assert.ok(local.x<far.x)
  assert.deepEqual(frame,copy)
  frame.units=[]
  assert.deepEqual(estimate(frame,lane,true),lane.gate)
  assert.deepEqual(estimate(frame,lane,false),lane.gate)
})

test('a shield on an approach does not count as a screen in combat',()=>{
  const t={players:2,point:{pair:{front:1,back:2},lanes:[{}]},cases:{
    pair:{win:false,positions:[{cover:1}],attacks:[]}}}
  const a=summarize([t],'pair')
  assert.equal(a.adjacentLine,1)
  assert.equal(a.guarded,0)
  assert.equal(a.participated,0)
  t.cases.pair.attacks.push({incoming:true,target:2,physical:true,guard:true,paired:true})
  const b=summarize([t],'pair')
  assert.equal(b.backShots,1)
  assert.equal(b.guarded,1)
  assert.equal(b.targetedAtFirst,1)
})

test('distance is conditional on an actual first incoming strike',()=>{
  const row=d=>({events:{pair:d==null?null:{distances:{advance:d,hold:d,fixed:d}}}})
  const q=report([row(2),row(8),row(null)],'pair')
  assert.equal(q.n,3)
  assert.equal(q.arrived,2)
  assert.equal(q.hold.median,5)
  assert.equal(q.hold.within,1)
  assert.equal(report([row(null)],'pair').fixed.mean,null)
})

test('reuse no-window continuations and stop search after the first win',()=>{
  const r={base:{actions:100,hash:'base',win:false,timeout:true},
    pair:{actions:50,hash:'pair',win:false,timeout:false},
    short:{actions:55,hash:'short',win:true,timeout:false},
    release:{actions:70,hash:'release',win:true,timeout:false}}
  const intent={order:['short','release','pair']}
  assert.equal(retry(r,null).learned.actions,100)
  assert.equal(retry(r,intent).learned.actions,155)
  assert.deepEqual(retry(r,intent).learned.used,['base','short'])
  r.base={...r.base,win:true,timeout:false}
  assert.deepEqual(retry(r,intent).learned.used,['base'])
})
