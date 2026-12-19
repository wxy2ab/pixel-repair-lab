// Experimental search branch. Keep responsibility for the units that
// formed the first screen after routine movement takes over.
import {rally} from './mistvale-evolution-compass-muster.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {reserve,accepts} from './mistvale-evolution-pressure-hold.mjs'
import {group,plans} from './mistvale-evolution-maneuver-policy.mjs'

export function danger(M,foes,p){
  return foes.reduce((n,t)=>{
    const range=M.distance(t.u,p)-t.r.reach
    return n+(range<=0?2:range<=t.r.mp?1:0)
  },0)
}
// Penalize leaving a rear unit alone even if the moving unit itself has
// plenty of support. Ignore army-wide formation changes far from the squad.
export function grade(M,team,member,squad,place){
  const d=M.distance,roles=team.roles.filter(t=>t.role!=='lord')
  const pos=t=>t===member?place:t.u
  const exposed=t=>danger(M,team.foes,pos(t))
  const flank=t=>t.role!=='screen'&&t.role!=='decoy'
  const shield=t=>t.role==='screen'||M.formation(t.u)==='armor'
  let harm=0,isolated=0,unguarded=0
  for(const t of roles){
    if(t!==member&&(!squad.has(t.u.id)||d(t.u,member.u)>3&&d(t.u,place)>3))continue
    const threats=exposed(t)
    if(!threats)continue
    const friends=roles.filter(u=>u!==t&&d(pos(t),pos(u))<=2)
    if(!friends.length){
      isolated++
      harm+=Math.min(4,threats)*(t.role==='decoy'?2:4)
    }
    if(flank(t)&&!friends.some(shield)){
      unguarded++
      harm+=Math.min(3,threats)*2
    }
  }
  return {harm,isolated,unguarded}
}
export function adjust(M,v,action,squad){
  if(action?.kind!=='move'||!squad.has(action.id)||action.z>0)return
  const team=group(M,v,plans.bait)
  if(!team?.foes.length)return
  const member=team.roles.find(t=>t.u.id===action.id&&t.role!=='lord')
  if(!member||member.u.acted||!member.u.mp)return
  const cells=landings(M,team.s,action.id,{root:true}).filter(t=>!t.special&&!t.z&&!t.hold)
  const old=cells.find(t=>t.x===action.x&&t.y===action.y)
  if(!old)return
  const risk=p=>grade(M,team,member,squad,p),base=risk(old)
  if(base.harm<3)return
  const tile=M.mapOf(team.s).tiles
  const d=M.distance
  const cover=p=>M.groundPower({...member.u,x:p.x,y:p.y},tile[p.y][p.x])
  const shot=p=>team.foes.some(t=>d(p,t.u)<=member.r.reach)
  // Preserve the option of a follow-up attack. No prediction of which
  // exposed enemy the base driver will choose.
  const attack=shot(old)
  let best
  for(const p of cells){
    if(p===old||d(p,old)>5||attack&&!shot(p))continue
    const next=risk(p)
    if(next.harm>=base.harm||next.isolated>base.isolated||next.unguarded>base.unguarded)continue
    const score=base.harm-next.harm-.45*d(p,old)+.12*(cover(p)-cover(old))-.1*(p.cost-old.cost)
    if(score<1.5||best&&best.score>=score)continue
    best={prior:action,action:{...action,x:p.x,y:p.y},role:member.role,base,next,score}
  }
  return best
}
export function escort(M,ctx,intent,observe=()=>{}){
  const squad=new Set()
  let started,edits=0
  const active=v=>started!==undefined&&v.round<started+6&&edits<6
  const notify=e=>{
    if(e.stage==='muster')started??=e.round
    if((e.stage==='muster'||e.stage==='deploy')&&active(e))squad.add(e.action.id)
    ctx.notify?.(e)
  }
  const fallback=v=>{
    let driver=ctx.fallback(v)
    const holds=[]
    return {next(live=v){
      const view=holds.reduce((t,order)=>reserve(t,order),live)
      driver??=ctx.fallback(view)
      const a=driver.next(view)
      if(!holds.every(t=>accepts(M,live,a,t.id))){
        holds.length=0
        driver=ctx.fallback(live)
        return driver.next(live)
      }
      if(!active(live)||holds.length>=2)return a
      const change=adjust(M,live,a,squad)
      if(!change)return a
      const round=live.round
      holds.push({round,id:a.id})
      driver=null
      edits++
      observe({...change,round})
      notify({stage:'escort',round,role:change.role,action:change.action})
      return change.action
    }}
  }
  const base=rally(M,{notify,fallback},intent)
  return live=>{
    const driver=base(live)
    return {next(v=live){
      const a=driver.next(v)
      if(active(v)&&a?.kind==='move'&&squad.has(a.id)){
        // Include nearby partners in the following turns, without
        // committing the entire army to a permanent formation.
        const others=v.units.filter(t=>!t.side&&!t.z&&t.type!=='leader'&&t.id!==a.id&&M.distance(t,a)<=2)
        for(const u of others)if(squad.size<10)squad.add(u.id)
      }
      return a
    }}
  }
}
