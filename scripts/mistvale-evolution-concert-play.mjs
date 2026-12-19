import {masked} from './mistvale-evolution-relief-mask.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {propose,follow} from './mistvale-evolution-concert-plan.mjs'

// The control and both alternatives share the same commander and order
// budget. Keep its event stream intact until a different command is issued.
export function concert(M,ctx,intent,arm,record=()=>{}){
  if(!['form','pass'].includes(arm))throw Error('Unknown regroup policy')
  const P=masked(M)
  let events=[]
  const team={...ctx,notify:e=>events.push(e)}
  const standard=finish(M,team,staged(P,team,intent,'both'),()=>{})
  const resume=finish(M,ctx,v=>ctx.fallback(v),()=>{})
  return live=>{
    const round=live.round
    let driver=standard(live),entry,order,pending,remaining=0
    function send(action){
      entry.sent.push(action)
      ctx.notify({round,stage:'concert',action})
      return action
    }
    return {next(v=live){
      if(!entry){
        const replaced=driver.next(v)
        const proposal=propose(P,v,replaced)
        if(!proposal){
          for(const e of events)ctx.notify(e)
          events=[]
          return replaced
        }
        const {move,id}=proposal.best
        order={kind:'order',order:'charge',id}
        entry={round,proposal,first:move??order,replaced,sent:[]}
        record(entry)
        events=[]
        driver=null
        if(move)return send(move)
      }
      if(order){
        const a=order
        order=null
        const bank=v.commands?.[0]
        if(bank&&!bank.used&&bank.points>=M.commandTypes.charge.cost&&M.recipients(v,a.id,'charge').length){
          remaining=arm==='form'?3:0
          return send(a)
        }
        entry.cancelled=true
      }
      if(pending){
        const a=pending
        pending=null
        if(M.preview(P.v4Visible(v),a.id,a.target,a.attack))return send(a)
        entry.cancelled=true
        remaining=0
      }
      if(remaining){
        const q=follow(P,v)
        if(q){
          remaining--
          if(q.move)pending=q.attack
          return send(q.move??q.attack)
        }
        remaining=0
      }
      // Never execute a move that the displaced commander queued before
      // the regroup. The next turn starts a fresh public evaluation.
      driver??=resume(v)
      return driver.next(v)
    }}
  }
}
