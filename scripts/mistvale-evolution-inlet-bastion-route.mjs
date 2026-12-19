import {gate} from './mistvale-evolution-inlet-bastion-gate.mjs'
import {launch} from './mistvale-evolution-inlet-outlook-rank.mjs'
import {actor} from './mistvale-evolution-inlet-advance-cover.mjs'
import {scan} from './mistvale-evolution-inlet-outlook-view.mjs'

// Retain all previous commands. If the incumbent has already launched a
// response, continue it. There is no way back to an unplayed prefix.
export function route(heads){
  return (M,ctx,base,record)=>{
    let committed=false
    const old=launch(heads)(M,ctx,base,e=>{
      if(e.stage==='choice'&&e.arm!=='base')committed=true
      record(e)
    })
    let active
    return v=>{
      if(!active&&v.round>=4){
        const arm=v.round===4&&!committed?gate(scan(M,v)):'incumbent'
        record({stage:'gate',round:v.round,arm})
        active=arm==='incumbent'?old:actor(null,arm)(M,ctx,base,record)
      }
      return (active??old)(v)
    }
  }
}
