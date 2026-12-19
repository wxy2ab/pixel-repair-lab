import assert from 'node:assert/strict'
import test from 'node:test'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {setup,match,inspect} from '../scripts/mistvale-evolution-challenger-games.mjs'

test('dev26 preserves every physical seat and the two frozen policy identities',()=>{
  const env=setup(true),{input,jobs,key,weights,config}=env
  assert.equal(jobs.length,108)
  assert.equal(key,digest(config))
  assert.equal(config.weights,digest(weights))
  assert.equal(config.opponent,digest(weights.policy))
  assert.equal(config.index,26)
  assert.equal(config.split,'dev')
  assert.equal(config.stream,0)
  assert.equal(new Set(jobs.map(t=>t.key)).size,108)
  const groups=Map.groupBy(jobs,t=>t.task.i)
  assert.equal(groups.size,36)
  for(const [i,group] of groups){
    assert.ok(i>=26*36&&i<27*36)
    const n=group[0].task.players
    assert.deepEqual(group.map(t=>t.task.seat),Array.from({length:n},(_,seat)=>seat))
  }
  const proof=input.load(jobs[0].task)
  assert.equal(proof.row.rival,'shared')
  assert.ok(proof.row.config.seed>=0x80000000&&proof.row.config.seed<0xc0000000)
  assert.throws(()=>input.load({...jobs[0].task,i:25*36}))
  assert.throws(()=>match(null,proof,{},null),assert.AssertionError)
  proof.row.rival='v1312'
  assert.throws(()=>match(null,proof,weights.policy,null),assert.AssertionError)
  assert.equal(input.load(jobs[0].task).row.rival,'shared')
})

test('an archived intervention must point at the exact order on this seat',()=>{
  const proof={row:{config:{races:[1,2]},split:'dev',rival:'shared',terrain:'x',seat:1}}
  const action={kind:'move',id:4,x:1,y:2},trace=[[0,1,{kind:'end'}],[1,1,action]]
  const data={combat:455,terrain:'x',trace,hash:traceHash(trace),events:[{round:1,offset:1,action}],
    result:{rounds:1,commands:[1,1],winner:1,reason:'eliminate',losses:[1,0]}}
  assert.equal(inspect(proof,data).win,true)
  assert.equal(inspect(proof,{...data,events:[]}).actions,2)
  for(const change of [{combat:-1},{terrain:'y'},{hash:'0'.repeat(64)},{events:[...data.events,...data.events]},
    {events:[{round:1,offset:0,action}]},{events:[{round:1,offset:1,action:{...action,x:3}}]},
    {result:{...data.result,commands:[2,0]}}])
    assert.throws(()=>inspect(proof,{...data,...change}),assert.AssertionError)
})
