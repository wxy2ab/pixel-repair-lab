import test from 'node:test'
import assert from 'node:assert/strict'
import {choose,summarize} from '../scripts/mistvale-evolution-inlet-rally-series.mjs'

const map={i:10,config:{victory:'leaders',get seed(){throw Error('seed')}},get terrain(){throw Error('terrain')}}
const loss={win:false,hash:'a',timeout:false},win={win:true,hash:'b',timeout:false,rounds:20,losses:6}
const better={...win,hash:'c',losses:5}
const prior=i=>({i,rule:'leaders',rows:[
  {results:{base:loss,spread:loss,press:loss,wing:win,point:loss},first:{wing:{}}},
  {results:{base:win,spread:better,press:win,wing:win,point:loss},first:{spread:{},point:{}}}
],recipe:{player:'base',retry:['wing','spread']}})
test('no single fortunate map promotes a formation or permits a repeated comparison',()=>{
  assert.equal(choose([],map).player,'base')
  assert.equal(choose([prior(1),prior(2)],map).player,'base')
  const history=[prior(1),prior(2),prior(3)]
  const q=choose(history,map)
  assert.equal(q.player,'wing')
  assert.deepEqual(q.retry.slice().sort(),['spread','wing'])
  assert.equal(new Set(q.order).size,4)
  assert.equal(choose(history,{i:20,config:{victory:'eliminate'}}).player,'base')
  assert.throws(()=>choose([prior(10)],map))
})
test('only distinct strict improvement counts, actual replanning and single choices stay separate',()=>{
  const s=summarize([prior(1)])
  assert.deepEqual([s.seats,s.actualReplays],[2,3])
  assert.deepEqual(s.search.adaptive,{rescued:1,improved:1,solved:2})
  assert.deepEqual(s.search.fixed,{rescued:0,improved:1,solved:1})
  assert.equal(s.policy.adaptive.wins,1)
  assert.equal(s.policy.point.lost,1)
  assert.equal(s.policy.wing.wins,2)
})
