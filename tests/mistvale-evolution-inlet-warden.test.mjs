import test from 'node:test'
import assert from 'node:assert/strict'
import {roles,countSeals,exe} from '../scripts/mistvale-evolution-inlet-warden-queue.mjs'
import {decision,fault,identity,MINUTE} from '../scripts/mistvale-evolution-inlet-warden-policy.mjs'
import {classify} from '../scripts/mistvale-evolution-inlet-warden-watch.mjs'

const [producer,follower]=roles,at=100*MINUTE
const err="Error: EBUSY: resource busy or locked, open\n    at run (file:///scripts/mistvale-evolution-inlet-variety.mjs:72:2) {\n  code: 'EBUSY'\n}"
const proof={sameFile:true,since:at-1000,modified:at-10,err}
const exit={at,code:1,cause:'EBUSY',chain:'fixed'}
const processOf=r=>({pid:r.pid,born:r.born,cmd:r.command,exe})
const keyed=make=>Object.fromEntries(roles.map(r=>[r.name,make(r)]))
const queue={closed:3,chain:'fixed',complete:false,ready:true,required:0,lock:null}
const baseline={now:at+3*MINUTE,space:true,stopped:false,queue,identity:'absent',exit,prior:[]}

test('allow list fixes each training-only command and positional limit',()=>{
  assert.deepEqual(roles.map(r=>r.args.slice(2)),[
    ['scripts/mistvale-evolution-inlet-variety.mjs','1080','--follow'],
    ['scripts/mistvale-evolution-inlet-pivot-stream.mjs','60','--follow'],
    ['scripts/mistvale-evolution-inlet-pivot-forks.mjs','3888','--run'],
    ['scripts/mistvale-evolution-inlet-pivot-pairs.mjs','24','--run']])
  for(const r of roles)assert.deepEqual(r.args.slice(0,2),['--import','./scripts/mistvale-evolution-input-cache.mjs'])
})

test('PID reuse, executable, duplicate launch, extra arguments and ambiguous lock all veto',()=>{
  const p=processOf(producer),check=(nodes,lock=''+p.pid,ids=[],trusted=true)=>
    identity(producer,p,{lock},{nodes,ids,trusted})
  assert.equal(check([p]),'active')
  assert.equal(check([],null),'absent')
  assert.equal(check([],null,[p.pid]),'conflict')
  assert.equal(check([]),'conflict')
  assert.equal(check([p],null),'starting')
  assert.equal(check([p,p]),'conflict')
  assert.equal(check([p],'999'),'conflict')
  assert.equal(check([],null,[],false),'conflict')
  for(const delta of [{pid:5},{born:'5'},{exe:'other.exe'},{cmd:p.cmd+' --verify'}])
    assert.equal(check([{...p,...delta}]),'conflict')
})

test('no recovery on normal completion, manual stops, absent handles, ambiguous or old stderr',()=>{
  assert.equal(fault('variety',exit,proof),'EBUSY')
  for(const code of [0,137,-1073741510,130,null])assert.equal(fault('variety',{...exit,code},proof),null)
  for(const delta of [{err:''},{err:'AssertionError'},{err:err+'\nSIGTERM'},{sameFile:false},
    {modified:at-2000},{modified:at+31_000},{since:at},{err:err.replace('EBUSY','ENOSPC')}])
    assert.equal(fault('variety',exit,{...proof,...delta}),null)
  assert.equal(fault('variety',undefined,proof),null)
  assert.equal(fault('pivot-stream',{at,code:0},{...proof,err:''}),null)
})

test('no input, complete, paused, low disk, no evidence and live but quiet all veto',()=>{
  for(const [delta,status] of [
    [{stopped:true},'stopped'],[{identity:'active'},'active'],[{exit:null},'unproven'],
    [{space:false},'disk'],[{queue:{...queue,complete:true}},'complete'],
    [{queue:{...queue,chain:'other'}},'conflict'],[{queue:{...queue,ready:false}},'waiting'],
    [{queue:{...queue,lock:'1'}},'conflict'],[{queue:{...queue,required:24}},'no-producer']
  ])assert.equal(decision({...baseline,...delta}),status)
})

test('backoff grows and persisted receipts bound attempts across restarts',()=>{
  const ask=(minutes,prior)=>decision({...baseline,now:at+minutes*MINUTE,prior})
  assert.equal(ask(1,[]),'backoff')
  assert.equal(ask(2,[]),'eligible')
  assert.equal(ask(9,[exit]),'backoff')
  assert.equal(ask(10,[exit]),'eligible')
  const other={...exit,chain:'other'}
  assert.equal(ask(29,[exit,other]),'backoff')
  assert.equal(ask(30,[exit,other]),'eligible')
  assert.equal(ask(90,[exit,other,other]),'limit')
  assert.equal(ask(2000,[exit,exit]),'limit')
})

test('sealed prefixes reject a missing middle page, duplicate, or overflow',()=>{
  const a=['map-1.json','map-2.json','trainer.pid','plan.json']
  assert.equal(countSeals(a,'map',2),2)
  for(const v of [['map-2.json'],['map-1.json','map-1.json'],[...a,'map-3.json']])
    assert.throws(()=>countSeals(v,'map',2))
})

test('isolated producer crash, clean follower exit, delayed recovery, new input and manual hold',()=>{
  const states=keyed(r=>({...queue,lock:String(r.pid)}))
  const people=keyed(processOf)
  const snap={trusted:true,nodes:roles.map(processOf),ids:[],exits:[]}
  const options={now:at,space:true,stopped:false,prior:keyed(()=>[]),
    stderr:p=>p.pid===producer.pid?proof:{...proof,err:''}}
  const simulation=()=>classify(states,snap,people,options)
  const stream=states[follower.name]
  Object.assign(stream,{required:72,ready:false})
  assert.equal(simulation()[follower.name].status,'waiting')
  snap.nodes.splice(0,2)
  states.variety.lock=null
  stream.lock=null
  snap.exits=[{...processOf(producer),at,code:1},{...processOf(follower),at:at+14000,code:0}]
  const gone=simulation()
  assert.equal(gone.variety.status,'backoff')
  assert.equal(gone[follower.name].exit.cause,'upstream-exit')
  options.now+=3*MINUTE
  assert.equal(simulation().variety.status,'eligible')
  assert.equal(simulation()[follower.name].status,'waiting')
  stream.ready=true
  assert.equal(simulation()[follower.name].status,'no-producer')
  people.variety={...processOf(producer),pid:8,born:'123'}
  snap.nodes.push({...people.variety})
  states.variety.lock='8'
  assert.equal(simulation()[follower.name].status,'no-recovery')
  people.variety.recovered=true
  assert.equal(simulation()[follower.name].status,'eligible')
  options.stopped=true
  assert.equal(simulation()[follower.name].status,'stopped')
})
