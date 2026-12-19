// Small policy for deployment. No graph, replay labels, map identity, RNG
// or private inventories are accessible at decision time.
import {context,alternatives} from './mistvale-evolution-joint-search.mjs'
import {value} from './mistvale-evolution-rendezvous-zones.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {order} from './mistvale-evolution-joint-policy.mjs'
import {jointOrders} from './mistvale-evolution-joint-orders.mjs'

export function features(x,mode){
  return [x.time,x.players,x.fog,x.city,x.leaders,x.gold,x.army,x.foes,
    x.pressure,x.nearby,x.chief,x.shields,x.ranged,x.swift,x.chance,x.step,x.quality,
    x.nearby/Math.max(x.army,1),x.shields/Math.max(x.ranged,1),
    ...['wing','wall','focus','shelter','zone0','zone1','zone2','hold'].map(k=>Number(k===mode))]
}
export function ranking(x,brain){
  const options=alternatives(x).slice(1).map(mode=>{
    const [gain,active,harm]=value(brain.forest,features(x,mode))
    return {mode,gain,active,harm,score:gain-.5-brain.cost*(1-active)-brain.risk*harm}
  })
  return options.sort((a,b)=>b.score-a.score)
}
export function decision(M,live,ctx,model,scene,proposal,onPick){
  // An unavailable suggestion must not accidentally start the ordinary
  // planner. Try the next candidate on the unmodified original position.
  const empty={}
  for(const suggestion of proposal){
    let used=false
    const branch={memory:ctx.memory,notify:e=>{
      if(!used){used=true;onPick(suggestion)}
      ctx.notify?.(e)
    },fallback:v=>{
      if(!used)throw empty
      return ctx.fallback(v)
    }}
    try{
      const driver=order(M,live,branch,model,suggestion.mode,scene.forecast,jointOrders)
      const pending=driver.next(live)
      if(!used||!pending)throw Error('A proposed order failed to declare its intervention')
      let sent=false
      return {next(v=live){
        if(sent)return driver.next(v)
        sent=true
        return pending
      }}
    }catch(e){if(e!==empty)throw e}
  }
  return ctx.fallback(live)
}
export function student(M,ctx,model,brain){
  let history=[],started=null,active=false
  const memory=ctx.memory??{}
  return live=>{
    const {round}=live
    if(started===null?round>24:round>=started+5)return ctx.fallback(live)
    const scene=round>=3?context(M,live,history,model):null
    history=[...history.slice(-2),sighting(M,live)]
    if(!scene||(!scene.x.nearby&&!scene.x.pressure&&scene.x.chance<.45))return ctx.fallback(live)
    const ranked=ranking(scene.x,brain)
    const proposal=ranked.filter(t=>t.score>brain.margin).slice(0,brain.budget)
    let selected
    const player={...ctx,memory,notify:e=>{
      const opening=!active
      active=true
      ctx.notify?.({...e,opening,x:scene.x,proposal:selected})
    }}
    return decision(M,live,player,model,scene,proposal,t=>{started??=round;selected=t})
  }
}
