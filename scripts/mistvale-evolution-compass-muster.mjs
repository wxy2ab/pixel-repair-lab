// Only change the assembly area during an already approved preparation
// turn. The ordinary exchange controller still owns actual contact.
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {staged,local} from './mistvale-evolution-maneuver-stage.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {group,plans,exposure} from './mistvale-evolution-maneuver-policy.mjs'
import {predict} from './mistvale-evolution-compass-zones.mjs'

export function prefer(M,live,event,zone){
  const {role,action}=event,d=M.distance
  if(event.stage!=='deploy'||role==='lord'||action.kind!=='move')return
  const team=group(M,live,plans.bait)
  if(!team)return
  const {s,own}=team,unit=own.find(t=>t.id===action.id)
  if(!unit||unit.acted||!unit.mp||unit.z)return
  const pcs=landings(M,s,unit.id,{root:true}).filter(t=>!t.special&&!t.z&&!t.hold)
  const base=pcs.find(t=>t.x===action.x&&t.y===action.y)
  if(!base)return
  const map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  const rear=['archer','striker','medic'].includes(role)
  const friends=team.roles.filter(t=>t.u!==unit&&t.role!=='lord')
  const merit=p=>{
    const tile=tiles[p.y][p.x]
    if('mw'.includes(tile))return -Infinity
    const here={...unit,x:p.x,y:p.y}
    const cover=.14*M.groundPower(here,tile)+.07*M.evasion(s,here)
    const near=friends.filter(t=>d(t.u,p)<=2)
    const support=near.some(t=>t.role==='screen'||role==='screen'&&t.role==='medic')
    const friendly=Math.min(3,near.length)*.6+1.6*support
    const gap=d(p,zone.meeting),distance=d(p,zone.home)
    const formation=rear?Math.abs(gap-2)+Math.max(0,distance-d(zone.meeting,zone.home)+1):
      role==='decoy'?Math.abs(gap-1):gap
    return cover+friendly-formation-.17*p.cost-.45*exposure(M,team,p)
  }
  const before=merit(base)
  if(!Number.isFinite(before))return
  let best
  for(const p of pcs){
    if(p===base||d(p,team.anchor)>(rear?6:8))continue
    if(exposure(M,team,p)>exposure(M,team,base)+1)continue
    if(role!=='decoy'&&!friends.some(t=>d(t.u,p)<=3))continue
    const gain=merit(p)-before
    if(gain<1.5||best&&gain<=best.gain)continue
    best={action:{...action,x:p.x,y:p.y},gain}
  }
  return best
}
export function rally(M,ctx,intent,observe=()=>{}){
  let last,started
  const log=[]
  const base=staged(M,{fallback:ctx.fallback,notify:t=>{last=t}},intent,'both',log)
  return view=>{
    const driver=base(view),record=log.at(-1),t=record?.teams[0]
    let zone
    if(record?.round===view.round&&!record.contact&&t?.seen&&
        (started===undefined||view.round<started+3)){
      const estimate=predict(M,sighting(M,view),record.teams)
      if(estimate.warning&&M.distance(estimate.fixed,estimate.meeting)>=3)zone=estimate
    }
    let changed=0
    return {next(v=view){
      last=null
      const a=driver.next(v)
      if(!last)return a
      const event=last
      if(event.action!==a)throw Error('Unexpected deployment event')
      if(zone&&event.stage==='deploy'&&event.side===t.side&&changed<2){
        if(local(M,v))zone=null
        else{
          const p=prefer(M,v,event,zone)
          if(p){
            started??=view.round
            changed++
            const {round,side,role}=event
            observe({round,side,role,zone,prior:a,...p})
            ctx.notify?.({...event,stage:'muster',action:p.action})
            return p.action
          }
        }
      }
      ctx.notify?.(event)
      return a
    }}
  }
}
