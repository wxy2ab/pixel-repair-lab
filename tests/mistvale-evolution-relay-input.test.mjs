import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {home} from '../scripts/mistvale-evolution-campaign-trials.mjs'
import {relayInput} from '../scripts/mistvale-evolution-relay-input.mjs'

const options={skip:existsSync(join(home,'frontier/stage-8/round-2.json'))?false:'Missing historical search archive'}
const snapshots=[
  ['45',17,'52d6f3f80f3bf9b180c8ad90adaf287c86610507e8c3396a8ff20279c3e5c1ca'],
  ['6',43,'51e5f80c1746f1025f6fa338300c1c2b9754c88c934c17a9cd378b82c2c0192a'],
  ['7',40,'64fba7cfab927318acfe874e2e2bd283b33e11dca291b130c38b8212da0b7da3'],
  ['8',37,'ae323e3ea7bc3431b8f2450db2bcf753c3846105079d33314e89ae0c58d7a9e8']
]

test('Only frozen training cohorts may be loaded',()=>{
  for(const name of [6,undefined,'4','5','07','../6','final','arena','constructor','__proto__']){
    assert.throws(()=>relayInput(name),/Unknown relay group/)
  }
})

test('The entire relay preserves original seats, commands and opponents with no simulation',options,t=>{
  t.mock.method(M,'v1313Turn',()=>assert.fail('Unexpected match'))
  const seeds=new Set(),terrain=new Set(),extra=[]
  for(const [name,count,expected] of snapshots){
    const panel=relayInput(name),worker=relayInput(name,{worker:true})
    assert.equal(panel.tasks.length,count)
    assert.deepEqual(worker.tasks,panel.tasks)
    assert.equal(worker.hash,panel.hash)
    const roots=panel.tasks.map(task=>{
      const {row,pool,hash,overBudget}=worker.load(task)
      assert.equal(row.i,task.i)
      assert.equal(digest(row),task.origin)
      assert.equal(row.split??'search','search')
      assert.equal(row.root.win,false)
      assert.equal(hash,row.root.hash)
      assert.equal(traceHash(row.trace),hash)
      assert.equal(row.rootCost.actions,row.trace.length)
      assert.equal(pool.previous.stage,task.stage-1)
      assert.ok(row.config.seed>0&&row.config.seed<0x80000000)
      seeds.add(row.config.seed)
      terrain.add(row.terrain)
      assert.equal(!!task.overBudget,!!overBudget)
      if(overBudget)extra.push([task.stage,task.i])
      return {i:task.i,stage:task.stage,rival:row.rival,seat:row.seat,hash,pool:digest(pool)}
    })
    assert.equal(digest(roots),expected)
    const first=panel.tasks[0],proof=panel.load(first)
    assert.deepEqual(proof,worker.load(first))
    proof.row.trace.length=0
    proof.pool.previous.stage=0
    assert.deepEqual(panel.load(first),worker.load(first))
    for(const patch of [{stage:1},{i:-1},{i:String(first.i)},{origin:panel.tasks[1].origin},{stream:1}]){
      assert.throws(()=>panel.load({...first,...patch}),/Outside relay panel/)
    }
  }
  assert.equal(seeds.size,137)
  assert.equal(terrain.size,137)
  assert.deepEqual(extra,[[6,14]])
})

test('The over-budget continuation is recorded separately from its original control',options,()=>{
  const panel=relayInput('6',{worker:true}),task=panel.tasks.find(t=>t.i===14)
  const {row,hash,overBudget}=panel.load({...task,stream:0})
  assert.equal(row.seat,1)
  assert.equal(row.rival,'champion')
  assert.equal(hash,traceHash(row.trace))
  assert.notEqual(hash,overBudget.hash)
  assert.equal(overBudget.hash,'61cd6b97073d9a91f94e5c20b21a41575ad3ea80c941d69d999bacb71f8e5751')
  assert.equal(overBudget.cap,432)
  assert.deepEqual(overBudget.arms.map(a=>a.arm),['plain','guided'])
  for(const arm of overBudget.arms){
    assert.equal(arm.attempts,4)
    assert.equal(arm.spent,513)
    assert.equal(arm.hash,overBudget.hash)
  }
  assert.notEqual(overBudget.arms[0].link,overBudget.arms[1].link)
})
