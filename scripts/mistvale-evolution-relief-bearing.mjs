// Compare the same muster with and without a directional choice of opponent.
// Collapse the 4-turn threat into a relative preference. An advantage has
// to repay the delay of routing the fourth arriving unit to a different front.
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {intentions} from './mistvale-evolution-maneuver-intent.mjs'
import {target} from './mistvale-evolution-outrider-wing.mjs'
import {budget} from './mistvale-evolution-relief-budget.mjs'

export function preference(d,frame,teams,current,last){
  const allies=frame.units.filter(t=>!t.side&&t.type!=='leader'&&t.hp>.35*t.maxHp)
  if(!current||teams.length<2||allies.length<4)return null
  const choices=[]
  for(const team of teams){
    const {side,press,elsewhere,probe}=team
    const home=frame.homes.find(t=>t.side===side)
    if(!home)continue
    const objective=frame.units.find(t=>t.side===side&&t.type==='leader')??home
    const eta=allies.map(u=>Math.max(0,d(objective,u)-u.reach)/Math.max(1,u.mp)).sort((a,b)=>a-b)[3]
    const risk=press+.2*probe-.5*elsewhere
    choices.push({side,eta,risk,value:risk-.12*eta+.06*(side===last)})
  }
  const old=choices.find(t=>t.side===current)
  if(!old)return null
  const best=choices.filter(t=>t.eta<=old.eta+1.25).sort((a,b)=>b.value-a.value)[0]
  // Change only on a relative intent advantage. An opponent already
  // projected to engage a rival is usually a less urgent objective.
  if(best.side===current||best.risk-old.risk<.045||best.value-old.value<.055)return null
  return {old,best}
}
export function bearing(M,ctx,model,enabled,log){
  const mode={intent:true}
  if(!enabled)return budget(M,ctx,model,mode,log)
  const history=[]
  let focus=null,last=null
  const directed=Object.create(M,{v7Context:{value(s){
    const c=M.v7Context(s)
    if(!focus)return c
    const ranked=c.ranked.filter(t=>t.goal&&t.side===focus)
    return ranked.length?{...c,ranked}:c
  }}})
  const start=budget(directed,ctx,model,mode,log)
  return live=>{
    const round=live.round
    focus=null
    if(round>10)return start(live)
    const frame=sighting(M,live)
    history.push(frame)
    if(history.length>3)history.shift()
    if(round>=2&&frame.players>=3&&frame.units.some(t=>!t.side&&t.type==='leader')){
      const c=M.v7Context(M.v4Visible(live))
      const t=target(M,c,last,'danger')
      const teams=intentions(model,history).filter(a=>c.ranked.some(t=>t.side===a.side&&t.goal))
      const option=preference(M.distance,frame,teams,t?.side,last)
      if(option){
        focus=option.best.side
        log.push({round,changeFront:option})
      }
      last=focus??t?.side??null
    }
    return start(live)
  }
}
