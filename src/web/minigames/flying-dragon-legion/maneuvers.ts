import type { Battle } from './engine'
import type { Company } from './formations'
import type { Crossing } from './crossings'

/** Dispatch files from the centre of each half first. Keep the interval in
 * simulation ticks so changing the display rate never changes the battle. */
export function dispatch(c:Company,b:Battle,rank:number,file:number,files=10) {
  const axis=b.field.lanes[c.road].way[0][1]
  const offset=Math.abs(c.y-axis)
  const interval=b.field.bridges.some(p=>p.length>12)?68:58
  c.release=rank*interval+Math.round(offset*2.8)+((file<files/2?0:1)===c.side?0:26)+((file+rank)%2)*13+(c.drill==='wedge' && c.id%2===0?8:0)
  // A deadline, not the primary dispatch order, in a responsive host.
  if(b.config.fieldReserves)c.release=Math.round(c.release*(b.config.jointAdvance ? .68 : .78))
  if(files===6)c.release=Math.round(c.release*.34)
  c.waiting=c.release>0
  c.parity=(rank+file)&1
}

/** Meter columns upstream. A unit already on the deck, defending its post
 * or crossing a gate must never be held by the next stop. */
export function bound(c:Company,b:Battle,list:Crossing[]) {
  c.cover=false
  c.bound=false
  if(c.maneuver || c.detour)return
  const dir=c.side?-1:1
  const alternate=((Math.floor(b.ticks/21)+c.parity)&1)===0
  let nearest:Crossing|undefined, distance=19
  for(const p of list){
    if(p.routes[c.road]<0)continue
    const d=(p.x-c.x)*dir-p.half
    if(d<=.9 && d>=-2*p.half-1)return
    if(d>.9 && d<distance){distance=d;nearest=p}
  }
  if(!nearest)return
  // A head file can already see the next span while the back rank is
  // still in a gate. Clear that gate before taking up overwatch when
  // there is enough bank left for a full bound before the bridge.
  if(b.config.rightOfWay && !nearest.gate && distance>8 && list.some(p=>
    p.gate && p.routes[c.road]>=0 && Math.abs(c.x-p.x)<6.2 && Math.abs(c.y-p.y)<p.width*.5+4
  )){
    c.pace=Math.max(c.pace,.86)
    return
  }
  const p=nearest
  const load=p.inside[c.side]+.67*p.inside[1-c.side]
  const capacity=p.width*(p.gate?3.2:p.half+1.8)
  if(load<capacity*.55)return
  // Two alternating groups leapfrog, leaving passing room for the file
  // which has the right of way. Slow before entering the funnel.
  const near=p.gate?5:3
  if(distance<near)return
  const busy=Math.min(1,(load/capacity-.55)*1.22)
  const base=c.drill==='wedge'?.43:.29
  c.bound=!alternate
  c.pace=Math.min(c.pace,1-busy*(1-(alternate?base:base+.37)))
  c.cover=alternate
}
