// A single original planner. Either stay with the retargeting player or
// hand over to the positioning player while both share the same prefix.
// An attack already changed by Rung always commits to Rung first.
import {player as attacks} from './mistvale-evolution-inlet-rung-policy.mjs'
import {offers,dot} from './mistvale-evolution-inlet-stance-policy.mjs'
import {compareCells,decide,estimate,player as positions} from './mistvale-evolution-inlet-stance-space.mjs'

export function feature(e,z,limit){
  const p=e.before,t=e.orders[0],q=t.after
  const clamp=x=>Math.max(-2,Math.min(2,x))
  const v=[1,+!!(limit===4),e.round/30,t.trade/20,z.risk,z.change/15,
    q.kill-p.kill,p.loss-q.loss,(q.defense-p.defense)/40,p.kill,p.loss,z.after.lethal]
  if(!v.every(Number.isFinite))throw Error('Invalid duet features')
  return v.map(clamp)
}
export function prefer(gate,e,z,limit){
  if(!limit)return false
  const estimateMove=estimate(z).value
  const prior=Math.max(-.25,Math.min(.25,(estimateMove-12)/60))
  const score=gate.weights?dot(feature(e,z,limit),gate.weights):0
  return (1-gate.mix)*prior+gate.mix*score>0
}

export function player(build,model){
  return (M,ctx,base,record)=>{
    let deliver,screened=false,handoff
    const pending=[]
    // Route notifications from the single underlying Shoal driver to
    // whichever controller currently owns the public command stream.
    const start=build(M,{...ctx,notify:e=>deliver(e)},base,record)
    const shared=(_,sink)=>{deliver=sink.notify;return start}
    const fight=attacks(shared,model.attack)(M,{...ctx,notify:e=>pending.push(e)},base,record)
    return initial=>{
      if(handoff)return handoff(initial)
      let turn=fight(initial)
      return {next(v=initial){
        if(handoff)return turn.next(v)
        const a=turn.next(v)
        if(!screened&&pending.some(t=>t.stage==='rung'))screened=true
        if(!screened&&a?.kind==='attack'){
          const e=offers(M,v,a)
          if(e){
            screened=true
            const z=compareCells(M,v,e)
            const pick=decide(model.space,e,z)
            if(prefer(model.gate,e,z,pick?.limit)){
              pending.length=0
              // The current proposal has already advanced Shoal. Supply
              // it exactly once; resume the same dispatcher next turn.
              let first=true
              const resume=(_,sink)=>{
                deliver=sink.notify
                return x=>{
                  if(!first)return start(x)
                  first=false
                  return {next:()=>a}
                }
              }
              handoff=positions(resume,model.space)(M,ctx,base,record)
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
