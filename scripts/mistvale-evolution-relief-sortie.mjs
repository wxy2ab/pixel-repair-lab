// The threat before contact is the possibility of a fast column. Pick
// a public objective, a starting window and a reserve of movement refills.
// No future action by another player is supplied to the rollout.
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {intentions} from './mistvale-evolution-maneuver-intent.mjs'
import {warning,watch,modes} from './mistvale-evolution-relief-watch.mjs'
import {column} from './mistvale-evolution-outrider-column.mjs'

export const methods=['one','timed','blind','two','three',...modes]
export function windowFor(distance,frame,axes){
  const allies=frame.units.filter(t=>!t.side&&t.type!=='leader')
  const goals=frame.homes.filter(t=>t.side).map(home=>{
    const side=home.side
    const objective=frame.units.find(t=>t.type==='leader'&&t.side===side)??home
    const bands=allies.map(u=>Math.max(0,distance(u,objective)-u.reach)/Math.max(u.mp,1)).sort((a,b)=>a-b)
    // Wait for several shooters. A single mounted scout does not set
    // the arrival time of the squad.
    const eta=bands[Math.min(3,bands.length-1)]??99
    const pressure=axes.find(t=>t.side===side)?.press??0
    return {side,eta,pressure,score:eta-3*pressure}
  })
  const goal=goals.sort((a,b)=>a.score-b.score)[0]
  if(!goal||allies.length<3)return
  const rush=goal.pressure>=.3
  return {...goal,stock:rush?1:2,launch:rush?frame.round:Math.max(2,Math.min(6,8-Math.ceil(goal.eta)))}
}
export function sortie(M,ctx,model,mode,log){
  if(modes.includes(mode))return watch(M,ctx,model,mode,log)
  if(!methods.includes(mode))throw Error('Unknown plan')
  const fixed=['one','two','three'].indexOf(mode)+1
  const spec={start:2,stop:14,stock:fixed,launch:fixed+5,mode:'danger',axis:0,group:9,bows:6,keep:4}
  if(fixed)return column(M,ctx,spec,log)
  const history=[]
  let axes=[],focus
  const observer=Object.create(M,{v7Context:{value(s){
    const c=M.v7Context(s)
    const short=c.ranked.filter(t=>t.side===focus&&t.goal)
    return short.length?{...c,ranked:short}:c
  }}})
  const start=column(observer,ctx,spec,log)
  return live=>{
    if(live.round>spec.stop)return ctx.fallback(live)
    const frame=sighting(M,live)
    history.push(frame)
    if(history.length>3)history.shift()
    if(mode==='timed')axes=warning(M.distance,frame,intentions(model,history),axes)
    const goal=windowFor(M.distance,frame,axes)
    if(!goal)return ctx.fallback(live)
    focus=goal.side
    spec.stock=goal.stock
    spec.launch=goal.launch
    log.push({round:frame.round,goal,axes})
    return start(live)
  }
}
