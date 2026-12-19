// A single reversible branch per game. Record the public forecast before
// the intervention. If the forecast gate abstains, keep the FULL original
// continuation. The probe branch forces the pair for a matched comparison.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {home,worker,reference,sample} from './mistvale-evolution-rendezvous-play.mjs'
import {trained} from './mistvale-evolution-rendezvous-lane-fit.mjs'
import {laneDesign,lanePredict,orderOf} from './mistvale-evolution-rendezvous-lanes.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {meetingPlan} from './mistvale-evolution-rendezvous-route.mjs'
import {allowed} from './mistvale-evolution-fork-push.mjs'

export function accept(x){
  if(x.chance<.42||x.score<=0||x.eta>x.step+1)return false
  if(x.eta===1&&x.damage>=x.enemyHp*.75&&x.leader&&x.win)return true
  return x.match>=.18&&x.error<=4&&x.threat<x.offense+8
}
export function squad(M,{fallback,notify},model,style){
  let attempted=0,chosen=false,pressure=false
  const history=[]
  return live=>{
    const {round,seat}=live
    if(chosen||pressure||round>24||attempted>=3)return fallback(live)
    const field=sighting(M,live)
    history.push(field)
    if(history.length>3)history.shift()
    const base=fallback(live)
    if(round<3||!field.units.some(t=>t.side)||!field.units.some(t=>!t.side&&t.type==='leader'))return base
    const prediction=lanePredict(model,laneDesign(history,orderOf(seat,field.players)))
    let used=false,second=null,restart=null
    return {next(v=live){
      if(second){
        const a=second
        second=null
        if(allowed(M,v,a)){
          notify?.({round,action:a,follow:true})
          return a
        }
      }
      if(chosen&&used){
        restart??=fallback(v)
        return restart.next(v)
      }
      const original=base.next(v)
      if(!original||pressure||chosen||used||attempted>=3)return original
      if(original.kind==='attack'||original.kind==='skill'&&M.skills[original.skill]?.kind==='attack'){
        pressure=true
        return original
      }
      if(original.kind!=='move')return original
      const u=field.units.find(t=>t.id===original.id)
      if(!u||u.type==='leader'||!field.units.some(t=>t.side&&M.distance(u,t)<=24&&
        M.distance(t,original)<M.distance(u,t)))return original
      used=true
      attempted++
      const plan=meetingPlan(M,v,original)
      if(!plan||!plan.x.mobile&&plan.actions.length===1)return original
      const enemy=field.units.find(t=>t.id===plan.target)
      if(!enemy)return original
      const candidates=prediction.zones.filter(t=>t.side===enemy.side).map(t=>({
        zone:t,error:Math.max(M.distance(t.own,plan.lead.goal),M.distance(t.foe,plan.forecast))}))
      const best=candidates.sort((a,b)=>a.error-b.error)[0]
      const x={...plan.x,chance:prediction.chance,match:best?.zone.score??0,
        error:best?.error??99,step:prediction.zones[0].step,init:prediction.zones[0].init}
      chosen=true
      if(style==='signal'&&!accept(x)){
        used=false
        return original
      }
      const [action,partner]=plan.actions
      second=partner
      notify?.({round,original,action,plan,prediction,x})
      return action
    }}
  }
}
const revision=digest([reference(import.meta.url,['rendezvous-route','rendezvous-field','rendezvous-sight',
  'rendezvous-lanes','rendezvous-zones','rendezvous-lane-fit','contact-field','role-matrix','role-moves',
  'fork-push']),trained().seal])
export const dir=join(home,'squad',revision)
const url=new URL(import.meta.url)
if(workerData?.startsWith?.(revision+'/')){
  const {model}=trained()
  await worker(url,workerData,(M,ctx,arm)=>squad(M,ctx,model,arm))
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{group:{type:'string',default:'hard'},arm:{type:'string',default:'probe'},
    threads:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  assert.ok(['probe','signal'].includes(v.arm))
  await sample(url,revision,dir,v.group,v.arm,()=>true,v)
}
