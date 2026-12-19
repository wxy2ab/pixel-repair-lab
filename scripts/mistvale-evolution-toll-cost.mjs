import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {home} from './mistvale-evolution-toll-games.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'

const training='c87f20e0551ad0de8b0012fcd17afa35e74761469f520c6decec7d81d2298f9d'
const names=['fixed','past','state']
const revision=version([import.meta.url,'mistvale-evolution-toll-rank.mjs','mistvale-evolution-campaign-stats.mjs'])
// Same cap in each chronological batch. First visit every seat once.
// Truncated trials consume the remaining commands and yield no label.
export function charge(rows,name,cap){
  assert.ok(Number.isSafeInteger(cap)&&cap>0)
  let left=cap,partial=0,count=0
  const good=new Set()
  for(let j=0;j<2;j++)for(const t of rows){
    const q=t.try2[name].tried[j]
    if(!left||!q)continue
    if(q.actions>left){partial=left;left=0;break}
    left-=q.actions
    count++
    if(q.good)good.add(t.id)
  }
  return {ids:[...good],count,used:cap-left,partial}
}
export function evaluate(rows,cap){
  const stats=Object.fromEntries(names.map(k=>[k,{wins:0,improved:0,solved:0,trials:0,spent:0,partial:0}]))
  const batches=[]
  for(const [index,g] of Map.groupBy(rows,t=>t.index)){
    const paid={}
    for(const k of names){
      const s=stats[k],r=charge(g,k,cap)
      paid[k]=r
      s.wins+=r.ids.length
      s.trials+=r.count;s.spent+=r.used;s.partial+=r.partial
      for(const t of g)if(r.ids.includes(t.id))s[t.base.win?'improved':'solved']++
    }
    batches.push({index,paid})
  }
  return {cap,stats,batches}
}
export function run(verify=false){
  const source=join(home,'learn',training),rows=get(source,'rows'),summary=get(source,'summary')
  assert.equal(training,digest(get(source,'plan')))
  assert.equal(digest(rows),summary.hash)
  const plan={revision,training,hash:summary.hash,budgets:[80000,100000,120000],
    rule:'Frozen historical menu updated on all prior labels; cost only for querying current seats, no retraining from censored labels.'}
  const key=digest(plan),dir=join(home,'cost',key)
  const trials=[1,2].map(n=>report(rows.map(t=>{
    const [i,seat]=t.id.split('/').map(Number)
    const results=Object.fromEntries(names.map(k=>{
      const r=t['try'+n][k]
      return [k,{win:r.success,timeout:false,hash:digest(r.tried)}]
    }))
    return {i,seat,players:t.players,results}
  }),names))
  const payments=plan.budgets.map(cap=>evaluate(rows,cap))
  const stats={key,trials,payments}
  write(dir,'plan',plan,verify)
  write(dir,'summary',stats,verify)
  console.log(key)
  console.log(trials.map(t=>t.all.pairs.pastVsFixed))
  for(const {cap,stats} of payments)console.log(cap,...Object.values(stats).map(t=>[t.wins,t.solved,t.spent]))
}
if(import.meta.main)run(process.argv.includes('--verify'))
