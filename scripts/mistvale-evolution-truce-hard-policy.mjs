// Train on an earlier decision of a real game. All role and target choices
// are renewed from public units or public starting forts at execution time.
import {restricted} from './mistvale-evolution-sequence-hard-menu.mjs'
import {send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {encounter} from './mistvale-evolution-concert-hard-policy.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
const ready=u=>u.hp>0&&!u.z&&!u.guard&&!u.acted&&!u.transport&&u.mp>0
const line=(M,u)=>['armor','line'].includes(M.formation(u))
export function lanes(M,c){
  const core=c.map.spawns.filter(t=>t.side>0&&t.type==='leader')
  const order=core.toSorted((a,b)=>M.distance(c.chief,b)-M.distance(c.chief,a))
  return {near:order.at(-1),far:order[0]}
}
export function progress(M,t,home,lane){
  return M.distance(home,lane)-M.distance(t,lane)
}
export function roles(M,c,spec,moved){
  const {far,near}=lanes(M,c),h=c.chief,d=M.distance
  if(!h||!near||far===near)return []
  const which=t=>progress(M,t,h,far)-progress(M,t,h,near)
  return c.line.filter(t=>ready(t)&&!moved.has(t.id)&&d(t,h)>spec.radius&&
    (spec.all||which(t)>0)).sort((a,b)=>which(b)-which(a)||d(h,b)-d(h,a))
}
export function withdraw(M,v,spec,moved){
  const s=M.v4Visible(v),c=front(M,s),h=c.chief,d=M.distance
  if(!h)return
  const {far,near}=lanes(M,c)
  for(const u of roles(M,c,spec,moved)){
    const r=c.range.get(u)
    const weight=p=>{
      const allies=c.units.filter(t=>u!==t&&d(t,p)===1)
      const protection=allies.some(t=>line(M,t))
      const threat=c.foes.reduce((n,t)=>{
        const info=c.range.get(t),gap=d(t,p)-info.reach
        return n+(gap<=0?4:gap<=info.mp?1:0)
      },0)
      const distance=d(h,p),ring=spec.radius+(line(M,u)?1:0)
      const rank=progress(M,p,h,far)-progress(M,p,h,near)
      const utility=-3*Math.abs(distance-ring)-.45*(u.mp-p.cost)+.08*M.groundPower(u,c.map.tiles[p.y][p.x])-
        threat*1.4+.1*rank+1.7*(protection&&r.reach>=3)+.6*allies.length
      return {p,utility,threat}
    }
    const points=M.moves(v,u.id,true).filter(p=>!p.z&&p.cost>0&&p.cost<=u.mp&&
      (!s.fog||M.explored(s,p))&&!M.wildAt?.(s,p)&&!M.defensePreview?.(s,u,p)?.failed&&
      d(h,p)<d(h,u)&&d(h,p)>1)
    const best=points.map(weight).sort((a,b)=>b.utility-a.utility)[0]
    if(best){
      const {x,y}=best.p
      return {a:{kind:'move',id:u.id,x,y,z:0},reason:'withdraw',role:M.formation(u),
        before:d(h,u),after:d(h,best.p),risk:best.threat,from:[u.x,u.y]}
    }
  }
}
// Limit only the ordinary driver's live movement menu. Do not turn an
// attack into an early end and do not withhold resources or action points.
export function limit(M,v,spec,run){
  const s=M.v4Visible(v),c=front(M,s),h=c.chief,d=M.distance
  if(!h)return run()
  const {near,far}=lanes(M,c)
  if(!near||!far)return run()
  const byId=new Map(c.line.map(u=>[u.id,u]))
  const moves=M.moves
  M.moves=function(board,id,...args){
    const cells=moves.call(this,board,id,...args),u=byId.get(id)
    if(!u||board.config!==v.config||board.side||!ready(u))return cells
    const delta=t=>progress(M,t,h,far)-progress(M,t,h,near)
    if(!spec.all&&delta(u)<0)return cells
    const cap=spec.radius+Number(line(M,u))+1
    return cells.filter(p=>p.z||d(h,p)<=cap||d(h,p)<d(h,u)||
      spec.fire&&c.foes.some(t=>d(p,t)<=c.range.get(u).reach&&d(h,t)<=cap+4))
  }
  try{return run()}finally{M.moves=moves}
}
export function strategy(M,ctx,model,task,log){
  const {start,spec}=task
  const prior=restricted(M,ctx,model,task,log)
  return live=>{
    const r=live.round-start
    const active=r>=spec.begin&&r<spec.begin+spec.hold
    const launch=r===spec.raid
    if(!active&&!launch)return prior(live)
    const clip=(v,f)=>active?limit(M,v,spec,f):f()
    let driver,shoot=launch&&encounter(M,live,{pick:0,ranks:[2,1]})
    const moved=new Set()
    return {next(v=live){
      if(!driver){
        if(shoot){
          const row=shoot(v)
          if(row){
            const {a,reason,...meta}=row
            return send(ctx,log,v.round,a,reason,meta)
          }
          shoot=null
        }
        if(active&&moved.size<spec.size){
          const row=withdraw(M,v,spec,moved)
          if(row){
            const {a,reason,...meta}=row
            moved.add(a.id)
            return send(ctx,log,v.round,a,reason,meta)
          }
        }
        driver=clip(v,()=>prior(v))
      }
      return clip(v,()=>driver.next(v))
    }}
  }
}
