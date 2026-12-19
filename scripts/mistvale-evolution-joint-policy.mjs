// One turn of a plan can be re-issued on an updated public observation.
// The script can request a role or a forecast rank, never an archived move.
import {frontDesign,frontPredict} from './mistvale-evolution-rendezvous-front.mjs'
import {marchDesign} from './mistvale-evolution-march-field.mjs'
import {roster} from './mistvale-evolution-duty-roster.mjs'
import {linePlan} from './mistvale-evolution-duty-line.mjs'
import {followLine,lineStrike} from './mistvale-evolution-duty-support.mjs'
import {allowed} from './mistvale-evolution-fork-push.mjs'
import {protect} from './mistvale-evolution-duty-stay.mjs'
import {flankPlan} from './mistvale-evolution-duty-flank.mjs'
import {shelterPlan} from './mistvale-evolution-duty-lord.mjs'

export function predict(model,history,seat){
  const base=frontDesign(history,seat)
  return frontPredict({...model,location:model.march},marchDesign(history,seat,base))
}
export function formation(M,live,ctx,forecast,index,hold=false){
  const zone=forecast.zones[index]
  if(!zone)return ctx.fallback(live)
  // Select the approach, not an imaginary combat target. The remaining
  // hypotheses still contribute to the worst-case progress calculation.
  const ordered={...forecast,zones:[zone,...forecast.zones.filter(t=>t!==zone)]}
  const {round}=live
  const prev=ctx.memory.formation
  const last=prev?.round===round-1?prev:null
  const roles=roster(M,live,ordered,last?.roles??[])
  const plan=linePlan(M,live,roles,ordered,last)
  if(!plan)return ctx.fallback(live)
  const {actions,gun,guard}=plan
  let driver,cursor=0,completed=false
  const emit=(stage,action)=>{
    ctx.notify({round,stage,action})
    return action
  }
  const view=v=>hold&&completed?protect(M,v,{plan,round,completed}):v
  return {next(v=live){
    while(cursor<actions.length+3){
      const i=cursor++
      if(i<actions.length){
        const a=actions[i]
        if(!allowed(M,v,a)||i&&!v.units.some(u=>!u.side&&u.id===gun&&u.hp>0&&M.distance(u,plan.rear)===0)){
          cursor=actions.length+3
          break
        }
        if(a.id===guard){
          completed=true
          ctx.memory.formation={gun,guard,round,roles}
        }
        return emit(a.id===gun?'rear':'guard',a)
      }
      if(i<actions.length+2){
        const rear=i===actions.length
        const shot=lineStrike(M,v,plan,roles,rear?gun:guard)
        if(shot)return emit(rear?'fire':'counterpress',shot.action)
      }else{
        const aid=followLine(M,v,plan,roles,'medic')
        if(aid&&allowed(M,v,aid.action))return emit('medic',aid.action)
      }
    }
    driver??=ctx.fallback(view(v))
    return driver.next(view(v))
  }}
}
export function sortie(M,live,ctx,forecast){
  const {round}=live,prev=ctx.memory.wing
  const plan=flankPlan(M,live,prev?.round===round-1?prev:{},forecast)
  if(!plan)return ctx.fallback(live)
  let driver,cursor=0
  return {next(v=live){
    if(cursor<plan.orders.length){
      const {action:a,stage}=plan.orders[cursor]
      const s=M.v4Visible(v)
      const actor=s.units.find(u=>u.id===a.id&&!u.side&&u.hp>0&&!u.acted&&!u.guard)
      const foe=s.units.find(u=>u.id===plan.target&&u.side&&u.hp>0)
      const legal=actor&&(plan.target==null||foe)&&
        (a.kind==='move'?allowed(M,v,a):foe&&M.preview(s,a.id,a.target,a.attack))
      if(legal){
        ctx.memory.wing={round,wing:plan.wing,side:plan.side,target:plan.target}
        ctx.notify({round,stage,action:a})
        cursor++
        return a
      }
      cursor=plan.orders.length
    }
    driver??=ctx.fallback(v)
    return driver.next(v)
  }}
}
export function shelter(M,live,ctx){
  const phases=['escape','screen','ward']
  let driver,cursor=0
  return {next(v=live){
    while(cursor<phases.length){
      const stage=phases[cursor++]
      const offer=shelterPlan(M,v,stage)
      if(offer){
        ctx.notify({round:v.round,stage,action:offer.action})
        return offer.action
      }
    }
    driver??=ctx.fallback(v)
    return driver.next(v)
  }}
}
function choose(M,live,ctx,model,mode,forecast,jointOrders){
  if(mode==='base')return ctx.fallback(live)
  if(mode==='focus'||mode==='wall')return jointOrders(M,ctx,model,mode)(live)
  if(mode==='wing')return sortie(M,live,ctx,forecast)
  if(mode==='shelter')return shelter(M,live,ctx)
  if(['zone0','zone1','zone2','hold'].includes(mode))
    return formation(M,live,ctx,forecast,mode==='hold'?0:Number(mode.at(-1)),mode==='hold')
  throw Error('Unknown role '+mode)
}
// Holding a position limits discretionary movement in the inherited AI's
// view. That projection can make a refill appear usable on a full unit.
// Drop the projected queue and replan on the real board before spending it.
export function order(M,live,ctx,model,mode,forecast,jointOrders){
  const driver=choose(M,live,ctx,model,mode,forecast,jointOrders)
  if(mode!=='wall'&&mode!=='hold')return driver
  let actual
  return {next(v=live){
    if(actual)return actual.next(v)
    const a=driver.next(v)
    if(a?.kind!=='use'||M.usable(v,v.units.find(t=>t.id===a.id),a.item))return a
    actual=ctx.fallback(v)
    return actual.next(v)
  }}
}
