// A single, public-board intervention. No search features involving the
// parent trajectory, outcome, IDs, command position, seed or future round.
import {features,alternatives} from './mistvale-evolution-inlet-watchtower-choice.mjs'
import {intervene} from './mistvale-evolution-inlet-watchtower-driver.mjs'
import {decide} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {value} from './mistvale-evolution-inlet-selfplay-policy.mjs'

export const width=49
export function vector(c,e,k){
  const a=e.options[e.index],t=e.options[e.picks[k]],x=features(c,e,k)
  const kill=t.kill-a.kill,safe=a.loss-t.loss
  const more=[a.commander,t.commander,t.healer,t.ranged,t.hero,t.kill,t.loss,
    kill*t.healer,kill*t.ranged,kill*t.hero,kill*(a.commander-t.commander),
    safe*e.hp/60,+(e.role==='armor'),+(e.role==='bow'),+(e.role==='line'),+(e.role==='healer')]
  const v=x.concat(more.map(n=>Math.min(2,Math.max(-2,n))))
  if(v.length!==width||!v.every(Number.isFinite))throw Error('Invalid public battle features')
  return v
}
export function pick(model,c,e){
  let best=model.margin,choice=null
  for(const k of alternatives(e)){
    const score=value(model.weights,vector(c,e,k))
    if(score>best){choice=k;best=score}
  }
  return choice
}
export function player(build,model){
  return (M,ctx,base,record)=>{
    let choice=null
    return intervene(build,()=>choice,(M,v,a)=>{
      const e=decide(M,v,a)
      choice=e&&pick(model,v.config,e)
      return choice?e:null
    })(M,ctx,base,record)
  }
}
