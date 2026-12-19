import test from 'node:test'
import assert from 'node:assert/strict'
import {trace,encode,refit,roster} from '../scripts/mistvale-evolution-inlet-rival-choice.mjs'
const view={choices:[{x:Array(45).fill(.5)}]}
const shared=roster.filter(k=>k!=='column')
const root={public:view,offset:10,round:4,moves:[{plans:shared},{plans:['column']}],
  pairs:[{a:1,b:0,why:'win'}]}
const next={public:view,offset:20,round:5,moves:[{plans:['base']},{plans:shared.slice(1)}]}
test('A cold start uses the first group. Later training can choose a different course and drop all unrelated branches',()=>{
  assert.equal(trace(refit([]),[root,next]).plan,'base')
  const model=refit([[root]])
  const choice=trace(model,[root,next])
  assert.equal(choice.plan,'column');assert.equal(choice.route.length,1)
  assert.deepEqual(refit([[root,root]]),model)
})
test('A pending decision uses only current proposal names and public features',()=>{
  const model=refit([[root]])
  const t={...root,get pairs(){throw Error('future label')},get ref(){throw Error('trajectory id')}}
  assert.equal(trace(model,[t]).plan,'column')
  assert.throws(()=>trace(model,[next]))
  assert.throws(()=>encode(view,['unknown']))
  assert.throws(()=>encode({choices:[]},['base']))
})
