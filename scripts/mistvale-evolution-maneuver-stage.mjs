// Public deployment has two independent signals. Pressure over four
// turns decides which approaches deserve a reserve. Only a verified
// nearby firing opportunity enables detailed combat choices.
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {intentions} from './mistvale-evolution-maneuver-intent.mjs'
import {travel} from './mistvale-evolution-march-field.mjs'
import {landings,begin} from './mistvale-evolution-contact-field.mjs'
import {reserve,accepts} from './mistvale-evolution-pressure-hold.mjs'
import {group,choose,plans} from './mistvale-evolution-maneuver-policy.mjs'

export function approach(teams){
  if(!teams.length||teams[0].press<.19&&teams.reduce((n,t)=>n+t.press,0)<.36)return []
  const cut=Math.max(.09,teams[0].press*.52)
  return teams.filter(t=>t.press>=cut).slice(0,2)
}
// A legal normal firing line from a current or reachable known position.
// Does not guess the actual square. Excludes skills, special sites,
// fog discovery, refills and cells that would require another unit moving.
export function local(M,live){
  const s=M.v4Visible(live),units=s.units.filter(u=>u.hp>0&&!u.guard&&!u.z&&!u.transport&&(!s.fog||M.explored(s,u)))
  const d=M.distance,groups=new Map(),map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  let mask
  for(const u of units){
    const r=M.stats(u),distance=r.reach+(u.side?r.mp:u.mp)
    if(!u.side&&u.acted)continue
    const other=units.filter(t=>!!t.side!==!!u.side&&d(t,u)<=distance)
    if(!other.length)continue
    if(u.side&&!groups.has(u.side))groups.set(u.side,begin(M,s,u.side,s.round))
    const board=u.side?groups.get(u.side):s
    mask??=s.fog?tiles.map((row,y)=>Array.from(row,(tile,x)=>M.explored(s,{x,y,z:0})?tile:'m')):tiles
    for(const p of landings(M,board,u.id,{root:!u.side})){
      if(p.special||p.z)continue
      for(const t of other)if(d(p,t)<=r.reach&&M.sight(s,p,t,mask)){
        return {side:u.side||t.side,ours:!u.side,from:u.id,to:t.id,mobile:!p.hold}
      }
    }
  }
  return null
}
const depths={screen:5,archer:3,medic:2,striker:3,decoy:6,lord:0}
export function routes(frame,fronts){
  const home=frame.homes.find(t=>!t.side)
  if(!home)return []
  const field=travel(frame,home)
  return fronts.map(t=>{
    const path=field.path(t.axis)
    return {...t,path:path.length?path:[home]}
  })
}
export function post(M,live,team,history,lanes,held){
  const {s,roles,anchor}=team,d=M.distance
  const cells=history.at(-1).tiles
  const own=team.own,claimed=new Set(held.map(t=>t.id))
  const support=u=>roles.filter(t=>t.u!==u&&(t.role==='screen'||t.role==='medic'))
  let best
  for(const {u,role} of roles){
    if(role==='lord'||u.acted||!u.mp||claimed.has(u.id)||d(anchor,u)>8)continue
    const partners=support(u)
    for(const [j,lane] of lanes.entries()){
      const depth=depths[role],goal=lane.path[Math.min(depth,lane.path.length-1)]
      const quality=p=>{
        const friends=own.filter(t=>t!==u&&d(t,p)<=2).length
        const adjacent=partners.filter(t=>d(t.u,p)===1&&t.role!==role).length
        const tile=cells[p.y]?.[p.x]
        if(!tile||tile==='?'||tile==='m'||tile==='w')return -Infinity
        const at={...u,x:p.x,y:p.y,z:0}
        const position=.14*M.groundPower(at,tile)+.07*M.evasion(s,at)
        const crowd=role==='decoy'?0:Math.min(3,friends)*.65
        return position+crowd+1.6*Math.min(2,adjacent)-1.05*d(p,goal)-
          .7*Math.abs(d(p,anchor)-depth)-3*(d(p,anchor)<=1&&role!=='medic')
      }
      const start=quality(u)
      if(!Number.isFinite(start))continue
      for(const p of landings(M,s,u.id,{root:true})){
        if(p.hold||p.special||p.z||d(p,anchor)>depth+2)continue
        const gain=quality(p)-start-.16*p.cost
        if(gain<1.6)continue
        const score=gain*(.55+lane.press)+.9*(role==='screen')-.15*j
        if(best&&best.score>=score)continue
        best={role,side:lane.side,score,action:{kind:'move',id:u.id,x:p.x,y:p.y,z:0}}
      }
    }
  }
  return best
}
// The near stage expires. If contact dissolves we can prepare again.
// Never release an archived command at run time or alter the real MP.
export function staged(M,ctx,model,mode,log=[]){
  const history=[]
  let touched=null,prepared=0
  return live=>{
    const round=live.round
    if(round>30||touched!==null&&round>=touched+4)return ctx.fallback(live)
    history.push(sighting(M,live))
    if(history.length>3)history.shift()
    if(round<4||live.side)return ctx.fallback(live)
    const contact=local(M,live)
    if(contact)touched??=round
    const teams=intentions(model,history)
    const fronts=approach(teams)
    const prepare=!contact&&mode!=='local'&&prepared<5&&fronts.length&&history.at(-1).units.filter(t=>!t.side).length>=6
    const fight=contact&&mode!=='deploy'
    if(!prepare&&!fight)return ctx.fallback(live)
    const lanes=prepare?routes(history.at(-1),fronts):[]
    const info={round,contact,teams,mode,commands:[]}
    log.push(info)
    let focus,pending,driver,finished=false
    const held=[],moved=new Set()
    const offer=(action,stage,role,side)=>{
      info.commands.push({action,stage,role,side})
      ctx.notify?.({round,stage,action,role,side})
      return action
    }
    return {next(v=live){
      if(pending){
        const t=pending
        pending=null
        const a=t.attack
        if(M.preview(M.v4Visible(v),a.id,a.target,a.attack))return offer(a,'finish',t.role,t.side)
      }
      if(!finished){
        if(prepare&&held.length<3){
          const team=group(M,v,plans.bait)
          const candidate=team&&post(M,v,team,history,lanes,held)
          if(candidate){
            const {action,role,side}=candidate
            if(!held.length)prepared++
            held.push({round,id:action.id})
            return offer(action,'deploy',role,side)
          }
        }
        if(fight&&moved.size<6){
          const team=group(M,v,plans.volley)
          const t=team&&choose(M,v,team,plans.volley,focus,moved)
          if(t){
            focus=t.attack.target
            const side=team.foes.find(a=>a.u.id===focus).u.side
            moved.add(t.attack.id)
            if(t.move)pending={...t,side}
            return offer(t.move??t.attack,'exchange',t.role,side)
          }
        }
        finished=true
      }
      const view=held.reduce((state,t)=>reserve(state,t),v)
      driver??=ctx.fallback(view)
      const a=driver.next(view)
      if(held.every(t=>accepts(M,v,a,t.id)))return a
      held.length=0
      driver=ctx.fallback(v)
      return driver.next(v)
    }}
  }
}
