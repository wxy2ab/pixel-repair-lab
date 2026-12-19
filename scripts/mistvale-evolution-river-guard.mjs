// One decision per game, including a veto. A later edit after a veto
// has no matched continuation in the training book.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {repair} from './mistvale-evolution-river-repair.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const features=['hall','heroes','shooters','slot','cash','risk','contact','pressure',
  'foes','army','local','promoted']
export function guardChoice(rule){
  let consumed=false
  return (kind,options,pick)=>{
    if(kind!=='strategy'||consumed||!pick)return 0
    consumed=true
    if(!rule)return pick
    const v=options[0].x[rule.feature]
    if(!Number.isFinite(v))return 0
    return (v<=rule.cut)===rule.rejectLow?0:pick
  }
}
function accept(rule,l){
  return !rule||!!guardChoice(rule)('strategy',[{x:l.b}],l.choice)
}
export function fitGuard(labels){
  // A veto must improve the asymmetric score by one full unit after
  // a small penalty per suppressed edit. Never fit an ID, seat or seed.
  const unit=t=>t.swing+.15*t.gain-.5*Number(t.swing<0)
  let rule=null,margin=1
  for(const feature of features){
    const values=labels.map(t=>t.b[feature])
    assert.ok(values.every(Number.isFinite))
    for(const cut of [...new Set(values)].sort((a,b)=>a-b))for(const rejectLow of [true,false]){
      const reject=labels.filter(t=>(t.b[feature]<=cut)===rejectLow)
      if(Math.min(reject.length,labels.length-reject.length)<12)continue
      const savings=-reject.reduce((v,t)=>v+unit(t)+.02,0)
      if(savings>margin){rule={feature,cut,rejectLow};margin=savings}
    }
  }
  return rule
}
export function joinLabels(results,labels){
  let j=0
  const seeds=new Set()
  const rows=results.map((r,i)=>{
    assert.equal(r.i,i)
    assert.ok(!seeds.has(r.seed))
    seeds.add(r.seed)
    if(!r.trigger){
      assert.equal(r.root,r.hash)
      assert.equal(r.win,r.candidate)
      assert.equal(r.timeout,r.candidateTimeout)
      return {r,l:null}
    }
    const l=labels[j++]
    assert.ok(l&&l.rooted&&l.kind==='strategy'&&l.naturalIndex===0)
    assert.deepEqual([l.seed,l.seat,l.at,l.choice,l.b.round,l.swing],
      [r.seed,r.seat,r.trigger.at,r.trigger.choice,r.trigger.round,+r.candidate-Number(r.win)])
    assert.ok(l.choice>0&&Number.isFinite(l.gain))
    return {r,l}
  })
  assert.equal(j,labels.length)
  return rows
}
export function scoreGuard(rows,ruleFor){
  let taken=0,skipped=0,wins=0,original=0,timeouts=0,added=0,lost=0,protectedWins=0,missedWins=0
  const hashes=[]
  for(const {r,l} of rows){
    const edit=l&&accept(ruleFor(r),l)
    const win=edit?r.candidate:r.win
    if(l){if(edit)taken++;else skipped++}
    hashes.push(edit?r.hash:r.root)
    wins+=+win
    original+=+r.win
    timeouts+=Number(edit?r.candidateTimeout:r.timeout)
    added+=+(!r.win&&win)
    lost+=+(r.win&&!win)
    protectedWins+=+(win&&!r.candidate)
    missedWins+=+(!win&&r.candidate)
  }
  return {games:rows.length,original,taken,skipped,wins,added,lost,protectedWins,missedWins,timeouts,
    hash:digest(hashes)}
}
async function data(stage){
  const {folder,summary}=await repair({stage,verify:true})
  const {key,labels}=read(join(folder,'labels.json'))
  assert.equal(key,summary.key)
  assert.equal(digest(labels),summary.labels)
  return {source:digest(summary),policy:summary.policy,labels,rows:joinLabels(summary.results,labels)}
}
export async function evaluate({train=19,check,verify=false}={}){
  const d=await data(train)
  const rule=fitGuard(d.labels)
  const fold=r=>Number.parseInt(digest([r.seed]).slice(0,8),16)%4
  const folds=Array.from({length:4},(_,i)=>fitGuard(d.labels.filter(t=>fold(t)!==i)))
  const fit={revision:version([import.meta.url,'mistvale-evolution-river-repair.mjs']),train,
    source:d.source,policy:d.policy,rule,folds,full:scoreGuard(d.rows,()=>null),
    fitted:scoreGuard(d.rows,()=>rule),outOfFold:scoreGuard(d.rows,r=>folds[fold(r)])}
  const key=digest(fit),folder=join(root,'training/mistvale/evolution/river-guard',key)
  write(folder,'fit',fit,verify)
  console.log(JSON.stringify({folder,fit}))
  if(check===undefined)return {key,fit}
  assert.notEqual(check,train)
  // Historical training replay only. Reusing a common proposal is required.
  const next=await data(check)
  assert.equal(next.policy,d.policy)
  const seeds=new Set(d.rows.map(t=>t.r.seed))
  assert.ok(next.rows.every(t=>!seeds.has(t.r.seed)))
  const result={key,check,source:next.source,full:scoreGuard(next.rows,()=>null),
    guarded:scoreGuard(next.rows,()=>rule)}
  write(folder,'replay-'+check,result,verify)
  console.log(JSON.stringify(result))
  return {key,fit,result}
}
if(import.meta.main){
  const {values:o}=parseArgs({options:{train:{type:'string'},check:{type:'string'},verify:{type:'boolean'}}})
  await evaluate({train:Number(o.train??19),check:o.check===undefined?undefined:Number(o.check),verify:o.verify})
}
