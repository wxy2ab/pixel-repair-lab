// Learn from every complete seat, keeping all executions in the same row.
// For job scheduling learn which second choices actually rescue first-arm
// failures and finish within the combined bill, rather than adding marginals.
import assert from 'node:assert/strict'
import {boost} from './mistvale-evolution-inlet-harbor-pair-continue.mjs'
import {inputs} from './mistvale-evolution-inlet-harbor-pair-policy.mjs'
import {family,orders,improves,search} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {playback} from './mistvale-evolution-inlet-shoal-learn.mjs'
import {routes} from './mistvale-evolution-inlet-jetty-policy.mjs'
import {actions} from './mistvale-evolution-inlet-jetty-actors.mjs'
const sum=(ts,f)=>ts.reduce((v,t)=>v+f(t),0)
// 'stores' also exists in the old multi-side menu with different behaviour.
export const encoded=k=>k==='base'?k:'jetty-'+k
const liveArms=actions.map(encoded)
const choices=liveArms.slice(1)
function prefer(history,keys,prior,point){
  const recent=history.slice(-12).flat()
  if(recent.length<54)return prior
  let high=0,selected=prior
  for(const k of keys){
    const byMap=Array.from(Map.groupBy(recent,t=>t.i).values(),rows=>sum(rows,t=>point(t,k)-point(t,prior)))
    const score=sum(byMap,t=>t)-.75*Math.sqrt(sum(byMap,t=>t*t))
    if(score>high){selected=k;high=score}
  }
  return selected
}
function clue(c,b){
  return {n:c.n,race:c.race,first:c.first,limited:+!!c.slots,goal:c.goal,city:c.city,fog:c.fog,
    win:b.win,timeout:b.timeout,rounds:b.rounds,actions:b.actions}
}
export function sample(t){
  const b=t.results.base
  // Search may use an earlier completed reference. No trace identifiers
  // or final outcomes from the decision terrain appear in the scheduler.
  const pairs={}
  for(const [k,y] of Object.entries(t.results)){
    if(k==='base')continue
    pairs[k]={gain:improves(b,y),bill:y.actions/b.actions}
  }
  return {clue:clue(t.c,b),pairs}
}
export function train(pages,names){
  const history=pages.flat(),signals=[]
  let misses=0,damage=0
  for(const t of history){
    if(!t.x||!t.m)continue
    const current=t.results[t.routes.auto],ref=t.results[t.routes.shoal]
    const found=t.calls.auto.hit
    const miss=!!(found&&!current.win&&t.results[found].win)
    const harm=!!(ref.win&&!current.win)
    misses+=+miss;damage+=+harm
    signals.push({x:inputs(names,t.c,t.x,t.m),w:(3/t.c.n)*(1+.35*miss+.6*harm),
      y:liveArms.flatMap(k=>{
        const y=t.results[k]
        return [+(!ref.win&&y.win),+(ref.win&&!y.win),+(!ref.timeout&&y.timeout),+(ref.timeout&&!y.timeout)]
      })})
  }
  const player=prefer(pages,['active','cautious'],'shoal',(t,k)=>{
    const v=t.results[t.routes[k]]
    return +v.win-.35*v.timeout
  })
  const planner=prefer(pages,['paired','expanded'],'old',(t,k)=>{
    const u=t.calls[k]
    return +!!u.hit*(t.results.base.win?1:1.2)-.02*u.spent/t.results.base.actions
  })
  const head=signals.length?{names,arms:liveArms,tree:boost(signals,
    {rounds:32,depth:signals.length<180?2:3,prior:14,step:.09,seed:167})}:null
  return {live:{head,player},planner,samples:history.map(sample),feedback:{misses,damage},n:history.length}
}
function weight(a,b){
  if(a.win!==b.win)return 0
  const penalty=.85*(a.goal!==b.goal)+.6*(a.n!==b.n)+.55*(a.limited!==b.limited)+
    .3*(a.city!==b.city)+.3*(a.race!==b.race)+.25*(a.fog!==b.fog)+.15*(a.first!==b.first)+
    .7*(a.timeout!==b.timeout)+Math.abs(Math.log(a.actions/b.actions))+.5*Math.abs(Math.log(a.rounds/b.rounds))
  return Math.exp(-penalty)
}
export function queue(samples,c,b,prior){
  const info=clue(c,b)
  const peers=samples.map(t=>({w:weight(t.clue,info),pairs:t.pairs})).filter(t=>t.w>.01)
  const baseline=prior[0]?.p??.12
  const old=new Map(prior.map(t=>[t.k,t]))
  const options=prior.map(t=>t.k).concat(choices)
  assert.equal(new Set(options).size,options.length)
  const items=options.map(k=>{
    const prior=old.get(k)??{p:.65*baseline,cost:1}
    let p=prior.p*4,cost=prior.cost*4,n=4
    for(const t of peers){
      const a=t.pairs[k]
      if(!a)continue
      n+=t.w;cost+=t.w*Math.min(3,a.bill)
      if(a.gain&&a.bill<=2)p+=t.w
    }
    return {k,p:p/n,cost:cost/n}
  })
  const score=a=>a.p/(.3+a.cost)**.55
  items.sort((a,z)=>score(z)-score(a))
  const expanded=items.slice()
  let best=-Infinity,first,second
  for(const a of items)for(const z of items){
    if(a===z)continue
    let extra=0,n=0
    for(const {w,pairs} of peers){
      const y=pairs[a.k],other=pairs[z.k]
      if(!y||!other)continue
      n+=w
      if(!y.gain&&other.gain&&y.bill+other.bill<=2)extra+=w
    }
    const expected=z.p*(1-a.p)*Math.max(0,Math.min(1,(2-a.cost)/z.cost))
    const value=a.p+.9*(extra+4*expected)/(4+n)-.035*a.cost
    if(value>best){best=value;first=a;second=z}
  }
  return {expanded,paired:[first,second,...items.filter(t=>t!==first&&t!==second)]}
}
export function exercise(model,control,t){
  const {c,x,m,paths,results}=t,b=results.base
  const live=routes(model.live,control.prior,c,x,m)
  const initial=orders(control.old.groups[family(c)],c,b)
  const variants=queue(model.samples,c,b,initial),calls={}
  for(const [k,order] of Object.entries({old:initial,...variants})){
    calls[k]=search(control.old,c,b,paths.base,control.rule,playback(t),order)
    if(calls[k].hit)assert.ok(improves(b,results[calls[k].hit]))
  }
  calls.auto=calls[model.planner]
  return {...t,routes:live,calls}
}
