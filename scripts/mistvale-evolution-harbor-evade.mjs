// Cover is regional. A long refill chain can reach the original keep
// even from outside the normal local threat horizon.
import {situation,angles} from './mistvale-evolution-toll-position.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {sector,escort} from './mistvale-evolution-harbor-shield.mjs'
import {following} from './mistvale-evolution-pressure-hold.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
export const plans=Object.fromEntries([1,3,5].flatMap(start=>[-1,0,1].map(axis=>[
  'evade-'+['left','back','right'][axis+1]+start,{start,axis,fire:6,span:5}
])))
export function direction(lord,axes){
  // Bearing to the nearest pressure, never the hidden enemy position.
  let x=0,y=0
  for(const a of axes){
    const dx=a.x-lord.x,dy=a.y-lord.y
    const w=1/Math.max(1,dx*dx+dy*dy)
    x+=w*dx;y+=w*dy
  }
  const length=Math.hypot(x,y)
  if(!length)return {x:0,y:0}
  return {x:x/length,y:y/length}
}
export function safePost(P,b,{axes,field},q){
  const {s,lord,friends,foes}=b,d=P.distance
  if(lord.acted||!lord.mp)return
  const occupied=new Set(friends.map(u=>u.x+'/'+u.y))
  const head=direction(lord,axes)
  let best
  for(const p of landings(P,s,lord.id,{root:true})){
    if(p.z||p.special||!field.safe(p))continue
    const unit={...lord,x:p.x,y:p.y}
    const g=friends.filter(t=>d(t,p)===1)
    const guards=g.filter(t=>['armor','line'].includes(P.formation(t)))
    const support=guards.length+g.filter(t=>P.stats(t).heal>0).length
    const risk=angles(P,s,field,unit,guards,occupied)
    const gap=Math.min(30,...axes.map(a=>d(p,a)))
    const direct=foes.filter(({u,r})=>d(u,p)<=r.mp+r.reach).length
    const lateral=q.axis*((p.x-lord.x)*head.y-(p.y-lord.y)*head.x)
    const score=3*gap+4.8*lateral-16*direct+3*support+.33*P.evasion(s,unit)-1.7*risk.area
      -.18*p.cost+(p.hold?1:0)
    if(!best||best.score<score)best={score,p}
  }
  return best&&!best.p.hold?P.v11Orders.move(lord,best.p):null
}
export function evade(M,ctx,intent,q,record){
  const api=visible(M),P=masked(api),base=truce(api,ctx,intent,()=>'base')
  return live=>{
    const round=live.round
    if(round<q.start||round>q.fire+q.span)return base(live)
    let placed=false,driver,n=0
    const sent=new Set()
    function send(action,reason){
      const e={action,reason,round,stage:'harbor'}
      ctx.notify(e);record(e)
      return action
    }
    return {next(v=live){
      if(driver)return driver.next(v)
      const b=situation(P,v)
      if(b&&n++<10){
        const {s,lord}=b
        const scene=sector(P,b)
        if(!placed){
          placed=true
          const a=safePost(P,b,scene,q)
          if(a)return send(a,'evade')
        }
        if(round>=4){
          const {item,craft,lesson}=P.v11Orders
          const a=(!lord.gear&&(P.usable(s,lord,'cloak')?item(lord,'cloak','equip'):craft(s,'cloak')))||
            lesson(s,lord,'vigor')||(round>=5&&round<=7&&!lord.tonic&&
            (P.usable(s,lord,'veilmist')?item(lord,'veilmist'):craft(s,'veilmist')))
          if(a)return send(a,'outfit')
          if(sent.size<2){
            const guard=escort(P,b,scene,sent)
            if(guard){sent.add(guard.id);return send(guard,'escort')}
          }
        }
      }
      driver=b&&n>1?following(api,ctx,{round,id:b.lord.id},v,{planning:0,released:[]}):base(v)
      return driver.next(v)
    }}
  }
}
