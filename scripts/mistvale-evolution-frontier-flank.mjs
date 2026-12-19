// Protect the first engagement from a second army. Estimate incoming
// damage by opponent, not by a single nearest enemy. The original driver
// keeps all attacks and purchases. Only low-value movement is redirected.
import {formation} from './mistvale-evolution-frontier-policy.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'

export function pressureAt(M,s,group,u,p,focus){
  const d=M.distance,at={...u,x:p.x,y:p.y},r=M.stats(u)
  const friends=group.members.filter(t=>t.u.id!==u.id&&d(p,t.u)<=3)
  const guard=friends.filter(t=>t.role==='guard'&&d(t.u,p)===1)
  const recovery=Math.max(0,...friends.filter(t=>d(t.u,p)===1).map(t=>t.r.heal??0))
  const map=M.mapOf(s),tile=(map.layers?.[0]??map).tiles[p.y][p.x]
  const evade=M.evasion(s,at)
  let fire=0,other=0,reply=0,ready=0,nearest=60
  const incoming=new Set(),later=new Set()
  for(const {u:foe,r:enemy} of group.enemy){
    const gap=d(p,foe),diff=gap-enemy.reach
    const turns=diff/Math.max(1,enemy.mp)
    if(foe.side===focus)nearest=Math.min(nearest,gap)
    if(gap<=r.reach&&M.inReach(s,p,foe,r.reach)){
      const strength=Math.max(0,...r.attacks.filter(a=>a.reach>=gap).map(a=>a.damage*a.strikes))
      reply=Math.max(reply,strength+(strength>=foe.hp?12:0)+(foe.side===focus?6:0))
      ready++
    }
    if(turns>2)continue
    later.add(foe.side)
    if(turns<=1)incoming.add(foe.side)
    const blocked=guard.some(g=>M.canScreen(foe,at,g.u))
    const shots=Math.max(0,...enemy.attacks.map(a=>a.damage*a.strikes*
      (blocked&&!a.magic&&a.reach>=2?.75:1)))
    const amount=shots*(turns<=0?1:turns<=1?.52:.12)*Math.max(.3,1-evade/100)
    if(foe.side===focus)fire+=amount
    else other+=amount
  }
  const allies=friends.reduce((n,t)=>n+Math.min(1,t.u.hp/Math.max(1,t.r.hp)),0)
  const weight=1/(1+.10*allies)
  const danger=weight*(fire+1.4*other)
  const loss=danger/Math.max(1,u.hp)
  const value=.82*reply+.65*allies+.65*recovery+.6*guard.length+.10*evade+
    .12*M.groundPower(u,tile)-.36*danger-7*Math.min(2,loss)-1.25*nearest-
    6*Math.max(0,incoming.size-1)-2*Math.max(0,later.size-1)
  if(!Number.isFinite(value))throw Error('Invalid flank estimate')
  return {fire,other,reply,ready,nearest,allies,guard:guard.length,recovery,evade,loss,
    fronts:incoming.size,approaches:later.size,value}
}
export function primary(M,group,previous){
  const sides=new Map()
  for(const {u,r} of group.enemy){
    const gap=Math.min(...group.members.map(t=>M.distance(t.u,u)))
    const here=M.distance(group.chief,u)<=r.reach+r.mp
    const weight=(here?5:0)+(gap<=r.reach?4:gap<=r.reach+r.mp?2:0)+1/(1+gap)
    sides.set(u.side,(sides.get(u.side)??0)+weight)
  }
  if(sides.size<2)return null
  if(sides.has(previous))sides.set(previous,sides.get(previous)*1.35)
  return [...sides].sort((a,b)=>b[1]-a[1])[0][0]
}
export function redirect(M,v,order,focus,moved){
  if(order?.kind!=='move'||order.z||moved.has(order.id))return null
  const s=M.v4Visible(v),u=s.units.find(t=>t.id===order.id)
  if(!u||u.side||u.z||u.guard||u.transport||u.acted||!u.mp||u.type==='leader')return null
  if(s.fog&&!M.explored(s,order))return null
  const group=formation(M,v)
  if(!group||!group.enemy.some(t=>t.u.side!==focus&&M.distance(t.u,order)<=t.r.reach+t.r.mp))return null
  const before=pressureAt(M,s,group,u,order,focus)
  if(before.approaches<2||before.other<4)return null
  const plain=landings(M,s,u.id,{root:true}).filter(p=>!p.hold&&!p.z&&!p.special)
  if(!plain.some(p=>p.x===order.x&&p.y===order.y))return null
  const map=M.mapOf(s),d=M.distance
  let best
  for(const p of plain){
    if(d(p,order)>3||!d(p,order)||(map.layers?.[0]??map).tiles[p.y][p.x]==='w')continue
    const after=pressureAt(M,s,group,u,p,focus)
    if(after.other>=before.other||after.fronts>before.fronts||after.nearest>before.nearest+2)continue
    if(before.ready&&!after.ready||after.reply<before.reply-4)continue
    const gain=after.value-before.value-.4*d(p,order)
    if(gain<4||best&&best.gain>=gain)continue
    const action={kind:'move',id:u.id,x:p.x,y:p.y,z:0}
    best={action,before,after,gain,role:group.members.find(t=>t.u.id===u.id).role}
  }
  return best??null
}
export function flank(M,ctx,log=[]){
  let first=null,focus
  return initial=>{
    let driver=ctx.fallback(initial)
    if(first!==null&&initial.round>=first+4)return driver
    const group=formation(M,initial)
    if(!group)return driver
    const selected=primary(M,group,focus)
    if(selected===null)return driver
    focus=selected
    const moved=new Set()
    return {next(v=initial){
      driver??=ctx.fallback(v)
      const original=driver.next(v)
      if(moved.size>=3)return original
      const choice=redirect(M,v,original,focus,moved)
      if(!choice)return original
      const {action,before,after,gain,role}=choice,opening=first===null
      first??=v.round
      log.push({round:v.round,focus,role,before,after,gain})
      ctx.notify?.({round:v.round,opening,stage:'flank',original,action,role})
      moved.add(original.id)
      driver=null
      return action
    }}
  }
}
