// Reconstruct conditional policies only from complete paired games. Use
// the frozen training rule before consulting either outcome on a new map.
// Replay actual orders and check every strategy vote, including late ones.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {play,open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {home,panel,fit,revision} from './mistvale-evolution-bastion-river.mjs'
import {allows,assess,distinctMaps} from './mistvale-evolution-bastion-river-gate.mjs'

const code=version([import.meta.url,'mistvale-evolution-rescue.mjs'])
export function disposition(full,gated){
  if(gated.net<=0||gated.extraTimeouts>0||gated.net<=full.net)return 'discard'
  if(gated.gain<2||gated.changed<4||gated.skippedChanges<4)return 'insufficient-evidence'
  return 'request-independent-replication'
}
export function compare(rows,rule){
  const full=assess(rows),gated=assess(rows,rule)
  const overOriginal=assess(rows.map(r=>({...r,control:r.trial,trial:allows(rule,r.frame)?r.trial:r.control})))
  assert.equal(overOriginal.net,gated.net-full.net)
  return {full,gated,overOriginal}
}
export function replay(sample,record,weights,original,recompute=false){
  const {config,trace,seat,terrain}=record
  assert.equal(config.seed,sample.seed)
  assert.equal(seat,sample.seat)
  assert.equal(terrain,sample.terrain)
  assert.equal(record.rival,'champion')
  const expected=record.root??record.outcome
  assert.equal(traceHash(trace),expected.hash)
  const M=runtime(),g=open(config),memory={},votes=[]
  let offset=0,own=0,edits=0
  try{
    assert.equal(digest(M.mapOf(g.view()).tiles),terrain)
    const replayPlayer={next:()=>structuredClone(trace[offset][2])}
    const actors=config.races.map((_,k)=>s=>{
      if(k!==seat)return replayPlayer
      const driver=M.v1313Turn(s,{weights,memory,decide(kind,options,pick){
        if(kind==='strategy'){
          for(const option of options)for(const [name,value] of Object.entries(sample.frame))
            assert.equal(option.x[name],value,'Map condition changed during game')
          const reference=edits?0:M.v13AutoPick(kind,options,original)
          assert.equal(reference,pick,'Policy changed an unexpected vote')
          votes.push({offset,round:s.round,base:options[0].name,pick:options[pick].name})
          if(pick)edits++
        }
        return pick
      }})
      return recompute?driver:replayPlayer
    })
    const final=play(g,actors,null,(v,k,a)=>{
      assert.deepEqual(JSON.parse(JSON.stringify([k,v.round,a])),trace[offset])
      if(k===seat)own++
      offset++
    })
    assert.equal(offset,trace.length)
    assert.ok(edits<=1)
    for(const k of ['winner','reason','rounds','losses','hp'])assert.deepEqual(final[k],expected[k])
    return {hash:expected.hash,own,offset,votes,edits,recompute}
  }finally{g.dispose()}
}
export async function check(train,holdout,verify=false,progress=()=>{}){
  assert.ok(Number.isSafeInteger(train)&&Number.isSafeInteger(holdout)&&train<holdout)
  const frozen=await fit(train,true)
  assert.ok(frozen.model,'No eligible frozen training model')
  const {rule}=frozen.summary.chosen
  const {p,weights,context,samples,receipt}=await panel(holdout)
  assert.deepEqual(context,frozen.summary.context,'Engine, champion or full proposal differs')
  distinctMaps([...frozen.samples,...samples])
  const plan={revision,code,fit:frozen.key,modelHash:digest(frozen.model),rule,context,receipt,
    audit:'all strategy votes and archived commands, plus native own moves on first changed board per side of cut and player count'}
  const key=digest(plan),folder=join(home,'check',key)
  const seen=new Set(),traces=[]
  for(const [i,r] of samples.entries()){
    const use=allows(rule,r.frame)
    const slot=p.plan.slots[i]
    const arm=slot.aliases.submitted??'submitted'
    const file=use?p.tasks.find(t=>t.job.i===r.i&&t.weights===p.plan.weights[arm])?.file:p.searchFile(r.i)
    assert.ok(file,'Missing verified trajectory')
    const {row,hash}=packed(file)
    assert.equal(digest(row),hash)
    assert.deepEqual(row.config,slot.job.config)
    assert.deepEqual(row.root??row.outcome,use?r.trial:r.control)
    const group=[r.frame.sides,use].join('-')
    const native=r.trial.hash!==r.control.hash&&!seen.has(group)
    if(native)seen.add(group)
    const proof=replay(r,row,frozen.model,use?weights.submitted:weights.base,native)
    traces.push({i:r.i,seed:r.seed,seat:r.seat,use,...proof})
    progress(i+1,samples.length)
  }
  const total=k=>traces.reduce((n,v)=>n+v[k],0)
  const all=compare(samples,rule)
  const groups=Object.fromEntries([...Map.groupBy(samples,t=>t.frame.sides)].map(([k,a])=>[k,compare(a,rule)]))
  const summary={...plan,key,all,groups,decision:disposition(all.full,all.gated),
    trainingOnly:true,promotion:false,evidence:{commands:total('offset'),own:total('own'),edits:total('edits'),
      votes:traces.reduce((n,r)=>n+r.votes.length,0),native:total('recompute'),
      recomputed:traces.reduce((n,r)=>n+(r.recompute?r.own:0),0),proof:digest(traces)}}
  write(folder,'samples',samples,verify)
  write(folder,'traces',traces,verify)
  write(folder,'summary',summary,verify)
  return {summary,folder}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{fit:{type:'string'},check:{type:'string'},verify:{type:'boolean'}}})
  const result=await check(Number(v.fit),Number(v.check),v.verify,(done,total)=>{
    if(done%10===0||done===total)console.error(done+'/'+total)
  })
  console.log(JSON.stringify(result))
}
