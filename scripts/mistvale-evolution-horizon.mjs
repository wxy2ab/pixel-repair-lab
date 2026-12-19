// Let the edited plan drive one turn. V13.8 captures the plan at turn
// creation. Resume the original plan on the next turn without changing
// the native review date, threat interrupts or learned intervention cap.
export function installHorizon(M){
  const turn=M.v1313Turn,carry=M.v1313Carry,local=new WeakMap()
  M.v1313Carry=(before,after)=>{
    if(after&&local.has(before))local.set(after,local.get(before))
    local.delete(before)
    carry(before,after)
  }
  M.v1313Turn=(s,model=M.v1313Model,search=true,running)=>{
    if(model?.weights?.strategyTurns!==1)return turn(s,model,search,running)
    if(running&&!running())return Promise.resolve(null)
    const memory=model.memory??local.get(s)??{}
    if(!model.memory)local.set(s,memory)
    const active=memory.oneTurn
    if(active&&(active.seat!==s.seat||active.chapter!==s.chapter||active.round!==s.round)){
      if(active.seat===s.seat&&active.chapter===s.chapter&&active.round+1===s.round&&
        memory.name===active.selected)memory.name=active.original
      delete memory.oneTurn
    }
    return turn(s,{...model,memory,decide(kind,plans,pick){
      const selected=model.decide?.(kind,plans,pick)??pick
      if(kind==='strategy'&&selected!==0)memory.oneTurn={
        seat:s.seat,chapter:s.chapter,round:s.round,
        original:plans[0].name,selected:plans[selected].name
      }
      return selected
    }},search,running)
  }
}
