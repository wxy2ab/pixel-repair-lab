// Keep the original terminal target. Learn separate treatment effects
// for the attack window and the immediate replies. No actual reply or
// win flag is required by the live choice.
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {arms} from './mistvale-evolution-inlet-contact-policy.mjs'
import {candidates,inputs,normalize} from './mistvale-evolution-inlet-ford-policy.mjs'
import {train} from './mistvale-evolution-inlet-ford-choice.mjs'

export function expanded(z,reserve){
  if(!z)return null
  const out={...z}
  for(const [k,v] of Object.entries(reserve))out['reserve_'+k]=v
  return out
}
export function effects(b,y){
  return [Math.sign(y.killed-b.killed),b.down-y.down,Math.max(-3,Math.min(3,b.loss-y.loss)),
    Math.sign(y.attacks-b.attacks)]
}
export function trainEffects(rows){
  const rs=rows.map(t=>({...t,z:expanded(t.z,t.reserve)}))
  const keys=Object.keys(rs.find(t=>t.z).z).sort()
  const model=train(rs,keys),coef={}
  for(const k of arms){
    const pool=rs.filter(t=>candidates(t.x).includes(k)).map(t=>({
      v:normalize(inputs(t.x,t.z,keys),model.center,model.scale),w:3/t.players,
      y:effects(t.labels.base,t.labels[k])
    }))
    coef[k]=ridge(pool,7*keys.length,t=>t.y)
  }
  return {model,coef}
}
const dot=(v,w)=>v.reduce((s,x,j)=>s+x*w[j],0)
export function scores(weights,x,z){
  if(!x)return []
  const {model,coef}=weights,q=candidates(x)
  const v=normalize(inputs(x,z,model.keys),model.center,model.scale)
  const relative=q.map(a=>dot(v,model.relative[a])),common=dot(v,model.value)-relative.reduce((s,t)=>s+t,0)/q.length
  return q.map((arm,j)=>{
    const [kill,safe,save,fire]=coef[arm].map(t=>dot(v,t))
    const net=common+relative[j]
    return {arm,net,kill,safe,save,fire,supplement:.31*kill+.4*safe+.018*save+.03*fire}
  })
}
export function choice(rows,weight=1){
  let best=.01,arm='base'
  for(const t of rows){
    const value=t.net+weight*t.supplement
    if(value>best){arm=t.arm;best=value}
  }
  return arm
}
export function select(weights,rs){
  const data=rs.map(t=>({t,p:scores(weights,t.x,expanded(t.z,t.reserve))}))
  const options=[0,1,2].map(w=>{
    let wins=0,lost=0,saved=0,late=0
    for(const {t,p} of data){
      const a=choice(p,w),b=t.results.base,y=t.results[a]
      wins+=+y.win;lost+=+(b.win&&!y.win);saved+=+(!b.win&&y.win);late+=+y.timeout
    }
    return {w,wins,lost,saved,late}
  })
  return options.sort((a,b)=>b.wins-a.wins||a.lost-b.lost||a.late-b.late||a.w-b.w)
}
