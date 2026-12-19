import assert from 'node:assert/strict'
import test from 'node:test'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {compress} from '../scripts/mistvale-evolution-jobs.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {indices,setup,control,disjoint,load} from '../scripts/mistvale-evolution-guardrail-games.mjs'

test('72 independent development boards and one shared self-play per board',()=>{
  assert.throws(()=>setup(26,true))
  assert.throws(()=>setup(29,true))
  const maps=[]
  for(const index of indices){
    const env=setup(index,true)
    assert.equal(env.config.control,env.config.opponent)
    assert.equal(env.config.opponent,digest(env.weights.policy))
    assert.equal(env.jobs.length,108)
    assert.equal(new Set(env.jobs.map(t=>t.file)).size,36)
    for(const n of [2,3,4])assert.equal(env.maps.filter(t=>t.task.players===n).length,12)
    for(const task of env.maps){
      const {row}=env.input.load(task.task)
      assert.equal(row.split,'dev')
      assert.equal(row.rival,'shared')
      maps.push({terrain:row.terrain,seed:row.config.seed})
    }
  }
  disjoint(maps,new Set())
  assert.throws(()=>disjoint(maps,new Set([maps[0].terrain])))
  assert.throws(()=>disjoint([...maps,maps[1]],new Set()))
  assert.throws(()=>disjoint([{...maps[0],seed:0xc0000000}],new Set()))
})

test('the nominal first seat also uses the enabled shared classifier',()=>{
  const plans=[{x:{}},{x:{},name:'other'}]
  const make=choice=>control({select:()=>choice,fallback:(v,decide)=>decide('edit-build',plans,0)})
  const a=make(1),b=make(0)
  assert.equal(a({}),1)
  assert.equal(b({}),0)
  assert.equal(a({}),1)
})

test('one trace yields seat-specific outcomes, and command tampering fails',t=>{
  const folder=mkdtempSync(join(tmpdir(),'guardrail-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  const file=join(folder,'game.json.gz')
  const jobs=[0,1].map(j=>({j,file,key:'key',task:{i:980,players:2,seat:j}}))
  const input={load:task=>({row:{i:task.i,seat:task.seat,split:'dev',rival:'shared',terrain:'t',config:{races:[1,2]}}})}
  const env={jobs,input}
  const trace=[[0,1,{kind:'end'}],[1,1,{kind:'end'}]]
  const data={terrain:'t',combat:10,events:[],trace,hash:traceHash(trace),
    result:{commands:[1,1],winner:1,losses:[2,3],rounds:1,reason:'eliminate'}}
  const link=digest(['key',input.load(jobs[0].task),data])
  compress(file,{data,link})
  const [a,b]=jobs.map(job=>load(env,job).row)
  assert.equal(a.link,b.link)
  assert.equal(a.shared.hash,b.shared.hash)
  assert.deepEqual([a.shared.win,b.shared.win],[false,true])
  assert.deepEqual([a.shared.losses,b.shared.losses],[2,3])
  data.trace.reverse()
  compress(file,{data,link})
  assert.throws(()=>load(env,jobs[1]),assert.AssertionError)
  compress(file,{data,link:digest(['key',input.load(jobs[0].task),data])})
  assert.throws(()=>load(env,jobs[1]),assert.AssertionError)
})
