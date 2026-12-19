// A learner can use only completed branches paid for by the chosen search
// on earlier maps. It learns the chance of improving and remaining cost.
import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {orders,family,improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {search,recorded,inputs,signal} from './mistvale-evolution-inlet-lookout-search.mjs'

const plans=['fixed','simple','board','learn']
const sum=(ts,f)=>ts.reduce((s,t)=>s+f(t),0)
export function fit(past){
  const rows=past.flat().flatMap(t=>t.points)
  const weights=rows.length<80?null:ridge(rows,12,t=>t.y)
  const recent=past.slice(-10).flat()
  let mode='fixed',margin=0
  const reward=t=>Number(t.best.length>0)+.16*Math.max(0,t.best.length-1)
  const scores={}
  for(const k of plans){
    const map=Array.from(Map.groupBy(recent,t=>t.terrain).values(),rs=>sum(rs,t=>reward(t.calls[k])-reward(t.calls.fixed)))
    const score=sum(map,x=>x)-.7*Math.sqrt(sum(map,x=>x*x))
    scores[k]={delta:sum(map,x=>x),score}
    if(past.length>=3&&score>margin){mode=k;margin=score}
  }
  return {mode,scores,weights,n:rows.length}
}
export function request(old,models,t,decision,mode){
  const c=t.c,base=t.results.base
  const order=orders(old.groups[family(c)],c,base)
  return {mode,c,base,order,model:models[mode==='simple'?'simple':'board'],weights:decision.weights}
}
export function exercise(old,models,decision,t){
  const {i,seat,c,terrain,results,paths}=t,base=results.base
  const keys=models.board.keys
  const calls={}
  for(const mode of plans){
    const spec=request(old,models,t,decision,mode)
    assert.deepEqual(spec.order.map(t=>t.k).sort(),Object.keys(results).filter(k=>k!=='base').sort())
    calls[mode]=search(spec,k=>recorded(paths[k],results[k],keys))
  }
  const auto=calls[decision.mode]
  const {order}=request(old,models,t,decision,decision.mode),points=[],labels=[]
  for(const entry of auto.log){
    if(!['done','improved'].includes(entry.event))continue
    const k=entry.k,y=results[k],item=order.find(a=>a.k===k)
    const charge=sum(auto.log,e=>e.k===k?e.paid:0)
    assert.equal(charge,y.actions)
    const gain=improves(base,y)
    labels.push({k,link:t.links[k],charge,gain,y})
    for(const p of paths[k]){
      if(p.spent>=charge)continue
      const x=Object.fromEntries(keys.map((name,j)=>[name,p.x[j]]))
      const state=signal(models.board,{...p,x})
      points.push({v:inputs(c,base,item,state),w:3/c.n/Math.max(1,paths[k].length),
        y:[+gain,Math.min(2,(y.actions-p.spent)/base.actions)]})
    }
  }
  return {i,seat,n:c.n,terrain,base,calls,choice:decision.mode,labels,points}
}
export function report(rows){
  const stats={}
  for(const mode of [...plans,'auto']){
    const calls=rows.map(t=>t.calls[mode==='auto'?t.choice:mode])
    const completed=t=>t.log.filter(e=>['done','improved'].includes(e.event)).length
    const resumed=t=>{
      const seen=new Set()
      return t.log.some((v,j,a)=>{
        if(seen.has(v.k)&&v.k!==a[j-1]?.k)return true
        seen.add(v.k);return false
      })
    }
    const relative=rows.map((t,i)=>Number(!!calls[i].best.length)-Number(!!t.calls.fixed.best.length))
    stats[mode]={improved:sum(calls,t=>+!!t.best.length),
      rescued:sum(rows,(t)=>+(!t.base.win&&!!t.calls[mode==='auto'?t.choice:mode].best.length)),
      again:sum(calls,t=>Math.max(0,t.best.length-1)),completed:sum(calls,completed),
      resumed:sum(calls,t=>+resumed(t)),spent:sum(calls,t=>t.spent),
      gained:sum(relative,n=>+(n>0)),lost:sum(relative,n=>+(n<0))}
  }
  return {n:rows.length,maps:new Set(rows.map(t=>t.i)).size,cap:sum(rows,t=>2*t.base.actions),stats}
}
