// Keep the current driver's own queue. Only substitute one legal move of
// the same actor, leaving genuine action points for the next decision.
import {parent,send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {safe,gates} from './mistvale-evolution-crossfire-hard-gate.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
const mobile=u=>u.hp>0&&!u.z&&!u.transport&&!u.guard
const wall=(M,u)=>['line','armor'].includes(M.formation(u))
const xy=p=>({x:p.x,y:p.y,z:0})
export function alternative(M,v,a,spec,lanes){
  if(a.kind!=='move'||a.z||safe(M,v,a,spec.radius))return
  const s=M.v4Visible(v),d=M.distance
  const friends=s.units.filter(t=>!t.side&&mobile(t))
  const u=friends.find(t=>t.id===a.id),lord=friends.find(t=>t.type==='leader')
  if(!u||u===lord||!lord||u.acted||!u.mp)return
  const enemies=s.units.filter(t=>t.side>0&&mobile(t)&&(!s.fog||M.explored(s,t)))
  const stats=new Map([...friends,...enemies].map(t=>[t,M.stats(t)]))
  const reach=stats.get(u).reach,front=wall(M,u)
  // Do not divert an immediate strike, occupation or pickup.
  if(enemies.some(t=>d(t,a)<=reach))return
  const land=landings(M,s,u.id,{root:true}),current=land.find(t=>!d(t,a))
  if(!current||current.hold||current.special)return
  const allies=friends.filter(t=>t!==u),tiles=M.mapOf(s).tiles
  const rays=enemies.filter(t=>stats.get(t).attacks.some(w=>w.reach>=2&&!w.magic))
  const incoming=rays.length?rays:lanes().map(t=>t.home)
  const radius=spec.radius+front,depth=d(lord,a)
  const ideal=front?radius:radius+1-Math.min(3,reach)
  function evaluate(p){
    const candidate={...u,...xy(p)},near=allies.filter(t=>d(t,p)<=2)
    const joint=incoming.some(t=>near.some(z=>front?M.canScreen(t,z,candidate):M.canScreen(t,candidate,z)))
    const accomplices=near.filter(t=>stats.get(t).reach>=3||wall(M,t)).length
    const threat=enemies.reduce((n,t)=>{
      const r=stats.get(t),gap=d(t,p)-r.reach
      return n+(gap<=0?2.8:gap<=r.mp?.64:0)
    },0)
    const value=4.3*joint+.65*Math.min(4,accomplices)+.09*M.groundPower(candidate,tiles[p.y][p.x])-
      1.5*Math.abs(d(p,lord)-ideal)-spec.turn*d(a,p)-1.2*threat
    return {joint,threat,value}
  }
  let best
  const old=evaluate(a)
  for(const p of land){
    if(p.z||p.hold||p.special||p.cost!==current.cost||d(p,lord)<=1||d(p,lord)>=depth||d(p,lord)>radius)continue
    const q=evaluate(p)
    if(q.value<=old.value+.5||best&&q.value<=best.info.value)continue
    best={action:{kind:'move',id:u.id,...xy(p)},info:{...q,cost:p.cost,from:xy(u),depth,to:d(p,lord),
      position:old.value,before:old.joint,role:M.formation(u),visible:rays.length}}
  }
  return best
}
export function replace(M,ctx,model,{controller,start,spec},log){
  let events=[]
  const original=parent(M,{...ctx,notify:t=>events.push(t)},model,controller)
  return v=>{
    const driver=original(v),changed=new Set()
    const active=v.round>=start&&v.round<start+spec.span
    let lines
    const lanes=()=>lines??=gates(M,v,spec.radius)
    return {next(live=v){
      const a=driver.next(live)
      if(active&&changed.size<spec.count&&a?.kind==='move'&&!changed.has(a.id)){
        const result=alternative(M,live,a,spec,lanes)
        if(result){
          changed.add(a.id)
          events=[]
          return send(ctx,log,v.round,result.action,'substitute',{proposal:a,...result.info})
        }
      }
      events.forEach(ctx.notify)
      events=[]
      return a
    }}
  }
}
