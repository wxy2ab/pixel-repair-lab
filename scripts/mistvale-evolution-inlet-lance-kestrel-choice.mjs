import {predict,decide as select} from './mistvale-evolution-inlet-shoal-value.mjs'
import {common,route} from './mistvale-evolution-inlet-lance-routing.mjs'
import {observe,vector} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {begin,finish,recruit,initial,keyed} from './mistvale-evolution-inlet-lance-kestrel-policy.mjs'

export const variants=['keep','base','net','routed','late','neural','together','gated','field','guard']
export function prepare(map,v){
  const {c,x,incumbent}=v
  if(!x||!c.slots)return null
  const pred=predict(map,c,x),net=select(pred,common)
  return {pred,net,routed:route(c,net),incumbent}
}
export function opening(s,v,context,method){
  if(!context)return v.incumbent
  const {net,routed,incumbent:b}=context
  if(method==='keep'||method==='late')return b
  if(method==='base')return 'base'
  if(method==='net'||method==='neural')return net
  if(method==='together'||method==='routed')return routed
  const table=begin(s.table,v,'field')
  if(method==='field')return table
  if(method==='gated')return initial(table)===initial(routed)?routed:b
  if(method==='guard')return initial(net)===initial(table)?net:initial(net)===initial(routed)?routed:b
  throw Error('Bad Kestrel rule')
}
export function close(s,v,a,method){
  if(!recruit.includes(a)||!v.c.slots||!v.x||['keep','base','net','routed'].includes(method)||!v.now)return a
  if(method==='field')return finish(s.table,v,a,'field')
  const input={...v,incumbent:a}
  // Same margin as Starling, applied to the incumbent on the elected
  // common prefix. Duels have a separate fit from multiplayer games.
  return agreed(s.pairs[v.c.n===2?'duel':'ffa'],input)
}
export function propose(s,v,context){
  const starts=keyed(variants,k=>opening(s,v,context,k))
  const moves=keyed(variants,k=>close(s,v,starts[k],k))
  const active=s.active[v.c.n]
  moves.auto=moves[active]
  return {moves,starts,active}
}
export function agreed(p,v){
  const b=v.incumbent,x=vector(p,observe(v))
  function gain(a,k){
    if(a===k)return 0
    const w=p.w[a+'/'+k],t=w??p.w[k+'/'+a]
    if(t.length!==x.length)throw Error('Bad pair model')
    const score=t.reduce((s,u,i)=>s+u*x[i],0)
    if(!Number.isFinite(score))throw Error('Nonfinite estimate')
    return w?score:-score
  }
  const votes=keyed(recruit,a=>recruit.reduce((s,k)=>s+gain(a,k)/3,0))
  function best(f){
    let a=b,score=.025
    for(const k of recruit)if(f(k)>score){score=f(k);a=k}
    return a
  }
  const direct=best(a=>gain(a,b)),pooled=best(a=>votes[a]-votes[b])
  return direct===pooled?direct:b
}
