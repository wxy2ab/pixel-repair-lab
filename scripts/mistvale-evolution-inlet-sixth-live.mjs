// Route once at the selected clock. The old player still controls every
// earlier turn and is the sole fallback for both branches.
import {controller} from './mistvale-evolution-inlet-roster.mjs'
import {look} from './mistvale-evolution-inlet-sixth-view.mjs'
import {choose} from './mistvale-evolution-inlet-sixth-model.mjs'

export function deploy(model){
  return (M,ctx,base,record)=>{
    let selected
    return v=>{
      if(!selected&&v.round===model.round){
        const x=look(M,v)
        const arm=choose(model,x)
        record({stage:'sixth',round:v.round,x,arm})
        selected=arm==='base'?base:controller('eliminate/open/'+x.players,arm,{})(M,ctx,base,record)
      }
      return (selected??base)(v)
    }
  }
}
