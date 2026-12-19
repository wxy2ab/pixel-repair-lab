// Optional preflight and training-only challenger generation. No enqueue,
// publication, promotion or writes into River or the Compass archive.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {open} from './mistvale-v138-ffa.mjs'
import {read,digest,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {prepare,run} from './mistvale-evolution-compass-river-check.mjs'
import {signature} from './mistvale-evolution-river-distinct.mjs'
import {record,route,shortlist,restrict} from './mistvale-evolution-bastion-river-gate.mjs'

export const home=join(root,'training/mistvale/evolution/bastion-river')
export const revision=version([import.meta.url,'mistvale-evolution-bastion-river-gate.mjs',
  'mistvale-evolution-river-distinct.mjs','mistvale-evolution-compass-river-check.mjs',
  'mistvale-evolution-runtime.mjs','mistvale-evolution-reactive-fit.mjs'])
const file=(k,name)=>join(stagePath(river,k),name+'.json')
const initial='45c88d64222fb0a58d65b6d82edba47de1c9e3aaec9da3eaed44e588136e6c1c'
const anchor='eeb11209758f911d2ecb5095bae3534f1d515f9ca402e94e7bfc8cc770544049'
export function ledger(through){
  if(through===undefined){
    through=0
    while(existsSync(file(through+1,'summary')))through++
  }
  assert.ok(Number.isSafeInteger(through)&&through>=1&&through<6000)
  const config=read(join(river,'config.json'))
  assert.equal(digest(config),'a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410')
  const v2=read(join(river,'upgrade.json')),v3=read(join(river,'upgrade-v3.json'))
  assert.equal(v2.previous,config.source)
  assert.equal(v3.previous,v2.current)
  const sourceAt=i=>i>=v3.first?v3.current:i>=v2.first?v2.current:config.source
  let champion=config.baseline,tip=initial
  const history=[],log=[]
  for(let stage=1;stage<=through;stage++){
    const summary=read(file(stage,'summary')),candidate=read(file(stage,'model'))
    assert.equal(summary.stage,stage)
    assert.equal(summary.source??config.source,sourceAt(stage))
    assert.equal(candidate.stage,stage)
    assert.equal(summary.hashes.prev,tip)
    assert.equal(summary.hashes.model,digest(candidate))
    assert.equal(summary.champion,summary.promote?stage:champion.stage)
    tip=digest(summary)
    if(stage===33)assert.equal(tip,anchor)
    const args={champion,candidate,source:sourceAt(stage)}
    const {weights,...action}=route({...args,history})
    log.push(action)
    history.push(record(args))
    if(summary.promote)champion=candidate
  }
  const source=sourceAt(through+1)
  return {through,tip,source,champion,history,log}
}
export function preflight(candidate,{prior=ledger(),replicate=false,alternatives=[]}={}){
  const {through,champion,history,source}=prior
  assert.equal(candidate.stage,through+1,'Use only the committed prefix before this candidate')
  return route({candidate,champion,history,source,alternatives,replicate})
}
export function audit(prior,verify=false){
  const {through,tip,source,champion,log}=prior
  const docket={revision,through,tip,source,incumbent:signature(champion)}
  const key=digest(docket),folder=join(home,'history',key)
  const summary={...docket,key,blocked:log.filter(t=>t.action==='seek-alternative').map(t=>t.stage),
    incumbentMatches:log.filter(t=>t.action==='refit').map(t=>t.stage),
    preservedWithSameStrategy:log.filter(t=>t.sameStrategy.length&&t.action==='new').map(t=>t.stage),
    logHash:digest(log)}
  write(folder,'history',log,verify)
  write(folder,'summary',summary,verify)
  return summary
}

export function signals(v){
  const {sides,one,city,eliminate,fog}=runtime().v136Frame(v)
  return {sides,one,city,eliminate,fog}
}
// Verification mode in Compass reads all sealed tasks and never queues a
// simulation. Partial jobs or a different simulator cannot supply labels.
export async function panel(stage){
  const p=prepare({stage})
  assert.ok(p.plan&&!p.reused&&existsSync(join(p.folder,'summary.json')),'Need a sealed independent forward check')
  const {source,engine,weights,slots}=p.plan
  const {summary,rows}=await run({stage,verify:true})
  assert.equal(summary.key,p.key)
  assert.equal(rows.length,slots.length)
  const samples=rows.map(({seed,seat,terrain,i,outcomes},j)=>{
    const {job}=slots[j]
    assert.equal(job.rival,'champion')
    assert.equal(job.i,i)
    assert.equal(job.config.seed,seed)
    assert.equal(job.seat,seat)
    const g=open(job.config)
    try{
      const v=g.view(),frame=signals(v)
      assert.equal(digest(runtime().mapOf(v).tiles),terrain)
      assert.equal(job.config.sides,frame.sides)
      return {seed,seat,terrain,i,frame,control:outcomes.base,trial:outcomes.submitted}
    }finally{g.dispose()}
  })
  return {p,weights,samples,context:{source,engine,incumbent:signature(weights.base),
    proposal:signature(weights.submitted)},receipt:{stage,key:p.key,proof:summary.hash,rows:digest(samples)}}
}
export async function fit(stage,verify=false){
  const {weights,samples,context,receipt}=await panel(stage)
  const prior=ledger(stage)
  assert.equal(prior.source,context.source)
  assert.equal(signature(prior.champion),context.incumbent)
  assert.ok(prior.history.some(t=>t.source===context.source&&t.incumbent===context.incumbent&&
    t.key===context.proposal&&t.stage<stage-1),'Expected a repeated full controller')
  const {base,submitted}=weights
  const {full,audit,ranked}=shortlist(samples)
  const challengers=ranked.map(({rule})=>restrict(base,{...submitted,stage:stage+1},rule))
  const {weights:model,...dispatch}=preflight({...submitted,stage:stage+1},{prior,alternatives:challengers})
  assert.ok(['training-screen','seek-alternative'].includes(dispatch.action))
  const chosen=model?ranked[challengers.indexOf(model)]:null
  const plan={revision,context,receipt,tip:prior.tip}
  const key=digest(plan),folder=join(home,'fit',key)
  const summary={...plan,key,full,chosen,dispatch,modelHash:model?digest(model):null,trialHash:digest(audit),
    trainingOnly:true,promotion:false}
  write(folder,'samples',samples,verify)
  write(folder,'comparisons',audit,verify)
  if(model)write(folder,'model',model,verify)
  write(folder,'summary',summary,verify)
  return {key,folder,summary,model,samples}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},fit:{type:'string'},candidate:{type:'string'},
    replicate:{type:'boolean'},verify:{type:'boolean'}}})
  assert.ok(!v.replicate||v.candidate)
  const fitResult=v.fit?await fit(Number(v.fit),v.verify):null
  if(fitResult)console.log(JSON.stringify({folder:fitResult.folder,...fitResult.summary}))
  if(!v.fit||v.through||v.candidate){
    const prior=ledger(v.through===undefined?undefined:Number(v.through))
    if(v.candidate){
      const candidate=read(v.candidate),alternatives=[]
      if(fitResult){
        const {summary,model}=fitResult
        assert.ok(summary.receipt.stage<=prior.through,'No future training evidence')
        assert.equal(summary.context.source,prior.source)
        assert.equal(summary.context.incumbent,signature(prior.champion))
        assert.equal(summary.context.proposal,signature(candidate))
        if(model)alternatives.push({...model,stage:candidate.stage})
      }
      console.log(JSON.stringify(preflight(candidate,{prior,replicate:v.replicate,alternatives})))
    }else console.log(JSON.stringify(audit(prior,v.verify)))
  }
}
