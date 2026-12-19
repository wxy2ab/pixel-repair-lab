// Same economic switch, same handoff as supply-first. Give a second
// formation permission to act only after the first one is complete.
import {tandem} from './mistvale-evolution-duty-tandem.mjs'
import {supply} from './mistvale-evolution-duty-supply.mjs'

export function paired(M,ctx,model){
  let switched=false
  const economy=supply(M,{...ctx,notify:e=>{
    switched=true
    ctx.notify(e)
  }},model,'supply')
  const lines=tandem(M,{...ctx,notify:e=>{
    ctx.notify({...e,formationStart:!!e.opening,opening:false})
  }},model)
  return live=>switched?lines(live):economy(live)
}
