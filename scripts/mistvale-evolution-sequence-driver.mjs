// One live intervention window. Preserve the pending orders until a
// different movement or attack is actually chosen. Old plans never see
// another frame after the first divergence.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {decision} from './mistvale-evolution-crossfire-policy.mjs'
import {plan} from './mistvale-evolution-sequence-plan.mjs'

export function equivalent(a,b){
  if(!a||!b||a.kind!==b.kind||a.id!==b.id)return false
  if(a.kind==='attack')return a.target===b.target&&a.attack===b.attack
  if(a.kind==='move')return a.x===b.x&&a.y===b.y&&(a.z??0)===(b.z??0)
  return false
}
export function command(M,ctx,intent,select,record=()=>{}){
  const P=masked(M)
  let events=[]
  const team={...ctx,notify:e=>events.push(e)}
  const standard=finish(M,team,staged(P,team,intent,'both'),()=>{})
  let triggered=false
  return v=>{
    let driver=standard(v),last=null,info=null,pending=null,anchor,proposed,remaining=0
    const original=live=>{
      events=[]
      driver??=ctx.fallback(live)
      return driver.next(live)
    }
    const keep=a=>{
      for(const e of events)ctx.notify(e)
      events=[]
      last=a
      return a
    }
    const send=(a,old)=>{
      if(equivalent(a,old)){
        info.kept++
        return keep(old)
      }
      if(!info.changed)info.replaced=old
      info.changed=true
      driver=null
      events=[]
      info.sent.push(a)
      ctx.notify({action:a,stage:'sequence',round:v.round})
      last=a
      return a
    }
    return {next(live=v){
      if(!triggered&&last?.kind==='attack'&&v.round<=35){
        const point=decision(P,live,last.id)
        if(point){
          triggered=true
          anchor=point.unit.id
          proposed=plan(P,live,anchor)
          const choice=select(point,proposed,live.gold.length)
          if(!['base','team','solo'].includes(choice))throw Error('Unexpected sequence policy')
          info={point,proposed,choice,changed:false,kept:0,delayed:0,sent:[],steps:[]}
          record(info)
          if(proposed&&choice!=='base')remaining=choice==='team'?3:1
        }
      }
      if(pending){
        const a=pending
        pending=null
        if(M.preview(P.v4Visible(live),a.id,a.target,a.attack)){
          const old=driver?original(live):null
          return send(a,old)
        }
        remaining=0
        info.cancelled=true
      }
      if(remaining){
        const old=driver?original(live):null
        if(old&&!['move','attack'].includes(old.kind)){
          // An upgrade, command or economic order is not discarded just
          // because combat looks possible. Rebuild on the resulting board.
          proposed=null
          info.delayed++
          return keep(old)
        }
        const current=proposed??plan(P,live,anchor,Math.max(1,3-info.steps.length))
        proposed=null
        if(current){
          const step=current.line[0]
          info.steps.push(current)
          remaining--
          if(step.move)pending=step.attack
          return send(step.move??step.attack,old)
        }
        remaining=0
        if(old)return keep(old)
      }
      return keep(original(live))
    }}
  }
}
