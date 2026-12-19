import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {styles} from './mistvale-evolution-inlet-refuge-policy.mjs'
export function train(rows){
  const data=rows.filter(r=>r.v)
  if(!data.length)return {}
  return Object.fromEntries(styles.map(k=>{
    const input=data.map(r=>({v:r.v,w:3/r.n,b:r.b,y:r.arms[k].y}))
    const [live]=ridge(input,12,({b,y})=>[+y.win-(+b.win)+
      (b.win&&y.win?.08*(+improves(b,y)-(+improves(y,b))):0)])
    const hunt=[false,true].map(win=>{
      const group=input.filter(t=>t.b.win===win)
      return group.length?ridge(group,12,({b,y})=>[+improves(b,y),Math.min(3,y.actions/b.actions)]):null
    })
    return [k,{live,hunt}]
  }))
}
export function queue(model,v,b){
  const score=k=>{
    const heads=model[k]?.hunt[+b.win]
    if(!heads||!v)return 0
    const [hit,cost]=heads.map(w=>v.reduce((n,x,j)=>n+x*w[j],0))
    assert.ok(Number.isFinite(hit+cost))
    return hit/(.4+Math.max(.25,cost))
  }
  return styles.slice().sort((a,z)=>score(z)-score(a))
}
export function summary(rows){
  const stats={maps:new Set(rows.map(t=>t.i)).size,seats:rows.length}
  for(const k of ['base',...styles,'live']){
    const out=stats[k]={wins:0,saved:0,lost:0,improved:0,late:0,changed:0}
    for(const r of rows){
      const plan=k==='live'?r.live:k,y=plan==='base'?r.b:r.arms[plan].y
      out.wins+=+y.win;out.saved+=+(!r.b.win&&y.win);out.lost+=+(r.b.win&&!y.win)
      out.changed+=+(r.b.hash!==y.hash);out.improved+=+(r.b.win&&improves(r.b,y))
      out.late+=+(!r.b.win&&!y.win&&y.rounds>r.b.rounds)
    }
  }
  const hit=(r,k)=>improves(r.b,r.arms[k].y)
  stats.search={primary:rows.filter(r=>hit(r,r.order[0])).length,
    second:rows.filter(r=>r.order.slice(0,2).some(k=>hit(r,k))).length,
    rescue:rows.filter(r=>!r.b.win&&styles.some(k=>hit(r,k))).length,
    refine:rows.filter(r=>r.b.win&&styles.some(k=>hit(r,k))).length}
  return stats
}
