import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {M,empty,schedule} from '../scripts/mistvale-v13-auto-search.mjs'
import {policyModules} from '../scripts/mistvale-v13-auto-export.mjs'
import {identity,runtime,runtimeFiles,validatePlayer} from '../scripts/mistvale-evolution-runtime.mjs'
import {nextExperiment,compareExperiment} from '../scripts/mistvale-evolution-adapt.mjs'
import {battle} from '../scripts/mistvale-evolution-arena.mjs'
import {extendedBatch} from '../scripts/mistvale-evolution-workers.mjs'
import {effective} from '../scripts/train-mistvale-evolution.mjs'

const scout={...empty(),scout:{radius:8}}
const full={...scout,heads:{strategy:{margin:.1,trees:[['achoice_guard',.5,0,1]]}},
  program:{split:'sides',cut:2,left:{wind:1,horn:0,armor:1,force:4,commit:80},right:null},
  strategyLimit:1,strategyTurns:1,field:{school:{reserve:12}},screen:{min:2,early:true},
  academy:{gems:4,metal:3,force:8},position:{margin:0}}

test('Node and portable controllers share a registry and install only once per engine',()=>{
  const names=['policy','initiative','limit','horizon','field','screen','academy','position','scout']
  assert.equal(validatePlayer(full),full)
  assert.deepEqual(policyModules(full),names)
  assert.deepEqual(policyModules(empty()),[])
  assert.deepEqual(policyModules(scout),['scout'])
  const optional=names.slice(3)
  for(const name of optional)assert.ok(runtimeFiles.includes('mistvale-evolution-'+name+'.mjs'))
  for(let i=0;i<2;i++){
    const installed=[]
    const engine=new Proxy({...M},{set(obj,key,value){
      if(key==='v1313Turn')installed.push(value)
      return Reflect.set(obj,key,value)
    }})
    assert.equal(runtime(engine),engine)
    const carry=engine.v1313Carry
    runtime(engine)
    assert.equal(new Set(installed).size,optional.length)
    assert.equal(installed.length,optional.length)
    assert.equal(engine.v1313Carry,carry)
  }
})

test('Reject unknown controls, invalid numeric values and inconsistent duration settings',()=>{
  for(const invalid of [
    {future:true},{schema:2},{stage:1.5},{heads:{strategy:{margin:0,trees:[['risk',Infinity,0,1]]}}},
    {strategyTurns:1},{strategyLimit:33},{screen:{min:2,early:1}},{academy:{gems:3,metal:1}},
    {position:{margin:NaN}},{field:{school:{reserve:-1}}},{field:{command:{ward:5}}},
    {scout:null},{scout:{radius:5}},{scout:{radius:13}},{scout:{radius:7.5}}
  ])assert.throws(()=>validatePlayer({...empty(),...invalid}),/Invalid|Unsupported/)
  assert.throws(()=>validatePlayer({...full,strategyLimit:2}),/duration/)
  for(const radius of [6,12])validatePlayer({...empty(),scout:{radius}})
})

test('Only stage and note metadata can change without changing validated player identity',()=>{
  const saved=structuredClone(full)
  const annotated={...full,stage:19,note:'documentation'}
  assert.deepEqual(identity(annotated),identity(full))
  assert.equal(effective(annotated),effective(full))
  for(const key of ['field','position','screen','scout','academy','strategyTurns','program']){
    const other={...full}
    delete other[key]
    assert.notEqual(effective(other),effective(full),key)
  }
  assert.notEqual(effective(scout),effective({...scout,scout:{radius:9}}))
  assert.throws(()=>identity({...scout,unknown:1}),/Unsupported/)
  assert.deepEqual(full,saved)
})

test('A stalled learner proposes a distinct replacement and selects it only on sufficiently strong pairs',()=>{
  const stalled={variants:2}
  assert.equal(nextExperiment([],empty(),{variants:1},42),null)
  const proposal=nextExperiment([],empty(),stalled,42)
  assert.deepEqual(proposal,{family:'scout',patch:{scout:{radius:8}}})
  assert.notEqual(nextExperiment([],scout,stalled,42).family,proposal.family)
  const root={win:false,score:-.85,turns:10,attacks:10,timeout:false,hash:'base'}
  const rows=Array.from({length:12},(_,i)=>({i,seat:0,rival:'v1312',terrain:'map'+i,
    config:{seed:i+1},root}))
  const played=rows.map(({root,...job},i)=>({...job,outcome:i<2?{...root,win:true,score:.8,hash:'new'}:root}))
  const result=compareExperiment(proposal,rows,played)
  assert.equal(result.changed,2)
  assert.equal(result.selected,true)
  assert.equal(result.gate.promote,false)
  const next=nextExperiment([{experiment:result}],empty(),stalled,42)
  assert.notDeepEqual(next.patch,proposal.patch)
  validatePlayer({...empty(),...next.patch})
  assert.equal(compareExperiment(proposal,rows.slice(0,11),played.slice(0,11)).selected,false)
  const slow=played.map(r=>({...r,outcome:{...r.outcome,attacks:9}}))
  assert.equal(compareExperiment(proposal,rows,slow).selected,false)
  assert.throws(()=>compareExperiment(proposal,rows,played.toReversed()))
  const external={seed:0x80000000}
  assert.throws(()=>compareExperiment(proposal,[{...rows[0],config:external}],
    [{...played[0],config:external}]),/Training only/)
})

test('A four-turn fog duel reproduces scout orders in the worker and rejects a substituted experiment',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'mistvale-runtime-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const job=schedule({seed:17005,maps:1},1,'search')[0]
  Object.assign(job.config,{seed:135,fog:'all',races:[0,1],race:0,size:3,limit:4})
  job.rival='v1312'
  const play=candidate=>battle({...job,stream:0},{candidate,baseline:job.rival})
  const direct=play(scout)
  assert.notDeepEqual(direct.orders,play(empty()).orders,'Scout must actually change an order')
  const task={type:'play',weights:scout,job,file:join(dir,'game.json.gz')}
  const args={tasks:[task],threads:1,source:'test-v3',pool:{champion:empty(),previous:empty()}}
  const [worker]=await extendedBatch(args)
  assert.deepEqual(worker.trace,direct.orders)
  assert.deepEqual(worker.result,direct.result)
  assert.equal(worker.terrain,direct.terrain)
  assert.equal(worker.outcome.turns,direct.stats[job.seat].turns)
  assert.equal(worker.outcome.attacks,direct.stats[job.seat].attacks)
  for(const patch of [{source:'other'},{pool:{...args.pool,previous:scout}},
    {tasks:[{...task,weights:empty()}]}])
    await assert.rejects(extendedBatch({...args,...patch}),/Different experiment/)
  assert.deepEqual(await extendedBatch({...args,verify:true}),[worker])
})
