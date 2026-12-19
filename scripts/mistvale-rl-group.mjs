// Browser-side decoding for an unchanged recurrent policy. The menu bias
// is already included in each logit. Do not divide by class size again.
import {infer} from './mistvale-rl-actor.mjs'
import {menu,newTurn,record,random,sample,encode} from './mistvale-rl-menu.mjs'
import {observe} from './mistvale-rl-observe.mjs'

// Match actor.infer's row-major accumulation order and precision.
function project(x,m,out){
  const d=out.length
  if(m.length!==x.length*d)throw Error('RL projection shape')
  out.fill(0)
  for(let i=0;i<x.length;i++){
    const z=x[i]
    if(z!==0)for(let k=0,j=i*d;k<d;k++)out[k]+=z*m[j+k]
  }
}

export function groupedInfer(net,input,previous,options){
  const {state,features,bias}=input,{D,K,F}=net
  if(!options.length||options.length!==features.length||options.length!==bias.length)
    throw Error('RL grouped menu shape')
  // h and value depend only on state and the previous memory. Evaluate
  // one row with the original actor, then score the whole menu from h.
  const {h,value}=infer(net,{state,features:[features[0]],bias:[bias[0]]},previous,null)
  const context=new Float64Array(D),tmp=new Float64Array(D)
  project([1,...h],K,context)
  const scores=[]
  for(const [i,row] of features.entries()){
    project(row,F,tmp)
    let s=bias[i]
    for(let k=0;k<D;k++)s+=Math.tanh(tmp[k])*context[k]
    scores.push(s)
  }
  const max=Math.max(...scores),plain=scores.indexOf(max)
  // All probabilities have the same denominator. Keep the earliest
  // proposed class / action on ties, matching the greedy actor's order.
  let sum=0,best
  const groups=new Map()
  for(let i=0;i<scores.length;i++){
    const p=Math.exp(scores[i]-max),kind=options[i].kind
    sum+=p
    if(!groups.has(kind))groups.set(kind,{mass:0,index:i})
    const g=groups.get(kind)
    g.mass+=p
    if(scores[i]>scores[g.index])g.index=i
  }
  if(!Number.isFinite(sum+value))throw Error('Invalid RL forecast')
  for(const g of groups.values())if(!best||g.mass>best.mass)best=g
  const chosen=best.index
  // The logged action likelihood always refers to the original policy.
  return {h,chosen,plain,value,logp:scores[chosen]-max-Math.log(sum)}
}

export function groupedPlayer(M,net,{seed=1,cap=64,onDecision=null,onLimit=null}={}){
  const history={},proposals=random(seed^0xbde1a5)
  let hidden
  return initial=>{
    const turn=newTurn(initial)
    return {next(v=initial){
      const raw=menu(M,v,turn)
      if(raw.length===1){
        if(turn.n>=turn.limit)onLimit?.(v.round)
        return raw[0]
      }
      const options=sample(raw,proposals,cap)
      const input=encode(M,v,observe(M,v),turn,options,history)
      const y=groupedInfer(net,input,hidden,options)
      const a=options[y.chosen]
      onDecision?.({input,options,raw:raw.length,round:v.round,seat:v.seat,previous:hidden,...y})
      hidden=y.h
      record(turn,a)
      return a
    }}
  }
}
