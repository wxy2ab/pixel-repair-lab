// A plan to build or craft must not repeatedly buy and sell the same
// material. Each actual purchase, recruit or construction starts a new
// budget. At an unaffordable step, keep the army's full movement window.
import {column} from './mistvale-evolution-outrider-column.mjs'
import {approach,target} from './mistvale-evolution-outrider-wing.mjs'
import {muster} from './mistvale-evolution-relief-muster.mjs'

export function transaction(){
  const sides=new Map()
  return a=>{
    if(a?.kind!=='economy'||!['buy','sell'].includes(a.op)){
      sides.clear()
      return true
    }
    if(sides.has(a.type)&&sides.get(a.type)!==a.op)return false
    sides.set(a.type,a.op)
    return true
  }
}
function rally(M,ctx,gate,axis){
  const moved=new Set()
  return {next(v){
    const c=M.v7Context(M.v4Visible(v)),t=target(M,c,null,'danger')
    let action
    if(t)for(const u of c.line){
      if(!u.mp||u.acted||u.guard||u.z||moved.has(u.id))continue
      moved.add(u.id)
      action=approach(M,v,c,u,t.goal,gate,axis)
      if(action)break
    }
    action??={kind:'end'}
    ctx.notify({round:v.round,action,stage:action.kind==='move'?'rally':'hold'})
    return action
  }}
}
export function budget(M,ctx,model,mode,log){
  let event
  const start=muster(M,{...ctx,notify:t=>{event=t}},model,mode,log)
  return live=>{
    const driver=start(live),allow=transaction()
    let resume
    return {next(v=live){
      if(resume)return resume.next(v)
      event=null
      const a=driver.next(v)
      if(!event)return a
      const {stage}=event
      if(!['provision','stock','reinforce'].includes(stage)||allow(a)){
        ctx.notify(event)
        return a
      }
      const round=v.round,axis=mode.axis??0
      const gate=mode.gate??log.findLast(t=>t.round===round&&t.order)?.order.gate
      log.push({round,stage,stopTrade:a,gate:gate??null})
      if(stage==='provision'){
        if(!Number.isFinite(gate))throw Error('Missing assembly distance')
        resume=rally(M,ctx,gate,axis)
      }else{
        // Resume the burst with the current legal army and inventory.
        // No more stockpile or enlist requests in this command window.
        const spec={start:round,stop:round,stock:0,launch:round,mode:'danger',axis,group:10,bows:0,keep:0}
        resume=column(M,ctx,spec,log)(v)
      }
      return resume.next(v)
    }}
  }
}
