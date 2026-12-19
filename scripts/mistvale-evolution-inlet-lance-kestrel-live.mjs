// Seat-local adapter. A production start cannot inspect the common R5
// trajectory. The public R5 observation is constructed on the real turn.
import {board as startBoard} from './mistvale-evolution-inlet-shoal-board-view.mjs'
import {board as lateBoard} from './mistvale-evolution-inlet-shoal-window-view.mjs'
import {prepare,opening,close} from './mistvale-evolution-inlet-lance-kestrel-choice.mjs'
import {recruit,menu} from './mistvale-evolution-inlet-lance-kestrel-policy.mjs'
export function core(M,ctx,base,record,weights,policy,shoal,branch){
  let play,pending,group
  function select(a){
    if(!menu.includes(a))throw Error('Unknown town opening')
    return a==='base'?base:branch(a,group)(M,ctx,base,record)
  }
  return v=>{
    if(!play){
      const c=shoal.observe(v)
      if(!c)play=base
      else{
        group=[c.goal,c.slots?'limited':'open',c.n].join('/')
        if(!c.slots)play=shoal.launch(M,ctx,base,record,weights,group)
        else{
          const incumbent=shoal.pick(weights,c),input={c,x:startBoard(M,v),incumbent}
          const method=policy.active[c.n],arm=opening(policy,input,prepare(policy.map,input),method)
          record({stage:'routing',window:'opening',round:1,c,arm})
          play=select(arm)
          if(input.x&&recruit.includes(arm)&&!['net','routed','keep','base'].includes(method))
            pending={input,method,arm}
        }
      }
    }
    if(pending&&v.round>=5){
      const {input,method,arm:prior}=pending
      pending=null
      if(v.round===5){
        const choice={...input,now:lateBoard(M,v)},arm=close(policy,choice,prior,method)
        if(!recruit.includes(arm))throw Error('Production after common prefix')
        if(arm!==prior)play=select(arm)
        record({stage:'routing',window:'delay',round:5,arm,prior,...choice})
      }
    }
    return play(v)
  }
}
