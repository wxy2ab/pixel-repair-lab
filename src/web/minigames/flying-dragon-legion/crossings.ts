import { UNITS } from './content'
import type { Battle } from './engine'
import { H, type Field } from './maps'
import type { Company } from './formations'
import type { Side } from './types'

/** One survey station per physical opening. Two roads can share the same gate
 * or run over two separate rivers. Loads are measured on the ground, not by
 * summing the head counts attached to a route name. */
export interface Crossing {
  x:number; y:number; width:number; half:number; gate:boolean
  returning?:[number,number]
  routes:number[]
  inside:[number,number]
  load:[number,number]
  bookings:[number,number]
}

export function stations(field:Field) {
  const list:Crossing[]=[]
  function add(x:number,y:number,width:number,half:number,gate:boolean){
    const routes=field.lanes.map(l=>{
      let index=-1
      for(const [i,p] of l.way.entries())if(Math.abs(p[0]-x)<3 && Math.abs(p[1]-y)<2.5)index=i
      return index
    })
    list.push({x,y,width,half,gate,routes,returning:[0,0],inside:[0,0],load:[0,0],bookings:[0,0]})
  }
  for(const p of field.bridges)add(...p.at,p.width,p.length*.5,false)
  for(const w of field.walls)if(w.kind==='gate')add(w.x,w.y,Math.hypot(w.bx-w.ax,w.by-w.ay),1,true)
  return list
}

export function countQueues(list:Crossing[],b:Battle) {
  for(const p of list){
    if(p.returning)p.returning[0]=p.returning[1]=0
    p.inside[0]=p.inside[1]=0
    p.load[0]=p.load[1]=0
    p.bookings[0]*=.72;p.bookings[1]*=.72
    for(let i=0;i<b.top;i++){
      if(!b.alive[i] || Math.abs(b.y[i]-p.y)>p.width*.5+3.5)continue
      const side=b.side[i], ahead=(p.x-b.x[i])*(side?-1:1)
      if(b.config.rightOfWay && p.returning && Math.abs(ahead)<p.half+5 && b.formationOf(i)?.maneuver===4)
        p.returning[side]++
      if(ahead< -p.half-1 || ahead>p.half+8 || UNITS[b.type[i]].armor==='air')continue
      if(Math.abs(ahead)<=p.half+1.9 && Math.abs(b.y[i]-p.y)<p.width*.5+1)p.inside[side]++
      // A stopped front row weighs more than a freely moving column.
      const speed=(b.x[i]-b.px[i])*(side?-1:1)
      p.load[side]+=speed<.045||b.fighting[i]?1.65:1
    }
  }
}
// Use a consistent outside file on both the gate and the bridge. A
// returning troop keeps its shoulder even when the adjacent road clears.
export const outside=(p:Crossing)=>p.y<H/2?-1:1
export function openingAt(list:Crossing[],x:number,y:number) {
  let best=10,opening:Crossing|undefined
  for(const p of list) {
    const d=Math.abs(x-p.x)-p.half
    if(d>=best || Math.abs(y-p.y)>p.width*.5+3.5)continue
    best=d;opening=p
  }
  return opening
}
export function returningCost(p:Crossing,side:Side) {
  return Math.min(26,(p.returning?.[side]??0)*4)
}
function cost(p:Crossing,side:Side,rider:boolean) {
  // Convert load to an estimated detour length. A wider span clears faster.
  return returningCost(p,side)+((p.load[side]+p.bookings[side])*.85+p.load[1-side]*(rider?.84:.4))*5.5/p.width
}

/** Check before committing to a span. Reserve room on the alternate road as
 * soon as the order is given so a wave does not all turn at the same tick. */
export function orders(list:Crossing[],c:Company,b:Battle,ordered:boolean) {
  const {side,x,y,road}=c,dir=side?-1:1,rider=c.drill==='wedge'
  let stop:Crossing|undefined,dist=25
  c.pace=1
  if(c.maneuver===1||c.maneuver===2||c.maneuver===4||c.maneuver===5)return
  for(const p of list){
    if(p.routes[road]<0)continue
    const d=(p.x-x)*dir-p.half
    if(d>=-2 && d<dist){dist=d;stop=p}
  }
  if(!stop)return
  const pressure=cost(stop,side,rider)
  if(pressure>35 && dist>1 && dist<17) {
    const approach=Math.min(1,(dist-1)/3,(17-dist)/5)
    c.pace=1-approach*Math.min(rider?.26:.42,(pressure-35)/96)
  }
  // The long sea crossing needs a longer approach, especially for the
  // attacking side. The defenders are already throttled by the town gates.
  if(stop.half>6 && pressure>40 && dist>0 && dist<20 && side===0)
    c.pace=Math.min(c.pace,Math.max(.48,1-(pressure-40)/90))
  if(!c.automatic || ordered || c.detour || pressure<42 || dist<5 || (c.turnX!==0 && dir*(x-c.turnX)<18) || c.lockUntil>b.ticks)return
  let best=pressure+Math.hypot(dist,y-stop.y),choice:Crossing|undefined,lane=road
  for(const p of list){
    if(p===stop || p.gate!==stop.gate || Math.abs(p.x-stop.x)>5)continue
    let route=p.routes.findIndex(k=>k>=0)
    if(route<0 || route===road)continue
    if(b.config.pairedFronts && p.gate && side && p.routes.filter(k=>k>=0).length>1){
      // After a shared gate, choose the deck with the shortest approach
      // including the queues and the ranks which have just been redirected.
      let bestExit=Infinity
      for(const span of list){
        if(span.gate || span.x>=p.x)continue
        const n=p.routes.findIndex((k,j)=>k>=0 && span.routes[j]>=0)
        if(n<0)continue
        const delay=cost(span,side,rider)+Math.abs(span.y-y)
        if(delay<bestExit){bestExit=delay;route=n}
      }
    }
    const d=(p.x-x)*dir-p.half
    if(d<2.6)continue
    const delay=Math.hypot(d,y-p.y)+cost(p,side,rider)+(rider?10:14)+pressure*.13
    if(delay<best){best=delay;choice=p;lane=route}
  }
  if(!choice)return
  if(returningCost(stop,side)>returningCost(choice,side))c.diverted=true
  c.road=lane
  c.lockUntil=b.ticks+100
  c.detour=true
  c.turnX=x+dir*Math.min(4.5,Math.max(0,dist-4))
  c.turnY=choice.y
  const count=c.members.length
  if(b.config.pairedFronts && choice.gate && side && choice.routes.filter(k=>k>=0).length>1){
    const gateX=choice.x
    const next=list.find(p=>!p.gate && p.routes[lane]>=0 && p.x<gateX)
    if(next)next.bookings[side]+=count
  }
  choice.bookings[side]+=count*3+12
  stop.bookings[side]-=Math.min(count*2+6,stop.load[side]+stop.bookings[side])
  c.pace=1
  return side?b.field.lanes[lane].way.length-1-choice.routes[lane]:choice.routes[lane]
}
