import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {history} from './mistvale-evolution-inlet-lance-pair-data.mjs'
import {root as parent,paired,summary,plan} from './mistvale-evolution-inlet-lance-pair-study.mjs'
import {base} from './mistvale-evolution-inlet-lance-pair-replay.mjs'
import {simulate} from './mistvale-evolution-inlet-lance-pair-budget.mjs'
import {create,fit,planner} from './mistvale-evolution-inlet-lance-curve.mjs'
import {init,teach,rank} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {freeze} from './mistvale-evolution-inlet-lance-routing-study.mjs'
export const revision=version([...sources('mistvale-evolution-inlet-lance-curve-study.mjs')].sort())
export const root=join(home,'lance-curve-study',revision)
const eq=assert.deepEqual
export function run(verify=false){
  eq(plan,get(parent,'plan'))
  const {model}=freeze(),older=get(parent,'through-9'),state={curve:create()}
  const request={revision,source:digest(older),split:'search',budget:'2x parent commands',limit:9}
  save(root,'plan',request,verify)
  let chain=digest(plan),prev=digest(request)
  const rows=[]
  for(const {tag,group,seal,pairs} of history(9)){
    const page=get(parent,tag)
    eq([page.chain,page.seal],[chain,seal])
    chain=digest(page)
    const batch=pairs.map(({view})=>base(model,view))
    state.market??=init(batch[0].vector.base.length)
    const test=group==='grid'||group==='series'
    const output=test?get(parent,'rows-'+tag):[]
    if(test){
      eq(page.rows,digest(output))
      for(const [j,{view,terrain,i,seat,results}] of pairs.entries()){
        const {incumbent}=view,b=results[incumbent],r=output[j],o=batch[j]
        eq([r.i,r.seat,r.terrain,r.routes.shoal],[i,seat,terrain,incumbent])
        const order=rank(state.market,o,b.win)
        eq(simulate(incumbent,b,seen=>order.find(t=>!seen[t.arm]).arm,a=>results[a]),r.search.old)
        const decide=planner(state,view,o,b)
        for(const k of ['curve','tail','blend']){
          const q=simulate(incumbent,b,seen=>decide(seen,k),a=>results[a])
          eq(q.cap,r.search.old.cap)
          r.search[k]=q
        }
        rows.push(r)
      }
      save(root,'rows-'+tag,output,verify)
    }
    for(const [j,{view,results}] of pairs.entries()){
      fit(state.curve,view,results)
      for(const [k,t] of Object.entries(results)){
        if(k!==view.incumbent)teach(state.market,batch[j],k,results[view.incumbent],t,.12)
      }
    }
    const item={tag,prev,source:chain,model:digest(state),rows:digest(output)}
    save(root,tag,item,verify)
    prev=digest(item)
  }
  eq(chain,older.chain)
  eq(digest(state.market),digest(get(parent,'model-9').market))
  const stats=summary(rows),cmp={}
  for(const k of ['curve','tail','blend'])cmp[k]=paired(rows,k,'old',true)
  eq(stats.search.old,older.old.search.old)
  const report={prev,stats,cmp,model:digest(state),subsets:[2,3,4].map(n=>summary(rows.filter(t=>t.n===n)))}
  save(root,'weights',state,verify)
  save(root,'summary',report,verify)
  console.log(root,JSON.stringify({cmp,blend:stats.search.blend}))
}
if(import.meta.main)run(process.argv[2]==='--verify')
