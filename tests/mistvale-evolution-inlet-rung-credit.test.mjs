import test from 'node:test'
import assert from 'node:assert/strict'
import {targets,measured} from '../scripts/mistvale-evolution-inlet-rung-credit.mjs'
import {fit} from '../scripts/mistvale-evolution-inlet-rung-stop-learn.mjs'
import {size} from '../scripts/mistvale-evolution-inlet-rung-stop-policy.mjs'
import {validate} from '../scripts/mistvale-evolution-inlet-rung-preflight.mjs'

const vector=Array(size).fill(0)
vector[0]=1
const t=(win,rounds=30,losses=40)=>({y:{win,rounds,losses}})
const route=(...path)=>path.map((result,level)=>({result,level,v:vector}))
const eq=assert.deepEqual
test('on a genuine three-step conversion the earlier actions get geometric credit',()=>{
  const path=route(t(false),t(false),t(true))
  const labels=targets(t(false),path,3)
  eq(labels.map(l=>l.now),[0,0,1])
  eq(labels.map(l=>+l.target.toFixed(2)),[.64,.8,1])
  eq(targets(t(false),path,3,0).map(l=>l.target),[0,0,1])
  eq(targets(t(false),path,3,1).map(l=>l.target),[1,1,1])
})
test('an early win subsequently lost is not counted as the best suffix',()=>{
  const path=route(t(true),t(false))
  const labels=targets(t(false),path,2)
  eq(labels.map(l=>+l.target.toFixed(2)),[.2,-1])
  assert.throws(()=>targets(t(true),path,3,-.1))
  assert.throws(()=>targets(t(true),path,5))
})
test('the model makes the same decision for identical public features with opposite labels',()=>{
  const start=t(false),stop=fit([])
  const row={i:111,seat:1,index:0,start,changes:route(t(false),t(true))}
  const a=measured(row,stop,3),b=measured({...row,changes:route(t(true),t(false))},stop,3)
  eq(a.decisions,b.decisions)
  eq(a.final,b.final)
  assert.notDeepEqual(a.labels,b.labels)
})
test('recovery rejects evaluation jobs and incomplete or arbitrary paths',()=>{
  const key='a'.repeat(64)
  validate('rung-loop',key,1)
  for(const lane of ['rung-loop/..','ladder-release','ladder-arena','../stop','selfplay-loop'])
    assert.throws(()=>validate(lane,key,1))
  assert.throws(()=>validate('rung-stop','../'+key,2))
  assert.throws(()=>validate('ladder-loop',key,0))
})
