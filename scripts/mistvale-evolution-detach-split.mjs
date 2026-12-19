// A local engagement can occupy the reserve while the four leading
// fighters continue to assemble. Never pass a simulated order to play.
import {publicAxis,publicAPI} from './mistvale-evolution-relief-public.mjs'
import {budget} from './mistvale-evolution-relief-budget.mjs'
import {musterPlan} from './mistvale-evolution-relief-muster.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {warning} from './mistvale-evolution-relief-watch.mjs'
import {intentions} from './mistvale-evolution-maneuver-intent.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {local} from './mistvale-evolution-maneuver-stage.mjs'
import {target} from './mistvale-evolution-outrider-wing.mjs'
import {group,plans,choose} from './mistvale-evolution-maneuver-policy.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {reserve} from './mistvale-evolution-pressure-hold.mjs'

export function detachment(team,ids,side){
  const core=new Set(ids)
  const roles=team.roles.filter(t=>t.role!=='lord'&&t.role!=='medic'&&!core.has(t.u.id))
  return {...team,roles,foes:team.foes.filter(t=>t.u.side===side),main:side}
}
// A shield moving ahead of the marksman may not vacate a tile protecting
// the leader. Score against the current visible formation, after the shot.
function shield(M,team,locked,back){
  const {s,chief,roles,foes}=team,d=M.distance
  const mark=back&&s.units.find(t=>t.id===back)
  const protect=mark??chief
  const threats=foes.filter(t=>d(t.u,protect)<=t.r.mp+t.r.reach+2)
  if(!threats.length)return
  const map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  let best
  for(const {u,r,role} of roles){
    if(locked.has(u.id)||u.acted||role!=='screen'||u.hp<.42*r.hp||d(u,protect)>u.mp+1)continue
    for(const p of landings(M,s,u.id,{root:true})){
      if(p.special||p.z||d(p,protect)!==1||tiles[p.y][p.x]==='w')continue
      const at={...u,x:p.x,y:p.y}
      if(team.allFoes.some(t=>M.canScreen(t.u,chief,u)&&!M.canScreen(t.u,chief,at)))continue
      let covers=0
      for(const t of threats)if(M.canScreen(t.u,protect,at))covers++
      if(!covers)continue
      const score=5*covers+.05*M.groundPower(at,tiles[p.y][p.x])-.24*p.cost+Number(p.hold)
      if(!best||score>best.score)best={score,id:u.id,action:p.hold?null:{kind:'move',id:u.id,x:p.x,y:p.y,z:0}}
    }
  }
  return best
}
function engage(M,ctx,live,driver,order,contact,entry){
  const round=live.round,locked=new Set()
  let pending,back,done=false,screened=false
  function issue(stage,action){
    ctx.notify({stage,action,round,side:contact.side})
    return action
  }
  return {next(v=live){
    if(pending){
      const a=pending
      pending=null
      if(M.preview(M.v4Visible(v),a.id,a.target,a.attack))return issue('local-hit',a)
    }
    if(!done){
      const all=group(M,v,plans.volley)
      if(all){
        const team=detachment(all,order.group,contact.side)
        if(!screened&&(back||locked.size>=2)){
          screened=true
          const guard=shield(M,{...team,allFoes:all.foes},locked,back)
          if(guard){
            locked.add(guard.id)
            entry.guard=guard.id
            if(guard.action)return issue('local-cover',guard.action)
          }
        }
        if(locked.size<2){
          const hit=choose(M,v,team,plans.volley,contact.ours?contact.to:contact.from,locked)
          if(hit){
            locked.add(hit.attack.id)
            entry.fighters.push({role:hit.role,id:hit.attack.id,target:hit.attack.target})
            if(hit.role!=='screen')back=hit.attack.id
            if(hit.move)pending=hit.attack
            return issue('local-'+hit.role,hit.move??hit.attack)
          }
        }
        if(!screened){
          const guard=shield(M,{...team,allFoes:all.foes},locked,back)
          screened=true
          if(guard){
            locked.add(guard.id)
            entry.guard=guard.id
            if(guard.action)return issue('local-cover',guard.action)
          }
        }
      }
      done=true
    }
    // The holding driver only buys, recruits, moves or ends. Keep an
    // assigned guard at its post for the remainder of this turn.
    let view=v
    for(const id of locked)view=reserve(view,{round,id})
    const a=driver.next(view)
    if(a.kind==='move'&&locked.has(a.id))throw Error('Guard has a second assignment')
    return a
  }}
}

export function split(M,ctx,model,mode,log=[],axis='flank'){
  if(!['wait','split','restore'].includes(mode))throw Error('Unknown response')
  const P=publicAPI(M),history=[]
  let waiting=false,released=false,axes=[],focus,burst
  const team={...ctx,notify:t=>{
    if(t.action.kind==='use'&&t.action.item==='tailwind')burst??=t.round
    ctx.notify(t)
  }}
  const main=publicAxis(M,team,model,axis,log)
  return live=>{
    const round=live.round
    if(mode==='restore'&&burst&&round>burst&&M.townLimits(live).actions)return ctx.fallback(live)
    if(released||round>=8)return main(live)
    const frame=sighting(M,live)
    history.push(frame)
    if(history.length>3)history.shift()
    const i=log.length
    // No command is committed before next() is called.
    const original=main(live)
    const turn=log.slice(i),order=turn.find(t=>t.order)
    focus=turn.find(t=>t.assignment)?.assignment??focus
    if(!waiting&&!order?.contact){
      if(order?.order.launch)released=true
      return original
    }
    const s=M.v4Visible(live)
    if(!s.units.some(t=>!t.side&&t.hp>0&&t.type==='leader'))return original
    const c=M.v7Context(s)
    const t=c.ranked.find(o=>o.side===focus&&o.goal)??target(M,c,null,'danger')
    if(!t)return original
    axes=order?.axes??warning(M.distance,frame,intentions(model,history),axes)
    const planned=musterPlan(M.distance,frame,axes,t.goal,false)
    if(planned.launch){released=true;return original}
    waiting=true
    const contact=local(masked(M,live),live)
    const record={round,hold:t.side,core:planned.group,contact:contact??null,fighters:[]}
    log.push(record)
    const directed=Object.create(P,{v7Context:{value(view){
      const context=P.v7Context(view)
      const ranked=context.ranked.filter(o=>o.goal&&o.side===t.side)
      return ranked.length?{...context,ranked}:context
    }}})
    const hold=budget(directed,team,model,{time:8,gate:planned.gate},[])(live)
    if(!contact||mode==='wait')return hold
    return engage(M,team,live,hold,planned,contact,record)
  }
}
