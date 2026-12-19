import assert from 'node:assert/strict'
import test from 'node:test'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {pair,aggregate} from '../scripts/mistvale-evolution-challenger-pairs.mjs'

const proof={row:{i:936,seat:1,terrain:'a',config:{races:[1,2]},rival:'shared',split:'dev'}}
function scenario(){
  const original={kind:'recruit',type:'bow',x:3,y:4},action={...original,type:'shield'}
  const before={kind:'end'}
  const control={terrain:'a',combat:9,trace:[[0,1,before],[1,1,original]],events:[],
    result:{winner:0,rounds:1,commands:[1,1],losses:[0,1],reason:'eliminate'}}
  control.hash=traceHash(control.trace)
  const candidate=structuredClone(control)
  candidate.trace[1][2]=action
  candidate.events.push({round:1,opening:true,stage:'vanguard',offset:1,action,original})
  candidate.result.winner=1
  candidate.hash=traceHash(candidate.trace)
  return {control,candidate}
}
test('a fresh run with no replacement must have identical orders, events and outcome',()=>{
  const {control,candidate}=scenario()
  assert.equal(pair(proof,control,structuredClone(control)).change,null)
  const tampered=structuredClone(control)
  tampered.result.winner=1
  assert.throws(()=>pair(proof,control,tampered))
  assert.throws(()=>pair(proof,control,{...candidate,events:[]}))
})
test('reject a changed prefix, combat seed or purchase location even if hashes agree',()=>{
  const {control,candidate}=scenario()
  assert.equal(pair(proof,control,candidate).change.offset,1)
  for(const edit of [t=>t.combat++,t=>t.trace[0][2].kind='attack',t=>t.trace[1][2].x++,
    t=>t.events[0].original.type='other']){
    const changed=structuredClone(candidate)
    edit(changed)
    changed.hash=traceHash(changed.trace)
    assert.throws(()=>pair(proof,control,changed),assert.AssertionError)
  }
})
test('the paired summary needs exactly the frozen cohort, including unchanged seats',()=>{
  const {control,candidate}=scenario(),rows=[]
  for(let j=0;j<36;j++)for(let seat=0;seat<2+j%3;seat++){
    const r=pair(proof,control,j===0&&seat===1?candidate:control)
    rows.push({...r,i:936+j,terrain:'map'+j,players:2+j%3,seat})
  }
  const totals=aggregate(rows,'test')
  assert.equal(totals.identical,107)
  assert.deepEqual(totals.gained,['936/1'])
  assert.equal(totals.result.all.pairs.vanguardVsEntry.net,1)
  assert.throws(()=>aggregate(rows.slice(0,-1),'test'))
  assert.throws(()=>aggregate([...rows.slice(1),rows[1]],'test'))
})
