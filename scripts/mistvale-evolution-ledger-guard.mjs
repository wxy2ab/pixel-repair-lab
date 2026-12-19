// Online safety check for offline retries. Select from actual strategies
// by *paired* budgeted improvement on earlier batches, including failed
// and duplicate continuations. No current batch label can pick the order.
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {home} from './mistvale-evolution-ledger-games.mjs'
import {search} from './mistvale-evolution-ledger-retry.mjs'
import {union,index,id} from './mistvale-evolution-ledger-union.mjs'
import {combine,train} from './mistvale-evolution-ledger-rank.mjs'
const revision=version([import.meta.url,...['ledger-rank','ledger-union','ledger-retry',
  'sequence-learn'].map(k=>'mistvale-evolution-'+k+'.mjs')])

export function choose(history,names){
  let best=names[0],score=0
  for(const k of names){
    const h=history[k]
    if(!h)continue
    // Require persistent differences, not an isolated change on one board.
    const value=h.gains-h.drops-Math.sqrt(h.gains+h.drops)
    if(h.maps>=2&&value>score){score=value;best=k}
  }
  return best
}
function group(t,j){
  return [j,t.publicState.limited?'limited':'open',t.results.base.win?'improve':'recover'].join('/')
}
function runFixed(order,t,cap,limit){
  const ask=(_,used)=>order.find(k=>t.available.includes(k)&&!used.includes(k))
  return search(t.results.base,t.available,ask,(k,left)=>t.results[k].actions<=left?t.results[k]:null,cap,limit)
}
function add(m,base,r){
  m.start+=+base.win
  m.spent+=r.cost;m.trials+=r.used.length;m.partial+=+!!r.partial
  m.repeat+=r.repeated
  if(r.winner)m[base.win?'improved':'rescued']++
  m.won+=Number(base.win||!!r.winner)
}
export function evaluate(rows,records,orders){
  const names=orders.map(x=>x.slice(0,2).join('+')).concat('ranked')
  const db=index(records),stats={},choices=[],stages=[]
  const totals=[1,2].map(()=>({won:0,start:0,rescued:0,improved:0,repeat:0,partial:0,spent:0,trials:0}))
  for(const [n,batch] of Map.groupBy(rows.toSorted((a,b)=>a.index-b.index||a.i-b.i||a.seat-b.seat),t=>t.index)){
    const selection={},before=digest(stats)
    for(const t of batch)for(const j of [0,1]){
      const bucket=group(t,j)
      selection[bucket]??=choose(stats[bucket]??{},names)
    }
    for(const t of batch){
      const {i,index,seat,players}=t,record=db.get(id(t)),cap=record.cap
      assert.equal(cap,1000*players)
      const attempts=totals.map((metric,j)=>{
        const bucket=group(t,j),selected=selection[bucket]
        const all=orders.map(order=>runFixed(order,t,cap,j+1)).concat(record.attempts[j])
        const chosen=all[names.indexOf(selected)]
        add(metric,t.results.base,chosen)
        const store=stats[bucket]??={}
        for(const [l,k] of names.entries()){
          const h=store[k]??={gains:0,drops:0,maps:0,last:null}
          if(!!all[l].winner===!!all[0].winner)continue
          if(h.last!==i){h.maps++;h.last=i}
          h[all[l].winner?'gains':'drops']++
        }
        return {selected,...chosen}
      })
      choices.push({i,index,seat,players,cap,attempts})
    }
    stages.push({n,before,after:digest(stats),selection})
  }
  const next=Object.fromEntries(Object.entries(stats).map(([g,h])=>[g,choose(h,names)]))
  return {stages,stats,totals,next,choices}
}
export function guard(end=42,verify=false){
  const db=train(end,true),source=get(db.dir,'plan'),records=get(db.dir,'rows')
  const plan={revision,rank:db.key,hash:digest(db.summary),end}
  const key=digest(plan),dir=join(home,'guard',key)
  const {stages,stats,totals,next,choices:rows}=evaluate(combine(union(end)),records,source.orders)
  const summary={key,hash:digest(rows),model:digest(stats),stages,totals,next}
  for(const [k,v] of Object.entries({plan,rows,stats,summary}))write(dir,k,v,verify)
  return {key,dir,summary}
}
if(import.meta.main){
  const {key,summary}=guard(Number(process.argv[2]??42),process.argv.includes('--verify'))
  console.log(JSON.stringify({key,totals:summary.totals,next:summary.next}))
}
