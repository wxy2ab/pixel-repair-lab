// The sector is a meeting area along cheap terrain, not an enemy order.
// A moving ally far from its keep can become the point of first contact.
import {travel} from './mistvale-evolution-march-field.mjs'
import {gap} from './mistvale-evolution-rendezvous-zones.mjs'

export function sector(frame,side){
  const ours=frame.units.filter(t=>t.side===0)
  const visible=frame.units.filter(t=>t.side===side)
  const home=frame.homes.find(t=>t.side===side)
  if(!ours.length||!home)return null
  const foes=visible.length?visible:[{...home,mp:5,reach:2}]
  // Avoid a full pairwise path search. Rank likely approaches by the
  // earliest time the two reach envelopes can overlap, then account for
  // terrain, rough ground and a leader's reluctance to leave the keep.
  const pace=u=>Math.max(1,u.mp*(u.type==='leader'?.2:.65))
  const fields=new Map()
  const field=u=>{
    if(!fields.has(u))fields.set(u,travel(frame,u))
    return fields.get(u)
  }
  const pairs=ours.flatMap(friend=>foes.map(enemy=>{
    const speed=pace(friend)+pace(enemy)
    const range=enemy.reach
    return {friend,enemy,speed,range,lower:Math.max(0,gap(friend,enemy)-range)/speed}
  })).sort((a,b)=>a.lower-b.lower)
  let best
  for(const {friend,enemy,speed,range} of pairs.slice(0,10)){
    const path=field(friend).path(enemy)
    if(!path.length)continue
    const eta=Math.max(0,field(friend).at(enemy)-range)/speed
    const merit=eta+.15*Number(enemy.type==='leader')+.025*gap(friend,enemy)
    if(best&&merit>=best.merit)continue
    const right=field(enemy)
    let gate,error=Infinity
    for(const p of path){
      const a=field(friend).at(p),b=right.at(p)
      const delta=Math.abs(Math.max(0,a-range)/pace(friend)-b/pace(enemy))
      if(delta<error){gate=p;error=delta}
    }
    best={gate,eta,merit,visible:!!visible.length,side}
  }
  return best??null
}
