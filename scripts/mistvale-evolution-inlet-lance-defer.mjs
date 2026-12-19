// Defer the entire turn to the original planner if a low-retaliation
// pincer is available. Re-enter the volley controller on future turns.
// A partially executed strike can invalidate the original town schedule.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {surge,plans} from './mistvale-evolution-inlet-lance-bank.mjs'
import {pincer} from './mistvale-evolution-inlet-lance-pincer.mjs'

export function defer(build){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M)),normal=build(M,ctx,base,record)
    let event,first=true
    const notify=e=>{if(first&&e.stage==='lance')event=e;else ctx.notify(e)}
    const volley=surge(()=>normal,plans.volley)(M,{...ctx,notify},base,record)
    return initial=>{
      const attack=volley(initial)
      let keep
      return {next(v=initial){
        if(keep)return keep.next(v)
        const a=attack.next(v)
        if(!first||!event)return a
        first=false
        if(pincer(P,v,event)){
          keep=normal(v)
          return keep.next(v)
        }
        ctx.notify(event)
        return a
      }}
    }
  }
}
