// Keep the rear guard and vary the timing of advance by the free troops.
// A visible commander allows a deliberate counterattack. In fog use the
// public approach estimate for a scout detachment, then rescan each turn.
import {shelter} from './mistvale-evolution-inlet-jetty-sanctuary.mjs'
import {horse} from './mistvale-evolution-inlet-ferry-raid-horse.mjs'
import {policy} from './mistvale-evolution-inlet-ferry-formation.mjs'

export function vanguard(style){
  if(!['ring','refuge'].includes(style))throw Error('Unknown rear guard')
  return (M,ctx,base,record)=>{
    const ring=style==='ring'
    const forward=horse({start:ring?2:3,go:ring?7:8,min:3,width:0})(M,ctx,base,record)
    const scout=policy({arm:ring?'column':'scout',start:ring?3:4})(M,ctx,base,record)
    const dispatch=v=>{
      const visible=v.units.some(u=>u.side&&u.type==='leader'&&u.hp>0&&(!v.fog||M.explored(v,u)))
      const march=visible?forward:scout
      return march(v)
    }
    const defend=shelter(style)(M,ctx,dispatch,record)
    return v=>v.config.victory==='leaders'&&v.config.sides===2?defend(v):base(v)
  }
}
