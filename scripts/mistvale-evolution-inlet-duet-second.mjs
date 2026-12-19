// Give the live Stance model a vote when it prefers a DISTINCT second
// firing cell. Both opinions have to refer to the same public attack.
// Any earlier or simultaneous retargeting decision commits to Duet.
import {player as primary} from './mistvale-evolution-inlet-duet-policy.mjs'
import {offers,select,player as placement} from './mistvale-evolution-inlet-stance-policy.mjs'

export function alternative(weights,e){
  if(!weights.enabled||e.orders.length<2)return null
  const pick=select(weights.stance,e)
  return pick?.index>0?pick:null
}
export function player(build,model){
  return (M,ctx,base,record)=>{
    let deliver,locked=false,other
    const pending=[]
    const start=build(M,{...ctx,notify:t=>deliver(t)},base,record)
    const shared=(_,sink)=>{deliver=sink.notify;return start}
    const first=primary(shared,model.duet)(M,{...ctx,notify:t=>pending.push(t)},base,record)
    return initial=>{
      if(other)return other(initial)
      let turn=first(initial)
      return {next(v=initial){
        if(other)return turn.next(v)
        const action=turn.next(v)
        if(!locked&&pending.some(t=>t.stage==='rung'))locked=true
        if(!locked){
          const a=pending.find(t=>t.stage==='stance')?.prior??action
          const e=a?.kind==='attack'&&offers(M,v,a)
          if(e){
            locked=true
            if(alternative(model,e)){
              pending.length=0
              let entered=false
              const resume=(_,sink)=>{
                deliver=sink.notify
                return live=>{
                  if(entered)return start(live)
                  entered=true
                  return {next:()=>a}
                }
              }
              other=placement(resume,model.stance)(M,ctx,base,record)
              turn=other(v)
              return turn.next(v)
            }
          }
        }
        for(const t of pending)ctx.notify(t)
        pending.length=0
        return action
      }}
    }
  }
}
