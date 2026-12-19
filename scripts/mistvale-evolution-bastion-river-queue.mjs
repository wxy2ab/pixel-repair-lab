// Preflight for a future trainer. Consume a caller-ranked list (e.g. a
// fitted policy, detached model and optional program), with separate labels
// for attempts at novelty and requests for independent replication.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {signature} from './mistvale-evolution-river-distinct.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {revision,ledger,preflight,home} from './mistvale-evolution-bastion-river.mjs'
import {distinctMaps,shortlist,restrict} from './mistvale-evolution-bastion-river-gate.mjs'
import {compare,disposition} from './mistvale-evolution-bastion-river-check.mjs'
const code=version([import.meta.url,'mistvale-evolution-bastion-river-check.mjs'])
const validKey=k=>assert.match(k,/^[a-f0-9]{64}$/)
const at=(dir,name)=>read(join(dir,name+'.json'))

// Fast validation of local training decisions. For a full replay of the
// original input archives use bastion-river-check --verify as documented.
export function receipt(key,prior){
  validKey(key)
  const dir=join(home,'check',key)
  const {key:saved,all,groups,decision,trainingOnly,promotion,evidence,...plan}=at(dir,'summary')
  assert.equal(key,saved)
  assert.equal(digest(plan),key)
  assert.equal(plan.revision,revision)
  assert.equal(plan.code,version(['mistvale-evolution-bastion-river-check.mjs','mistvale-evolution-rescue.mjs']))
  const {context,fit,receipt:r}=plan
  assert.equal(context.source,prior.source)
  assert.equal(context.incumbent,signature(prior.champion))
  assert.ok(r.stage<=prior.through&&trainingOnly&&!promotion)
  validKey(fit)
  const src=join(home,'fit',fit),s=at(src,'summary')
  assert.equal(digest({revision,context,receipt:s.receipt,tip:s.tip}),fit)
  assert.ok(s.receipt.stage<r.stage)
  assert.equal(s.tip,digest(read(join(stagePath(river,s.receipt.stage),'summary.json'))))
  const train=at(src,'samples'),test=at(dir,'samples')
  assert.equal(digest(train),s.receipt.rows)
  assert.equal(digest(test),r.rows)
  distinctMaps([...train,...test])
  assert.equal(digest(at(dir,'traces')),evidence.proof)
  const ranked=shortlist(train).ranked
  assert.ok(ranked.some(t=>digest(t.rule)===digest(plan.rule)))
  const original=read(join(stagePath(river,s.receipt.stage-1),'model.json'))
  assert.equal(signature(original),context.proposal)
  const model=at(src,'model')
  assert.equal(digest(model),plan.modelHash)
  assert.deepEqual(restrict(prior.champion,{...original,stage:model.stage},plan.rule),model)
  const stats=compare(test,plan.rule)
  assert.deepEqual(stats,all)
  assert.equal(decision,disposition(stats.full,stats.gated))
  return {key,stage:r.stage,source:context.source,incumbent:context.incumbent,
    original,model,decision}
}
export function choose({prior,proposals,receipts=[],replicate=false}){
  assert.ok(proposals.length&&typeof replicate==='boolean')
  const checked=new Map(),seen=new Set()
  for(const r of receipts){
    assert.equal(r.source,prior.source)
    assert.equal(r.incumbent,signature(prior.champion))
    assert.ok(r.stage<=prior.through,'Future training receipt')
    const key=signature(r.model)
    if(!checked.has(key)||checked.get(key).stage<r.stage)checked.set(key,r)
  }
  const options=proposals.map((candidate,index)=>{
    const {weights,...details}=preflight(candidate,{prior})
    const {key}=details
    const result=checked.get(key)
    let action=details.action
    if(seen.has(key))action='same-batch-duplicate'
    else if(result&&action!=='refit')action=result.decision==='discard'?'failed-forward':'already-screened'
    seen.add(key)
    return {...details,index,action,receipt:result?.key??null}
  })
  const fresh=options.find(t=>t.action==='new')
  const retry=replicate&&options.find(t=>['seek-alternative','already-screened'].includes(t.action))
  const pick=fresh||retry
  return {through:prior.through,tip:prior.tip,options,action:fresh?'training-screen':
    retry?'explicit-replication':'request-different-policy',
    index:pick?pick.index:null,weights:pick?proposals[pick.index]:null,promotion:false}
}
// Synthetic dry run on old weights, explicitly marked as such. No stage is
// started or committed. Real candidate inputs go only to stdout.
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},receipt:{type:'string',multiple:true},
    candidate:{type:'string',multiple:true},demo:{type:'boolean'},verify:{type:'boolean'},replicate:{type:'boolean'}}})
  const prior=ledger(v.through===undefined?undefined:Number(v.through))
  const receipts=(v.receipt??[]).map(key=>receipt(key,prior))
  assert.ok(!v.verify||v.demo)
  assert.ok(v.demo?!v.candidate&&receipts.length===1:v.candidate?.length)
  const proposals=v.demo?[receipts[0].original,receipts[0].model].map(m=>({...m,stage:prior.through+1})):
    v.candidate.map(file=>read(file))
  const result=choose({prior,proposals,receipts,replicate:v.replicate})
  if(v.demo){
    const plan={revision,code,tip:prior.tip,receipt:receipts[0].key,demo:true,replicate:!!v.replicate}
    const key=digest(plan),folder=join(home,'demo',key)
    write(folder,'summary',{plan,key,result},v.verify)
    console.log(JSON.stringify({key,folder,result}))
  }else console.log(JSON.stringify(result))
}
