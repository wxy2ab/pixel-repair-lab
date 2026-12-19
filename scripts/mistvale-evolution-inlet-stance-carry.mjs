// Test the same attack with two switches: move beforehand and restart the
// controller afterwards. The remaining commands are always issued live.
import {offers,select} from './mistvale-evolution-inlet-stance-policy.mjs'

export function carry(build,model,{mode='resume',limit=1}={}){
  if(!['reset','resume'].includes(mode)||![1,4].includes(limit))throw Error('Unknown stance experiment')
  return (M,ctx,base,record)=>{
    const pending=[]
    const start=build(M,{...ctx,notify:e=>pending.push(e)},base,record)
    let changed=0
    return initial=>{
      let turn=start(initial),shot
      return {next(v=initial){
        if(shot){
          const a=shot
          shot=null
          if(M.preview(M.v4Visible(v),a.id,a.target,a.attack)){
            ctx.notify({stage:'stance-fire',round:v.round,action:a})
            return a
          }
          // The arrival changed what is known or possible. Replan from
          // the real position instead of completing a stale prediction.
          turn=null
        }
        turn??=base(v)
        const a=turn.next(v)
        if(changed<limit&&a?.kind==='attack'){
          const e=offers(M,v,a)
          const pick=e&&(changed?{index:0}:select(model,e))
          if(pick){
            changed++
            if(mode==='resume'){
              const t=e.orders[pick.index]
              pending.length=0
              ctx.notify({stage:'stance',round:v.round,action:t.action,prior:a,shot:e.shot,
                style:t.style,index:pick.index,trade:t.trade,safety:t.safety})
              shot=e.shot
              return t.action
            }
            turn=null
          }
        }
        for(const event of pending)ctx.notify(event)
        pending.length=0
        return a
      }}
    }
  }
}
