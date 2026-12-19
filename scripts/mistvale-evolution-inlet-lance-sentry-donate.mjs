import assert from 'node:assert/strict'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as coach} from './mistvale-evolution-inlet-ferry-coach.mjs'
import {root as previous} from './mistvale-evolution-inlet-lance-breakwater-duel.mjs'
import {root as study} from './mistvale-evolution-inlet-lance-sentry-study.mjs'
import {labels} from './mistvale-evolution-inlet-lance-sentry-panel.mjs'
import {pool} from './mistvale-evolution-inlet-lance-sentry-escrow.mjs'
import {summary,sum} from './mistvale-evolution-inlet-lance-sentry-stats.mjs'

export const revision=version([...sources('mistvale-evolution-inlet-lance-sentry-donate.mjs')].sort())
export const root=join(home,'lance-sentry-donate',revision)
const eq=assert.deepEqual
export function run(verify){
  const unlock=verify?()=>{}:lock(root)
  try{
    console.log(root)
    const {boards,source}=labels(),ref=get(study,'summary'),original=get(previous,'summary'),c=get(coach,'summary')
    eq([get(study,'plan').source,get(study,'plan').split],[source,'search'])
    const plan={revision,source,prior:digest(ref),coach:digest(c),historical:digest(original),split:'search',
      protocol:'Adaptive rescue. Preserve the first success of each original quota, redirect remainder to unfinished efforts before repeating successes. Table and historical auto for wins.'}
    const write=(k,v)=>save(root,k,v,verify)
    write('plan',plan)
    let chain=digest(plan),up=digest(get(study,'plan')),ahead=digest(get(previous,'plan')),cc=digest(get(coach,'plan'))
    const past=[],rows=[]
    for(const [j,{pair,m}] of boards.entries()){
      const prev=get(study,'closed-'+j),old=get(previous,'closed-'+j)
      const page=get(coach,'done-'+j),p=get(join(coach,String(m.i)),'proposal')
      eq([prev.chain,old.chain,prev.i,old.i,page.chain,p.chain,page.i,page.ticket],[up,ahead,m.i,m.i,cc,cc,m.i,digest(p)])
      ahead=digest(old);up=digest(prev);cc=digest(page)
      const read=(seat,name,cut,done,left)=>{
        const y=pair[seat].trials[name].y,cost=y.actions-cut-done
        return cost>left?{cost:left}:{cost,y}
      }
      const run=(order,shared)=>pool(past,pair.map(({seat,x,b,offset})=>({
        seat,x:x[6],b,offset,order:p.pred[seat].orders[order]})),read,shared)
      const separate=run('table',false),shared=run('table',true),ferry=run('auto',true)
      const sample=pair.map(({seat,b})=>{
        const t=prev.sample[seat],v=old.sample[seat]
        eq([t.b,v.results.base],[b,b])
        const runs={split:t.runs.split,donated:separate[seat],cached:shared[seat],
          earlier:b.win?v.runs.ferry:t.runs.split,adaptive:ferry[seat]}
        for(const k of ['donated','cached','adaptive']){
          const baseline=k==='adaptive'?runs.earlier:runs.split,q=runs[k]
          const stop=baseline.log.findIndex(t=>t.status==='hit')
          const trace=baseline.log.slice(0,stop<0?undefined:stop+1)
          eq(q.log.filter(t=>t.phase==='original').map(t=>({name:t.name,prefix:t.virtual,paid:t.paid,status:t.status})),trace)
          if(baseline.best.length)eq(baseline.best[0],q.best[0])
        }
        return {i:m.i,seat,b,p:t.p,results:{base:b},runs}
      })
      for(const k of Object.keys(sample[0].runs))assert.ok(sum(sample,t=>t.runs[k].spent)<=4*pair[0].b.actions)
      const item={chain,j,i:m.i,sample}
      write('closed-'+j,item)
      chain=digest(item);rows.push(...sample)
      for(const t of pair)past.push({x:t.x[6],b:t.b,ys:Object.fromEntries(Object.entries(t.trials).map(([n,q])=>[n,q.y]))})
    }
    eq([up,ahead,cc],[ref.chain,original.chain,c.chain])
    const report={chain,cap:ref.all.cap,search:summary(rows).search}
    write('summary',report)
    console.log(chain,JSON.stringify(report.search.cached))
  }finally{unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  run(process.argv[2]==='--verify')
}
