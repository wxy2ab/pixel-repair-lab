// Prepare a group within one *shared* burst of a public objective.
// The 4th travel time is used so an isolated fast unit does not launch it.
// Reserve enough refills to finish a crossing before exposing the archers.
import {column,stockpile} from './mistvale-evolution-outrider-column.mjs'
import {enlist,approach,target} from './mistvale-evolution-outrider-wing.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {intentions} from './mistvale-evolution-maneuver-intent.mjs'
import {warning} from './mistvale-evolution-relief-watch.mjs'
import {local} from './mistvale-evolution-maneuver-stage.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'

export function musterPlan(d,frame,axis,goal,contact){
  const army=frame.units.filter(t=>!t.side&&t.type!=='leader'&&t.remaining>0&&t.hp>.35*t.maxHp)
  const pace=u=>Math.max(0,d(u,goal)-u.reach)/Math.max(1,u.mp)
  const group=army.slice().sort((a,b)=>pace(a)-pace(b)).slice(0,4)
  const time=group.length?pace(group.at(-1)):null
  const power=group.map(u=>u.reach+2*u.mp).sort((a,b)=>a-b)
  const gate=Math.min(17,Math.max(12,power[1]??13))
  const urgent=axis.some(t=>t.press>=.36&&(t.close>=2||t.age>0))
  const ready=group.length>=3&&time<=frame.wind+1.85
  const launch=contact||frame.round>=8||group.length>=3&&(
    frame.wind>0&&ready||time<=1||urgent&&frame.wind>0||frame.wind>=3)
  return {gate,urgent,ready,launch,time,group:group.map(t=>t.id)}
}
export function muster(M,ctx,model,mode,log){
  const spec={start:2,stop:16,stock:3,launch:mode.time??8,mode:'danger',axis:mode.axis??0,group:10,bows:6,keep:4}
  const go=column(M,ctx,spec,log)
  const history=[]
  let axes=[],launched=false
  return live=>{
    const round=live.round
    if(launched||round>=spec.launch)return go(live)
    const frame=sighting(M,live)
    history.push(frame)
    if(history.length>3)history.shift()
    if(round<2)return go(live)
    const state=M.v4Visible(live)
    if(!state.units.some(t=>!t.side&&t.hp>0&&t.type==='leader'))return ctx.fallback(live)
    const objective=target(M,M.v7Context(state),null,spec.mode)
    if(!objective)return ctx.fallback(live)
    let gate=mode.gate
    if(!mode.time){
      if(mode.intent)axes=warning(M.distance,frame,intentions(model,history),axes)
      const contact=!!local(masked(M,live),live)
      const order=musterPlan(M.distance,frame,axes,objective.goal,contact)
      log.push({round,axes,contact,wind:frame.wind,order})
      gate=order.gate
      if(order.launch){
        launched=true
        spec.launch=round
        return go(live)
      }
    }
    let done=false,n=0
    const moved=new Set()
    const issue=(action,stage)=>{
      ctx.notify({round,stage,action})
      return action
    }
    return {next(v=live){
      const s=M.v4Visible(v),c=M.v7Context(s),{line}=c
      const t=target(M,c,null,spec.mode)
      if(!t||++n>80)return issue({kind:'end'},'hold')
      const goal=t.goal
      if(!done){
        const act=stockpile(M,s,spec)||enlist(M,v,c,goal,spec)
        if(act)return issue(act,'provision')
        done=true
      }
      for(const u of line){
        if(!u.mp||u.acted||u.guard||u.z||moved.has(u.id))continue
        moved.add(u.id)
        const a=approach(M,v,c,u,goal,gate,spec.axis)
        if(a)return issue(a,'rally')
      }
      return issue({kind:'end'},'hold')
    }}
  }
}
