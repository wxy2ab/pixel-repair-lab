// Diagnose variance of the online update under *identical* search
// histories. All policies are scored on the complete next batch only.
// Keep propensity records immutable. Effective weighting discounts the
// whole sparse stratum, preserving relative selection probabilities.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {families} from './mistvale-evolution-harbor-family.mjs'
import {home} from './mistvale-evolution-bay-complete.mjs'
import {book} from './mistvale-evolution-bay-train.mjs'
import {pick} from './mistvale-evolution-bay-policy.mjs'
import {update,initial,extend} from './mistvale-evolution-bay-feedback.mjs'
const revision=version([import.meta.url,...['bay-replay','bay-feedback','bay-train','bay-policy'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const experiment='7ed8aceafab08dd5e3377de7afcd9b6ecc2a82a0bb7ef31b87e3fe02e125cb1f'
export function factor(rows){
  const weights=rows.map(r=>1/r.p)
  const mass=weights.reduce((v,w)=>v+w,0),norm=weights.reduce((v,w)=>v+w*w,0)
  return {mass,effective:norm?mass*mass/norm:0,scale:norm?mass/norm:1}
}
export function stable(state,index,mode='effective'){
  assert.ok(['effective','cap2','uniform'].includes(mode))
  const sparse=state.evidence.filter(t=>t.p<1)
  const stats=Object.fromEntries(Object.keys(families).map(f=>[f,factor(sparse.filter(t=>t.family===f))]))
  const evidence=state.evidence.map(t=>{
    if(t.p===1)return t
    const weight=mode==='uniform'?1:mode==='cap2'?Math.min(2,1/t.p):stats[t.family].scale/t.p
    // solve() takes inverse weights. This private fitting copy is never
    // passed to the sampler, saved as propensities or used by extend().
    return {...t,p:1/weight}
  })
  return {...update({...state,evidence},index),stats}
}
export function stability(draws,rows){
  const group=rows.filter(t=>t.index<52)
  const start=initial(group),frozen=update(start,52).policy
  const scores=[]
  for(const {seed,log} of draws){
    let state=start
    const current=[]
    for(let index=52;index<=63;index++){
      const batch=rows.filter(t=>t.index===index)
      const policies={frozen,weighted:update(state,index).policy}
      for(const method of ['effective','cap2','uniform'])policies[method]=stable(state,index,method).policy
      const seen=batch.map((t,j)=>{
        const choice=log[(index-52)*18+j]
        const {decision}=choice
        assert.deepEqual([choice.i,choice.index,choice.seat],[t.i,index,t.seat])
        const names=Object.fromEntries(Object.entries(policies).map(([k,v])=>[k,pick(v.model,t.one)]))
        assert.equal(decision.current,names.weighted)
        assert.equal(decision.frozen,names.frozen)
        current.push({index,i:t.i,seat:t.seat,names,
          scores:Object.fromEntries(Object.entries(names).map(([k,v])=>[k,t.results[v]]))})
        const results={base:t.results.base}
        for(const a of decision.arms)results[a]=t.results[a]
        return {...t,decision,results}
      })
      state=extend(state,seen,index)
    }
    const stats=Object.fromEntries(Object.keys(current[0].scores).map(k=>[k,{
      wins:current.filter(t=>t.scores[k].win).length,
      timeouts:current.filter(t=>t.scores[k].timeout).length,
      drift:current.filter(t=>t.scores[k].hash!==t.scores.frozen.hash).length}]))
    scores.push({seed,stats,choices:digest(current.map(t=>t.names))})
  }
  return scores
}
export function run(verify=false){
  const source=join(home,'replay',experiment),input=book(63)
  const p=get(source,'plan'),summary=get(source,'summary'),repeats=get(source,'repeats')
  assert.deepEqual([digest(p),p.source,summary.repeats],[experiment,input.key,digest(repeats)])
  const plan={revision,experiment,source:input.key,draws:p.draws,split:'search'}
  const dir=join(home,'stability',digest(plan))
  write(dir,'plan',plan,verify)
  const draws=repeats.map(({seed,hash})=>{
    const log=get(source,'seed-'+seed)
    assert.equal(digest(log),hash)
    return {seed,log}
  })
  const scores=stability(draws,input.rows)
  const methods=Object.fromEntries(Object.keys(scores[0].stats).map(k=>[k,
    Object.fromEntries(['wins','timeouts','drift'].map(metric=>{
      const n=scores.map(t=>t.stats[k][metric])
      return [metric,{min:Math.min(...n),mean:n.reduce((a,b)=>a+b,0)/n.length,max:Math.max(...n)}]
    }))]))
  const result={key:digest(plan),hash:digest(scores),methods}
  write(dir,'scores',scores,verify)
  write(dir,'summary',result,verify)
  console.log(JSON.stringify(result))
}
if(import.meta.main)run(process.argv.includes('--verify'))
