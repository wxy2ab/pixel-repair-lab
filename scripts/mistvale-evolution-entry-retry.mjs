// Offline second attempt after a completed shared run. The postmortem
// is deliberately unavailable to the browser policy. Training labels
// compare two alternatives to that same failed attempt, never two maps.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {fit} from './mistvale-evolution-rendezvous-learn.mjs'
import {value} from './mistvale-evolution-rendezvous-zones.mjs'
import {samples} from './mistvale-evolution-entry-data.mjs'
import {dir as loop,act,propose} from './mistvale-evolution-entry-cycle.mjs'
import {dir as home,reviewed} from './mistvale-evolution-entry-review.mjs'

const revision=version([import.meta.url,...['entry-review','entry-cycle','entry-data','rendezvous-learn',
  'rendezvous-zones'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const dir=join(home,'retry',revision)
export function design({outcome,first,second}){
  if(outcome.win||!second)return null
  assert.ok(first&&second.round>first.round&&second.round<=24)
  const a=first.input,b=second.input
  assert.ok(a.length===64&&b.length===64)
  const x=[second.round-first.round,Number(first.mode===second.mode),outcome.rounds-second.round,
    +outcome.timeout,outcome.losses,outcome.actions/Math.max(outcome.rounds,1),
    ...a,...b,...b.map((v,i)=>v-a[i])]
  assert.ok(x.every(Number.isFinite))
  return x
}
export function label(base,games){
  assert.deepEqual(base.outcome,games[0])
  const x=design(base)
  if(!x)return null
  // Neutral labels include both-win and neither-win seats. They reduce
  // confidence without falsely teaching a preference for either branch.
  return {key:base.key,x,y:[(.5+.5*(+games[2].win-Number(games[1].win)))]}
}
export function retry(base,model){
  if(!base.first)return 0
  const x=design(base)
  return x&&value(model,x)[0]>.5?2:1
}
export function choices(base,{cycle,forest}){
  const selected=act(cycle,base.first?.input)
  return {live:selected.live,search:selected.search,
    legal:selected.search===2&&!base.second?1:selected.search,retry:retry(base,forest)}
}
function learn(labels){
  return fit(labels,{trees:144,leaf:14,draws:48,depth:6,seed:130757})
}
export function train(verify=false){
  const sets=[0,1,2].map(index=>{
    const {rows,summary}=samples(index)
    const {rows:prior,totals}=reviewed('search-'+index)
    const labels=rows.map((r,j)=>{
      const t=prior[j]
      assert.deepEqual([t.key,t.seat,t.i,t.first?.input??null,t.second?.round??null],
        [r.key,r.seat,r.i,r.input,r.later])
      return label(t,r.games[0])
    }).filter(Boolean)
    return {summary,totals,labels,rows}
  })
  const rows=sets.flatMap(t=>t.rows),maps=[...new Set(rows.map(t=>t.key))].sort()
  assert.equal(maps.length,108)
  // Use the actual, precommitted chronological candidate even if a later
  // batch rejects it. Never condition this diagnostic on its performance.
  const cycle=propose(rows,3,2)
  const stage=read(join(loop,'stage-3','plan.json'))
  assert.equal(stage.model,digest(cycle))
  assert.equal(stage.source,digest(rows))
  const labels=sets.flatMap(t=>t.labels),forest=learn(labels)
  const folds=sets.map((hold,i)=>{
    const other=sets.filter(t=>t!==hold).flatMap(t=>t.labels)
    const keys=new Set(other.map(t=>t.key)),m=learn(other)
    let switched=0,gained=0,lost=0
    for(const t of hold.labels){
      assert.ok(!keys.has(t.key))
      if(value(m,t.x)[0]>.5){
        switched++
        gained+=+(t.y[0]===1)
        lost+=+(t.y[0]===0)
      }
    }
    return {index:i,n:hold.labels.length,switched,gained,lost}
  })
  const plan={revision,maps,stage:stage.model,sources:sets.map(t=>[t.summary.hash,t.totals.hash]),
    count:labels.length,folds,features:forest.n,forest:digest(forest)}
  write(dir,'plan',plan,verify)
  write(dir,'forest',forest,verify)
  console.log(JSON.stringify({dir,folds,rows:labels.length,key:digest(plan)}))
  return {plan,cycle,forest}
}
if(import.meta.main)train(process.argv.includes('--verify'))
