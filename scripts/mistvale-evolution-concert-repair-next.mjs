// Independent screens are not entered in River's official candidate history.
// Keep their signatures until the incumbent or engine changes. A positive
// screen is an invitation to replicate separately, never a promotion.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {signature} from './mistvale-evolution-river-distinct.mjs'
import {simulation} from './mistvale-evolution-workers.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {home,propose} from './mistvale-evolution-concert-repair-fit.mjs'
import {evaluate,keyFit,source} from './mistvale-evolution-concert-repair-trial.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
const revision=version([import.meta.url,'mistvale-evolution-concert-repair-fit.mjs',
  'mistvale-evolution-concert-repair-trial.mjs'])
export const keyTrial='d5cf7b83d2c3b5b50c79b054c8acbdbbcdd79399d5d2ab58e87d44636e69e238'
export function resultReceipt(key=keyTrial){
  assert.match(key,/^[a-f0-9]{64}$/)
  const dir=join(home,'trials',key),get=k=>read(join(dir,k+'.json'))
  const {plan}=source(),design=get('design'),summary=get('summary'),games=get('games'),menu=get('triggers')
  assert.equal(digest(design),key)
  assert.equal(design.engine,simulation())
  assert.equal(design.keyFit,keyFit)
  assert.equal(summary.key,key)
  assert.deepEqual(design.models,{original:plan.original,replacement:plan.decision.model})
  assert.equal(digest(games),summary.games)
  assert.equal(digest(menu),summary.menu)
  assert.equal(summary.promotion,false)
  assert.ok(summary.trainingOnly)
  assert.deepEqual(summary.all,evaluate(games))
  const groups=Object.fromEntries([...Map.groupBy(games,t=>t.stage)].map(([stage,xs])=>[stage,evaluate(xs)]))
  assert.deepEqual(groups,summary.stages)
  assert.deepEqual(Object.keys(groups),['35','36'])
  const allowed=Object.values(groups).every(g=>g.replacement.reason==='positive-training-signal'&&g.difference.net>=0)
  assert.equal(summary.next,allowed?'extend-training-confirmation':'retrain-other-action-pair')
  return {revision,keyTrial:key,keyFit,summary:digest(summary),trainingOnly:true,promotion:false,
    source:plan.source,incumbent:signature({schema:1,stage:0,heads:{}}),through:36,
    next:summary.next,measured:Object.values(design.models).map(signature)}
}
// Merge actual independent receipts first. No past-stage fit may consume a
// later observation and no arena decision ever enters these fitting scores.
export function fillQueue({prior,candidate,scores,fitHistory,receipts}){
  assert.equal(candidate.stage,prior.through+1)
  const incumbent=signature(prior.champion)
  const known=fitHistory.map(entry=>{
    assert.ok(Number.isSafeInteger(entry.stage)&&entry.stage<=prior.through)
    assert.equal(entry.source,prior.source)
    assert.equal(entry.incumbent,incumbent)
    return {fit:entry.fit}
  })
  for(const r of receipts){
    assert.ok(r.trainingOnly&&!r.promotion&&r.through<=prior.through,'No future or promotion data')
    if(r.source===prior.source&&r.incumbent===incumbent){
      for(const fit of r.measured)known.push({fit})
    }
  }
  return propose(prior,candidate,scores,known)
}
if(import.meta.main){
  const row=resultReceipt(),key=digest(row)
  write(join(home,'receipts',key),'receipt',row,process.argv.includes('--verify'))
  console.log(key,row.next)
}
