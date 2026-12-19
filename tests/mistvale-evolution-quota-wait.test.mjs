import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {digest,read,save} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {assignments} from '../scripts/mistvale-evolution-quota-source.mjs'
import {candidate,decision,evidence,options,waitOnce} from '../scripts/mistvale-evolution-quota-wait.mjs'

const binding={pid:12,birth:13000}
const state=()=>({owner:{status:'live',owner:12,job:{...binding}},uncertain:0,
  status:{name:'river',stage:26,history:Array(25).fill({planner:{active:9}}),phase:'search',
    reason:'running',total:128,diagnosis:{search:'focused'},champion:0}})
const ready={action:'ready',source:'abc',pairs:32}
const summary={parent:candidate,stage:26,paired:32,source:ready.source,published:false}
const waiting={action:'wait',reason:'previous-stage'}
const forbidden=()=>assert.fail('must not run')
function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'mistvale-quota-'))
  t.after(()=>rmSync(dir,{force:true,recursive:true}))
  return join(dir,'wait-26')
}
test('read-only default, explicit producer and creation time, no alternate stages or thread counts',()=>{
  assert.equal(options([]),null)
  assert.equal(options(['--status']),null)
  const args=['--arm','--producer','12','--birth','13000']
  assert.deepEqual(options(args),binding)
  for(const test of [['--arm'],args.slice(0,3),args.slice(1),[...args,'--status'],
    [...args,'--stage','25'],[...args,'--threads','2'],[...args,'--candidate','x']])
    assert.throws(()=>options(test))
})
test('a matching PID never bypasses owner, creation time or stage checks',()=>{
  assert.equal(decision(binding,state()).action,'check')
  const prior=state()
  prior.status.stage--
  prior.status.history.pop()
  assert.deepEqual(decision(binding,prior),waiting)
  for(const edit of [
    r=>r.owner.status='duplicate',r=>r.owner.owner++,r=>r.owner.job.birth++,r=>r.owner.job.pid++,
    r=>r.paused=true,r=>r.status.phase='paused',r=>r.status.reason='error',r=>r.status.name='other',
    r=>r.status.phase='arena',r=>r.status.history.pop(),r=>{r.status.stage++;r.status.history.push({})}]){
    const current=state()
    edit(current)
    assert.equal(decision(binding,current).action,'exit')
  }
  assert.equal(decision(binding,{...state(),uncertain:1}).action,'wait')
})
test('the readiness proof checks a real task key for the opening pool without outcome labels',t=>{
  const path=fixture(t)
  mkdirSync(join(path,'search'),{recursive:true})
  const env={source:'frozen',config:{seed:1313,maps:128,budget:4}},fit={env}
  const {status}=state(),plan={diagnosis:status.diagnosis},peer={stage:26,profile:'focused'}
  save(join(path,'plan.json'),plan)
  save(join(path,'planner.json'),peer)
  const pool={champion:{stage:0},previous:{stage:25},planner:{stage:9}}
  const opening={pool,request:{peer:digest(peer),plan:digest(plan)}}
  const proof=()=>evidence(fit,opening,status,path)
  assert.equal(proof(),null)
  const job=assignments(env.config,26)[7]
  const file=join(path,'search',job.i+'.json.gz')
  const id=digest({source:env.source,pool:{...pool,challenger:peer}})
  const key=digest([id,'search',job,undefined,env.config.budget])
  const row={...job,probe:job.probe?{}:undefined}
  const record={key,row,hash:digest(row)}
  const put=data=>writeFileSync(file,gzipSync(JSON.stringify(data)))
  put(record)
  assert.deepEqual(proof(),{i:job.i,key})
  put({...record,key:'wrong'})
  assert.throws(proof)
  put({...record,row:{...row,seat:-1}})
  assert.throws(proof)
  put(record)
  pool.previous.stage=24
  assert.throws(proof)
  pool.previous.stage=25
  status.champion++
  assert.throws(proof)
})
test('wait then recheck and invoke one fixed, single-threaded trial only once',async t=>{
  const path=fixture(t),sequence=[waiting,ready,ready]
  const starts=[]
  const inspect=x=>{assert.deepEqual(x,binding);return sequence.shift()}
  const run=async opts=>{
    assert.ok(existsSync(join(path,'start.json')))
    starts.push(opts)
    await assert.rejects(waitOnce(path,binding,forbidden,forbidden),{code:'EEXIST'})
    return {dir:'test',summary}
  }
  const result=await waitOnce(path,binding,inspect,run,{pause:async()=>{}})
  assert.equal(result.state,'complete')
  assert.deepEqual(starts,[{candidate,mode:'run',threads:1}])
  assert.equal(sequence.length,0)
  assert.equal(existsSync(join(path,'wait.pid')),false)
  assert.equal((await waitOnce(path,binding,forbidden,forbidden)).reason,'already-started')
  assert.equal(read(join(path,'status.json')).state,'complete')
  const events=readFileSync(join(path,'events.jsonl'),'utf8').trim().split('\n').map(line=>JSON.parse(line))
  assert.deepEqual(events.map(x=>x.state),['armed','waiting','running','complete'])
})
test('timeout, cancel, changed opening and existing independent trials stop without starting',async t=>{
  let now=0
  const a=fixture(t)
  assert.equal((await waitOnce(a,binding,()=>waiting,forbidden,
    {clock:()=>now,pause:async()=>{now+=24*3600000}})).reason,'timeout')
  const b=fixture(t)
  assert.equal((await waitOnce(b,binding,()=>waiting,forbidden,
    {pause:async()=>writeFileSync(join(b,'cancel'),'')})).reason,'cancelled')
  const c=fixture(t),signal=[ready,{...ready,source:'changed'}]
  assert.equal((await waitOnce(c,binding,()=>signal.shift(),forbidden)).reason,'opening-changed')
  const d=fixture(t)
  mkdirSync(join(d,'..','search-26','old'),{recursive:true})
  assert.equal((await waitOnce(d,binding,forbidden,forbidden)).reason,'already-started')
  for(const path of [a,b,c,d])assert.equal(existsSync(join(path,'start.json')),false)
})
test('failed and inconsistent trials preserve receipts and can never be restarted automatically',async t=>{
  for(const run of [async()=>{throw Error('failed')},async()=>({summary:{...summary,published:true}}),
    async()=>({summary:{...summary,source:'other'}}),async()=>({summary:{...summary,paired:31}})]){
    const path=fixture(t)
    await assert.rejects(waitOnce(path,binding,()=>ready,run))
    assert.equal(existsSync(join(path,'wait.pid')),false)
    assert.equal(read(join(path,'status.json')).state,'failed')
    assert.equal((await waitOnce(path,binding,forbidden,forbidden)).reason,'already-started')
  }
})
