// Rank two experiments using only public opening features, known reference
// games and already paid results. Training candidates must come from a
// closed earlier panel. Only the training side may inspect alternatives.
import assert from 'node:assert/strict'
import {improves} from './mistvale-evolution-estuary-learn.mjs'

export const experts=['pair','rare','tempo','local','joint']
export const rule=g=>g.split('/').slice(0,2).join('/')
const sum=a=>a.reduce((s,x)=>s+x,0)
const clamp=x=>Math.min(1,Math.max(0,x))
const eq=(a,b)=>Number(a.hash===b.hash)
const dist=(a,b)=>sum(a.map((x,j)=>Math.abs(x-b[j])))/a.length
export function opening(x){
  return !x?null:[x.city,x.rich/2,x.full,x.fog/2,x.first,x.size/52,x.gap/48,x.team/8,
    x.ranged/4,x.heal/12,x.free/6,x.gold/100,x.income/12,x.cover/45,x.obstacles/30,
    x.fronts/3,x.shooters/5,x.known/100,x.orders/5,x.stock_gem/5,x.stock_metal/12].map(clamp)
}
export function profile(y,p){
  const r=Math.max(1,p.active),k=Math.max(1,p.shots)
  return [Number(y.timeout),r/25,y.losses/Math.max(5,r),Number(!p.first),p.first/14,
    (r-p.last)/r,p.peak/8,p.burst/3,p.focus/5,p.hitters/k,p.early/8,
    p.shots/(r*3),p.unused/r,p.quick/5,p.recruits/r,p.heroes/3,p.build/10,p.trade/10,
    p.orders/r,p.wards/r,p.horns/3,p.boost/8,p.raised/4,p.leader/60,
    p.bodies/10,Number(p.fallen>0),p.fallen/22].map(clamp)
}
export function materialize(y,p){
  const {hash,win,timeout,rounds,losses}=y
  const f=profile(y,p)
  assert.ok(f.every(Number.isFinite))
  return {hash,win,timeout,rounds,losses,f}
}
export function precedent(t){
  const {group,index,opening,gate,outcomes}=t
  // Renumber hashes locally. Cross-map identity is never a match feature.
  const ids=new Map(),arms={}
  for(const [a,y] of Object.entries(outcomes)){
    if(!ids.has(y.hash))ids.set(y.hash,ids.size)
    arms[a]={...y,hash:ids.get(y.hash)}
  }
  return {index,group,opening,gate,arms}
}
function compatible(g,h){
  return g===h||rule(g)===rule(h)&&!g.startsWith('leaders/open/')||
    g.includes('/limited/')&&h.includes('/limited/')||
    g.startsWith('leaders/open/')&&h.startsWith('leaders/open/')&&!g.endsWith('/2')&&!h.endsWith('/2')
}
export function fit(cases,index){
  assert.ok(cases.every(t=>t.index<index),'Future case in rescue model')
  return {index,records:cases.map(precedent)}
}
// Estimating coverage of a *set* of two trials avoids paying twice for
// near-equivalent executions. Give partial extra credit for a win with
// no substitute in the available menu, not for a lucky duplicated trace.
function training(model,q,base,first){
  const {group:g,active,arms,opening:x}=q
  const rows=[]
  for(const t of model.records){
    if(!compatible(g,t.group))continue
    const b=t.arms[active]
    if(!b||b.win!==base.win||!arms.every(a=>t.arms[a]))continue
    const r=first?t.arms[first.arm]:null
    const previous=r&&improves(b,r)
    const hit={},labels=new Set()
    for(const a of arms){
      const y=t.arms[a]
      hit[a]=improves(b,y)
      if(hit[a])labels.add(y.hash)
    }
    const match=g===t.group?1:rule(g)===rule(t.group)?.32:.09
    const context=x&&t.opening?dist(x,t.opening):.2
    const near=Math.exp(-6*context)
    const pace=Math.exp(-5*dist(base.f,b.f))*(base.timeout===b.timeout?1:.4)
    const response=first?Math.exp(-4*dist(first.result.f,r.f))*
      (improves(base,first.result)===previous?1:.18)*(eq(first.result,base)===eq(r,b)?1:.4):1
    const gate=q.gate===t.gate?1:.25
    const w=match*gate
    // Zero signal when no available trial can improve. Such cases still
    // count for predicting duplicate actions and repeated timeouts.
    const unique=labels.size===1
    const weights=[w,w,w*pace*response,w*near,w*pace*near*response]
    rows.push({b,r,previous,hit,unique,weights,arms:t.arms})
  }
  return rows
}
export function choose(model,q,base,first,distribution){
  assert.equal(model.index,q.index)
  const choices=q.arms.filter(a=>a!==first?.arm)
  assert.ok(choices.length>0&&!choices.includes(q.active))
  assert.ok(distribution.length===experts.length&&distribution.every(x=>x>=0)&&sum(distribution)>0)
  const rows=training(model,q,base,first)
  const mass=experts.map((_,i)=>sum(rows.map(t=>t.weights[i])))
  const scores={}
  for(const a of choices){
    let best=-Infinity
    for(const partner of first?[null]:choices.filter(k=>k!==a)){
      const totals=experts.map(()=>0)
      for(const t of rows){
        const one=t.arms[a],two=t.arms[partner??first.arm]
        const ok=t.hit[a],both=partner?t.hit[partner]:t.previous
        const found=first?(both?Number(improves(two,one)):+ok):Number(ok||both)+.18*ok
        const penalty=.07*eq(one,t.b)+.1*eq(one,two)+.03*Number(one.timeout)
        for(let j=0;j<totals.length;j++){
          if(!distribution[j])continue
          const rare=j===1||j===4
          totals[j]+=t.weights[j]*(found*(rare&&t.unique?2:1)-penalty)
        }
      }
      const score=sum(totals.map((v,i)=>distribution[i]*v/(mass[i]||1)))
      best=Math.max(best,score)
    }
    scores[a]=best
  }
  return choices.sort((a,b)=>scores[b]-scores[a])[0]
}
export function attempt(model,q,read,weights){
  assert.ok(q.arms.length>1&&new Set(q.arms).size===q.arms.length)
  const baseline=read(q.active)
  const arm=choose(model,q,baseline,null,weights)
  const result=read(arm)
  const second=choose(model,q,baseline,{arm,result},weights)
  return [arm,second]
}

// Reweight the previously scored experts by distinct batch, not by
// individual commands. A prolonged deficit shortens the memory for that
// rule; no losing implementation or strategy is ever removed.
export function mixture(history,index,group,won){
  const events=history.filter(t=>t.won===won)
  assert.ok(events.every(t=>t.index<index))
  const folds=Map.groupBy(events,t=>t.index)
  const daily=[]
  for(const [day,ts] of folds){
    const xs=ts.filter(t=>rule(t.group)===rule(group))
    if(!xs.length)continue
    const value=(a,k)=>sum(a.map(t=>Number(t.evals[k].hit)-Number(t.evals.trained.hit)))
    const deltas=experts.map(k=>value(xs,k)+.2*value(ts,k))
    daily.push({day,deltas,local:value(xs,'joint')})
  }
  const miss=daily.length>=3&&daily.slice(-3).every(d=>d.local<=0)&&daily.slice(-3).some(d=>d.local<0)
  const decay=miss?.6:.94
  const scores=experts.map((_,i)=>daily.reduce((s,d)=>s*decay+d.deltas[i],0))
  const exp=scores.map(v=>Math.exp((v-Math.max(...scores))*.55))
  const weights=exp.map(v=>.04+.8*v/sum(exp))
  return {weights,miss,days:daily.length}
}
