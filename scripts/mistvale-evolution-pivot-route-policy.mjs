// Discard the stale target after a public leader defeat. No map ID,
// training outcome, hidden roster or random number enters a decision.
import {detach,down,reinforce} from './mistvale-evolution-detach-route-policy.mjs'
import {menu} from './mistvale-evolution-lineage-policy.mjs'
import {publicAPI} from './mistvale-evolution-relief-public.mjs'
import {transaction} from './mistvale-evolution-relief-budget.mjs'
import {column} from './mistvale-evolution-outrider-column.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'

const active=u=>!u.guard&&!u.acted&&!u.z&&!u.transport&&u.hp>0
const unit=u=>({id:u.id,x:u.x,y:u.y,z:u.z??0,side:u.side})
// Select for a strike group, not a single outrider. A surviving lord or
// a standard unexplored start is an eligible replenishment objective.
export function nextLord(d,c,defeated){
  const bids=c.ranked.filter(t=>t.side!==defeated&&t.goal).map(t=>{
    const eta=c.line.filter(u=>!u.guard&&!u.z&&!u.transport&&u.hp>0).map(u=>{
      const r=c.range.get(u)
      return Math.max(0,d(u,t.goal)-r.reach)/Math.max(1,r.mp)
    }).sort((a,b)=>a-b)
    const third=eta[Math.min(2,eta.length-1)]??30
    const pressure=t.units.filter(u=>d(u,c.chief)<=c.range.get(u).mp+c.range.get(u).reach+1).length
    const value=-third+.52*Math.min(4,pressure)+.55*!!t.lord-.07*t.guarded
    return {t,value}
  })
  return bids.sort((a,b)=>b.value-a.value)[0]?.t
}
function raid(M,ctx,last,log){
  const P=Object.create(M,{v7Context:{value(s){
    const c=M.v7Context(s),goal=nextLord(M.distance,c,last.side)
    return {...c,ranked:goal?[goal]:[]}
  }}})
  // Redirect the ordinary burst branch, not the previous opponent lock.
  // Rebuild a low supply reserve while the attack column closes.
  const spec={start:last.round,stop:last.round+6,stock:2,launch:last.round,
    group:10,bows:5,keep:4,mode:'danger',axis:0}
  let event
  const start=column(P,{...ctx,notify:e=>{event=e}},spec,log)
  return live=>{
    const driver=start(live),allow=transaction()
    let rest
    return {next(v=live){
      if(rest)return rest.next(v)
      event=null
      const action=driver.next(v)
      if(!event)return action
      if(!allow(action)){
        rest=ctx.fallback(v)
        return rest.next(v)
      }
      ctx.notify({...event,stage:'raid-'+event.stage})
      return action
    }}
  }
}
// Score visible fighters for either finishing the leaderless column or
// protecting the home leader. Favor fragile high-output threats.
export function enemies(d,c,defeated,k){
  const ward=k==='ward'
  return c.foes.filter(u=>!u.z&&u.hp>0&&u.side>0).flatMap(enemy=>{
    const r=c.range.get(enemy),home=d(enemy,c.chief)
    const reach=home-r.mp-r.reach
    if(ward?reach>4:enemy.side!==defeated)return []
    const damage=Math.max(0,...r.attacks.map(w=>w.damage*w.strikes))
    const value=damage*.43+2*r.reach+Math.min(6,r.heal||0)-.46*enemy.hp+
      (ward?-.9*home-2*reach+6*(reach<=0):-1.6*Math.min(30,...c.line.map(u=>d(u,enemy))))
    return [{enemy,value}]
  }).sort((a,b)=>b.value-a.value)
}
function cover(M,ctx,last,k){
  const d=M.distance,ward=k==='ward'
  return live=>{
    const round=live.round,moved=new Set()
    let issued=0,rest,bought=false
    const offer=(action,stage,enemy)=>{
      issued++
      ctx.notify({round,stage:k+'-'+stage,action,...(enemy?{target:unit(enemy)}:{})})
      return action
    }
    const choose=v=>{
      const s=M.v4Visible(v),c=M.v7Context(s),foes=enemies(d,c,last.side,k)
      const line=c.line.filter(active)
      if(ward&&!bought&&round>last.round){
        bought=true
        const option=reinforce(menu(M,v))
        if(option)return offer(option.action,'recruit')
      }
      if(!line.length)return
      // Revalidate every step. A move may reveal another attacker or
      // leave the intended line of fire blocked. Don't commit that shot.
      for(const {enemy} of foes){
        if(s.fog&&!M.explored(s,enemy))continue
        const near=line.filter(u=>d(u,enemy)<=u.mp+c.range.get(u).reach)
        if(!near.length)continue
        const a=M.v12Orders.volley({...c,line:near,ranked:[{lord:enemy}]},v)
        if(!a)continue
        if(a.kind==='attack'&&!M.preview(s,a.id,a.target,a.attack))continue
        if(a.kind==='order'&&!M.recipients(v,a.id,a.order).length)continue
        return offer(a,'fire',enemy)
      }
      const goal=ward?c.chief:foes[0]?.enemy
      if(!goal)return
      for(const u of line){
        if(!u.mp||moved.has(u.id))continue
        const reach=c.range.get(u).reach
        if(ward&&d(u,goal)<=Math.max(3,reach)||!ward&&d(u,goal)>c.range.get(u).mp*2+reach)continue
        moved.add(u.id)
        const a=approach(M,v,c,u,goal,ward?2:0,0)
        if(a)return offer(a,'move',goal)
      }
    }
    return {next(v=live){
      if(!rest&&issued<36){
        const a=choose(v)
        if(a)return a
      }
      rest??=ctx.fallback(v)
      return rest.next(v)
    }}
  }
}
export function pivot(M,ctx,model,k,log){
  if(!['raid','sweep','ward'].includes(k))throw Error('Unknown continuation')
  let check,resume,stop
  const start=detach(M,{...ctx,notify:e=>{
    if(e.stage==='chief'&&e.action.kind==='attack')check={...e.goal,side:e.focus,id:e.action.target}
    ctx.notify(e)
  }},model,'sever',log)
  return live=>{
    if(resume)return live.round<=stop?resume(live):ctx.fallback(live)
    let driver=start(live)
    return {next(v=live){
      if(check){
        const seen=check
        check=null
        if(down(M,M.v4Visible(v),seen)){
          const last={...seen,round:v.round}
          log.push({pivot:k,...last})
          const P=publicAPI(M)
          resume=k==='raid'?raid(P,ctx,last,log):cover(P,ctx,last,k)
          stop=last.round+(k==='raid'?6:4)
          driver=resume(v)
        }
      }
      return driver.next(v)
    }}
  }
}
