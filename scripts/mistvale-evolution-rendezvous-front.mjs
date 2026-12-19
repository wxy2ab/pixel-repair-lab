// Team contact is not necessarily the first ranged exchange. Rank the
// opponent separately from the two locations conditional on that opponent.
// All numbers here are functions of the last three public observations.
import {gap as d,value} from './mistvale-evolution-rendezvous-zones.mjs'
import {laneDesign,orderOf} from './mistvale-evolution-rendezvous-lanes.mjs'

const min=(xs,defaultValue=64)=>Math.min(defaultValue,...xs)
const mean=a=>a.length?a.reduce((a,b)=>a+b,0)/a.length:0
function column(s,history,side){
  const units=s.units.filter(u=>u.side===side)
  const keep=s.homes.find(u=>u.side===side)
  const leader=units.find(u=>u.type==='leader')??keep
  const old=history.slice(0,-1).map(f=>new Map(f.units.filter(u=>u.side===side).map(u=>[u.id,u])))
  const paths=units.map(u=>{
    const v=old.findIndex(m=>m.has(u.id))
    const prev=v<0?u:old[v].get(u.id)
    const turns=v<0?1:old.length-v
    return {u,prev,turns}
  })
  function toward(goal){
    const front=paths.filter(t=>t.u.type!=='leader')
    const dist=d(leader,goal)
    const closing=front.map(({u,prev,turns})=>(d(prev,goal)-d(u,goal))/turns)
    const advance=front.map(({u})=>dist-d(u,goal)).sort((a,b)=>b-a)
    const moving=front.filter((_,i)=>closing[i]>0)
    const eta=moving.map(({u},j)=>(d(u,goal)-u.reach)/Math.max(1,u.mp)).sort((a,b)=>a-b)
    return [units.length,dist,d(keep,leader),moving.length,mean(closing),Math.max(0,...closing),
      advance[0]??0,advance[1]??0,mean(advance.slice(0,3)),eta[0]??16,eta[1]??16,
      mean(moving.map(({u})=>d(u,goal))),mean(moving.map(({u})=>u.reach))]
  }
  function arrivals(p){
    const times=[],march=[]
    let moving=0,close=0
    for(const {u,prev,turns} of paths){
      const left=d(u,p),speed=(d(prev,p)-left)/turns
      if(speed>0)moving++
      if(left<=3)close++
      const free=Math.max(0,left-u.reach)
      times.push(free/Math.max(1,u.mp))
      // Damp velocity over multiple turns. A single stationary observation
      // cannot rule out movement on the next turn.
      march.push(free/Math.max(1,.43*u.mp+.57*speed))
    }
    times.sort((a,b)=>a-b)
    march.sort((a,b)=>a-b)
    return [times[0]??16,times[1]??16,march[0]??16,march[1]??16,
      times.filter(t=>t<=3).length,march.filter(t=>t<=4).length,moving,close,d(leader,p)]
  }
  return {leader,units,toward,arrivals}
}
export function frontDesign(history,seat){
  const s=history.at(-1)
  const order=orderOf(seat,s.players),lane=laneDesign(history,order)
  const groups=Array.from({length:s.players},(_,side)=>column(s,history,side))
  const allies=groups[0],a=allies.leader
  const fronts=groups.slice(1).map((g,k)=>{
    const side=k+1,b=g.leader
    const own=allies.toward(b),foe=g.toward(a)
    const close=min(allies.units.map(u=>min(g.units.map(v=>d(u,v)))))
    const other=groups.slice(1).filter(t=>t!==g)
    const nearest=min(other.map(t=>d(a,t.leader)))
    const rival=min(other.map(t=>d(b,t.leader)))
    const context=[s.players,s.round,s.fog,s.city,s.limited,s.leaders,+order[side],
      d(a,b),d(a,b)-nearest,d(a,b)-rival,close,close-d(a,b),...own,...foe,
      ...[3,4,6,7,9,10].map(i=>own[i]-foe[i])]
    const plans=lane.plans.filter(t=>t.side===side).map(({x,...p})=>{
      const us=allies.arrivals(p.own),them=g.arrivals(p.foe)
      const left=d(a,p.own),right=d(b,p.foe)
      const geometry=[left,right,left-right,Math.abs(left-right),left/Math.max(1,left+right),
        d(p.own,p.foe),left+right-d(a,b),left-own[7],right-foe[7],
        Math.abs(left-own[6]-right+foe[6]),...us,...them]
      for(const j of [0,1,2,3])geometry.push(Math.abs(us[j]-them[j]),Math.max(us[j],them[j]))
      for(const q of [p.own,p.foe]){
        const tile=s.tiles[q.y][q.x]
        geometry.push(+(tile==='?'),+('fhbck'.includes(tile)),+(tile==='w'))
      }
      return {...p,x:[...context,...geometry]}
    })
    return {side,x:context,plans}
  })
  return {context:lane.context,fronts,baseline:lane.baseline}
}
export function frontPredict(model,design){
  const {fronts,context,baseline}=design
  const [chance]=value(model.clock,context)
  const [time,init]=value(model.when,context)
  const step=Math.max(1,Math.min(5,Math.round(time)))
  const ranked=[]
  for(const f of fronts){
    const side=fronts.length===1?1:value(model.opponent,f.x)[0]
    for(const {x,...p} of f.plans){
      const [quality,prob]=value(model.location,x)
      ranked.push({...p,step,init,score:prob*side,utility:quality*side})
    }
  }
  ranked.sort((a,b)=>b.utility-a.utility)
  const zones=[]
  for(const t of ranked){
    if(zones.some(u=>t.side===u.side&&Math.max(d(u.own,t.own),d(u.foe,t.foe))<5))continue
    zones.push(t)
    if(zones.length===3)break
  }
  return {chance,zones,baseline}
}
