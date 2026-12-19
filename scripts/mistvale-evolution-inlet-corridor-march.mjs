// Redeploy only at the end of an activation. The original driver has
// already spent its economy, attack and movement choices for this turn.
import {intercept} from './mistvale-evolution-inlet-corridor-close.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'

export const plans={
  scouts:{start:2,until:5,size:3,stop:9,lane:0},
  column:{start:2,until:6,size:7,stop:6,lane:0},
  west:{start:1,until:6,size:5,stop:4,lane:-1},
  east:{start:1,until:6,size:5,stop:4,lane:1}
}
const wall=(P,u)=>['line','armor'].includes(P.formation(u))
export function select(P,b,t,q){
  const active=b.friends.filter(u=>!u.acted&&u.mp>0)
  const speed=u=>{
    const r=P.stats(u),d=P.distance(u,t)
    const power=Math.max(0,...r.attacks.map(w=>(w.damage+2)*w.strikes))
    return power+6*r.reach+2*r.mp-10*(d-r.reach)/Math.max(1,r.mp)
  }
  return active.map(u=>({u,score:speed(u)})).sort((a,b)=>b.score-a.score||a.u.id-b.u.id)
    .slice(0,q.size).map(t=>t.u.id)
}
export function step(P,v,state,q){
  if(v.round<q.start||v.round>q.until)return
  const b=situation(P,v)
  if(!b)return
  const {s,lord,friends,foes}=b,d=P.distance
  const target=foes.find(t=>t.u.type==='leader')?.u??P.mapOf(s).spawns.find(u=>u.side&&u.type==='leader')
  if(!target)return
  if(!state.line)state.line=select(P,b,target,q)
  const field=publicField(P,s)
  const vx=target.x-lord.x,vy=target.y-lord.y,n=Math.max(1,Math.hypot(vx,vy))
  const lateral=p=>((p.x-lord.x)*vy-(p.y-lord.y)*vx)/n
  while(state.line.length){
    const id=state.line.shift(),u=friends.find(t=>t.id===id)
    if(!u||u.acted||u.mp<=0)continue
    const r=P.stats(u),dist=d(u,target),front=wall(P,u)
    const stop=q.stop+(r.reach>=2?2:0)
    if(dist<=stop)continue
    let best
    for(const p of P.moves(v,id,false)){
      if(p.z||!p.path?.length||p.cost>u.mp)continue
      const gap=d(p,target),progress=dist-gap
      if(progress<=0||gap<stop)continue
      const known=field.safe(p)
      if(known&&(P.wildAt?.(s,p)||P.defensePreview?.(s,u,p)))continue
      const shelter=known?P.evasion(s,{...u,x:p.x,y:p.y}):0
      const escort=friends.filter(t=>t.id!==u.id&&d(t,p)<=2)
      const screen=escort.some(t=>wall(P,t)&&d(t,target)<gap)
      const support=(screen&&r.reach>=2?3:0)+(front&&escort.some(t=>P.stats(t).heal)?2:0)
      const threatened=foes.filter(t=>d(t.u,p)<=t.r.reach+t.r.mp).length
      const side=q.lane*Math.min(5,Math.max(0,gap-stop))
      const value=5*progress+.06*shelter+support+.55*Math.min(3,escort.length)-
        (front?1:3)*Math.min(4,threatened)-(q.lane?1.5:.3)*Math.abs(lateral(p)-side)
      if(!best||value>best.value)best={value,p}
    }
    if(best&&best.value>1)return {action:P.v11Orders.move(u,best.p),step:'stage',from:dist,to:d(best.p,target)}
  }
}
export function march(name){
  const q=plans[name]
  if(!q)throw Error('Unknown march')
  return (M,ctx,base,record)=>intercept(M,ctx,base,record,(P,v,state)=>step(P,v,state,q))
}
