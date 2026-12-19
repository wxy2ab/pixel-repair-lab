// A continuation decision only after our replacement shot resolves.
// If the original player already sent that shot then its driver remains
// live. In that case the team policy retains control without a handoff.
import {observe} from './mistvale-evolution-pivot-learn.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {plan} from './mistvale-evolution-sequence-plan.mjs'
import {command} from './mistvale-evolution-sequence-driver.mjs'

export function design(first,next){
  const a=first.line[0],b=next.line[0],anticipated=first.line[1]
  const x=[1,next.players-3,+(next.players===4),+(a.target===b.target),
    +(b.target===anticipated?.target),+(b.id===anticipated?.id),a.kill,b.kill,
    +(!!b.move),b.loss*3,+b.guard,(b.gain-15)/20,(b.gain-a.gain)/20,
    (next.initial-first.initial)/22,(next.initial-next.risk)/22,
    (next.choices-3)/5,(next.shooters-2)/3,next.targets-2,(next.hp-24)/16,
    next.line.length-1,+next.line.some(q=>q.id!==b.id&&q.target!==b.target)
  ].map(k=>Math.min(1,Math.max(-1,k)))
  if(!x.every(Number.isFinite))throw Error('Invalid stop vector')
  return x
}
export function decide(head,first,next){
  const x=design(first,next)
  const weight=head?.w??x.map(()=>0)
  if(weight.length!==x.length||!weight.every(Number.isFinite))throw Error('Invalid stop weights')
  return weight.reduce((s,v,j)=>s+v*x[j],0)>.005?'team':'solo'
}
export function fit(model,rows){
  const next=structuredClone(model)
  for(const t of rows){
    if(!t.x)continue
    observe(next,'after',t.x,Number(t.results.team.win)-Number(t.results.solo.win))
  }
  return next
}
export function flexible(M,ctx,intent,head,record=()=>{}){
  let info
  const P=masked(M),original=command(M,ctx,intent,()=> 'team',e=>{info=e})
  return start=>{
    let driver=original(start),pending=false,finished=false
    return {next(live=start){
      if(pending){
        pending=false
        finished=true
        const current=plan(P,live,info.point.unit.id,2)
        if(current){
          const choice=decide(head,info.steps[0],current)
          record({choice,first:info.steps[0],current})
          if(choice==='solo')driver=ctx.fallback(live)
        }
      }
      const action=driver.next(live)
      if(!finished&&info?.changed&&info.steps.length===1&&info.sent.at(-1)===action&&action.kind==='attack')
        pending=true
      return action
    }}
  }
}
