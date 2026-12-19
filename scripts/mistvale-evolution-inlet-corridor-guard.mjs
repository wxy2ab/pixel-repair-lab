// Shared public decision boundary for the two risk heads. Project the
// actors on visible cells, never run the enemy driver or roll combat.
import {intercept,ward} from './mistvale-evolution-inlet-corridor-close.mjs'
import {plans,step} from './mistvale-evolution-inlet-corridor-march.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {station,relocate} from './mistvale-evolution-inlet-advance-screen.mjs'
import {place} from './mistvale-evolution-contact-field.mjs'
import {observe,risk} from './mistvale-evolution-inlet-corridor-view.mjs'

export function grade(head,x){
  const killed=risk(head.killed,x),hurt=risk(head.hurt,x)
  const p=x.path,b=x.base
  const hp=Math.max(1,b.hp)
  const fire=(.6*p.damage1+.25*p.damage2+.15*p.damage3)/hp
  const score=1.6*killed+.45*hurt+.13*Math.min(3,fire)+.003*p.cover-.0007*b.evade
  return {score,killed,hurt,fire,cover:p.cover,evade:b.evade}
}
export function choose(before,options){
  let best=null
  for(const e of options){
    const after=e.after
    const gain=before.score-after.score-e.cost
    if(after.fire>before.fire+.06||gain<=0)continue
    if(!best||gain>best.gain)best={...e,gain}
  }
  return best
}
export function prepare(M,b,held){
  const out=[],used=new Set([b.lord.id,...held])
  for(let n=0;n<8&&out.length<2;n++){
    const e=station(M,b,used)
    if(!e)break
    used.add(e.id)
    if(e.action)out.push({action:e.action,p:e.p,step:'guard',cost:.002})
  }
  if(!held.has(b.lord.id)){
    const plan=relocate(M,b)
    if(plan){
      const a=plan.action,p=M.moves(b.s,a.id,false).find(p=>p.x===a.x&&p.y===a.y&&!p.z)
      if(p)out.push({action:a,p,step:'move',cost:.023})
    }
  }
  return out
}
// Re-evaluate remaining alternatives after a real move. An escort may
// take a square after the original damage dealer has used its attack.
export function defend(M,v,state,record,head){
  if(v.round<7||v.round>14||state.closed)return
  const b=situation(M,v)
  if(!b)return
  const x=observe(M,v)
  if(!x)return
  const before=grade(head,x)
  if(before.killed<head.threshold&&before.hurt<head.damage)return
  const choices=[]
  const add=(alt,s)=>{
    const next=observe(M,s)
    if(!next)return
    const after=grade(head,next)
    choices.push({...alt,after})
  }
  if(state.held.size<2){
    for(const {action,p,step,cost} of prepare(M,b,state.held)){
      const projected=place(b.s,action.id,p)
      add({action,step,cost},projected)
    }
  }
  const action=ward(M,v,b.lord)
  if(action){
    const ids=new Set(M.recipients(v,action.id,'ward').map(u=>u.id))
    const s=place(b.s,action.id,{hold:true,cost:0})
    s.units=s.units.map(u=>ids.has(u.id)?{...u,order:'ward'}:u)
    add({action,step:'ward',cost:v.commands[0].points>=4?.003:.009},s)
  }
  const best=choose(before,choices)
  record({stage:'defence',round:v.round,before,choices,selected:best?.step??null})
  if(!best)return
  state.held.add(best.action.id)
  state.closed=best.step==='ward'
  return best
}
export const arms=['scouts','column','watch','route','joint']
export function actor(heads,arm){
  if(!arms.includes(arm))throw Error('Unknown option')
  return (M,ctx,base,record)=>intercept(M,ctx,base,record,(P,v,state,log)=>{
    if(v.round<=6){
      const order=arm==='joint'?'column':arm
      return Object.hasOwn(plans,order)?step(P,v,state,plans[order]):undefined
    }
    if(arm==='scouts'||arm==='column')return
    return defend(P,v,state,log,arm==='watch'?heads.watch:heads.route)
  })
}
