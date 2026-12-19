import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {once} from 'node:events'
import {join} from 'node:path'
import test from 'node:test'
import {Worker,getEnvironmentData,setEnvironmentData} from 'node:worker_threads'
import {digest,stagePath} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {root} from '../scripts/mistvale-evolution-jobs.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {transferInput} from '../scripts/mistvale-evolution-reactive-transfer-input.mjs'

const dir=stagePath(join(root,'training/mistvale/evolution/river'),7)
const url=new URL('../scripts/mistvale-evolution-reactive-transfer-input.mjs',import.meta.url).href
const hash='bfe83f7e0e4eb376e9d20f584551a138a6716b1aec192050790098ed0affb194'

test('Stage seven is frozen in full schedule order without selecting by game results',async t=>{
  if(!existsSync(join(dir,'search/0.json.gz')))return t.skip('Missing stage-seven training archive')
  const key=url+'#'+hash,before=getEnvironmentData(key)
  t.after(()=>setEnvironmentData(key,before))
  const input=transferInput()
  assert.equal(input.hash,hash)
  assert.equal(input.tasks.length,128)
  assert.equal(digest(input.tasks),'772fc3c21cb0f98fb0ead85b0ab859acd38648ed7588f78d8fbf7eb3823487d0')
  assert.deepEqual(input.tasks.map(t=>[t.stage,t.i]),Array.from({length:128},(_,i)=>[7,i]))
  assert.equal(new Set(input.tasks.map(t=>t.origin)).size,128)
  for(const i of [0,7,64,127]){
    const task=input.tasks[i],{row,pool}=input.load(task)
    assert.equal(digest(row),task.origin)
    assert.equal(row.i,i)
    assert.equal(row.split??'search','search')
    assert.ok(row.config.seed>0&&row.config.seed<0x80000000)
    assert.equal(traceHash(row.trace),row.root.hash)
    assert.equal(row.trace.length,row.rootCost.actions)
    assert.equal(pool.previous.stage,6)
    assert.ok(pool.champion)
  }

  await t.test('Caller edits cannot change origins, trajectories or opponent weights',()=>{
    const task={...input.tasks[0]},other=input.tasks[1].origin
    const {row,pool}=input.load(task)
    row.trace.length=0
    pool.previous.stage=-1
    input.tasks[0].origin=other
    for(const patch of [{stage:6},{i:-1},{i:128},{i:'0'},{i:1},{origin:other},{origin:undefined}]){
      assert.throws(()=>input.load({...task,...patch}),/outside frozen transfer panel/)
    }
    const next=input.load(task)
    assert.equal(digest(next.row),task.origin)
    assert.equal(next.pool.previous.stage,6)
  })

  await t.test('An independent worker inherits the verified manifest and checks its assignment',async()=>{
    const source='import {parentPort} from "node:worker_threads";'+
      'import {transferInput} from '+JSON.stringify(url)+';'+
      'const input=transferInput({worker:true}),task=input.tasks[127];'+
      'parentPort.postMessage([input.hash,input.tasks.length,input.load(task).row.i]);'
    const worker=new Worker(new URL('data:text/javascript,'+encodeURIComponent(source)))
    const [[message],[code]]=await Promise.all([once(worker,'message'),once(worker,'exit')])
    assert.equal(code,0)
    assert.deepEqual(message,[hash,128,127])
  })

  await t.test('Workers cannot accept a reordered or incomplete manifest',()=>{
    const cached=getEnvironmentData(key)
    for(const invalid of [cached.toReversed(),cached.slice(1)]){
      setEnvironmentData(key,invalid)
      assert.throws(()=>transferInput({worker:true}),/Changed stage-seven training input/)
    }
  })
})
