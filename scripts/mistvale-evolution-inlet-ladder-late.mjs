// Hold the first coordination opportunity and compare later contact.
// Ranking may inspect the reference trajectory offline. The deployable
// variant below re-evaluates the threshold at each public decision.
import {primary,replace} from './mistvale-evolution-inlet-ladder-policy.mjs'
import {inspect} from './mistvale-evolution-inlet-ladder-volley.mjs'
export function eligible(event){
  const a=event.options[0]
  return a.allyKill>=.85&&a.allyLoss<=.025&&a.saved>=3&&a.finish>=-.025
}
export function late(build,model){
  const single=primary(build,model)
  return (M,ctx,base,record)=>{
    let used=false,after=21,index=-1
    const pending=[],start=single(M,{...ctx,notify:e=>pending.push(e)},base,record)
    return live=>{
      let turn=start(live)
      return {next(v=live){
        turn??=base(v)
        const a=turn.next(v)
        if(pending.some(t=>t.stage==='watchtower'))after=Math.min(after,v.round)
        if(!used&&v.round>after&&a?.kind==='attack'){
          const event=inspect(M,v,a)
          if(event){
            index++
            if(index>0&&eligible(event)){
              const action=replace(event)
              pending.length=0
              ctx.notify({stage:'ladder',action,mode:'handoff',ordinal:index,round:v.round,event})
              used=true;turn=null
              return action
            }
          }
        }
        for(const e of pending)ctx.notify(e)
        pending.length=0
        return a
      }}
    }
  }
}
