import test from 'node:test'
import assert from 'node:assert/strict'
import {validate,reuse,summarize} from '../scripts/mistvale-evolution-pressure-hold-finish.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

const step={kind:'move',id:2,x:4,y:1}
const end={kind:'end'}
const incoming={kind:'attack',id:7,target:2,attack:0}
const combat=4932,terrain='t',events=[{offset:1,round:4,action:step}]
const prefix=[[0,4,end],[1,4,step],[1,4,end],[2,4,incoming],[2,4,end],[0,5,end]]
const data=trace=>({combat,terrain,events,trace,hash:traceHash(trace),result:{winner:1}})
const part={...data(prefix),until:[1,5],result:null}
const full=data([...prefix,[1,5,end]])

test('the full match must include every friendly and enemy order up to refresh',()=>{
  validate(part,full,1)
  for(const i of [0,1,2,3,4,5])assert.throws(()=>validate(part,data(full.trace.with(i,[1,4,incoming])),1))
  assert.throws(()=>validate({...part,until:[1,6]},full,1))
  assert.throws(()=>validate(part,{...full,combat:149},1))
  assert.throws(()=>validate(part,{...full,events:[]},1))
  assert.throws(()=>validate(part,{...full,hash:'invalid'},1))
})
test('early terminal cannot be extended or relabelled',()=>{
  const t=data(prefix)
  validate(t,t,1)
  assert.throws(()=>validate(t,full,1))
  assert.throws(()=>validate(t,{...t,result:{winner:0}},1))
})
test('reuse needs the same transcript and matching end-of-turn memory',()=>{
  const ok={steps:42,equal:true,memory:['a','a']}
  assert.equal(reuse(true,ok),true)
  assert.equal(reuse(false,null),false)
  assert.equal(reuse(true,{...ok,equal:false}),false)
  assert.throws(()=>reuse(true,null))
  assert.throws(()=>reuse(false,ok))
  assert.throws(()=>reuse(true,{...ok,memory:['a','b']}))
})
test('compare by seat, retaining both directions of actual win changes',()=>{
  const win={win:true},lost={win:false}
  const items=[
    {j:4,id:'shared',swung:1,reused:false,control:win,before:lost,after:win},
    {j:5,id:'shared',swung:-1,reused:false,control:lost,before:win,after:lost},
    {j:6,id:'shared',swung:0,reused:true,control:lost,before:lost,after:lost}]
  assert.deepEqual(summarize(items),{count:3,reused:1,rerun:2,control:1,before:1,after:1,
    won:[4],lost:[5],memoryExceptions:[]})
})
