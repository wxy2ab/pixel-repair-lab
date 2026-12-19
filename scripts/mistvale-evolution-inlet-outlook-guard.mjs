import {react as start} from './mistvale-evolution-inlet-outlook-policy.mjs'

// A stationary escort may have zero movement in the planner's working
// copy but full movement in the engine. Validate item proposals against
// the real public frame before issuing or recording any such command.
export function commit(M,ctx,base,record,make){
  const events=[]
  const driver=make(M,{...ctx,notify:e=>events.push(e)},base,record)
  return live=>{
    let turn=driver(live)
    return {next(v=live){
      events.length=0
      const action=turn.next(v)
      if(action?.kind==='use'){
        const u=v.units.find(t=>t.id===action.id&&!t.side)
        if(!u||!M.usable(v,u,action.item)){
          record({stage:'reservation',round:v.round,item:action.item,id:action.id,
            full:v.units.filter(t=>!t.side&&t.mp>=M.stats(t).mp).length})
          events.length=0
          turn=base(v)
          return turn.next(v)
        }
      }
      for(const e of events)ctx.notify(e)
      return action
    }}
  }
}
export function react(model,mode){
  return (M,ctx,base,record)=>commit(M,ctx,base,record,start(model,mode))
}
