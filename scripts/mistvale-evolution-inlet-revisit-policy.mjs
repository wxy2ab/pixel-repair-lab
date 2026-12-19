// A short intervention, followed by the original policy. Prices are
// recomputed from the actual public position after every step and hit.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {battery} from './mistvale-evolution-inlet-salvo-policy.mjs'
import {lanes,publicField} from './mistvale-evolution-detach-lanes.mjs'

export const methods=['rotate','advance','ordinary']
const alive=u=>u.hp>0&&!u.transport&&!u.guard&&!u.z
const front=(P,u)=>['armor','line'].includes(P.formation(u))
export function price(f,target){
  return f.dealt+f.kill*(target.type==='leader'?65:28)-f.taken-44*f.loss
}
export function position(P,s){
  const own=s.units.filter(u=>!u.side&&alive(u)),chief=own.find(u=>u.type==='leader')
  const foes=s.units.filter(u=>u.side&&alive(u)&&(!s.fog||P.explored(s,u)))
  const gap=(a,b)=>P.distance(a,b)-P.stats(a).reach-P.stats(a).mp
  const possible=own.filter(u=>u!==chief&&!u.acted)
  const choices=foes.map(t=>{
    const ready=possible.filter(u=>P.distance(u,t)<=P.stats(u).reach+u.mp)
    const dangerous=!!chief&&gap(t,chief)<=0
    const preference=60*Number(t.type==='leader')+19*Number(dangerous)+
      7*Number(P.stats(t).reach>=2)+Math.min(4,ready.length)*6-10*t.hp/P.stats(t).hp
    return {t,dangerous,ready:ready.length,preference}
  }).filter(t=>t.ready).sort((a,b)=>b.preference-a.preference)
  const plans=battery(P,s)
  return {own,foes,chief,choices,plans,x:{round:s.round,targets:choices.length,pairs:plans.length,
    urgent:choices.filter(t=>t.dangerous).length,lord:choices.some(t=>t.t.type==='leader'),
    numbers:own.length,outnumbered:foes.length>own.length,ready:plans[0]?.shots.length??0,
    finishing:plans[0]?.shots[0].f.kill>=.7,charge:plans[0]?.anchor!=null}}
}
// Change the order or target of a coordinated volley. Once a shot
// actually lands, allow a new target instead of waiting for next round.
export function alternate(P,s,first,target){
  const plans=battery(P,s,target)
  if(!plans.length&&target!=null)return alternate(P,s,first)
  const pool=[]
  for(const p of plans)for(const h of p.shots){
    const bonus=p.urgent?16:0
    const v=price(h.f,h.t)+bonus+Number(p.leader)*20+Math.min(20,p.score*.18)
    pool.push({v,h})
  }
  if(!pool.length)return
  pool.sort((a,b)=>b.v-a.v)
  const same=h=>h.u.id===first?.u.id&&h.t.id===first?.t.id
  const best=pool.find(t=>!same(t.h)&&t.v>=pool[0].v-18)??pool[0]
  const {u,t,weapon}=best.h
  return {kind:'attack',id:u.id,target:t.id,attack:weapon}
}
function step(P,s,focus){
  const {choices,foes,own,chief}=position(P,s),field=publicField(P,s)
  let best
  for(const {t,preference} of choices.filter(q=>focus==null||q.t.id===focus).slice(0,3)){
    for(const e of lanes(P,s,t,field,true)){
      if(e.loss>.14||e.taken>e.dealt+3||e.p.z||e.p.hold)continue
      const u=own.find(v=>v.id===e.id)
      if(!u||u===chief)continue
      // Do not spend the sole shield between our chief and a visible attacker.
      if(chief&&front(P,u)&&P.distance(u,chief)===1&&foes.some(v=>P.canScreen(v,chief,u)))continue
      const support=own.filter(v=>v!==u&&P.distance(v,e.p)===1)
      const exposed=foes.filter(v=>v!==t&&P.distance(v,e.p)<=P.stats(v).reach+P.stats(v).mp)
      const cover=P.evasion(s,{...u,x:e.p.x,y:e.p.y})
      const shield=support.some(v=>front(P,v)),healing=support.some(v=>P.stats(v).heal>0)
      const risk=Math.min(5,exposed.length)*(front(P,u)?2:5)
      const value=price(e,t)+.48*preference+3*shield+3*healing+.12*cover-risk-.5*e.p.cost
      if(value<7||best&&best.value>=value)continue
      best={value,attack:e.attack,id:e.id,target:t.id,action:P.v11Orders.move(u,e.p)}
    }
  }
  return best
}
export function override(M,ctx,base,method){
  if(!methods.includes(method))throw Error('Unknown contact tactic')
  if(method==='ordinary')return base
  const P=masked(visible(M))
  return live=>{
    let driver,aim,pending,n=0
    return {next(v=live){
      if(!driver&&n<3){
        const s=P.v4Visible(v)
        let action
        if(method==='advance'&&!n){
          pending=step(P,s)
          action=pending?.action
        }else if(pending){
          const {id,target,attack}=pending
          pending=null
          const a=P.preview(s,id,target,attack)
          if(a){
            const u=s.units.find(q=>q.id===id),t=s.units.find(q=>q.id===target)
            if(P.exchangeOdds(u,t,a).loss<.2)action={kind:'attack',id,target,attack}
          }
        }else{
          const first=!n?battery(P,s)[0]?.shots[0]:null
          action=alternate(P,s,first,aim)
        }
        if(action){
          if(action.kind==='attack')aim=action.target
          ctx.notify({stage:'revisit',why:method,action,round:v.round})
          n++
          return action
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
