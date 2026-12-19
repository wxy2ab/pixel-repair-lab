// Two paid trials. For each possible first plan, learn its chance of
// immediate improvement and the residual return of each second plan given
// the first one's observed failure mode. A plan with imperfect immediate
// win rate can still lead to a better pair. No unrequested trial is read.
import {available,improves} from './mistvale-evolution-estuary-learn.mjs'
import assert from 'node:assert/strict'

const sum=(xs,f)=>xs.reduce((n,t)=>n+Number(f(t)),0)
const band=r=>r.timeout?'timeout':r.rounds<9?'early':r.rounds<14?'middle':'late'
const signal=(b,r)=>r.hash===b.hash?'same':improves(b,r)?'gain':r.timeout?'timeout':
  r.win?'trade':r.rounds<b.rounds?'early':r.losses>b.losses?'costly':r.rounds===b.rounds?'sameTime':'survived'
export function context(q,b){
  return {players:q.players,fog:q.fog,size:q.size,mode:q.mode,richness:q.richness,phase:band(b),won:b.win,
    losses:Math.min(3,Math.floor(b.losses/2)),pace:Math.min(4,Math.floor(b.actions/100))}
}
export function distill(data){
  return data.map(t=>{
    const {base:b,...actions}=t.results
    const path=new Map([[b.hash,0]])
    const effects={}
    for(const [k,r] of Object.entries(actions)){
      if(!path.has(r.hash))path.set(r.hash,path.size)
      effects[k]={outcome:signal(b,r),path:path.get(r.hash)}
    }
    return {x:context(t,b),effects}
  })
}
function weight(a,b){
  return (a.players===b.players?1.8:1)*(a.phase===b.phase?1.5:1)*
    (a.losses===b.losses?1.3:1)*(a.pace===b.pace?1.3:1)*(a.size===b.size?1.3:1)*
    (a.mode===b.mode?1.25:1)*(a.richness===b.richness?1.15:1)
}
const top=xs=>xs.sort((a,b)=>b.value-a.value)[0]
export function plan(search,x){
  const names=available(x.fog)
  const data=search.filter(t=>t.x.fog===x.fog&&t.x.won===x.won)
  const rows=data.map(t=>({...t,w:weight(x,t.x)}))
  const mass=sum(rows,t=>t.w)
  const priority=[]
  for(const arm of names){
    const remaining=names.filter(a=>a!==arm)
    const failures=rows.filter(t=>t.effects[arm].outcome!=='gain')
    const hits=mass-sum(failures,t=>t.w)
    const value=(t,k)=>t.effects[k].outcome==='gain'?1:
      (t.effects[k].path&&t.effects[k].path!==t.effects[arm].path) ? .025 : 0
    const prior=remaining.map(k=>({arm:k,value:sum(failures,t=>t.w*value(t,k))/(sum(failures,t=>t.w)+5)}))
    const fallback=top(prior).arm
    const reply={gain:fallback}
    let residual=0
    for(const [event,group] of Map.groupBy(failures,t=>t.effects[arm].outcome)){
      const support=sum(group,t=>t.w)
      const pick=top(prior.map(({arm:k,value:p})=>({arm:k,value:
        (sum(group,t=>t.w*value(t,k))+24*p)/(support+24)})))
      reply[event]=pick.arm
      residual+=support*pick.value
    }
    priority.push({arm,hits,residual,mass,reply,fallback,value:(1.08*hits+residual)/(mass+10)})
  }
  const pick=top(priority)
  return {arm:pick.arm,reply:pick.reply,fallback:pick.fallback,priority}
}
export function probe(search,q,b,run){
  const decision=plan(search,context(q,b)),first=run(decision.arm)
  const event=signal(b,first),second=decision.reply[event]??decision.fallback
  assert.notEqual(second,decision.arm)
  const other=run(second)
  let best=b
  const seen=new Set([b.hash])
  const history=[[decision.arm,first],[second,other]].map(([arm,r])=>{
    const better=improves(best,r),different=!seen.has(r.hash)
    if(better)best=r
    seen.add(r.hash)
    return {arm,better,different,hash:r.hash,effect:signal(b,r),best:best.hash}
  })
  return {history,better:improves(b,best),best}
}
