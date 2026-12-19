import {optionDecision} from './mistvale-rl-options-live.mjs'
import {choose} from './mistvale-rl-options-policy.mjs'
import {harborCore} from './mistvale-evolution-inlet-lance-harbor-live.mjs'
import {player as duet} from './mistvale-evolution-inlet-duet-policy.mjs'

// The same single controller resides behind the attack and move adapters.
// A delayed recruitment decision may be made only on the common opening.
export function compose(kit,weights,model,onPick=()=>{}){
  const {observe,pick,actor}=kit
  const branch=(arm,group)=>actor(group,arm,{player:weights.player,model:weights.selector})
  const campaign=(M,ctx,base,record)=>{
    let start
    return v=>{
      if(!start){
        const c=observe(v)
        if(!c)start=base
        else{
          const fallback=pick(weights,c)
          let seen
          const arm=optionDecision(choose,model.opening,M,v,c,fallback,e=>{
            seen=e
            onPick(e)
          },weights)
          if(model.harbor&&c.slots&&arm===fallback&&['base','guild','line'].includes(arm)){
            const report=e=>record(e.window==='opening'?{...e,...seen}:e)
            start=harborCore(M,ctx,base,report,weights,model.harbor,{observe,pick},branch)
          }else{
            const group=[c.goal,c.slots?'limited':'open',c.n].join('/')
            record({stage:'routing',window:'opening',round:1,...seen})
            start=arm==='base'?base:branch(arm,group)(M,ctx,base,record)
          }
        }
      }
      return start(v)
    }
  }
  return (M,ctx,base,record)=>{
    let driver
    return v=>{
      if(!driver){
        const controller=model.duet&&v.config.sides===3?duet(campaign,model.duet):campaign
        driver=controller(M,ctx,base,record)
      }
      return driver(v)
    }
  }
}
