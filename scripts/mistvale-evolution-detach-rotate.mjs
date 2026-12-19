// Replace a member of the approaching group before spending their turn
// on contact. Keep the substitute moving to the same objective.
import {split} from './mistvale-evolution-detach-split.mjs'
import {reserve} from './mistvale-evolution-pressure-hold.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {group,plans,choose,exposure} from './mistvale-evolution-maneuver-policy.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'

export function relief(d,team,core,goal,id,locked){
  if(!core.includes(id))return {leave:id,join:null,delay:0}
  const eta=t=>Math.max(0,d(t.u,goal)-t.r.reach)/Math.max(1,t.r.mp)
  const previous=team.roles.filter(t=>core.includes(t.u.id))
  const due=Math.max(0,...previous.map(eta))
  const candidates=team.roles.filter(({u,role,r})=>role!=='lord'&&role!=='medic'&&!core.includes(u.id)&&
    !locked.has(u.id)&&!u.acted&&u.mp>0&&u.hp>.35*r.hp).sort((a,b)=>eta(a)-eta(b)||a.u.id-b.u.id)
  const fresh=candidates[0]
  if(!fresh||eta(fresh)>due+1.5)return null
  return {leave:id,join:fresh.u.id,delay:Math.max(0,eta(fresh)-due)}
}
export function shelter(M,team,subject,canUse){
  const {chief,roles,s,foes}=team,d=M.distance
  const threat=foes.filter(t=>d(t.u,subject)<=t.r.mp+t.r.reach)
  if(!threat.length)return
  let best
  const layer=M.mapOf(s),tiles=(layer.layers?.[0]??layer).tiles
  for(const {u,r,role} of roles){
    if(role!=='screen'||u.hp<.4*r.hp||u.id===subject.id||!canUse(u.id)||d(u,subject)>1+u.mp)continue
    for(const p of landings(M,s,u.id,{root:true})){
      if(p.special||p.z||d(p,subject)!==1||tiles[p.y][p.x]==='w')continue
      const at={...u,x:p.x,y:p.y}
      if(foes.some(t=>M.canScreen(t.u,chief,u)&&!M.canScreen(t.u,chief,at)))continue
      const guards=threat.filter(t=>M.canScreen(t.u,subject,at))
      if(!guards.length)continue
      const share=guards.reduce((n,t)=>n+t.power/(1+Math.max(0,d(t.u,subject)-t.r.reach)),0)
      const healing=roles.some(t=>t.r.heal&&d(t.u,at)===1)
      const score=share+Number(healing)+.05*M.groundPower(at,tiles[p.y][p.x])-.16*p.cost-.1*exposure(M,team,at)
      if(score>0&&(!best||best.score<score))
        best={id:u.id,score,action:p.hold?null:{kind:'move',id:u.id,x:p.x,y:p.y,z:0}}
    }
  }
  return best
}
export function rotate(M,ctx,model,axis,log,restore=false){
  let burst
  const start=split(M,{...ctx,notify:e=>{
    if(e.action.kind==='use'&&e.action.item==='tailwind')burst??=e.round
    ctx.notify(e)
  }},model,'wait',log,axis)
  return live=>{
    const round=live.round
    if(restore&&burst&&round>burst&&M.townLimits(live).actions)return ctx.fallback(live)
    const from=log.length
    const driver=start(live),record=log.slice(from).find(t=>t.hold&&t.contact)
    if(!record)return driver
    const c=M.v7Context(M.v4Visible(live))
    const goal=c.ranked.find(t=>t.side===record.hold)?.goal
    if(!goal)return driver
    const contact=record.contact,core=record.core.slice(),locked=new Set(),fresh=new Set()
    const id=contact.ours?contact.from:contact.to
    let pending,first=true,cover=true,mark=id
    record.switches=[]
    function issue(action,stage){
      ctx.notify({round,action,stage,side:contact.side})
      return action
    }
    function join(team,old){
      const change=relief(M.distance,team,core,goal,old,locked)
      if(!change)throw Error('Required substitute unavailable')
      locked.add(old)
      if(change.join!==null){
        core[core.indexOf(old)]=change.join
        fresh.add(change.join)
        record.switches.push(change)
      }
    }
    return {next(v=live){
      if(pending){
        const a=pending
        pending=null
        if(M.preview(M.v4Visible(v),a.id,a.target,a.attack))return issue(a,'reserve-hit')
      }
      if(first||cover){
        const team=group(M,v,plans.volley)
        if(team){
          const canUse=id=>!locked.has(id)&&!fresh.has(id)&&!!relief(M.distance,team,core,goal,id,locked)
          if(first){
            first=false
            const roles=team.roles.filter(t=>!['lord','medic'].includes(t.role)&&canUse(t.u.id))
            const own={...team,roles,main:contact.side,foes:team.foes.filter(t=>t.u.side===contact.side)}
            const hit=choose(M,v,own,plans.volley,contact.ours?contact.to:contact.from,locked)
            if(hit){
              join(team,hit.attack.id)
              record.fighters.push({role:hit.role,id:hit.attack.id,target:hit.attack.target})
              mark=hit.attack.id
              if(hit.move)pending=hit.attack
              return issue(hit.move??hit.attack,'reserve-'+hit.role)
            }
          }
          cover=false
          const subject=team.own.find(u=>u.id===mark)??team.chief
          const guard=shelter(M,team,subject,canUse)
          if(guard){
            join(team,guard.id)
            record.guard=guard.id
            if(guard.action)return issue(guard.action,'reserve-cover')
          }
        }else first=cover=false
      }
      // Let the replacements take the first available approach cells.
      for(const id of fresh){
        fresh.delete(id)
        const context=M.v7Context(M.v4Visible(v)),u=context.line.find(t=>t.id===id)
        if(!u||u.acted||!u.mp)continue
        const a=approach(M,v,context,u,goal,13,0)
        if(a){locked.add(id);return issue(a,'reserve-rally')}
      }
      let view=v
      for(const id of locked)view=reserve(view,{round,id})
      return driver.next(view)
    }}
  }
}
