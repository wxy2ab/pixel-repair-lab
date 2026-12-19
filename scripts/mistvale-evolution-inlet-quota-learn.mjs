import assert from 'node:assert/strict'
import {eligible,fixed,choose} from './mistvale-evolution-inlet-quota-policy.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'

// Search runs only after the original Shoal trajectory is complete.
// All methods get the same four alternatives, for at most 2x its length.
export const arms=['caravan','guild','line','foundry','base']
const pairs=arms.flatMap(a=>arms.filter(b=>b!==a).map(b=>[a,b]))
const ordered=(keys,prior)=>[...new Set([...keys,...arms])].filter(k=>k!==prior)
const win=(b,y)=>+y.win-(+b.win)
const quality=(b,y)=>+(b.win&&improves(b,y))-(+!!(y.win&&improves(y,b)))
export function tryOrder(b,keys,run){
  const cap=2*b.actions
  let paid=0
  const tried=[]
  for(const k of keys){
    if(paid>=cap)break
    const step=run(k,cap-paid)
    assert.ok(Number.isSafeInteger(step.paid)&&step.paid>0&&step.paid<=cap-paid)
    paid+=step.paid
    if(!step.y){
      assert.equal(paid,cap)
      return {paid,hit:null,tried,partial:k}
    }
    assert.equal(step.y.actions,step.paid)
    tried.push(k)
    if(improves(b,step.y))return {paid,hit:k,tried,partial:null}
  }
  return {paid,hit:null,tried,partial:null}
}
const reader=results=>(k,left)=>{
  const y=results[k]
  return y.actions<=left?{paid:y.actions,y}:{paid:left}
}
function value(b,s){
  return Number(!!s.hit)-.05*s.paid/(2*b.actions)
}
// Train paired rescue and polish priorities separately. The contextual
// scores shrink to the older population for this win/loss state.
function stratum(c,b){return [c.goal,Math.min(c.slots,2),c.first,+b.win].join('/')}
function observation(){return {weight:0,u:pairs.map(()=>0)}}
function add(group,w,utility){
  group.weight+=w
  utility.forEach((u,j)=>group.u[j]+=u*w)
}
function finish(group,parent,n){
  return group.u.map((v,j)=>(v+n*(parent?.[j]??0))/(n+group.weight))
}
export function train(history){
  const residual=[0,1].map(()=>({maps:new Set(),weight:0,score:0}))
  const groups={},wide=[observation(),observation()]
  for(const {c,results,prior,i} of history){
    if(!c.slots)continue
    const b=results[prior],arm=fixed(c,prior),w=3/c.n
    if(eligible(c)&&arm!==prior){
      const y=results[arm],g=residual[c.first]
      const d=win(b,y),late=+y.timeout-(+b.timeout)
      g.maps.add(i);g.weight+=w
      g.score+=w*(d-.15*+(d<0)-.1*late+.04*quality(b,y))
    }
    const run=reader(results)
    const utility=pairs.map(p=>value(b,tryOrder(b,ordered(p,prior),run)))
    const index=stratum(c,b)
    add(groups[index]??=observation(),w,utility)
    add(wide[+b.win],w,utility)
  }
  const margin=residual.map(g=>g.maps.size<8?0:(g.score-1)/(12+g.weight))
  const global=wide.map(g=>finish(g,null,1))
  const local=Object.fromEntries(Object.entries(groups).map(([k,g])=>[k,finish(g,global[+k.at(-1)],25)]))
  return {live:{margin},support:residual.map(t=>t.maps.size),search:{global,local}}
}
export function ranking(model,c,b,prior,live){
  const scores=model.local[stratum(c,b)]??model.global[+b.win]
  const score=(p,j)=>scores[j]+(p[0]===live ? .015 : 0)
  let best=-Infinity,keys
  pairs.forEach((p,j)=>{
    if(p.includes(prior))return
    const x=score(p,j)
    if(x>best){best=x;keys=p}
  })
  assert.ok(keys)
  return ordered(keys,prior)
}
export function evaluate(model,{i,c,seat,prior,results}){
  const live=choose(model.live,c,prior),b=results[prior]
  const routes={base:'base',prior,fixed:fixed(c,prior),live}
  const search={}
  if(c.slots){
    const run=reader(results)
    for(const [k,order] of Object.entries({
      fixed:ordered([],prior),
      learned:ranking(model.search,c,b,prior,null),
      guided:ranking(model.search,c,b,prior,live)
    })){
      const result=tryOrder(b,order,run)
      search[k]={order,...result}
    }
  }
  return {i,seat,c,results,routes,search}
}
export function stats(rows){
  const live={},search={}
  for(const k of ['base','prior','fixed','live']){
    const s=live[k]={wins:0,timeout:0,changed:0,gain:0,lost:0,better:0,worse:0}
    for(const t of rows){
      const b=t.results[t.routes.prior],y=t.results[t.routes[k]]
      s.wins+=+y.win;s.timeout+=+y.timeout;s.changed+=+(t.routes.prior!==t.routes[k])
      s.gain+=+(win(b,y)>0);s.lost+=+(win(b,y)<0)
      s.better+=+(quality(b,y)>0);s.worse+=+(quality(b,y)<0)
    }
  }
  let budget=0,eligibleSeats=0
  for(const t of rows){
    if(!t.c.slots)continue
    const b=t.results[t.routes.prior]
    budget+=2*b.actions;eligibleSeats++
    for(const [k,r] of Object.entries(t.search)){
      const s=search[k]??={hits:0,rescue:0,polish:0,first:0,paid:0,partial:0}
      s.paid+=r.paid;s.partial+=+!!r.partial
      if(!r.hit)continue
      s.hits++;s.first+=+(r.tried.length===1)
      s[b.win?'polish':'rescue']++
    }
  }
  return {seats:rows.length,maps:new Set(rows.map(t=>t.i)).size,eligibleSeats,live,search,budget}
}
