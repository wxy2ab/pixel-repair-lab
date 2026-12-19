// Robust formation alternative for the offline search. An opposing
// unit has a single ordinary attack. Estimate the worst exposed ally
// per enemy rather than summing attacks over every legal destination.
import {place} from './mistvale-evolution-contact-field.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {windowOf} from './mistvale-evolution-circuit-policy.mjs'

export function pressure(M,s,id,target,outcome){
  const map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  const mask=s.fog?tiles.map((row,y)=>Array.from(row,(c,x)=>M.explored(s,{x,y,z:0})?c:'m')):tiles
  const units=s.units.filter(u=>u.hp>0&&!u.z&&!u.guard&&!u.transport&&(!s.fog||M.explored(s,u)))
  const friends=units.filter(t=>!t.side),foes=units.filter(t=>t.side>0)
  const d=M.distance
  let total=0,others=0
  for(const foe of foes){
    const r=M.stats(foe)
    let worst=0,other=0
    for(const u of friends){
      const gap=d(foe,u)
      if(gap>r.mp+r.reach)continue
      const hp=Math.max(1,u.hp-(u.id===id?outcome.taken:0))
      const line=gap<=r.reach&&M.sight(s,foe,u,mask)
      const cover=line&&friends.some(t=>M.canScreen(foe,u,t))
      const front=['line','armor'].includes(M.formation(u))
      const rank=M.stats(u)
      const role=u.type==='leader'?2.3:rank.heal>0?1.3:front?.88:1
      let amount=0
      for(const a of r.attacks){
        if(a.reach+r.mp<gap)continue
        const weight=line&&a.reach>=gap?1:.6
        const screen=cover&&!a.magic&&a.reach>=gap?.25:0
        amount=Math.max(amount,a.damage*a.strikes*weight*(1-screen))
      }
      const hit=amount*(1-Math.min(70,M.evasion(s,u))/100)
      const harm=role*(Math.min(hp,hit)+14*Math.min(1,hit/hp)**2)
      if(u.id!==id)other=Math.max(other,harm)
      worst=Math.max(worst,harm)
    }
    const alive=foe.id===target?1-outcome.kill:1
    total+=worst*alive
    others+=other*alive
  }
  return {total,others}
}
export function compare(M,v,pick){
  const s=M.v4Visible(v),{id,target}=pick.attack
  const score=p=>pressure(M,place(s,id,p.p),id,target,p)
  const before=score(pick.base),after=score(pick.other)
  const diff=before.total-after.total
  const spill=after.others-before.others
  const value=diff+pick.other.immediate-pick.base.immediate+.24*pick.score-Math.max(0,spill)
  return {before,after,diff,spill,value}
}
// Run the whole original volley in the real game. Re-evaluate at every
// subsequent shot. Permit at most one new landing per contact round.
export function line(M,ctx,model,log){
  const inspect=windowOf(M,model.risk)
  let offer
  const original=staged(M,{fallback:ctx.fallback,notify:e=>{offer=e}},model.intent,'both')
  return initial=>{
    const base=original(initial)
    let used=false,pending
    return {next(v=initial){
      if(pending){
        const {attack,side,role}=pending
        pending=null
        if(M.preview(M.v4Visible(v),attack.id,attack.target,attack.attack)){
          ctx.notify({round:v.round,action:attack,side,role,stage:'finish'})
          return attack
        }
      }
      offer=null
      const a=base.next(v)
      if(!offer)return a
      const pick=!used&&inspect(v,offer,1.6)
      if(pick){
        const result=compare(M,v,pick),accepted=result.value>1&&result.spill<=1
        log.push({round:v.round,pick,result,accepted})
        if(accepted){
          used=true
          if(a.kind==='attack'&&pick.action.kind==='move')pending={...pick,side:offer.side}
          ctx.notify({...offer,stage:'adjust',action:pick.action})
          return pick.action
        }
      }
      ctx.notify(offer)
      return a
    }}
  }
}
