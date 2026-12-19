// Multi-turn public order generator. Only the outer offline search can see
// rollout results. A turn has a single command seat and no cloned RNG.
import {landings,place} from './mistvale-evolution-contact-field.mjs'

export const plans={
  // Keep the sortie near town. A mounted screen may draw attention farther out.
  bait:{radius:3,free:1,commit:3,price:.6,wing:0},
  // Advance as a group against the nearest force instead of both fronts.
  spear:{radius:7,free:0,commit:7,price:.22,wing:1},
  // Wait for contact and focus the most dangerous attackers close to the line.
  volley:{radius:4,free:0,commit:8,price:.5,wing:0},
  // Resolve immediate exchanges, then go back to ordinary orders.
  press:{radius:null,free:0,commit:6,price:.12,wing:0}
}
const ready=u=>u.hp>0&&!u.guard&&!u.z&&!u.transport
const front=(M,u)=>['armor','line'].includes(M.formation(u))
export function group(M,live,plan){
  const s=M.v4Visible(live),map=M.mapOf(s),d=M.distance
  const known=u=>!s.fog||M.explored(s,u)
  const own=s.units.filter(u=>!u.side&&ready(u))
  const chief=own.find(u=>u.type==='leader')
  if(!chief||own.length<3)return
  const foes=s.units.filter(u=>u.side>0&&ready(u)&&known(u)).map(u=>{
    const r=M.stats(u),power=Math.max(0,...r.attacks.map(a=>a.damage*a.strikes))
    return {u,r,power}
  })
  const home=map.spawns.find(t=>!t.side&&t.type==='leader')??chief
  const anchor=d(chief,home)<6?home:chief
  const roles=own.map(u=>{
    const r=M.stats(u)
    const role=u===chief?'lord':r.heal?'medic':front(M,u)?'screen':r.reach>=3?'archer':'striker'
    return {u,r,role}
  })
  const decoys=roles.filter(t=>t.role!=='lord'&&t.role!=='medic'&&t.u.hp>=.8*t.r.hp)
    .sort((a,b)=>(b.r.mp-a.r.mp)||b.u.hp-a.u.hp||a.u.id-b.u.id)
  for(const t of decoys.slice(0,plan.free))t.role='decoy'
  const sections=Map.groupBy(foes,t=>t.u.side)
  const danger=army=>army.reduce((n,t)=>n+(t.power+5)/(2+Math.max(0,d(t.u,chief)-t.r.reach)),0)
  const main=[...sections].sort((a,b)=>danger(b[1])-danger(a[1]))[0]?.[0]
  return {s,own,chief,anchor,roles,foes,main}
}
export function exposure(M,team,p){
  const d=M.distance
  let threat=0,other=0
  for(const {u,r,power} of team.foes){
    const gap=d(p,u)-r.reach
    const reach=gap<=0?1:gap<=r.mp?.5:gap<=r.mp+2?.12:0
    const amount=power*reach
    if(u.side!==team.main)other+=amount
    threat+=amount
  }
  const allies=team.own.filter(u=>d(p,u)<=3).length
  return (threat+.35*other)/(1+.17*allies)
}
export function safeMove(M,team,plan,u,p){
  if(!u||p.z||!ready(u)||u.side||!plan.radius)return true
  const entry=team.roles.find(t=>t.u.id===u.id)
  if(!entry)return true
  const {role,r}=entry,d=M.distance
  const range=plan.radius+({lord:-2,screen:2,medic:-1,archer:0,striker:1,decoy:5})[role]
  const from=d(team.anchor,u),to=d(team.anchor,p)
  if(to<from||to<=Math.max(2,range)&&role!=='decoy')return true
  if(role==='lord')return false
  const nearby=team.foes.filter(t=>d(p,t.u)<=r.reach)
  if(role==='decoy'&&to<=range&&exposure(M,team,p)<u.hp*.92)return true
  if(!nearby.length)return false
  return nearby.some(t=>!plan.wing||t.u.side===team.main)&&
    exposure(M,team,p)<=Math.max(8,exposure(M,team,u))+u.hp*(1-plan.price)
}
// A voluntary attack cannot assume another hitter will finish the target.
// Keep the attack and the move together but recheck legality on arrival.
export function choose(M,v,team,plan,focus,moved){
  const {s,roles,foes,main,chief}=team,d=M.distance
  const map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  let mask
  const sight=(p,u)=>{
    mask??=s.fog?tiles.map((row,y)=>Array.from(row,(t,x)=>M.explored(s,{x,y,z:0})?t:'m')):tiles
    return M.sight(s,p,u,mask)
  }
  const fighters=roles.filter(t=>!t.u.acted&&!moved.has(t.u.id))
  const targets=foes.map(t=>{
    const possible=fighters.filter(a=>d(a.u,t.u)<=a.r.reach+(a.u===chief?0:a.u.mp))
    const urgency=d(chief,t.u)<=t.r.mp+t.r.reach
    const worth=15*(t.u.type==='leader')+.5*t.power+3*t.r.reach+8*urgency+6*(t.u.side===main)
    return {...t,possible,worth,order:worth+3*Math.min(4,possible.length)+18*(t.u.id===focus)-.43*t.u.hp}
  }).filter(t=>t.possible.length).sort((a,b)=>b.order-a.order)
  let best
  const cells=new Map(),risk=new Map()
  const danger=p=>{
    const key=p.y*65536+p.x
    if(!risk.has(key))risk.set(key,exposure(M,team,p))
    return risk.get(key)
  }
  for(const t of targets.slice(0,4)){
    const victim=t.u
    const priority=a=>5*(d(a.u,victim)<=a.r.reach)+a.r.reach-.3*d(a.u,victim)+.1*a.u.hp
    for(const {u,r,role} of t.possible.sort((a,b)=>priority(b)-priority(a)).slice(0,7)){
      if(!cells.has(u.id))cells.set(u.id,landings(M,s,u.id,{root:true}).filter(p=>!p.special&&!p.z))
      const cost=p=>plan.price*danger(p)+p.cost+.9*d(p,victim)-5*p.hold-.15*M.groundPower(u,tiles[p.y][p.x])
      const positions=cells.get(u.id).filter(p=>(p.hold||u!==chief)&&d(p,victim)<=r.reach&&sight(p,victim))
        .sort((a,b)=>cost(a)-cost(b))
      for(const p of positions.slice(0,2)){
        const at=p.hold?s:place(s,u.id,p)
        for(const i of r.attacks.keys()){
          const odds=M.preview(at,u.id,victim.id,i)
          if(!odds)continue
          const actor=at.units.find(a=>a.id===u.id)
          const {kill,loss,dealt,taken}=M.exchangeOdds(actor,victim,odds)
          if(u===chief&&(loss>.01||taken>u.hp*.2))continue
          const focusGain=(focus===victim.id?7:0)+plan.wing*(victim.side===main?5:-6)
          const riskCost=Math.max(0,danger(p)-danger(u))*(role==='screen'?.68:1)
          const urgency=kill*1.5+Math.min(1,dealt/Math.max(1,victim.hp))
          const score=dealt-taken-.9*loss*u.hp+focusGain+.5*t.worth*urgency-
            plan.price*riskCost-.35*p.cost+3*p.hold
          if(!Number.isFinite(score))throw Error('Invalid team engagement score')
          if(score<=2||best&&best.score>=score)continue
          best={score,role,attack:{kind:'attack',id:u.id,target:victim.id,attack:i},
            move:p.hold?null:{kind:'move',id:u.id,x:p.x,y:p.y,z:0}}
        }
      }
    }
  }
  return best
}
export function maneuver(M,live,ctx,name){
  if(name==='base')return ctx.fallback(live)
  const plan=plans[name]
  if(!plan)throw Error('Unknown maneuver')
  let focus,pending,driver,fire=0,done=false,limited=false
  const moved=new Set(),round=live.round
  const send=(action,stage)=>{
    ctx.notify({round,stage:name+'-'+stage,action})
    return action
  }
  function menu(v,team,ask){
    const moves=M.moves
    M.moves=function(s,id,...args){
      const list=moves.call(this,s,id,...args)
      if(s.side||s.config!==v.config)return list
      const u=s.units.find(a=>a.id===id)
      return list.filter(p=>safeMove(M,team,plan,u,p))
    }
    try{return ask()}finally{M.moves=moves}
  }
  return {next(v=live){
    if(pending){
      const a=pending
      pending=null
      if(M.preview(M.v4Visible(v),a.id,a.target,a.attack))return send(a,'hit')
    }
    if(!done&&fire<plan.commit){
      const team=group(M,v,plan)
      const hit=team&&choose(M,v,team,plan,focus,moved)
      if(hit){
        fire++
        moved.add(hit.attack.id)
        focus=hit.attack.target
        if(hit.move)pending=hit.attack
        return send(hit.move??hit.attack,hit.role)
      }
      done=true
    }
    if(!plan.radius){
      driver??=ctx.fallback(v)
      return driver.next(v)
    }
    const team=group(M,v,plan)
    const ask=()=>{driver??=ctx.fallback(v);return driver.next(v)}
    if(!team)return ask()
    if(limited)return menu(v,team,ask)
    const original=ask()
    if(original?.kind!=='move'||safeMove(M,team,plan,v.units.find(u=>u.id===original.id),original))return original
    limited=true
    driver=null
    const action=menu(v,team,ask)
    return send(action,'line')
  }}
}
