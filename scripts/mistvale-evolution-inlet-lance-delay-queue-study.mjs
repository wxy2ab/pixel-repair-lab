import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,home,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as reference} from './mistvale-evolution-inlet-lance-pool-study.mjs'
import {root as source,plan as proposal} from './mistvale-evolution-inlet-lance-delay-cross.mjs'
import {paired} from './mistvale-evolution-inlet-lance-pair-study.mjs'
import {pool,complete} from './mistvale-evolution-inlet-lance-pool.mjs'
import {run,create,reorder,learn} from './mistvale-evolution-inlet-lance-delay-queue.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-lance-delay-queue-study.mjs')].sort())
export const root=join(home,'lance-delay-queue-study',revision)
export function compare(model,{inputs,selected},hints,pay){
  const moved=inputs.map((t,j)=>({...t,ranking:reorder(t.ranking,hints[j])}))
  return {prior:pool(inputs,selected,pay),swap:pool(moved,selected,pay),
    cost:run(model,inputs,pay,{tail:false}),fit:run(model,inputs,pay),combined:run(model,moved,pay)}
}
function count(totals,k,r){
  const q=totals[k]??={hit:0,polish:0,rescue:0,again:0,cap:0,spent:0,complete:0}
  for(const name of ['hit','polish','rescue','again','cap','spent'])q[name]+=r[name]
  q.complete+=r.calls.filter(t=>t.complete).length
}
export function study(verify){
  const write=(k,t)=>save(root,k,t,verify)
  const ref=get(reference,'summary'),base=get(source,'summary')
  eq([get(source,'plan'),get(reference,'plan').split],[proposal,'search'])
  const plan={revision,split:'search',ref:digest(ref),base:digest(base),
    protocol:'Same full-command charge. Only swap the two R5 positions. Learn cost after each map. No current map prices.'}
  write('plan',plan)
  const model=create(),rows=[],totals={},seen=new Set()
  let chain=digest(plan),prior=digest(get(reference,'grid-204')),old=digest(get(source,'grid-204'))
  const tags=[...Array.from({length:6},(_,k)=>'grid-'+(205+k)),...Array.from({length:9},(_,k)=>'series-'+(k+1))]
  for(const tag of tags){
    const page=get(reference,tag),src=get(source,tag),panels=get(reference,'rows-'+tag),all=get(source,'rows-'+tag)
    eq([page.tag,src.tag,page.link,src.chain,digest(panels),digest(all),panels.length,all.length],
      [tag,tag,prior,old,page.rows,src.rows,24,72])
    prior=digest(page);old=digest(src)
    const log=[]
    let pos=0
    for(const panel of panels){
      const {terrain,inputs,selected,runs}=panel
      assert.ok(!seen.has(terrain));seen.add(terrain)
      const sample=all.slice(pos,pos+inputs.length)
      pos+=sample.length
      eq(sample.map(t=>[t.seat,t.terrain,t.routes.shoal,t.outcomes[t.routes.shoal]]),
        inputs.map(t=>[t.seat,terrain,t.incumbent,t.b]))
      const labels=sample.map(t=>t.outcomes)
      const res=compare(model,{inputs,selected},sample.map(t=>t.rank),(s,a,left)=>complete(labels[s][a],left))
      eq(res.prior,runs[selected])
      for(const [k,r] of Object.entries(res)){
        eq(r.cap,res.prior.cap);assert.ok(r.spent<=r.cap)
        count(totals,k,r)
      }
      for(const {seat} of inputs){
        const search=Object.fromEntries(Object.entries(res).map(([k,r])=>[k,{hit:r.rows[seat].steps}]))
        rows.push({terrain,search})
      }
      log.push({terrain,res,previousMaps:model.panels})
      learn(model,inputs,labels)
    }
    eq(pos,72)
    const seal={tag,chain,old,prior,after:digest(model),rows:digest(log)}
    write('rows-'+tag,log);write(tag,seal);chain=digest(seal)
  }
  eq([rows.length,seen.size,prior,old],[1080,360,ref.link,base.chain])
  const cmp=Object.fromEntries(Object.keys(totals).slice(1).map(k=>[k,paired(rows,k,'prior',true)]))
  const summary={plan:digest(plan),chain,totals,cmp,model:digest(model)}
  write('model',model);write('summary',summary)
  console.log(root,JSON.stringify({totals,cmp}))
}
if(import.meta.main){
  const verify=process.argv[2]==='--verify'
  assert.ok(verify||process.argv[2]==='--run')
  const unlock=verify?()=>{}:lock(root)
  try{study(verify)}finally{unlock()}
}
