// Replace one exposed strike when allowing for an unknown capital
// materially changes the exchange. No oracle or map identifier available.
import {forecast} from './mistvale-rl-fog.mjs'
import {decide,scores} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {intervene} from './mistvale-evolution-inlet-watchtower-driver.mjs'

export function inspect(M,v,a,table){
  if(!v.fog||!v.eco||a?.kind!=='attack')return null
  const original=forecast(M,v,a,table)
  if(!original)return null
  const seen=new WeakMap(),changes=[]
  // Reprice only the attacker's legal alternatives. Keep stationary enemy
  // threat forecasts untouched. Pass no records of past or future actions.
  const local=Object.create(M,{
    preview:{value(s,id,target,attack){
      const p=M.preview(s,id,target,attack)
      if(p&&id===a.id)seen.set(p,{kind:'attack',id,target,attack})
      return p
    }},
    exchangeOdds:{value(u,t,p){
      const base=M.exchangeOdds(u,t,p),cmd=seen.get(p)
      if(!cmd)return base
      const revised=cmd.target===a.target&&cmd.attack===(a.attack??0)?original:forecast(M,v,cmd,table)
      changes.push({base,revised:revised??base})
      return revised??base
    }}
  })
  const event=decide(local,v,a)
  if(!event)return null
  if(changes.length!==event.options.length)throw Error('Forecast alignment failed')
  const k=event.index,x=event.options[k],before={...x,...changes[k].base}
  if(scores(before).trade-x.trade<3)return null
  const style=event.picks.protect>=0?'protect':'trade'
  const j=event.picks[style],y=event.options[j]
  if(y.loss>x.loss+1e-5||y.kill<x.kill-.1)return null
  if(v.units.find(u=>u.id===y.target)?.gear==='phoenix')return null
  // Require a change in relative value, not merely a generic strike swap.
  const advantage=y.trade-x.trade,prior=scores({...y,...changes[j].base}).trade-scores(before).trade
  if(advantage<2||advantage-prior<2)return null
  return {...event,style,advantage,priorAdvantage:prior}
}
export const adapter=(parent,table)=>intervene(parent,t=>t.style,(M,v,a)=>inspect(M,v,a,table))
