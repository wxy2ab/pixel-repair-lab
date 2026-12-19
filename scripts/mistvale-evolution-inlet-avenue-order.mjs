import assert from 'node:assert/strict'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get,save,digest,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as reference,schedules} from './mistvale-evolution-inlet-portfolio-sensitivity.mjs'
import {limit,spend} from './mistvale-evolution-inlet-portfolio-budget.mjs'
import {load} from './mistvale-evolution-inlet-avenue-audit.mjs'
import {root as fit} from './mistvale-evolution-inlet-avenue-fit.mjs'
const revision=version([...sources('mistvale-evolution-inlet-avenue-order.mjs')])
export const root=join(home,'avenue-order',revision)
function contrast(xs,k){
  const values=xs.map(q=>q.selected-q[k]).sort((a,b)=>a-b)
  const mean=values.reduce((n,s)=>n+s,0)/values.length
  return {mean,min:values[0],max:values.at(-1),gain:values.filter(x=>x>0).length,
    tie:values.filter(x=>!x).length,loss:values.filter(x=>x<0).length}
}
export function run(verify){
  const release=verify?()=>{}:lock(root)
  try{
    const data=load(),cfg=get(fit,'plan'),dir=join(fit,'replay'),prior=join(reference,'replay')
    const rows=data.block(...cfg.replay),picks=get(dir,'choices'),report=get(dir,'report')
    const old=get(reference,'summary'),spec=get(reference,'plan'),summary=get(fit,'summary')
    assert.deepEqual([cfg.split,cfg.source,digest(picks),digest(report),digest(spec),spec.split],
      ['search',data.seal,report.choices,summary.replay,old.plan,'search'])
    assert.deepEqual(picks.map(t=>[t.i,t.seat,t.base]),rows.map(t=>[t.i,t.seat,t.results.base]))
    const orders=get(prior,'orders')
    assert.deepEqual(orders,schedules(rows,spec.seed,spec.reps))
    const plan={revision,split:'search',usage:'retrospective',fit:digest(summary),prior:digest(old)}
    console.log(root)
    save(root,'plan',plan,verify)
    const output={plan:digest(plan)}
    for(const task of ['polish','rescue']){
      const inputs=get(prior,task),proof=old.reports.find(t=>t.task===task&&t.name==='replay')
      assert.deepEqual([digest(inputs),digest(orders)],[proof.details,proof.orders])
      const name=report.selection[task],all={}
      const work=picks.map(({i,seat,base,options},j)=>({i,seat,base,plan:options[name],j}))
      for(const [k,samples] of Object.entries(orders)){
        all[k]=samples.map((order,j)=>{
          const a=inputs.sample[k][j],jobs=order.map(i=>work[i]).filter(t=>t.base.win===(task==='polish'))
          const {stats}=spend(jobs,limit*jobs.length,name!=='previous',(i,m)=>rows[jobs[i].j].results[m])
          assert.deepEqual([stats.budget,stats.budget],[a.previous.budget,a.allocate.budget])
          if(k==='rotates'&&j===0)assert.deepEqual(stats,report.stats[task][name])
          return {previous:a.previous.two,allocate:a.allocate.two,selected:stats.two}
        })
      }
      save(root,task,all,verify)
      output[task]={name,hash:digest(all),original:all.rotates[0]}
      for(const [k,a] of Object.entries(all))
        output[task][k]={vsPrevious:contrast(a,'previous'),vsAllocate:contrast(a,'allocate')}
    }
    save(root,'summary',output,verify)
    console.log(JSON.stringify(output))
  }finally{release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
