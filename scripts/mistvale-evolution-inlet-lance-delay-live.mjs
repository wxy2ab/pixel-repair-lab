// One instance per seat and match. Both observations are taken inside
// the public-view wrapper, before the first command of the given turn.
import {board as opening} from './mistvale-evolution-inlet-shoal-board-view.mjs'
import {board as windowBoard} from './mistvale-evolution-inlet-shoal-window-view.mjs'
import {decide} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {launch,observe} from './mistvale-evolution-inlet-shoal-web-policy.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {controller} from './mistvale-evolution-inlet-roster.mjs'

// The signed browser shell supplies its own matching Shoal dispatcher and
// guild/line factories. Both paths share this timing and selection logic.
export function delayCore(M,ctx,base,record,weights,policy,shoal,branch){
  const allowed=arm=>arm==='base'||arm==='guild'||arm==='line'
  let turn,pending,group
  const start=arm=>arm==='base'?base:branch(arm,group)(M,ctx,base,record)
  return v=>{
    if(!turn){
      const c=shoal.observe(v)
      if(!c)turn=base
      else{
        group=[c.goal,c.slots?'limited':'open',c.n].join('/')
        const incumbent=c.slots?shoal.pick(weights,c):null
        if(!allowed(incumbent))turn=shoal.launch(M,ctx,base,record,weights,group)
        else{
          pending={c,x:opening(M,v),incumbent}
          record({stage:'routing',window:'opening',round:1,arm:incumbent,c})
          // The two recruitment controllers return the same base until R5.
          // Keep the actual incumbent if this seat never gets an R5.
          turn=start(incumbent)
        }
      }
    }
    if(pending&&v.round>=5){
      const first=pending
      pending=null
      if(v.round===5){
        const input={...first,now:windowBoard(M,v)}
        const arm=decide(policy,input)
        if(!allowed(arm))throw Error('Invalid delayed recruitment arm')
        if(arm!==input.incumbent)turn=start(arm)
        record({stage:'routing',window:'delay',round:5,arm,...input})
      }
    }
    return turn(v)
  }
}
export function delayPlayer(M,ctx,base,record,weights,policy){
  // Only the two limited recruitment arms use this factory. The ordinary
  // Shoal launch handles every other plan, including production openings.
  const branch=(arm,group)=>controller(group,arm,{player:weights.player,model:weights.selector})
  return delayCore(M,ctx,base,record,weights,policy,{launch,observe,pick},branch)
}
export function delayController(M,mask,model,weights,policy,record=()=>{},notify=()=>{}){
  const local={...model,memory:{}},base=v=>M.v1312Turn(v,local)
  const ctx={fallback:base,notify}
  const turn=delayPlayer(M,ctx,base,record,weights,policy)
  return mask.wrap(checked(M,ctx,turn,()=>{throw Error('Invalid delayed order')}))
}
