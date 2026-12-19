// A fresh five-turn command window after the same five opening turns.
// Keep the original purchases and both AIs' memories. The new command
// phase sees two prior public observations, never the old terminal.
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {context} from './mistvale-evolution-joint-search.mjs'
import {decision} from './mistvale-evolution-joint-brain.mjs'

export function options(x,step){
  const urgent=x.pressure>0,contact=x.nearby>0
  const prepare=x.chance>=.45&&x.step<=5
  if(!urgent&&!contact&&!prepare)return []
  const modes=[]
  if(urgent)modes.push('shelter')
  // Concentrate when already in contact after staging the line. A useful
  // shot must be executable, otherwise try the protected formation first.
  if(contact&&(step>0||urgent))modes.push('focus')
  if(x.shields&&(x.ranged||x.army>2))modes.push('hold','wall')
  if(contact&&!modes.includes('focus'))modes.push('focus')
  if(!urgent&&x.swift&&(!contact||!x.shields))modes.push('wing')
  return modes.map(mode=>({mode}))
}
export function escort(M,ctx,model,opening){
  const memory={}
  let history=[],turn=0,start=null
  return v=>{
    turn++
    if(turn>24&&start===null||start!==null&&turn-start>=5)return ctx.fallback(v)
    const scene=turn<=5?null:context(M,v,history,model)
    history=[...history.slice(-1),sighting(M,v)]
    if(!scene)return opening(v)
    const step=start===null?0:turn-start
    const proposals=options(scene.x,step)
    if(!proposals.length)return ctx.fallback(v)
    let mode
    const z=scene.forecast.zones[0]
    const target={own:z.own,foe:z.foe,side:z.side,step:z.step,chance:scene.x.chance}
    const player={memory,fallback:ctx.fallback,notify:e=>{
      start??=turn
      ctx.notify({...e,mode,turn,step,escort:true,forecast:target,
        visible:scene.x.foes,nearby:scene.x.nearby,pressure:scene.x.pressure})
    }}
    return decision(M,v,player,model,scene,proposals,t=>{mode=t.mode})
  }
}
