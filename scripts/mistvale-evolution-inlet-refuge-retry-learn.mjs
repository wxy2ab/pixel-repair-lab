// A complete map is the training unit. Fit the chance to improve and
// the expected cost for search, the signed gain for play. Repeated paths
// are not extra examples for an arm.
import {styles,score} from './mistvale-evolution-inlet-refuge-all-live.mjs'
import {options} from './mistvale-evolution-inlet-refuge-vanguard.mjs'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'

export const extra=options.map((_,i)=>'v'+i)
export const arms=[...styles,...extra]
export function learn(rows){
  const data=rows.filter(t=>t.v)
  if(!data.length)return {}
  return Object.fromEntries(arms.map(k=>{
    const sample=data.map(t=>({v:t.v,w:3/t.n,b:t.b,y:t.arms[k].y}))
    const [live]=ridge(sample,18,({b,y})=>[+y.win-(+b.win)+(b.win&&y.win?.08*(+improves(b,y)-(+improves(y,b))):0)])
    const search=[false,true].map(f=>{
      const group=sample.filter(t=>t.b.win===f)
      return group.length?ridge(group,12,({b,y})=>[+improves(b,y),Math.min(3,y.actions/b.actions)]):null
    })
    return [k,{live,search}]
  }))
}
export function select(w,v){
  let live='base',best=.04
  for(const k of arms){
    const y=score(w[k]?.live,v)
    if(y>best){live=k;best=y}
  }
  return live
}
export function queue(w,v,b){
  const value=k=>{
    const head=w[k]?.search[+b.win]
    if(!head)return 0
    return score(head[0],v)/(.35+Math.max(.25,score(head[1],v)))
  }
  return arms.slice().sort((a,b)=>value(b)-value(a))
}
export function exceeds(before,y){
  if(!y.win)return false
  const winners=before.filter(t=>t.win)
  return winners.length>0&&winners.every(t=>improves(t,y))
}
export function summary(rows){
  const stats={maps:new Set(rows.map(t=>t.i)).size,seats:rows.length}
  for(const k of ['base',...extra,'live']){
    const out=stats[k]={wins:0,saved:0,lost:0,changed:0}
    for(const r of rows){
      const plan=k==='live'?r.live:k,y=plan==='base'?r.b:r.arms[plan].y
      out.wins+=+y.win;out.saved+=+(!r.b.win&&y.win);out.lost+=+(r.b.win&&!y.win)
      out.changed+=+(r.b.hash!==y.hash)
    }
  }
  const search=stats.search={initial:0,added:0,polished:0,open:0,learned2:0,fixed2:0}
  for(const r of rows){
    const before=[r.b,...styles.map(k=>r.arms[k].y)]
    const upgrade=k=>improves(r.b,r.arms[k].y)
    if(before.some(t=>t.win)){
      search.initial++
      if(extra.some(k=>exceeds(before,r.arms[k].y)))search.polished++
    }else if(extra.some(upgrade))search.added++
    else search.open++
    search.learned2+=+r.order.slice(0,2).some(upgrade)
    search.fixed2+=+['marksman','pair'].some(upgrade)
  }
  return stats
}
