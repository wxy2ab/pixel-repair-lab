// SEARCH replay experiment. Only identical original maps and sealed base
// traces may share work. A later seat pays from the previous cut to its
// own, but keeps its original ceiling. No access to a partial result.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as budget} from './mistvale-evolution-inlet-ford-budget.mjs'
import {root as study} from './mistvale-evolution-inlet-crown-study.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {tape} from './mistvale-evolution-inlet-ford-cost.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-crown-shared.mjs')])
export const root=join(home,'crown-shared',revision)
export function charges(rows){
  const used=new Set(),result=new Map(),ref=rows[0]
  for(const t of rows){
    eq([t.i,t.terrain,t.base,t.b.hash,t.b.actions],[ref.i,ref.terrain,ref.base,ref.b.hash,ref.b.actions])
    assert.ok(!used.has(t.seat))
    used.add(t.seat)
    if(t.order.length)assert.ok(Number.isSafeInteger(t.offset)&&t.offset>=0&&t.offset<t.b.actions)
    else result.set(t.seat,0)
  }
  let previous=0
  for(const {seat,offset} of rows.filter(t=>t.order.length).sort((a,b)=>a.offset-b.offset)){
    assert.ok(offset>previous||previous===0&&offset===0)
    result.set(seat,offset-previous)
    previous=offset
  }
  eq([...result.values()].reduce((s,n)=>s+n,0),previous)
  return result
}
export function search(t,charge,run){
  const {b,offset,order}=t,cap=2*b.actions,log=[],best=[]
  assert.ok(Number.isSafeInteger(charge)&&charge>=0&&charge<=(offset??0))
  assert.ok(order.length||!charge)
  eq(new Set(order).size,order.length)
  let spent=charge,current=b
  for(const a of order){
    if(spent>=cap)break
    const remaining=cap-spent,{paid,y}=run(a,remaining)
    assert.ok(Number.isSafeInteger(paid)&&paid>0&&paid<=remaining)
    spent+=paid
    const entry={a,prefix:log.length?0:charge,paid,status:'cap'}
    log.push(entry)
    if(!y){
      eq(paid,remaining)
      break
    }
    eq(y.actions,offset+paid)
    const improves=strict(current,y)
    if(improves){best.push(a);current=y}
    entry.status=improves?'hit':'miss'
  }
  return {spent,hit:best[0]??null,best,log}
}
export function inputs(){
  const source=get(budget,'summary'),prior=get(budget,'rows'),link=get(study,'summary'),labels=get(study,'rows')
  eq([source.rows,link.rows,prior.length,labels.length],[digest(prior),digest(labels),891,891])
  const groups=new Map()
  for(const [j,{i,seat,terrain,players,offset,orders,base,b,runs}] of prior.entries()){
    const t=labels[j]
    eq([t.i,t.seat,t.results.base,t.runs.table],[i,seat,b,runs.tableAgain])
    if(!groups.has(i))groups.set(i,[])
    groups.get(i).push({t:{i,seat,terrain,players,offset,base,b,order:orders.table},old:runs.tableAgain,read:tape({...t,offset})})
  }
  eq(groups.size,297)
  const plan={revision,split:'search',budget:digest(source),study:digest(link),
    rule:'Identical base only. Charge the first seat its full prefix, subsequent seats the incremental prefix. Preserve each 2x ceiling, table order and strict objective. No transfers between maps.'}
  return {groups,plan}
}
export function report(rows){
  const sum=f=>rows.reduce((s,t)=>s+Number(f(t)),0)
  const stats={n:rows.length,maps:new Set(rows.map(t=>t.i)).size}
  for(const key of ['old','shared']){
    const hit=t=>!!t[key].hit
    stats[key]={spent:sum(t=>t[key].spent),prefix:sum(t=>t[key].log[0]?.prefix??0),
      hits:sum(hit),rescued:sum(t=>hit(t)&&!t.b.win),polished:sum(t=>hit(t)&&t.b.win),
      further:sum(t=>Math.max(0,t[key].best.length-1)),
      complete:sum(t=>t[key].log.filter(r=>r.status!=='cap').length),
      cut:sum(t=>t[key].log.at(-1)?.status==='cap')}
  }
  stats.saved=stats.old.spent-stats.shared.spent
  stats.reinvested=stats.old.prefix-stats.shared.prefix-stats.saved
  stats.new=rows.filter(t=>!t.old.hit&&t.shared.hit).map(t=>[t.i,t.seat])
  return stats
}
export function run(verify){
  const {groups,plan}=inputs(),rows=[]
  save(root,'plan',plan,verify)
  for(const group of groups.values()){
    const tasks=group.map(q=>q.t),pay=charges(tasks)
    eq(tasks.length,tasks[0].players)
    for(const {t,old,read} of group){
      const charge=pay.get(t.seat)
      eq(search(t,t.offset??0,read),old)
      const shared=search(t,charge,read)
      assert.ok(shared.spent<=old.spent)
      eq(shared.best.slice(0,old.best.length),old.best)
      rows.push({...t,charge,old,shared})
    }
  }
  const summary={plan:digest(plan),rows:digest(rows),all:report(rows),
    players:Object.fromEntries([2,3,4].map(n=>[n,report(rows.filter(t=>t.players===n))]))}
  save(root,'rows',rows,verify)
  save(root,'summary',summary,verify)
  console.log(root)
  console.log(JSON.stringify(summary.all))
}
if(import.meta.main)run(process.argv.includes('--verify'))
