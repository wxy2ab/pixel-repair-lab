import type { Side, UnitDef } from './types'
import type { Field } from './maps'
import { H, W } from './maps'

export type Drill = 'line' | 'wedge' | 'volley' | 'column'
export interface Company {
  duty?:'wing'|'breach'|'screen'|'relief'
  escort?:{ram:number;gen:number;until:number}
  easing?:boolean
  echelon?:number
  release?:number
  call?:'relief'|'wing'|'advance'
  prize?:number
  calledAt?:number
  musterX?:number
  waiting?:boolean
  parity:number
  bound?:boolean
  cover?:boolean
  sweepY?:number
  id:number
  drill:Drill
  road:number
  automatic:boolean
  pace:number
  detour:boolean
  turnX:number
  turnY:number
  lockUntil:number
  firstHit:number
  passing?:boolean
  diverted?:boolean
  shoulder?:number
  rallyX:number
  rallyY:number
  rounds:number
  formed:number
  side:Side
  wing:number
  members:number[]
  index:number
  x:number
  y:number
  dx:number
  dy:number
  spread:number
  fold?:number
  offset:number
  // 0 on approach, 1 wheeling around the screen, 2 turning into the rear, 3 committed, 4 reforming, 5 fresh charge
  maneuver:number
  end:number
  arcX:number
  arcY:number
  preyX:number
  preyY:number
  contact:number
  nextScout:number
}
export const mounted=(unit:UnitDef)=>unit.id==='wolf'||unit.id==='boar'
export function drillFor(unit:UnitDef): Drill {
  return mounted(unit)?'wedge':unit.range>3?'volley':unit.siege || unit.r>.7?'column':'line'
}

/** File is transverse displacement. Depth is measured back from the first rank.
 * Keep the centre of each rank on the same axis, even for incomplete ranks. */
export function station(drill:Drill,n:number,count:number,body:number) {
  if(drill==='wedge') {
    const row=Math.ceil((n%9)/2), tier=Math.floor(n/9)
    return {file:row*(n%2?1:-1)*.91,depth:row*.91+tier*5.2}
  }
  const width=drill==='column'?1:drill==='volley'?6:count<=8?4:5
  const row=Math.floor(n/width),size=Math.min(count-row*width,width)
  const step=Math.max(body*2+.24,drill==='volley'?1.25:1.08)
  return {file:(n%width-(size-1)*.5)*step,depth:row*(step+.12)}
}

/** On a crossing everyone shares the deck. The approach narrows over several
 * ranks. Until the last rank clears it, only use the part between the rails. */
export function corridor(field:Field,x:number,y:number) {
  let limit=8
  for(const bridge of field.bridges) {
    const dx=Math.abs(x-bridge.at[0])-bridge.length*.5
    if(dx>8 || Math.abs(y-bridge.at[1])>10)continue
    limit=Math.min(limit,Math.max(.85,bridge.width*.5-.64)+Math.max(0,dx-1.3)*.76)
  }
  for(const gate of field.walls) {
    if(gate.kind!=='gate'||Math.abs(y-gate.y)>7)continue
    const dx=Math.abs(x-gate.x)
    if(dx<7)limit=Math.min(limit,2.45+Math.max(0,dx-1)*.66)
  }
  return limit
}
export function clearRoute(stop:Uint8Array,x:number,y:number,tx:number,ty:number) {
  const n=Math.ceil(Math.max(Math.abs(tx-x),Math.abs(ty-y))*2)
  for(let i=1;i<=n;i++) {
    const u=x+(tx-x)*i/n,v=y+(ty-y)*i/n
    if(u<.55||v<.55||u>W-.55||v>H-.55||stop[Math.floor(v)*W+Math.floor(u)])return false
  }
  return true
}

// A compressed six-abreast volley file is narrower than the archers' bodies.
// Feed the outer files into a second rank instead, keeping each rank in order.
export function bridgeStation(drill:Drill,k:number,count:number) {
  const files=drill==='wedge'?2:3
  const row=Math.floor(k/files),size=Math.min(files,count-row*files)
  const spacing=files===2?1.26:1.02
  return {file:(k%files-(size-1)*.5)*spacing,depth:row*spacing}
}
