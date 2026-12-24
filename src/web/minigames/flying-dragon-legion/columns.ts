import type { Battle,Struct } from './engine'
import { UNITS } from './content'
import { W } from './maps'

/** Compare the bridges using visible troops, surviving gates and the ground
 * taken on the far bank. A single gate may be served by two different spans. */
function scoutRoads(b:Battle) {
  const roads=b.field.lanes.map((lane,index)=>{
    const [x,y]=lane.way[lane.way.length-1]
    const gate=b.structs.find(s=>s.kind==='gate'&&s.alive&&Math.abs(s.x-x)<3&&Math.abs(s.y-y)<3)
    // Some roads share the outer gate and split at the inner keep.
    const shared=b.field.lanes.some(other=>other!==lane && other.way[0][1]===lane.way[0][1])
    const axis=shared?y:lane.way[0][1]
    const bridge=b.field.bridges.find(p=>Math.abs(p.at[1]-axis)<3)
    return {index,y:axis,exit:y,mid:bridge?.at[0]??W/2,gate:gate?gate.hp/gate.max:0,head:0,guard:0,foe:0,invasion:0}
  })
  for(let i=0;i<b.top;i++){
    if(!b.alive[i]||b.x[i]<18||b.x[i]>61||UNITS[b.type[i]].armor==='air')continue
    let r=roads[0]
    for(const road of roads)if(Math.abs(b.y[i]-road.y)<Math.abs(b.y[i]-r.y))r=road
    const value=UNITS[b.type[i]].bounty*b.hp[i]/b.max[i]
    if(b.side[i]){
      r.foe+=value
      if(b.x[i]<r.mid-5)r.invasion+=value
    }else{
      if(b.x[i]>r.mid-2)r.head+=value
      else r.guard+=value
    }
  }
  return roads
}

export function attackRoad(b:Battle) {
  const score=(r:ReturnType<typeof scoutRoads>[number])=>
    Math.min(42,r.head)*1.4+Math.min(15,r.guard)*.36-r.foe*.64-r.gate*19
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
  const flank=others.reduce((a,r)=>r.foe<a.foe?r:a).index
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
  let held=0
  for(const s of available) {
    if(s.id===lead?.camp || pair.includes(s) || s.def?.unit==='colossus' || s===ram){
      s.lane=main;s.duty='breach'
    }else if(s.def?.unit==='ram'){
      s.lane=second;s.duty='breach'
    }else if(s.def?.unit==='wolf'){
      s.lane=flank;s.duty='wing'
    }else{
      s.lane=held++%3===2?flank:screen
      s.duty=s.lane===flank && flank!==screen?'wing':'screen'
    }
  }
}
