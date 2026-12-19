// The learned live controller decides once, at the public post-shot
// boundary. The diagnostic pass and all search heads stay offline.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {decision} from './mistvale-evolution-crossfire-policy.mjs'
import {play} from './mistvale-evolution-crossfire-learn.mjs'

export function pilot(M,ctx,intent,weights,record=()=>{}){
  const P=masked(M),start=finish(M,ctx,staged(P,ctx,intent,'both'),()=>{})
  let chosen=false
  return v=>{
    let driver=start(v),pending=null,after=null
    if(chosen||v.round>35)return driver
    const send=(action,name)=>{
      ctx.notify({round:v.round,action,stage:'response-'+name})
      return action
    }
    return {next(live=v){
      if(!chosen&&after?.kind==='attack'){
        const p=decision(P,live,after.id)
        if(p){
          chosen=true
          const use=play(weights,p,live.gold.length)
          record({choice:use,proposal:p})
          if(use==='hunt'){
            driver=null
            pending=p.hunt.attack
            if(p.hunt.move)return send(p.hunt.move,'hunt')
          }
        }
      }
      if(pending){
        const a=pending
        pending=null
        if(M.preview(P.v4Visible(live),a.id,a.target,a.attack))return send(a,'hit')
      }
      driver??=ctx.fallback(live)
      after=driver.next(live)
      return after
    }}
  }
}
