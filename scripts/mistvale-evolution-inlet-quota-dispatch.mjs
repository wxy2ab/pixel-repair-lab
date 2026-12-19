// Inject the same three public dispatch functions as Shoal to keep the
// browser bundle free of the file, worker and trainer imports in grid.mjs.
import {choose} from './mistvale-evolution-inlet-quota-policy.mjs'

export function dispatch({observe,pick,actor},model,weights,group){
  return (M,ctx,base,record)=>{
    let turn
    return v=>{
      if(!turn){
        const c=observe(v)
        if(!c||group!==[c.goal,c.slots?'limited':'open',c.n].join('/'))turn=base
        else{
          const prior=pick(weights,c),arm=choose(model,c,prior)
          record({stage:'routing',window:'opening',round:1,arm,prior,c})
          turn=arm==='base'?base:actor(group,arm,{player:weights.player,model:weights.selector})(M,ctx,base,record)
        }
      }
      return turn(v)
    }
  }
}
