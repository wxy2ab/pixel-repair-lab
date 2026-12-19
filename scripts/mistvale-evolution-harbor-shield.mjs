// Score firing approaches, not a predicted enemy square. A screen only
// protects against physical shots if it is closer to that actual ray.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {angles,situation} from './mistvale-evolution-toll-position.mjs'
import {following} from './mistvale-evolution-pressure-hold.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'

const key=u=>u.x+'/'+u.y
const line=(P,u)=>['armor','line'].includes(P.formation(u))
export function sector(P,b){
  const {s,foes,lord}=b,d=P.distance
  const approaching=foes.filter(({u,r})=>d(u,lord)<=r.reach+2*r.mp)
  const axes=approaching.map(({u})=>u)
  if(!axes.length)for(const t of P.v7Context(s).ranked)if(t.goal)axes.push(t.goal)
  const field=publicField(P,s)
  return {axes,field}
}
export function nest(P,b,{axes,field},grove){
  const {s,lord,friends}=b,d=P.distance
  if(lord.acted||!lord.mp||!field.safe(lord))return
  const occupied=new Set(friends.map(key)),tile=p=>field.tiles[p.y][p.x]
  let best
  for(const p of landings(P,s,lord.id,{root:true})){
    if(p.z||!field.safe(p)||p.special&&tile(p)!=='k'||!p.hold&&
      (P.wildAt?.(s,p)||P.defensePreview?.(s,lord,p)))continue
    const u={...lord,x:p.x,y:p.y}
    const crew=friends.filter(t=>d(u,t)===1),front=crew.filter(t=>line(P,t))
    const area=angles(P,s,field,u,front,occupied).area
    const cover=tile(p)==='k'?(grove?16:46):tile(p)==='f'?(grove?28:17):0
    const support=4*front.length+3*crew.some(t=>P.stats(t).heal>0)
    const near=axes.filter(t=>d(u,t)<6).length
    const score=cover+.6*P.evasion(s,u)+support-1.7*area-7*near-.4*p.cost+(p.hold?3:0)
    if(!best||score>best.score)best={p,score}
  }
  if(best&&!best.p.hold)return P.v11Orders.move(lord,best.p)
}

export function escort(P,b,{axes,field},moved){
  const {s,lord,friends,foes}=b,d=P.distance
  const adj=friends.filter(t=>d(lord,t)===1)
  const guards=adj.filter(t=>line(P,t)),healer=adj.some(t=>P.stats(t).heal>0)
  const covered=t=>guards.some(u=>P.canScreen(t,lord,u))
  const rays=axes.filter(t=>!covered(t))
  let best
  for(const u of friends){
    if(moved.has(u.id)||u.acted||!u.mp||d(u,lord)>1+u.mp||adj.includes(u))continue
    const r=P.stats(u),shield=line(P,u),heal=r.heal>0&&!healer
    if((!shield||guards.length>=2)&&!heal)continue
    if(foes.some(({u:t})=>t.type==='leader'&&d(u,t)<=u.mp+r.reach))continue
    for(const p of landings(P,s,u.id,{root:true})){
      if(p.z||p.special||!field.safe(p)||d(p,lord)!==1)continue
      const partner={...u,x:p.x,y:p.y}
      const blocks=shield?rays.filter(t=>P.canScreen(t,lord,partner)).length:0
      const score=8*blocks+4*heal+5*shield+.1*P.evasion(s,partner)-.35*p.cost
      if(score>(best?.score??0))best={score,action:P.v11Orders.move(u,p)}
    }
  }
  return best?.action
}
export function protect(M,ctx,intent,q,record=()=>{}){
  const P=masked(M),base=truce(M,ctx,intent,()=>'base')
  const {lesson,craft,item}=P.v11Orders
  return live=>{
    const round=live.round
    if(round<q.start||round>q.fire+q.span||P.townLimits(live).actions)return base(live)
    const moved=new Set()
    let driver,placed=false,steps=0
    function choose(v,b){
      const {s,lord}=b
      if(q.gear){
        const a=(!lord.gear&&(P.usable(s,lord,'cloak')?item(lord,'cloak','equip'):craft(s,'cloak')))||
          lesson(s,lord,'vigor')||(lord.gear==='cloak'&&lesson(s,lord,'temper'))||
          (!lord.tonic&&round>=q.fire&&round<=q.fire+1&&(P.usable(s,lord,'veilmist')?
            item(lord,'veilmist'):craft(s,'veilmist')))
        if(a)return [a,'outfit']
      }
      const scene=sector(P,b)
      if(!placed){
        placed=true
        const a=nest(P,b,scene,q.grove)
        if(a)return [a,'post']
      }
      if(moved.size<2){
        const a=escort(P,b,scene,moved)
        if(a){moved.add(a.id);return [a,'cover']}
      }
    }
    return {next(v=live){
      if(driver)return driver.next(v)
      const b=situation(P,v)
      const pick=b&&steps++<20&&choose(v,b)
      if(pick){
        const [action,reason]=pick
        const e={action,reason,round,stage:'harbor',hp:b.lord.hp,direct:b.direct}
        ctx.notify(e);record(e)
        return action
      }
      driver=b&&steps>1?following(M,ctx,{round,id:b.lord.id},v,{planning:0,released:[]}):base(v)
      return driver.next(v)
    }}
  }
}
