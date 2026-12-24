import { frontAxis } from './columns'
import type { Battle } from './engine'
import type { Company } from './formations'
import { returningCost, type Crossing } from './crossings'
import { W } from './maps'
import { UNITS } from './content'

const line=()=>({front:0,archers:0,contact:0,marching:0,queue:0,returning:0})
const depth=(side:number,x:number)=>side?W-x:x

/** Sample both fronts before issuing either army's orders. Strength includes
 * the health left in each file. A reinforcement already on the way counts
 * towards the request even while it is out of contact. */
export function mobilize(b:Battle,openings:Crossing[],teams:(Company|null)[],lanes:Uint8Array,stages:Uint8Array) {
  const roads=b.field.lanes
  const axes=roads.map((_,i)=>frontAxis(b,i))
  const strengths=[roads.map(line),roads.map(line)]
  const reserve:Company[][]=[[],[]]
  for(let i=0;i<b.top;i++){
    if(!b.alive[i])continue
    const side=b.side[i],c=teams[i],unit=UNITS[b.type[i]]
    if(c?.waiting){
      if(c.members.find(j=>teams[j]===c)===i)reserve[side].push(c)
      continue
    }
    if(unit.armor==='air')continue
    const r=strengths[side][lanes[i]]
    const value=Math.max(0,b.hp[i]/b.max[i])
    if(!b.fighting[i] && depth(side,b.x[i])<31)r.marching+=value
    else {
      r.front+=value
      if(b.fighting[i])r.contact++
      if(unit.range>3)r.archers+=value
    }
  }
  if(!reserve[0].length && !reserve[1].length)return false
  for(const side of [0,1] as const) {
    const own=strengths[side],enemy=strengths[1-side]
    const assault=b.assault(side)
    for(const p of openings)for(const [n,r] of own.entries()){
      if(p.routes[n]<0)continue
      const capacity=p.width*(p.gate?4:p.half+3)
      r.returning=Math.max(r.returning,returningCost(p,side))
      r.queue=Math.max(r.queue,p.inside[side]/capacity)
    }
    // Let the next ranks close up in the space left by the vanguard.
    // Keep them behind the gate apron and out of the crossing lanes.
    const limit=Math.min(21,...openings.map(p=>depth(side,p.x)-p.half-10))
    for(const c of reserve[side]){
      const start=32-2*c.echelon!
      c.musterX=Math.min(limit,start+Math.max(0,b.ticks-19)*.042)
    }
    if(b.ticks<37)continue
    // A gap in the line calls for shields. Riders can use the quieter road
    // to pass the opposing archers. Do not empty a whole wing at one call.
    const need=(n:number)=>enemy[n].front*.76+enemy[n].contact*.35-own[n].front-own[n].marching*.67
    const pressure=Math.max(...own.map((_,n)=>need(n)))
    let budget=pressure>30?22:pressure>0?15:9
    for(const c of reserve[side]){
      if(budget<=0)break
      const mounted=c.drill==='wedge'
      // Never leapfrog the whole army. A deeper echelon can start earlier
      // when an exposed crossing needs it, while a busy one meters at source.
      if(c.release!-b.ticks>(pressure>18?104:mounted?82:44))continue
      let road=c.road
      const score=(n:number)=>{
        const way=roads[n].way
        const axis=side && b.config.pairedFronts?axes[n]:way[side?way.length-1:0][1]
        const dy=Math.abs(c.y-axis)
        const lane=own[n],foe=enemy[n]
        const opportunity=mounted?foe.archers*.65-foe.front*.47-lane.marching*.38:need(n)
        return opportunity-lane.returning-24*lane.queue-1.65*dy+(n===c.road?10:0)
      }
      const open=(n:number)=>{
        const r=own[n],urgent=need(n)>10
        return r.queue<=(urgent?1.35:.92) && r.marching<=(urgent?85:62) &&
          (urgent || enemy[n].front+r.contact>=6)
      }
      // A busy road cannot win the bid and then keep a whole reinforcement
      // at home. Book another live front before falling back to the deadline.
      if(c.automatic && assault?.lane!==road)for(let n=0;n<roads.length;n++){
        if(b.config.jointAdvance && !open(n))continue
        if((b.config.jointAdvance && !open(road)) || score(n)>score(road))road=n
      }
      if(!open(road))continue
      const r=own[road],urgent=need(road)>10
      const change=road!==c.road
      if(change) {
        if(own[c.road].returning>r.returning)c.diverted=true
        c.road=road
        c.lockUntil=b.ticks+108
        const way=roads[road].way
        for(const i of c.members)if(teams[i]===c){
          lanes[i]=road
          let k=0
          while(k<way.length && depth(side,way[side?way.length-1-k:k][0])<depth(side,b.x[i]))k++
          stages[i]=k
        }
      }
      c.call=change?'wing':urgent?'relief':'advance'
      c.calledAt=b.ticks
      c.waiting=false
      budget-=c.members.length
      r.marching+=c.members.length
    }
  }
  return true
}
