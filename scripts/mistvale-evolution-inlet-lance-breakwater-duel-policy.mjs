// Early duel experts, portable at R1, R4, R6. Each execution has its own
// paired estimates for committing now or waiting for a later opportunity.
import {actions,gates,execute} from './mistvale-evolution-inlet-ferry-lineup.mjs'
import {position} from './mistvale-evolution-inlet-ferry-position.mjs'
export const modes=['direct','patient','safe']
export const names=actions.map(a=>a.name)
const dot=(x,w)=>x.reduce((s,v,k)=>s+w[k]*v,0)
const board=['large','fog','rich','second','slots','gold','income','stock','horn','points','health',
  'power','mobile','ranged','shield','heal','gear','scout','visible','guard','opposition','danger','reach',
  'wave','lead','distance','position','exposed','covered','clear','water','cover','advantage']
const shift=['gold','income','mobile','ranged','shield','guard','danger','lead','distance','position',
  'exposed','covered','visible','wave']
export function input(x,start){
  const r=x[start],v=x[1]
  const q=[1,r.city,...board.map(k=>r[k]),...shift.map(k=>r[k]-v[k]),r.shield*r.exposed,
    r.ranged*r.cover,r.reach*r.mobile,r.guard*r.danger,r.covered*r.visible,
    r.lead*r.fog,r.exposed*r.danger,r.wave*r.lead,r.power*r.heal,r.advantage*r.mobile]
  if(!q.every(Number.isFinite))throw Error('Incomplete public features')
  return q.map(t=>Math.min(2,Math.max(-2,t)))
}
export function step(model,x,r,mode){
  if(mode==='base')return 'base'
  const f=input(x,r)
  let arm='base',gain=mode==='safe'?.10:.045
  for(const {name,start} of actions){
    if(start!==r)continue
    const h=model[name],a=dot(f,h.direct),wait=dot(f,h.patient)
    const value=mode==='patient'?wait:mode==='direct'?a:Math.min(a,wait)
    if(value>gain){gain=value;arm=name}
  }
  return arm
}
export function dispatcher(model,mode){
  return (M,ctx,base,record)=>{
    const x={}
    let selected
    return v=>{
      if(!selected&&v.config.sides===2&&v.config.victory==='leaders'&&v.config.townLimits?.actions&&gates.includes(v.round)){
        const view=position(M,v)
        if(view&&(x[1]||v.round===1)){
          x[v.round]=view
          const arm=step(model,x,v.round,mode)
          if(arm!=='base')selected=execute(actions.find(y=>y.name===arm))(M,ctx,base,record)
        }
      }
      return (selected??base)(v)
    }
  }
}
