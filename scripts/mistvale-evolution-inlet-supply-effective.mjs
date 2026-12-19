// Offline only. An intervention cannot change the trace before the
// first order its long parent would issue after the proposed handoff.
// If there is no such order, the entire long trace is reusable.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as paths} from './mistvale-evolution-inlet-supply-paths.mjs'
import {root as recovery} from './mistvale-evolution-inlet-supply-recovery.mjs'
import {evaluate,uniqueCuts,summarize} from './mistvale-evolution-inlet-supply-retry.mjs'

const revision=version([...sources('mistvale-evolution-inlet-supply-effective.mjs')])
export const root=join(home,'supply-effective',revision)
export function effective(path,cuts,order){
  const actual={}
  for(const [k,round] of Object.entries(cuts)){
    assert.ok(round===null||path.some(t=>t.round===round))
    actual[k]=round===null?null:path.find(t=>t.round>=round&&t.orders.length)?.round??null
  }
  return {actual,ranking:uniqueCuts(order,actual)}
}
export function verifyOutcome(actual,results){
  const byCut=new Map([[null,results.long]])
  for(const [k,t] of Object.entries(actual)){
    if(byCut.has(t))assert.deepEqual(results[k],byCut.get(t))
    else byCut.set(t,results[k])
  }
}
export function report(limit,verify){
  const parent=get(recovery,'plan'),ref=get(paths,'summary')
  assert.equal(parent.split,'search')
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=99)
  const pages=[],rows=[]
  let chain=digest(parent)
  for(let j=1;j<=limit;j++){
    const ticket=get(recovery,'ticket-'+j),p=get(recovery,'map-'+j)
    assert.deepEqual([p.chain,ticket.chain,p.key,p.index,p.rows.length],[chain,chain,digest(ticket),j,ticket.picks.length])
    const plans=ticket.picks.map(t=>{
      const path=get(paths,'path-'+t.n)
      assert.deepEqual([digest(path),path.job.i,path.job.seat,path.job.arm],[ref.pages[t.n-1],t.i,t.seat,t.arm])
      return {n:t.n,...effective(path.path,t.cuts,t.order)}
    })
    for(const [i,r] of p.rows.entries()){
      const {n,actual,ranking}=plans[i]
      assert.equal(r.n,n)
      verifyOutcome(actual,r.results)
      rows.push({...r,unique:ranking,learned:evaluate(r.long,r.results,ranking)})
    }
    chain=digest(p)
    pages.push({chain,plans})
  }
  const stat=summarize(rows)
  const summary={limit,maps:stat.maps,seats:stat.n,counts:[0,1,2,3].map(k=>rows.filter(r=>r.unique.length===k).length)}
  for(const k of ['polish','rescue']){
    const {learned:effective,pruned:equalRound,prior,n}=stat[k]
    summary[k]={n,prior,equalRound,effective}
  }
  const plan={revision,split:'search',limit,parent:digest(parent),chain,paths:digest(ref),hash:digest(pages)}
  const key=digest(plan),dir=join(root,key)
  for(const [k,value] of Object.entries({plan,pages,summary}))save(dir,k,value,verify)
  return {key,summary}
}
if(import.meta.main)console.log(JSON.stringify(report(Number(process.argv[2]),process.argv.includes('--verify'))))
