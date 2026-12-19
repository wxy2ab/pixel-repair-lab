import assert from 'node:assert/strict'
import test from 'node:test'
import {splitAt,summary} from '../scripts/mistvale-evolution-inlet-ray-contrast.mjs'

test('First differing action belongs to the tested seat and includes the original prefix length',()=>{
  const a=[[1,1,{kind:'move'}],[0,2,{kind:'build',type:'market'}]]
  const b=structuredClone(a)
  assert.equal(splitAt(a,b,0),null)
  b[1][2].type='quarry'
  assert.deepEqual(splitAt(a,b,0),{common:1,round:2,left:a[1][2],right:b[1][2]})
  assert.throws(()=>splitAt(a,b,1))
  assert.throws(()=>splitAt(a,b.slice(1),0))
})
test('Separate same wins, unique wins, inactive executions and batch reversals',()=>{
  const outcome=win=>({win,timeout:false,losses:2,rounds:6})
  const row=(index,a,b,fork)=>({index,group:'eliminate/open/4',left:'raid',right:'needle',
    a:outcome(a),b:outcome(b),base:outcome(true),orders:{raid:1,needle:+fork},fork})
  const result=summary([row(1,true,false,true),row(1,true,true,false),row(2,false,true,true),
    row(3,true,false,true),row(3,false,true,true)])['eliminate/open/4']
  assert.deepEqual([result.a.wins,result.b.wins,result.changed,result.both,result.onlyA,result.onlyB],[3,3,4,1,2,2])
  assert.deepEqual([result.more,result.less,result.tied,result.a.lost,result.b.issued],[1,1,1,2,4])
})
