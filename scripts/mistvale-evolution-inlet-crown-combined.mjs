// One fixed contingency policy for each seat. Every combined game starts
// with the economic controller, then tests only its current turn proposal.
import {driver,proposal} from './mistvale-evolution-inlet-crown-command.mjs'
import {gate,verdict} from './mistvale-evolution-inlet-crown-gate.mjs'
import {board} from './mistvale-evolution-inlet-crown-board.mjs'
import {scan} from './mistvale-evolution-inlet-crown-threat.mjs'

// Buffer the prior's notifications until its command is either accepted
// or superseded. Forward ordinary gameplay observations without rewriting
// the controller's internal memory.
export function combined(opening,head=null){
  const run=head?gate(head):driver('rush')
  return (M,ctx,base,record)=>{
    const notes=[]
    const eco=opening(M,{...ctx,notify:e=>notes.push(e)},base,record)
    let override=false
    const overlay=run(M,{...ctx,notify:e=>{override=true;ctx.notify(e)}},eco,record)
    return v=>{
      const turn=overlay(v)
      return {next(live=v){
        override=false
        const a=turn.next(live)
        if(!override)for(const e of notes)ctx.notify(e)
        notes.length=0
        return a
      }}
    }
  }
}
export function observe(M,v,prior,model){
  const mark=proposal(M,v,prior,true,'rush')
  if(!mark)return null
  const x=board(M,v,scan(M,v))
  if(!x||mark.prob!==x.topProb)throw Error('Proposal and public scan disagree')
  return {mark,x,rule:verdict(model,x)}
}
