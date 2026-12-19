// A veto is permanent for this game. The retained controller already
// proposed the current order, so calling its next() twice would be wrong.
import {board} from './mistvale-evolution-inlet-crown-board.mjs'
import {scan} from './mistvale-evolution-inlet-crown-threat.mjs'
import {driver} from './mistvale-evolution-inlet-crown-command.mjs'
import {predict} from './mistvale-evolution-inlet-crown-estimate.mjs'

export function verdict(model,x){
  const retained=predict(model,x,0)
  return {retained,allow:x.topProb>retained+.04}
}
export function gate(model){
  return (M,ctx,base,record)=>{
    let original,pending,verdictMade=false,bypass=false
    // Run both adapters through an isolated notification bridge. No
    // suppressed action is logged or communicated as executed.
    let note
    const shadow=driver('rush')(M,{...ctx,notify:e=>{note=e}},v=>(original=base(v)),m=>{pending=m})
    return v=>{
      if(bypass)return base(v)
      const scout=shadow(v)
      return {next(live=v){
        if(bypass)return original.next(live)
        note=null
        const a=scout.next(live)
        if(pending&&!verdictMade){
          const x=board(M,live,scan(M,live))
          if(!x||x.topProb!==pending.mark.prob)throw Error('Inconsistent first opportunity')
          const q=verdict(model,x)
          verdictMade=true
          record({stage:'veto',round:live.round,...q,proposed:pending.mark})
          if(!q.allow){
            bypass=true
            return pending.mark.prior
          }
          record(pending)
        }
        if(note)ctx.notify(note)
        return a
      }}
    }
  }
}
