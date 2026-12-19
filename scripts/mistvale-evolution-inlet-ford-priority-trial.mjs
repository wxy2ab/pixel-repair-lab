// Cross-check both shadow budget orderings against the same eleven
// SEARCH folds, official paired receipts and the earlier chooser.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {read} from './mistvale-evolution-inlet-ford-feed.mjs'
import {split,validate} from './mistvale-evolution-inlet-ford-validation.mjs'
import {root as cost} from './mistvale-evolution-inlet-ford-budget.mjs'
import {root as reference} from './mistvale-evolution-inlet-ford-contrast.mjs'
import {assess,totals,fit} from './mistvale-evolution-inlet-ford-challenge.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ford-priority-trial.mjs')])
export const root=join(home,'ford-priority-trial',revision)
const eq=assert.deepEqual
export function run(verify){
  const budget=get(cost,'rows'),choice=get(reference,'rows'),prior=get(cost,'summary'),ref=get(reference,'summary')
  eq([digest(budget),digest(choice)],[prior.rows,ref.rows])
  const pages=Array.from({length:33},(_,i)=>read(i+1))
  validate(pages)
  const plan={revision,budget:digest(prior),chooser:digest(ref),split:'search',retrospective:true}
  save(root,'plan',plan,verify)
  const rows=[],receipts=[]
  for(let j=0;j<11;j++){
    const spec=split(j),training=spec.train.flatMap(b=>pages[b-1]),test=spec.test.flatMap(b=>pages[b-1])
    const model=fit(training),seal={spec,model:digest(model),input:digest(training),test:digest(test)}
    eq(model.policy,get(reference,'models-'+j).move)
    save(root,'model-'+j,model,verify)
    save(root,'seal-'+j,seal,verify)
    receipts.push(digest(seal))
    for(const t of test){
      const c=budget[rows.length],v=choice[rows.length],q=c.orders
      eq([c.i,c.seat,c.b,v.results],[t.i,t.seat,t.results.base,t.results])
      const shadow=Object.fromEntries(Object.keys(q).map(k=>[k,c.runs[k+'Reuse']]))
      const row=assess(model,{...t,q,shadow,routes:{map:'base',auto:v.routes.move,frozen:v.routes.moveTuned}})
      eq(row.decision,v.scores.move)
      for(const k of Object.keys(q))eq(row.runs[k],c.runs[k+'Again'])
      rows.push(row)
    }
  }
  const hit=rows.map(t=>{
    const routes={},results={}
    for(const [k,r] of Object.entries(t.runs)){
      routes[k]=k;results[k]={win:!!r.hit,timeout:false}
    }
    return {i:t.i,seat:t.seat,routes,results}
  })
  const summary={plan:digest(plan),receipts,rows:digest(rows),stats:totals(rows),
    vsTable:compare(hit,'joint','table'),vsGuided:compare(hit,'joint','guided'),hint:compare(hit,'joint','priority')}
  save(root,'rows',rows,verify)
  save(root,'summary',summary,verify)
  console.log(root,JSON.stringify({stats:summary.stats.search,vsTable:summary.vsTable.all,hint:summary.hint.all}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
