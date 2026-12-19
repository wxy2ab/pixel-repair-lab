// Compact browser inference. Deliberately omit identifiers, coordinates,
// map and combat seeds, archive labels, action counts and future outcomes.
import {styles} from './mistvale-evolution-inlet-watchtower-policy.mjs'

export function alternatives(event){
  const seen=new Set()
  if(!event)return []
  return styles.filter(k=>{
    const index=event.picks[k]
    if(index<0||seen.has(index))return false
    seen.add(index)
    return true
  })
}
export function features(c,event,k){
  const a=event.options[event.index],b=event.options[event.picks[k]]
  const dif=(key,unit=1)=>(b[key]-a[key])/unit
  const v=[1,+(c.sides===3),+(c.sides===4),+(c.victory==='leaders'),+(c.mode==='city'),
    +(c.townLimits?.actions===1),+(c.fog!=='off'),Math.min(1,event.round/30),
    +(a.target===b.target),+(event.picks.trade===event.picks.protect),
    a.ownLord,event.hp/60,a.hp/60,b.hp/60,a.kill,a.loss,a.pressure,a.threat/25,
    dif('kill'),dif('loss'),dif('dealt',20),dif('taken',20),dif('threat',25),dif('pressure'),
    dif('hero'),dif('lord'),dif('healer'),dif('ranged'),dif('first'),dif('revive'),dif('enemyRevive'),
    dif('trade',30),dif('protect',30)]
  if(!v.every(Number.isFinite))throw Error('Non-finite strike feature')
  return v.map(x=>Math.max(-2,Math.min(2,x)))
}
const dot=(v,w)=>v.reduce((s,x,j)=>s+x*w[j],0)
// Only the live head can be used by a game player. The search heads are
// applied by the lab after the reference game has already been completed.
export function choose(model,c,event,head='live'){
  if(!['live','rescue','refine'].includes(head))throw Error('Invalid decision head')
  const options=alternatives(event)
  const w=model[head]
  let arm=head==='live'?'shoal':options[0]??'shoal',best=head==='live'?.035:-Infinity
  if(!w)return arm
  for(const k of options){
    const value=dot(features(c,event,k),w)
    if(value>best){arm=k;best=value}
  }
  return arm
}
