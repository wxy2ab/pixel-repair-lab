// Offline search picks a turn and a flank. Only the live observer can
// select a destination. The home square may already have been abandoned.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {replies} from './mistvale-evolution-crossfire-policy.mjs'
import {exposure} from './mistvale-evolution-concert-shelter.mjs'
import {angles,situation} from './mistvale-evolution-toll-position.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
import {following} from './mistvale-evolution-pressure-hold.mjs'

export function rank(P,v,axis,first){
  const b=situation(P,v)
  if(!b)return
  const {s,lord,foes,friends,open}=b
  if(!lord.mp||lord.acted)return
  const field=publicField(P,s),d=P.distance
  if(!field.safe(lord))return
  const towers=P.mapOf(s).spawns.filter(t=>t.type==='leader'&&!t.z)
  const home=towers.find(t=>!t.side)
  if(!home)return
  const goals=towers.filter(t=>t.side)
  // Public, possibly empty enemy origins are directional hints. Avoid
  // using an unobserved side's resources, current position or last order.
  const near=foes.filter(t=>d(t.u,lord)<=2*t.r.mp+t.r.reach)
  const origins=near.length?near.map(t=>t.u):goals
  const attack=origins.toSorted((a,b)=>d(lord,a)-d(lord,b))[0]
  if(!attack)return
  const dx=attack.x-home.x,dy=attack.y-home.y
  const normal=Math.max(1,Math.hypot(dx,dy))
  const occupied=new Set(friends.map(t=>t.x+'/'+t.y))
  const options=[]
  for(const p of landings(P,s,lord.id,{root:true})){
    if(p.special||!field.safe(p))continue
    const at={...lord,x:p.x,y:p.y}
    const flank=axis*((p.y-home.y)*dx-(p.x-home.x)*dy)/normal
    const allies=friends.filter(t=>d(p,t)===1)
    const guards=allies.filter(u=>['armor','line'].includes(P.formation(u)))
    const healing=allies.some(u=>P.stats(u).heal>0)
    const evade=P.evasion(s,at)
    const gap=Math.min(...origins.map(q=>d(p,q)))
    const close=near.filter(({u,r})=>d(p,u)<=r.mp+r.reach).length
    const area=angles(P,s,field,at,guards,occupied).area
    const support=4*guards.length+7*healing+Math.min(5,friends.filter(t=>d(p,t)<=2).length)
    const away=d(p,home)
    const separation=open&&s.fog?Math.min(7,away)*4:Math.min(4,away)
    const value=.55*evade+support+(open?1.2:2)*gap-1.05*area+separation+
      Math.min(6,flank)*(open?2.6:1.4)-.12*p.cost
    options.push({x:p.x,y:p.y,hold:!!p.hold,evade,guards:guards.length,healing,gap,close,away,
      area,cost:p.cost,value,prior:value-9*close})
  }
  const current=options.find(t=>t.hold)
  if(!current)return
  const consider=options.filter(t=>!t.hold).sort((a,b)=>b.prior-a.prior).slice(0,4)
  for(const p of [current,...consider]){
    const projected=p.hold?s:place(s,lord.id,p)
    p.incoming=exposure(replies(P,projected,[lord.id],field),lord.hp)
    p.score=p.value-p.incoming.risk
  }
  const best=consider.sort((a,b)=>b.score-a.score)[0]
  if(!best||best.incoming.fatal>current.incoming.fatal+.03||best.score<current.score+(first?-9:3))return
  return {action:{kind:'move',id:lord.id,x:best.x,y:best.y,z:0},current,best,axis,open,visible:near.length}
}

export function route(M,ctx,intent,plan,record){
  const P=masked(M),base=truce(M,ctx,intent,()=>'base')
  const {start,axis,span}=plan
  return live=>{
    const round=live.round
    if(round<start||round>=start+span)return base(live)
    const q=rank(P,live,axis,round===start)
    if(!q)return base(live)
    const {action}=q
    const hold={planning:0,released:[]}
    record({round,...q,hold})
    let issued=false,rest
    return {next(v=live){
      if(!issued){
        issued=true
        ctx.notify({round,action,stage:'toll-route',reason:'relocate'})
        return action
      }
      rest??=following(M,ctx,{round,id:action.id},v,hold)
      return rest.next(v)
    }}
  }
}
