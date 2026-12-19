// Public observations only. Stable order for ties is the original control's.
// Local side numbers identify actions, never features or training classes.
import {opponents} from './mistvale-evolution-inlet-scout-flank.mjs'

const round=x=>+Math.max(-4,Math.min(4,x)).toFixed(5)
const power=r=>Math.max(0,...r.attacks.map(w=>w.damage*w.strikes))
export function observe(M,v){
  const s=M.v4Visible(v),c=M.v7Context(s),n=s.config.sides
  const {chief}=c
  if(!chief)return null
  const targets=opponents(c)
  const stat=u=>c.range.get(u)??M.stats(u)
  const own=c.line.filter(u=>!u.guard&&u.hp>0&&!u.transport)
  const foes=c.foes.filter(u=>!u.guard&&u.hp>0&&!u.transport)
  const gap=(u,g)=>(M.distance(u,g)-stat(u).reach)/Math.max(1,stat(u).mp)
  const shared=[1,+(n===3),+(n===4),+(s.config.mode==='city'),+!!s.config.townLimits?.actions,
    +(s.config.victory==='leaders'),+!!s.fog,+(s.config.fog==='all'),s.config.size/4,
    (s.round-4)/4,s.config.richness/3,chief.hp/50,M.v11Orders.funds(s)/150,
    own.length/8,own.filter(u=>M.distance(chief,u)<=2).length/5,
    own.filter(u=>stat(u).reach>1).length/4,foes.length/(6*n)]
  const choices=targets.map((t,i)=>{
    const g=t.lord??t.goal,l=t.lord
    const army=foes.filter(u=>u.side===t.side)
    const hits=army.map(u=>gap(u,chief)).sort((a,b)=>a-b)
    const outgoing=own.map(u=>gap(u,g)).sort((a,b)=>a-b)
    const distance=M.distance(chief,g)
    const others=targets.filter(a=>a!==t).map(a=>a.lord??a.goal)
    const otherDist=Math.min(60,...others.map(o=>M.distance(g,o)))
    const guarding=army.filter(u=>M.distance(u,g)<=2)
    const passing=army.filter(u=>M.distance(u,chief)+2<distance)
    const nearest=army.filter(u=>others.every(o=>M.distance(u,chief)<M.distance(u,o)))
    const strength=a=>a.reduce((sum,u)=>sum+power(stat(u))*u.hp/Math.max(1,stat(u).hp),0)
    const visible=+!!l
    const x=[...shared,+(i===0),i/2,visible,distance/24,Math.min(distance,otherDist)/24,
      +(distance<=otherDist),Math.max(-1,Math.min(1,(distance-otherDist)/12)),
      (t.side-1)/(n-1),+((v.seat+t.side)%n<v.seat),
      (l?.hp??0)/50,army.length/8,strength(army)/150,guarding.length/6,
      army.filter(u=>stat(u).reach>=3).length/3,army.filter(u=>stat(u).mp>=7).length/3,
      passing.length/5,strength(passing)/120,nearest.length/3,
      Math.min(8,hits[0]??8)/4,Math.min(8,hits[1]??8)/4,
      Math.min(8,outgoing[0]??8)/4,Math.min(8,outgoing[1]??8)/4,
      hits.filter(d=>d<=2).length/3,outgoing.filter(d=>d<=2).length/3,
      Math.max(0,...army.map(u=>stat(u).mp))/9,Math.max(0,...army.map(u=>power(stat(u))))/45,
      +(distance<=otherDist&&!s.fog),+!!(s.fog&&i===0)]
    if(!x.every(Number.isFinite))throw Error('Invalid public rival features')
    return {side:t.side,x:x.map(round)}
  })
  return {choices}
}
