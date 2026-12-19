// Browser policy. Input is the published game setup and this seat's faction.
import {openPlan} from './mistvale-evolution-inlet-purse-policy.mjs'
import {live,opening} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {defaultArm} from './mistvale-evolution-inlet-grid-player.mjs'
export function purse(weights,c){
  if(!c.slots)return defaultArm([c.goal,'open',c.n].join('/'))
  const x={players:c.n,city:c.city,full:+(c.fog==='all'),fog:+(c.fog!=='off'),rich:c.rich,actions:c.slots}
  return openPlan(c.slots===1?weights.purse.quota:weights.purse.army,x,c.goal,c.race)
}
export function town(weights,c,rule){
  const fallback=purse(weights,c)
  if(rule.mode==='purse')return fallback
  if(rule.mode==='base')return 'base'
  const x=opening(c,'local'),{arms,rates}=weights.town
  const dot=w=>w.reduce((s,y,j)=>s+x[j]*y,0)
  const options=rule.mode==='veto'?[fallback]:arms
  let best='base',utility=0
  for(const k of options){
    if(k==='base')continue
    const j=arms.indexOf(k)*2
    const excess=dot(rates[j+1])
    if(excess>rule.limit)continue
    const value=dot(rates[j])-rule.cost*Math.max(0,excess)+(k===fallback?rule.bonus:0)
    if(value>utility){best=k;utility=value}
  }
  return best
}
export function pick(weights,c){
  if(c.slots)return town(weights,c,weights.rule)
  return live(weights.groups,c,weights.live)
}
