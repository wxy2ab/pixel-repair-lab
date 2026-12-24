import type { Battle,Struct } from './engine'
import { UNITS } from './content'
import { W } from './maps'

// Two inner keeps can share the outer approach. Otherwise use the
// bridge itself, even when more than one span leads to the same gate.
export function frontAxis(b:Battle,index:number) {
  const lane=b.field.lanes[index],way=lane.way
  return b.field.lanes.some(other=>other!==lane && other.way[0][1]===way[0][1])?
    way[way.length-1][1]:way[0][1]
}

/** Compare the bridges using visible troops, surviving gates and the ground
 * taken on the far bank. A single gate may be served by two different spans. */
function scoutRoads(b:Battle) {
  const roads=b.field.lanes.map((lane,index)=>{
    const [x,y]=lane.way[lane.way.length-1]
    const gate=b.structs.find(s=>s.kind==='gate'&&s.alive&&Math.abs(s.x-x)<3&&Math.abs(s.y-y)<3)
    const axis=frontAxis(b,index)
    const bridge=b.field.bridges.find(p=>Math.abs(p.at[1]-axis)<3)
    return {index,y:axis,exit:y,mid:bridge?.at[0]??W/2,gate:gate?gate.hp/gate.max:0,head:0,guard:0,foe:0,invasion:0,archers:0,rams:0,defenders:0}
  })
  for(let i=0;i<b.top;i++){
    if(!b.alive[i]||b.x[i]<18||b.x[i]>61||UNITS[b.type[i]].armor==='air')continue
    let r=roads[0]
    for(const road of roads)if(Math.abs(b.y[i]-road.y)<Math.abs(b.y[i]-r.y))r=road
    const value=UNITS[b.type[i]].bounty*b.hp[i]/b.max[i]
    if(b.side[i]){
      r.foe+=value
      if(b.x[i]>r.mid-3)r.defenders+=value
      if(b.x[i]<r.mid-5)r.invasion+=value
    }else{
      const unit=UNITS[b.type[i]]
      if(unit.siege && b.x[i]>r.mid-9)r.rams+=value
      if(unit.range>3)r.archers+=value
      if(b.x[i]>r.mid-2)r.head+=value
      else r.guard+=value
    }
  }
  return roads
}

// The physical gate disappears from the live list when it falls. Several
// roads may lead to it, so count gates rather than routes.
export function openings(b:Battle) {
  return b.field.walls.filter(w=>w.kind==='gate').length -
    b.structs.filter(s=>s.alive && s.kind==='gate').length
}

export function attackRoad(b:Battle) {
  const follow=b.config.pursuit && openings(b)>0
  const score=(r:ReturnType<typeof scoutRoads>[number])=>
    Math.min(42,r.head)*1.4+Math.min(15,r.guard)*.36-r.foe*.64-r.gate*19+
    (follow && !r.gate ? 30+Math.min(16,r.rams)-Math.min(24,r.invasion) : 0)
  return scoutRoads(b).reduce((best,r)=>score(r)>score(best)?r:best).index
}

/** Form one mixed assault column, a shield line on the threatened approach,
 * and a mounted wing. A change only affects the next production cycles. */
export function assignColumns(b:Battle,camps:Struct[],main:number) {
  const order=b.sides[0].siege
  const lead=order && !order.broken && b.time<order.until ? order : undefined
  if(lead)main=lead.lane
  const roads=scoutRoads(b),others=roads.filter(r=>r.index!==main)
  if(!others.length)return
  const danger=(r:typeof roads[number])=>r.invasion*2+r.foe-r.guard*.45
  const follow=b.config.pursuit && openings(b)>0
  // A parallel span into the same breach lets riders approach the defending
  // crossbows from the other side. A single approach still needs a diversion.
  const feeders=others.filter(r=>r.exit===roads[main].exit)
  const flank=(follow && !roads[main].gate && feeders.length?feeders:others)
    .reduce((a,r)=>r.foe<a.foe?r:a).index
  // Two spans can converge on one gate. Pick a different destination
  // for the second siege train, even if riders use the nearer span.
  const exits=others.filter(r=>r.exit!==roads[main].exit)
  const second=exits.length ? exits.reduce((a,r)=>r.foe<a.foe?r:a).index : flank
  const screen=others.reduce((a,r)=>danger(r)>danger(a)?r:a).index
  const available=camps.filter(s=>!s.fixedRoad && s.def?.unit!=='falcon')
  const nearest=(unit:string,lane:number)=>available.filter(s=>s.def?.unit===unit)
    .sort((a,b)=>Math.abs(a.y-roads[lane].y)-Math.abs(b.y-roads[lane].y))[0]
  const pair=[nearest('talon',main),nearest('galer',main)]
  const ram=available.find(s=>s.id===lead?.camp && s.def?.unit==='ram') ?? available.find(s=>s.def?.unit==='ram')
  const advance=follow && !roads[main].gate
  const relief=advance?available.find(s=>!pair.includes(s) && s.def?.unit==='talon'):undefined
  let held=0
  for(const s of available) {
    if(s.id===lead?.camp || pair.includes(s) || s.def?.unit==='colossus' || s===ram){
      s.lane=main;s.duty=advance && s.def?.unit!=='ram'?'relief':'breach'
    }else if(s.def?.unit==='ram'){
      const train=roads[second]
      const supported=train.head-train.rams>5 && train.head>=train.defenders*.5
      s.lane=advance && !supported?main:second;s.duty='breach'
    }else if(s===relief && danger(roads[screen])<28){
      s.lane=roads[main].rams>4?main:flank;s.duty='relief'
    }else if(s.def?.unit==='wolf'){
      s.lane=flank;s.duty='wing'
    }else{
      s.lane=held++%3===2?flank:screen
      s.duty=s.lane===flank && flank!==screen?'wing':'screen'
    }
  }
}

// Defend the actual bridgehead. Count a column headed towards the same
// gate on another span, but do not abandon its approach to cover this one.
export function defenceRoad(b:Battle) {
  const roads=scoutRoads(b)
  const threat=(r:typeof roads[number])=>r.head*1.3+r.guard*.32+r.rams*2.5-r.defenders*.65+
    roads.reduce((sum,p)=>sum+(p!==r && p.exit===r.exit?p.head*.36:0),0)
  return roads.reduce((a,r)=>threat(r)>threat(a)?r:a).index
}

export function defendColumns(b:Battle,camps:Struct[],main:number) {
  const order=b.sides[1].siege
  const lead=order && !order.broken && b.time<order.until?order:undefined
  if(lead)main=lead.lane
  const roads=scoutRoads(b),others=roads.filter(r=>r.index!==main)
  if(!others.length)return
  const available=camps.filter(s=>!s.fixedRoad && s.def?.unit!=='bat')
  const chance=(r:typeof roads[number])=>r.archers*.85+r.invasion*.2-r.head*.5-r.guard*.22
  const wing=others.reduce((a,r)=>chance(r)>chance(a)?r:a)
  const anchor=available.find(s=>s.def?.unit==='warden')
  const archer=available.find(s=>s.def?.unit==='gunner')
  const centre=anchor ?? archer ?? available.find(s=>s.def?.unit!=='boar') ?? available[0]
  const rider=available.find(s=>s!==centre && s.id!==lead?.camp && s.def?.unit==='boar')
  const booked=roads.map(()=>0)
  // Keep a line and covering fire on the main road. The remaining
  // companies cover other mouths before doubling up at a busy gate.
  for(const s of available){
    if(s.id===lead?.camp || s===centre || s===archer){
      s.lane=main;s.duty=s.id===lead?.camp?'breach':'screen'
      booked[main]++
    }else if(s===rider){
      s.lane=wing.index;s.duty='wing'
      booked[s.lane]++
    }
  }
  for(const s of available){
    if(s.id===lead?.camp || s===centre || s===archer || s===rider)continue
    const need=(r:typeof roads[number])=>Math.min(48,r.head+r.guard*.35+r.rams*2)-Math.min(36,r.defenders*.5)-
      22*booked[r.index]+(booked[r.index]?0:96)-Math.abs(r.exit-s.y)*.25
    const road=roads.reduce((a,r)=>need(r)>need(a)?r:a)
    s.lane=road.index;s.duty=road.index===main || road.head>=4?'screen':'wing'
    booked[road.index]++
  }
}
