import test from 'node:test'
import assert from 'node:assert/strict'
import {decide,learn,score} from '../scripts/mistvale-evolution-tempo-respond.mjs'
const old={x:0,y:0,a:1,support:1,cover:0}
const proposal={role:'decoy',mode:'reserve',split:true,prior:old,old,choice:{
  intercept:{...old,x:1,a:0},reserve:{...old,y:1,cover:3}}}
function row(i,k){
  return {id:i+'/'+k,players:2,offer:{proposal},base:{win:false},intercept:{win:true},reserve:{win:false}}
}
test('incomplete seat rotation has no influence on its own remaining seats',()=>{
  const a=[row(1,0),row(1,1)]
  assert.deepEqual(learn([...a,row(2,1)]),learn(a))
  assert.deepEqual(learn([a[0]]),learn([]))
  assert.throws(()=>learn([a[0],a[0]]))
})
test('learn a positive public alternative, abstain on ties, never change identical landing',()=>{
  assert.equal(decide(learn([]),proposal),'base')
  const m=learn([row(1,0),row(1,1),row(2,0),row(2,1)])
  assert.equal(decide(m,proposal),'intercept')
  assert.equal(decide(m,{...proposal,choice:{...proposal.choice,intercept:old}}),'base')
  assert.equal(decide(m,undefined),'base')
  assert.equal(score([{base:true,win:false,pick:'intercept'}]).lost,1)
})
