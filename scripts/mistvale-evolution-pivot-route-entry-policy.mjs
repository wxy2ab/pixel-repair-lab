// An alternative before contact. Reverse the choice between two credible
// fronts. Without such a choice, retain the first group movement refill
// but turn over to the ordinary combined-arms commander immediately after.
import {detach} from './mistvale-evolution-detach-route-policy.mjs'

export function route(M,ctx,model,k,log){
  if(!['fork','trim'].includes(k))throw Error('Unknown initial route')
  let released=false
  const start=detach(M,ctx,model,k==='fork'?'flank':'sever',log)
  return live=>{
    if(released)return ctx.fallback(live)
    const drive=start(live)
    let ordinary
    return {next(v=live){
      if(released){
        ordinary??=ctx.fallback(v)
        return ordinary.next(v)
      }
      const a=drive.next(v)
      if(a.kind==='use'&&a.item==='tailwind'&&(k==='trim'||!log.some(t=>t.assignment!=null))){
        released=true
        log.push({cut:true,round:v.round})
      }
      return a
    }}
  }
}
