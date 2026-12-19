// Reuse complete map panels, including all who previously won. These
// are old SEARCH observations, not independent test or promotion evidence.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,home,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {deck,root as past,reuse} from './mistvale-evolution-inlet-contact-series.mjs'
import {arms} from './mistvale-evolution-inlet-contact-policy.mjs'
import {root as inputs} from './mistvale-evolution-inlet-lance-harbor-data.mjs'
import {root as evaluation,plan as source} from './mistvale-evolution-inlet-lance-harbor-eval.mjs'
import {fit,predict,select,score} from './mistvale-evolution-inlet-lance-breakwater-train.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-breakwater-study.mjs')].sort())
export const root=join(home,'lance-breakwater-study',revision)
export function panels(){
  const plan=deck(),lookup=new Map()
  eq(plan,get(past,'plan'));eq(get(evaluation,'plan'),source)
  let seal=digest(source)
  for(let index=184;index<=210;index++){
    const tag='grid-'+index,p=get(evaluation,tag),page=get(inputs,tag)
    const c=get(evaluation,'commit-'+tag),rows=get(evaluation,'rows-'+tag),views=get(inputs,'views-'+tag)
    eq([p.chain,p.commit,p.rows,page.views,c.seal],[seal,digest(c),digest(rows),digest(views),digest(page)])
    seal=digest(p)
    for(const [j,t] of rows.entries()){
      const v=views[j]
      eq([c.plans[j].routes,v.i,v.seat,v.terrain],[t.routes,t.i,t.seat,t.terrain])
      lookup.set(t.i+'/'+t.seat,{...v,index,ys:t.outcomes,parent:t.routes.both})
    }
  }
  let chain=digest(plan),n=0
  const data=[]
  for(const [j,job] of plan.jobs.entries()){
    const {map:m}=job,dir=join(past,String(m.i)),rows=get(dir,'rows'),stamp=get(past,'map-'+(j+1))
    const ticket=get(dir,'plan')
    eq(ticket,{chain,job,split:'search'})
    n+=rows.length
    eq([stamp.count,stamp.key,stamp.i,stamp.chain,stamp.hash,rows.map(t=>t.seat)],
      [n,digest(ticket),m.i,chain,digest(rows),m.seats])
    for(const t of rows){
      const r=lookup.get(t.i+'/'+t.seat)
      eq([r.ys.base,m.i,m.terrain,m.index],[t.results.base,r.i,r.terrain,r.index])
      for(const a of arms){
        const alias=reuse(a,t.first)
        eq(t.alias[a],alias)
        if(alias)eq([t.links[a],t.results[a]],[t.links[alias],t.results[alias]])
        if(!t.contact)eq(t.results[a],t.results.base)
      }
      data.push({...r,ys:{...r.ys,...t.results},x:t.contact?.x??null})
    }
    chain=digest(stamp)
  }
  const summary=get(past,'summary')
  eq([data.length,summary.chain,summary.count],[969,chain,n])
  return {data,stamp:digest([seal,chain,data])}
}
export function run(verify=false){
  const unlock=verify?()=>{}:lock(root)
  try{
    const write=(k,v)=>save(root,k,v,verify)
    const {data,stamp}=panels()
    const train=data.filter(t=>t.index<205),hold=data.filter(t=>t.index>=205)
    eq([train.length,hold.length],[753,216])
    const plan={revision,stamp,split:'search',folds:5,cut:205,
      protocol:'Hold out batches 205 to 210. Select by five grouped folds before scoring the old holdout. Use the first available contact on the unchanged base route only. Never count a repaired order.'}
    write('plan',plan)
    const oof=[]
    for(let k=0;k<plan.folds;k++){
      const test=t=>t.index%plan.folds===k
      const fitRows=train.filter(t=>!test(t)),testRows=train.filter(test),model=fit(fitRows)
      const forecasts=testRows.map(t=>predict(model,t))
      write('fold-'+k,{model:digest(model),forecasts})
      oof.push(...testRows.map((t,i)=>({t,q:forecasts[i]})))
    }
    const cal=score(oof.map(v=>v.t),oof.map(v=>v.q))
    const pick=select(cal.play)
    const model={...fit(train),pick}
    const forecasts=hold.map(t=>predict(model,t))
    const commit={plan:digest(plan),model:digest(model),cal,pick,forecasts}
    write('frozen',model);write('commit',commit)
    const historical=score(hold,forecasts)
    const post={...fit(data),pick}
    write('refit',post)
    const results={commit:digest(commit),refit:digest(post),pick,cal,historical}
    write('summary',results)
    console.log(root,pick,JSON.stringify(results))
    return results
  }finally{unlock()}
}
export function frozen(){
  const q=get(root,'summary'),t=get(root,'commit'),m=get(root,'frozen')
  eq([digest(t),digest(m),m.pick,t.plan],[q.commit,t.model,q.pick,digest(get(root,'plan'))])
  return m
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  run(process.argv[2]==='--verify')
}
