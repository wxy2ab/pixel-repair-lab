// A frozen opening, then a live transition on the first confirmed kill.
// All versions below share the original player's independent seat memory.
import {strategy,methods} from './mistvale-evolution-tideline-hit-policy.mjs'
import {afterKill} from './mistvale-evolution-tideline-hold-live.mjs'
import {lookup} from './mistvale-evolution-estuary-choose.mjs'
import {field} from './mistvale-evolution-estuary-force.mjs'

export const openings={
  prior:{},
  wheel:{after:'wings'},
  chase:{after:'counter'},
  stores:{start:5,go:6,after:'wings'},
  early:{start:4,go:5,after:'wings'},
  reserve:{start:5,go:7,after:'wings'}
}
export function prepare(M,ctx,base,record,q,player){
  let turn
  return v=>{
    if(v.config.victory!=='leaders'||M.townLimits(v).actions)return base(v)
    if(!turn){
      const name=lookup(v.config,player.policy)
      const {risk,options}=player
      const hit={...methods.find(t=>t.name==='bank'),start:q.start,go:q.go}
      const first=q.start?strategy(M,ctx,base,record,risk,hit):
        field(M,ctx,base,record,risk,options[name])
      turn=q.after&&v.config.sides>2?afterKill(M,ctx,base,record,risk,first,q.after):first
      record({stage:'select',name:q.start?'stores':name,after:q.after??null})
    }
    return turn(v)
  }
}
