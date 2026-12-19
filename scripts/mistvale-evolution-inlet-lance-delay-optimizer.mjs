// The game policy never receives a result. The optimizer alone can use
// an already completed match to choose a different continuation.
import {eligible,menu,observe,vector,decide,score} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {exportPolicy,advance} from './mistvale-evolution-inlet-lance-delay-learn.mjs'
import {better,update} from './mistvale-evolution-inlet-lance-market-learn.mjs'
const dot=(w,x)=>w.reduce((s,v,i)=>s+v*x[i],0)
const diff=(a,b)=>+a.win- +b.win-.18*(+a.timeout- +b.timeout)
  +.025*(a.win&&b.win?+better(b,a)- +better(a,b):0)
function empty(n){
  const w=Array(n).fill(0)
  return {w,C:w.map((_,i)=>w.map((_,j)=>i===j?1/(i?160:22):0)),count:0}
}
const flags=a=>menu.map(b=>+(b===a))
function factors(stats,raw,base,arm){
  const x=vector(stats,raw),u=flags(base),v=flags(arm)
  return [1,...u,...v,...u.flatMap(k=>v.map(j=>k*j)),...v.flatMap(a=>x.slice(1).map(t=>a*t))]
}
export function init(player){
  const {keys,mean,scale}=player.stats
  const indices=keys.flatMap((k,i)=>!k.includes('/')||k.startsWith('role/')||
    ['change/army_hp','change/enemy_n','late/shop_gold','late/shop_heroLack',
      'late/matrix_risk','late/matrix_debuffs','late/army_bonus','late/contactCover'].includes(k)?[i]:[])
  const sub=v=>indices.map(i=>v[i])
  const stats={keys:sub(keys),mean:sub(mean),scale:sub(scale)}
  return {player,stats,search:[empty(3*indices.length+16),empty(3*indices.length+16)],
    experience:0,dry:0,explorations:0,feedback:0}
}
export function teachSearch(state,view,results,w){
  const raw=observe(view),b=view.incumbent,r=results[b]
  if(!r||menu.some(a=>!results[a]))throw Error('Only a full triple can train this model')
  const arms=menu.filter(a=>a!==b)
  const [x,y]=arms.map(a=>factors(state.stats,raw,b,a))
  // The active arm gets its own context coefficients. Difficulty shared
  // across candidates informs their common intercept, not their ordering.
  const head=state.search[+r.win]
  const hit=arms.map(a=>+better(r,results[a]))
  for(const [j,z] of [x,y].entries())update(head,z,hit[j],w)
  state.experience++
}
export function order(state,view,parent){
  const b=view.incumbent,raw=observe(view),head=state.search[+parent.win]
  const values=score(exportPolicy(state.player),raw)
  const arms=menu.filter(a=>a!==b).map(arm=>{
    const z=factors(state.stats,raw,b,arm)
    const radius=Math.sqrt(Math.max(0,dot(z,head.C.map(row=>dot(row,z)))))
    const value=dot(head.w,z),live=values[arm]
    return {arm,live,value,radius,rank:value+live*(parent.win?.18:.75)+radius*(state.dry>=4?.6:.04)}
  })
  const ranked=arms.slice().sort((a,b)=>b.rank-a.rank)
  return {trained:ranked[0].arm,live:arms.slice().sort((a,b)=>b.live-a.live)[0].arm,
    fixed:arms[0].arm,details:ranked}
}
export function lockViews(state,policy,views,j){
  const rolling=exportPolicy(state.player)
  const seats=views.flatMap((v,k)=>eligible(v)?[k]:[])
  // One complete three-way observation per eligible map, chosen before
  // seeing any result. Partial panels contribute no labels to regression.
  const probe=seats.length?seats[(Math.imul(j,2654435761)>>>0)%seats.length]:null
  const routes=views.map(v=>({keep:v.incumbent,frozen:decide(policy,v),rolling:decide(rolling,v)}))
  return {probe,routes,rolling}
}
export function adapt(state,v,q){
  const {results,order}=q
  if(menu.some(a=>!results[a]))throw Error('Missing continuation')
  const r=results[v.incumbent]
  const hit=better(r,results[order.trained])
  state.dry=hit?0:state.dry+1
  if(state.dry===4)state.explorations++
  teachSearch(state,v,results,1)
  const labels=Object.fromEntries(menu.map(a=>[a,menu.reduce((s,b)=>s+diff(results[a],results[b]),0)/menu.length]))
  advance(state.player,observe(v),labels,5)
  state.feedback++
}
