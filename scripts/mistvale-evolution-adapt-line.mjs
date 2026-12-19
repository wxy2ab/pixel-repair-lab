// Ablation of the role used for defensive redeployment. No changes to
// the trigger strength, normal commander or post-movement handoff.
import {evaluate} from './mistvale-evolution-adapt-situation.mjs'
import {changes,posture} from './mistvale-evolution-adapt-play.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {following} from './mistvale-evolution-pressure-hold.mjs'
export const eligible=role=>['guard','front','recover'].includes(role)
export function controlled(M,ctx,intent,record){
  const P=masked(M),base=staged(P,ctx,intent,'both')
  let last
  return finish(M,ctx,live=>{
    const state=evaluate(P,live,last),plan=posture(state,live.gold.length,'guard')
    const note={round:state.round,change:changes(last,state),sent:[],
      proposal:state.deployment,protect:plan.protect}
    record(note)
    last=state
    let driver=base(live)
    const a=state.move
    let arm=plan.protect&&eligible(state.deployment.role)
    return {next(v=live){
      if(arm){
        arm=false
        const u=v.units.find(t=>!t.side&&t.id===a.id)
        if(u&&!u.acted&&M.moves(v,a.id,false).some(p=>!p.z&&p.x===a.x&&p.y===a.y)){
          const order={action:a,stage:'adapt-line',round:v.round}
          note.sent.push(order)
          ctx.notify(order)
          driver=null
          return a
        }
      }
      driver??=following(M,ctx,{id:a.id,round:v.round},v,{planning:0,released:[]})
      return driver.next(v)
    }}
  },()=>{})
}
