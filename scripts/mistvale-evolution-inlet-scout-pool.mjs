// A difficult search win is an invitation to test, not evidence of a
// general win-rate improvement. The evaluation unit for promotion is a map.
import {options,hunt} from './mistvale-evolution-inlet-scout-hunt.mjs'
import {variants,wing} from './mistvale-evolution-inlet-scout-flank.mjs'
export const catalog=[...options,...variants]
export function make(name){
  const spec=catalog.find(s=>s.name===name)
  if(!spec)throw Error('Unexpected search strategy')
  return name.startsWith('hunt')?hunt(spec):wing(spec)
}
export function admit(pool,rows){
  const next=new Set(pool)
  for(const r of rows)if(['flank','relay'].includes(r.first)){
    for(const t of r.front){
      if(!t.y.win||!catalog.some(s=>s.name===t.arm))throw Error('Invalid discovery')
      next.add(t.arm)
    }
  }
  return [...next].sort()
}
export function board(incumbent,trial){
  if(incumbent.length!==trial.length||incumbent.length<2)throw Error('Incomplete rotation')
  const delta=trial.map((y,i)=>+y.win-(+incumbent[i].win))
  return {n:delta.length,delta:delta.reduce((s,x)=>s+x,0)/delta.length,
    saved:delta.filter(x=>x>0).length,lost:delta.filter(x=>x<0).length,
    cost:trial.reduce((s,y)=>s+y.actions,0)/incumbent.reduce((s,y)=>s+y.actions,0)}
}
export function estimate(history,n,name){
  const maps=history.filter(t=>t.name===name&&t.n===n)
  const sum=maps.reduce((s,t)=>s+t.delta,0)
  const count=maps.length
  const mean=sum/(count+2)
  const positives=maps.filter(t=>t.delta>0).length
  const cost=(2+maps.reduce((s,t)=>s+Math.min(3,t.cost),0))/(count+2)
  // Optimistic allocation during data collection. The deployment gate
  // instead requires net gains on more than one distinct whole map.
  const explore=(mean+.55/Math.sqrt(1+count))/(.5+.5*cost)
  const spread=(1+maps.reduce((s,t)=>s+(t.delta-mean)**2,0))/(count+2)
  const bound=mean-Math.sqrt(spread/(count+2))
  return {name,count,positives,mean,cost,explore,bound}
}
export function schedule(pool,history,n){
  const table=pool.filter(k=>catalog.some(t=>t.name===k&&t.rank<n-1)).map(k=>estimate(history,n,k))
  const promoted=table.filter(t=>t.positives>=2&&t.count>=3&&t.bound>0).sort((a,b)=>b.bound-a.bound)[0]
  const candidates=table.filter(t=>t.name!==promoted?.name)
  const proposal=candidates.sort((a,b)=>b.explore-a.explore)[0]
  return {live:promoted?.name??'incumbent',test:proposal?.name??null,table}
}
