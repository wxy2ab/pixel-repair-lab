// Hold back the incumbent notification until the command is accepted.
// After a replacement, queued attacks are stale. Replan the rest of this
// turn on the live board with the same V13.12 state, never a saved future.
import {prior} from './mistvale-evolution-inlet-lance-merlin-field.mjs'
import {offer} from './mistvale-evolution-inlet-lance-merlin-moves.mjs'
import {play,options} from './mistvale-evolution-inlet-lance-merlin-route.mjs'

export function driver(build,policy){
  const {net,arm,table}=policy
  if(arm!=='auto'&&arm!=='keep'&&!options.includes(arm))throw Error('Unknown move policy')
  return (M,ctx,base,record=()=>{})=>{
    let pending,last=0,previous=new Map(),chosen,used=0
    const send=(fn,e)=>pending?pending.push([fn,e]):fn(e)
    const notify=e=>ctx.notify(e)
    const original=build(M,{...ctx,notify:e=>send(notify,e)},base,e=>send(record,e))
    return initial=>{
      const old=initial.round===last+1?previous:new Map()
      previous=prior(M,initial);last=initial.round
      if(last<3||last>20||chosen==='keep'||used>=(chosen==='follow'?4:1))return original(initial)
      pending=[]
      const turn=original(initial)
      let changed=false,next
      return {next(v=initial){
        if(changed){
          next??=base(v)
          return next.next(v)
        }
        pending??=[]
        const a=turn.next(v),calls=pending
        pending=null
        const release=()=>{
          for(const [f,e] of calls)f(e)
          return a
        }
        if(chosen==='keep'||a?.kind!=='move')return release()
        const p=offer(M,v,a,net,old)
        if(!p)return release()
        chosen??=arm==='auto'?play(table,p.ctx):arm
        if(chosen==='keep')return release()
        const branch=chosen==='follow'?(p.ctx.foes||p.ctx.guards>0?'cover':'push'):chosen
        const {action,y,q}=p[branch]
        changed=true;used++
        const e={stage:'merlin',round:v.round,arm:chosen,branch,ctx:p.ctx,
          proposed:a,original:p.original,predicted:y,difference:q}
        record(e)
        notify({...e,action})
        return action
      }}
    }
  }
}
