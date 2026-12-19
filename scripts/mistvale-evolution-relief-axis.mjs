// Direct intervention on the choice of opponent. Compare two public
// strategic hypotheses in a single decision window before moving out.
// Each must lead to a plausible route for the fourth arriving fighter.
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {intentions} from './mistvale-evolution-maneuver-intent.mjs'
import {budget} from './mistvale-evolution-relief-budget.mjs'

export function options(d,frame,teams){
  const units=frame.units.filter(t=>!t.side&&t.type!=='leader'&&t.hp>.35*t.maxHp)
  if(units.length<4)return []
  const bids=[]
  for(const {side,press,elsewhere,probe} of teams){
    const goal=frame.units.find(t=>t.type==='leader'&&t.side===side)??frame.homes.find(t=>t.side===side)
    if(!goal)continue
    const eta=units.map(t=>Math.max(0,d(t,goal)-t.reach)/Math.max(1,t.mp)).sort((a,b)=>a-b)[3]
    const value=press+.25*probe-elsewhere
    bids.push({side,eta,press,elsewhere,probe,value})
  }
  const near=Math.min(...bids.map(t=>t.eta))
  return bids.filter(t=>t.eta<=near+2.5).sort((a,b)=>b.value-a.value||a.eta-b.eta)
}
export function strategy(bids,k){
  if(!['pressure','flank'].includes(k))throw Error('Unknown objective')
  if(bids.length<2||bids[0].value-bids.at(-1).value<.01)return null
  return k==='pressure'?bids[0]:bids.at(-1)
}
export function axis(M,ctx,model,k,log){
  const history=[]
  let focus,assigned=false
  const directed=Object.create(M,{v7Context:{value(s){
    const c=M.v7Context(s)
    if(!focus)return c
    const ranked=c.ranked.filter(t=>t.goal&&t.side===focus)
    return ranked.length?{...c,ranked}:c
  }}})
  const start=budget(directed,ctx,model,{intent:true},log)
  return live=>{
    if(live.round>10)focus=null
    if(!assigned&&live.round<=5){
      const frame=sighting(M,live)
      history.push(frame)
      if(history.length>3)history.shift()
      if(live.round>=2&&frame.units.some(t=>!t.side&&t.type==='leader')){
        const c=M.v7Context(M.v4Visible(live))
        const teams=intentions(model,history).filter(t=>c.ranked.some(a=>a.side===t.side&&a.goal))
        const bids=options(M.distance,frame,teams),choice=strategy(bids,k)
        log.push({round:live.round,bids,assignment:choice?.side??null})
        if(choice){assigned=true;focus=choice.side}
      }
    }
    return start(live)
  }
}
