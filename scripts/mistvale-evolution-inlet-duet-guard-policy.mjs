// One dispatcher for target changes and both firing-position proposals.
// Unlike the unguarded comparison, the attack controller can elect to
// stop proposing changes. The rest of the public weights are identical.
import {guarded} from './mistvale-evolution-inlet-rung-stop-policy.mjs'
import {player as attacks} from './mistvale-evolution-inlet-rung-policy.mjs'
import {offers,player as placement} from './mistvale-evolution-inlet-stance-policy.mjs'
import {compareCells,decide,player as formation} from './mistvale-evolution-inlet-stance-space.mjs'
import {alternative} from './mistvale-evolution-inlet-duet-second.mjs'
import {prefer} from './mistvale-evolution-inlet-duet-policy.mjs'

export function player(build,model){
  const {duet,stop}=model
  const control=stop?guarded:attacks
  return (M,ctx,base,record)=>{
    let deliver,locked=false,handoff
    const pending=[]
    const start=build(M,{...ctx,notify:e=>deliver(e)},base,record)
    const share=(_,sink)=>{deliver=sink.notify;return start}
    const fight=control(share,{...duet.attack,stop})(M,{...ctx,notify:e=>pending.push(e)},base,record)
    return initial=>{
      if(handoff)return handoff(initial)
      let turn=fight(initial)
      return {next(v=initial){
        if(handoff)return turn.next(v)
        const a=turn.next(v)
        if(!locked&&pending.some(t=>t.stage==='rung'))locked=true
        if(!locked&&a?.kind==='attack'){
          const e=offers(M,v,a)
          if(e){
            locked=true
            const second=alternative(model,e)
            const z=!second&&compareCells(M,v,e)
            if(second||prefer(duet.gate,e,z,decide(duet.space,e,z)?.limit)){
              pending.length=0
              let first=true
              const resume=(_,sink)=>{
                deliver=sink.notify
                return x=>{
                  if(!first)return start(x)
                  first=false
                  return {next:()=>a}
                }
              }
              const driver=second?placement(resume,model.stance):formation(resume,duet.space)
              handoff=driver(M,ctx,base,record)
              turn=handoff(v)
              return turn.next(v)
            }
          }
        }
        for(const t of pending)ctx.notify(t)
        pending.length=0
        return a
      }}
    }
  }
}
