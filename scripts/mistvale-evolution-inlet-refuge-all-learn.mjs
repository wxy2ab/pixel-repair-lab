import {styles,offense,defense,score} from './mistvale-evolution-inlet-refuge-all-live.mjs'
import {train} from './mistvale-evolution-inlet-refuge-learn.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
// Reuse the same regularization and map weighting for each group of
// three arms. Map offensive arm names back immediately after fitting.
export function fit(rows){
  const normal=train(rows)
  if(!Object.keys(normal).length)return {}
  const attacks=train(rows.map(r=>({...r,arms:Object.fromEntries(defense.map((k,j)=>[k,r.arms[offense[j]]]))})))
  return {...normal,...Object.fromEntries(offense.map((k,j)=>[k,attacks[defense[j]]]))}
}
export function queue(model,v,b){
  const rate=k=>{
    const heads=model[k]?.hunt[+b.win]
    if(!heads||!v)return 0
    return score(heads[0],v)/(.4+Math.max(.25,score(heads[1],v)))
  }
  return styles.slice().sort((a,z)=>rate(z)-rate(a))
}
export function summary(rows){
  const stats={maps:new Set(rows.map(r=>r.i)).size,seats:rows.length}
  for(const k of ['base',...styles,'live']){
    const out=stats[k]={wins:0,saved:0,lost:0,improved:0,changed:0}
    for(const r of rows){
      const plan=k==='live'?r.live:k,y=plan==='base'?r.b:r.arms[plan].y
      out.wins+=+y.win;out.saved+=+(!r.b.win&&y.win);out.lost+=+(r.b.win&&!y.win)
      out.changed+=+(r.b.hash!==y.hash);out.improved+=+(r.b.win&&improves(r.b,y))
    }
  }
  const hit=(r,k)=>improves(r.b,r.arms[k].y)
  const saved=(r,ks)=>!r.b.win&&ks.some(k=>hit(r,k))
  stats.search={primary:rows.filter(r=>hit(r,r.order[0])).length,
    fixedFirst:rows.filter(r=>hit(r,styles[0])).length,
    two:rows.filter(r=>r.order.slice(0,2).some(k=>hit(r,k))).length,
    offense:rows.filter(r=>saved(r,offense)).length,defense:rows.filter(r=>saved(r,defense)).length,
    rescue:rows.filter(r=>saved(r,styles)).length,
    refine:rows.filter(r=>r.b.win&&styles.some(k=>hit(r,k))).length}
  return stats
}
