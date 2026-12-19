import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {features,choose,vote,early,late,names,force} from './mistvale-evolution-inlet-scout-live.mjs'

export const result=(r,k)=>k==='base'?r.b:r.arms[k].y
const hit=(r,k)=>improves(r.b,result(r,k))
export const gain=(y,b)=>+y.win-(+b.win)+.08*(y.win&&b.win?+improves(b,y)-(+improves(y,b)):0)
export function learn(rows){
  const trained={}
  for(const [arms,field] of [[early,'opening'],[late,'late']]){
    const sample=rows.filter(t=>t[field]).map(t=>({
      w:3/t.n,v:features(t.n,t.v,t[field]),row:t,
      // Frozen on the previous map. No hindsight best-of-late label.
      b:field==='opening'?result(t,t.deferred):t.b}))
    if(!sample.length)continue
    const fit=ridge(sample,36,({row,b})=>arms.map(k=>gain(result(row,k),b)))
    arms.forEach((k,i)=>{trained[k]=fit[i]})
  }
  return trained
}
export function decisions(model,n,{v,opening,late:second}){
  const first=choose(model,n,v,opening,4)
  const deferred=choose(model,n,v,second,5)
  return {first,deferred,selected:first==='wait'?deferred:first}
}

// Weighted, conditional coverage of previous boards. The second search is
// priced against the boards the first strategy did not improve. No candidate
// result from the current map is accepted as an argument.
export function compile(rows){
  return rows.map(r=>({n:r.n,win:r.b.win,visible:!!r.opening?.visible,hidden:!!r.opening?.allFog,
    hits:names.filter(k=>hit(r,k)),cost:names.map(k=>Math.min(3,result(r,k).actions/r.b.actions))}))
}
export function queue(model,n,{opening,late:second},win){
  const prev=model.filter(t=>t.win===win)
  let weights=prev.map(t=>(3/t.n)*(t.n===n?1:.55)*(t.visible===!!opening?.visible?1:.55)*
    (t.hidden===!!opening?.allFog?1:.7))
  const prior={marksman:1.7,pair:1.45,v3:1.4,v5:1.25,v4:.7,repeat:.7}
  const todo=new Set(names),order=[]
  while(todo.size){
    let best=-Infinity,key
    for(const k of todo){
      const q=opening?.quotes[k]??second?.quotes[k]
      let credit=(prior[k]??.45)+.5*Number(force(q)>0.85),time=4
      const idx=names.indexOf(k)
      prev.forEach((t,i)=>{
        time+=weights[i]*t.cost[idx]
        if(t.hits.includes(k))credit+=weights[i]
      })
      const a=credit/time
      if(a>best){key=k;best=a}
    }
    todo.delete(key);order.push(key)
    weights=weights.map((w,i)=>prev[i].hits.includes(key)?0:w)
  }
  return order
}
export function summary(rows){
  const data={maps:new Set(rows.map(r=>r.i)).size,seats:rows.length,
    deferred:rows.filter(r=>r.first==='wait').length}
  for(const k of ['base','live','fixed','learned','seeded','selected']){
    const out=data[k]={wins:0,saved:0,lost:0,improved:0}
    for(const r of rows){
      const y=result(r,k==='base'?k:r[k])
      out.wins+=+y.win;out.saved+=+(!r.b.win&&y.win);out.lost+=+(r.b.win&&!y.win)
      out.improved+=+(r.b.win&&improves(r.b,y))
    }
  }
  for(const k of ['order','reference','rank','adaptive']){
    const out=data[k]={first:0,two:0,four:0,all:0,actions:0,actions4:0}
    for(const r of rows){
      const a=k==='reference'?['marksman','pair',...names.filter(q=>!['marksman','pair'].includes(q))]:r[k]
      const index=a.findIndex(q=>hit(r,q))
      out.first+=+(index===0);out.two+=+(index>=0&&index<2)
      out.four+=+(index>=0&&index<4);out.all+=+(index>=0)
      for(const q of a.slice(0,index<0?2:Math.min(2,index+1)))out.actions+=r.arms[q].y.actions
      for(const q of a.slice(0,index<0?4:Math.min(4,index+1)))out.actions4+=r.arms[q].y.actions
    }
  }
  return data
}
// Score alternatives using predictions committed before each historical
// board. Retain the prior when the gain could have come from one lucky map.
export function promote(rows,n){
  const same=rows.filter(t=>t.n===n)
  let expert='seeded',value=1
  for(const k of ['learned','fixed','base']){
    let balance=0,better=0
    for(const map of Map.groupBy(same,t=>t.i).values()){
      const delta=map.reduce((sum,t)=>sum+gain(result(t,k==='base'?k:t[k]),result(t,t.seeded)),0)
      balance+=delta
      if(delta>=.5)better++
    }
    if(better>=2&&balance>value){value=balance;expert=k}
  }
  const benefit=t=>{
    const diff=a=>+a.slice(0,2).some(k=>hit(t,k))
    return diff(t.rank)-diff(['marksman','pair'])
  }
  const delta=same.reduce((s,t)=>s+benefit(t),0)
  const rankFirst=delta>=2&&new Set(same.filter(t=>benefit(t)>0).map(t=>t.i)).size>=2
  return {expert,rankFirst,delta}
}
export function prepare(rows,n){
  const {expert,rankFirst,delta}=promote(rows,n)
  return {policy:{expert,weights:learn(rows)},rankFirst,delta,index:compile(rows)}
}
export function planFor(model,n,view,win){
  const {policy,index,rankFirst}=model
  const {v,opening,late:second}=view
  // Do not allow an R5 feature to affect the early live decision.
  const pick=expert=>{
    const p={...policy,expert}
    const first=vote(p,n,v,opening,4)
    return first==='wait'?vote(p,n,v,second,5):first
  }
  const forecast=decisions(policy.weights,n,view)
  const rank=queue(index,n,view,win)
  const adaptive=rankFirst?rank:[...new Set(['marksman','pair',...rank])]
  return {fixed:pick('fixed'),seeded:pick('seeded'),learned:forecast.selected,
    first:vote(policy,n,v,opening,4),deferred:forecast.deferred,
    selected:pick(policy.expert),rank,adaptive}
}
