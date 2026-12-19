// Staged deployment until a visible leader can be finished this turn.
// Reassign unique cells after every movement, kill, revive or counterattack.
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {publicField,reachable,volley} from './mistvale-evolution-detach-lanes.mjs'

export function commit(plan,hp){
  if(!plan)return false
  if(plan.first.kill>=.72)return true
  return plan.slots>=2&&plan.damage>=.96*hp
}
export function opening(M,s,locked=null){
  const foes=s.units.filter(t=>t.side>0&&t.type==='leader'&&t.hp>0&&!t.z&&
    (!s.fog||M.explored(s,t))&&(!locked||t.id===locked))
  let best,field
  for(const t of foes){
    const forces=reachable(M,s,t)
    if(!forces.length)continue
    // Cheap upper bound before looking at any individual tile.
    if(!locked&&forces.reduce((n,u)=>n+Math.max(0,...M.stats(u).attacks.map(w=>w.damage*w.strikes)),0)<.55*t.hp)continue
    field??=publicField(M,s)
    const plan=volley(M,s,t,field)
    if(!plan||!locked&&!commit(plan,t.hp))continue
    const priority=plan.damage/t.hp+.3*plan.first.kill-.12*plan.first.loss
    if(!best||priority>best.priority)best={plan,priority,target:t.id,hp:t.hp}
  }
  return best
}
export function finish(M,ctx,base,observe){
  return live=>{
    const round=live.round
    let driver=base(live),pending,locked=null,check=true,issued=0
    const notify=(action,stage)=>{
      ctx.notify({action,stage,round})
      return action
    }
    return {next(v=live){
      if(pending){
        const a=pending
        pending=null
        if(M.preview(M.v4Visible(v),a.id,a.target,a.attack))return notify(a,'salvo-hit')
      }
      if(check&&issued<18){
        const s=M.v4Visible(v)
        const attack=opening(M,s,locked)
        if(attack){
          const {plan,target,hp}=attack,{first,damage,slots,staticSlots}=plan
          const {id,p}=first
          if(!locked)driver=null
          locked=target
          issued++
          observe({round,id,target,hp,damage,slots,staticSlots,x:p.x,y:p.y,kill:first.kill})
          const pool=s.commands?.[0]
          if(!pool?.used&&pool?.points>=3&&M.recipients(v,id,'charge').length)
            return notify({kind:'order',order:'charge',id},'salvo-order')
          const a={kind:'attack',id,target,attack:first.attack}
          if(!p.hold){
            pending=a
            return notify({kind:'move',id,x:p.x,y:p.y,z:0},'salvo-move')
          }
          if(M.preview(s,id,target,a.attack))return notify(a,'salvo-hit')
        }
        locked=null
      }
      driver??=ctx.fallback(v)
      const a=driver.next(v)
      check=a?.kind==='use'&&['tailwind','elixir'].includes(a.item)
      return a
    }}
  }
}
export function detach(M,ctx,model,observe=()=>{}){
  const base=staged(M,ctx,model.intent,'both')
  const coordinated=finish(M,ctx,base,observe)
  return live=>M.mapOf(live).rules.victory==='leaders'?coordinated(live):base(live)
}
