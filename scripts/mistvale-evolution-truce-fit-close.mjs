// Close the finite training cohort independently from the 24-game holdout.
// No forward directory, outcome or selection feedback is read here.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {simulation,extendedBatch} from './mistvale-evolution-workers.mjs'
import {assess} from './mistvale-evolution-crossfire-river-cycle.mjs'
import {verifyGame} from './mistvale-evolution-compass-river-check.mjs'
import {compare} from './mistvale-evolution-concert-repair-trial.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,panel} from './mistvale-evolution-truce-fit-source.mjs'
import {acquire,blueprint,file,pool} from './mistvale-evolution-truce-fit-active.mjs'
const revision=version([import.meta.url,...['truce-fit-source','truce-fit-active','crossfire-river-cycle',
  'compass-river-check','concert-repair-trial','workers','jobs'].map(k=>'mistvale-evolution-'+k+'.mjs')])

export function reconstruct(samples,candidate,labels){
  const actual=labels.filter(t=>t.candidate===candidate)
  const byId=new Map(actual.map(t=>[t.id,t]))
  assert.equal(actual.length,byId.size)
  const rows=samples.map(t=>{
    const observed=byId.get(t.id),expected=t.candidates[candidate].trigger
    assert.equal(Boolean(observed),Boolean(expected))
    if(observed){
      assert.deepEqual(observed.base,t.base)
      assert.deepEqual(observed.trigger,expected)
    }
    return {id:t.id,seed:t.seed,sides:t.sides,stage:t.stage,base:t.base,
      candidate:observed?observed.outcome:t.base,active:!!observed}
  })
  assert.equal(rows.filter(t=>t.active).length,actual.length)
  return rows
}
export function dispatch(proposals,ranked,tested){
  const signal=tested.find(t=>t.stats.reason==='positive-training-signal'&&t.stats.net>0)
  if(signal)return {action:'request-fresh-independent-screen',candidate:signal.id}
  const remaining=ranked.find(t=>t.occupied>=4&&!tested.some(p=>p.id===t.id))
  if(!remaining)return {action:'collect-new-roots',candidate:null}
  const next=proposals.find(t=>t.id===remaining.id)
  assert.ok(next)
  return {action:'collect-next-pair',candidate:next.id,pair:next.pair,weights:next.weights}
}
export async function close({threads=2,verify=false,progress=()=>{}}={}){
  const fit=await acquire({waves:10,threads,verify,progress}),{design,samples}=blueprint()
  assert.equal(fit.selection.more,0)
  const audit=fit.labels.filter(t=>t.reused&&t.wave>2)
  const plan={revision,engine:simulation(),fit:fit.key,last:fit.previous,trainingOnly:true,
    promotion:false,depth:fit.selection.k,labels:digest(fit.labels),audit:digest(audit)}
  const key=digest(plan),folder=join(home,'complete',key)
  const done=verify||existsSync(join(folder,'summary.json')),release=done?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,done)
    const controls=panel('fit',design.proposals)
    const tasks=audit.map(t=>({type:'play',job:controls.find(c=>c.id===t.id).job,
      weights:design.proposals.find(c=>c.id===t.candidate).weights,file:file(folder,t.id,t.candidate)}))
    const games=await extendedBatch({tasks,pool,source:key,threads,verify:done,progress:(j,n)=>progress('repeat',j,n)})
    const checked=games.map((game,i)=>{
      const t=audit[i],{row,job}=controls.find(c=>c.id===t.id)
      const outcome=verifyGame(game,job,row.terrain)
      assert.deepEqual(outcome,t.outcome)
      const change=compare(row.trace,game.trace,t.trigger,job.seat)
      assert.equal(!!change,t.base.hash!==t.outcome.hash)
      return {id:t.id,candidate:t.candidate,proof:digest(game),change,outcome}
    })
    const results=fit.selection.ranked.map(t=>{
      const rows=reconstruct(samples,t.id,fit.labels),stats=assess(rows)
      assert.equal(t.projected.delta,Number(stats.gate.delta.toFixed(6)))
      assert.equal(t.projected.gain,stats.gate.gained)
      assert.equal(t.projected.loss,stats.gate.lost)
      const sides=Object.fromEntries([...Map.groupBy(rows,t=>t.sides)].map(([n,g])=>[n,assess(g)]))
      return {id:t.id,pair:design.proposals.find(p=>p.id===t.id).pair,stats,sides}
    })
    const history=Array.from({length:fit.selection.k},(_,i)=>{
      const r=get(fit.folder,'wave-'+(i+1))
      return {k:r.k,pair:r.model.pair,newGames:r.spent,more:r.more,
        scores:r.ranked.map(t=>({id:t.id,n:t.n,utility:t.utility,projected:t.projected.delta}))}
    })
    const decision=dispatch(design.proposals,design.ranked,results)
    const summary={key,depth:history.length,checked:digest(checked),history,
      n:fit.labels.length,reused:fit.labels.filter(t=>t.reused).length,results,decision,
      scopedTo:'active training fit only',trainingOnly:true,promotion:false}
    write(folder,'checked',checked,done);write(folder,'summary',summary,done)
    return {folder,summary}
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},threads:{type:'string'}}})
  const {folder,summary}=await close({threads:Number(v.threads??2),verify:v.verify,
    progress:(k,j,n)=>console.error('wave',k,j+'/'+n)})
  console.log(folder,summary.n,summary.reused,summary.results.map(t=>[t.pair,t.stats.net,t.stats.extraTimeouts]),
    summary.decision.action,summary.decision.pair)
}
