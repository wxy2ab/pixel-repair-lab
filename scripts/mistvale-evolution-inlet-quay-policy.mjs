// First activation only. Inputs stop at the public opening and the names
// of two playable strategies. No outcome, trajectory, map or search state.
import {family} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {estimate,inputs} from './mistvale-evolution-inlet-harbor-pair-policy.mjs'

export function pair(arms,a,b,sign){
  if(a===b||!arms.includes(a)||!arms.includes(b))throw Error('Invalid alternatives')
  return arms.map(k=>k===a?1:k===b?sign:0)
}

export function predict(group,v,a,b){
  const {arms,flip,direction}=group
  const f=estimate(flip,pair(arms,a,b,1).concat(v))[0]
  const score=(x,y)=>estimate(direction,pair(arms,x,y,-1).concat(v))[0]
  // Exchanging the two strategies leaves flip unchanged and reverses direction.
  const p=.5+.5*(score(a,b)-score(b,a))
  return {arm:a,flip:f,direction:p,gain:f*p,loss:f*(1-p)}
}

export function forecast(model,prior,c,x,m){
  const anchor=pick(prior,c),options=[]
  if(!x||!m)return {anchor,options}
  if(m.round!==1)throw Error('Expected the first public activation')
  const v=inputs(model.names,c,x,m),group=model.groups[family(c)]
  for(const k of group.arms)if(k!==anchor)options.push(predict(group,v,k,anchor))
  return {anchor,options}
}

export function choose({anchor,options},rule){
  if(rule.keep)return anchor
  let best=rule.margin,arm=anchor
  for(const a of options){
    const score=a.gain-(1+rule.risk)*a.loss
    if(score>best){best=score;arm=a.arm}
  }
  return arm
}
