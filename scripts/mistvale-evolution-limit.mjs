import {M} from './mistvale-v13-auto-search.mjs'
import './mistvale-evolution-initiative.mjs'

// A single edited decision can govern several turns. Keep later decisions
// on their normal policy unless the model has evidence for repeated edits.
export function installLimit(M){
  const turn=M.v1313Turn,carry=M.v1313Carry,local=new WeakMap()
  M.v1313Carry=(before,after)=>{
    if(after&&local.has(before))local.set(after,local.get(before))
    local.delete(before)
    carry(before,after)
  }
  M.v1313Turn=(s,model=M.v1313Model,search=true,running)=>{
    const limit=model?.weights?.strategyLimit
    if(limit===undefined)return turn(s,model,search,running)
    if(running&&!running())return Promise.resolve(null)
    const memory=model.memory??local.get(s)??{}
    if(!model.memory)local.set(s,memory)
    let scope=memory.strategyEdits
    if(!scope||scope.seat!==s.seat||scope.chapter!==s.chapter||
      s.round<scope.round||s.round>scope.round+1){
      scope=memory.strategyEdits={seat:s.seat,chapter:s.chapter,count:0}
    }
    scope.round=s.round
    return turn(s,{...model,memory,decide(kind,plans,pick){
      const strategy=kind==='strategy'
      if(strategy&&scope.count>=limit)pick=0
      const selected=model.decide?.(kind,plans,pick)??pick
      if(strategy&&selected!==0)scope.count++
      return selected
    }},search,running)
  }
}
installLimit(M)
