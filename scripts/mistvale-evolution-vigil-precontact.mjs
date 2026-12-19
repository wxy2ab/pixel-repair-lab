// Retrospective experiment only. begin is the one scalar chosen from
// the old loss. Everything after the fork is computed on the live view.
import {sector} from './mistvale-evolution-vigil-sector.mjs'
import {remain} from './mistvale-evolution-vigil-hold.mjs'

const xy=p=>({x:p.x,y:p.y,z:p.z??0})
const armored=(M,u)=>['line','armor'].includes(M.formation(u))
export function assembly(M,live){
  if(live.side||live.phase!=='playing')return
  const s=M.v4Visible(live),map=M.mapOf(s),d=M.distance
  const lord=s.units.find(u=>!u.side&&u.type==='leader'&&u.hp>0)
  if(!lord||lord.transport||lord.guard)return
  const z=lord.z??0,{w,h,tiles}=map.layers[z]
  const known=p=>(p.z??0)===z&&(!s.fog||M.explored(s,p))
  const units=s.units.filter(u=>u.hp>0&&known(u))
  const own=units.filter(u=>!u.side),enemies=units.filter(u=>u.side>0)
  const leaders=map.rules.victory==='leaders'
  const center={x:w>>1,y:h>>1,z}
  // In fog, rank inward approaches on the known board dimensions only.
  // A bearing is a prior, never a sighting or a damage prediction.
  const bearings=enemies.length?enemies.map(u=>{
    const r=M.stats(u)
    const speed=Math.max(1,u.guard?0:r.mp)
    const reach=Math.max(...r.attacks.map(a=>a.reach),1)
    return {p:xy(u),speed,reach}
  }):[center,{...center,x:lord.x},{...center,y:lord.y}]
    .filter(p=>d(p,lord)>=2).map(p=>({p,speed:5,reach:2}))
  if(!bearings.length)return
  const targets=own.map(u=>{
    const rays=bearings.map(({p,speed,reach})=>({p,t:(d(u,p)-reach)/speed}))
      .sort((a,b)=>a.t-b.t).slice(0,4)
    const t=rays[0].t
    const focus=u===lord?(leaders?6:2):['bow','spell','mend'].includes(M.formation(u))?1.5:1
    const priority=focus/(1+Math.max(0,t)*.55)
    return {u,t,priority,rays}
  })
  return {s,own,lord,z,d,known,leaders,targets,tile:p=>tiles[p.y][p.x],
    x:{leaders:+leaders,visible:enemies.length,round:s.round}}
}

// Score a *change* in directional cover. A durable blocker without a
// shield may stand in a lane, but does not earn the screening bonus.
export function deploy(M,live,f){
  const {s,own,lord,z,d,known,tile,targets,x}=f
  const slots=tile(lord)==='k'?M.recruitCells(s):[]
  const free=own.filter(u=>u!==lord&&!u.acted&&!u.guard&&!u.transport&&u.mp>0&&u.hp>=M.stats(u).hp*.60)
  let best=.10,pick
  for(const guard of free){
    if(!armored(M,guard)&&guard.hp<32)continue
    const safe=p=>known(p)&&!M.defensePreview?.(s,guard,p)&&!M.wildAt?.(s,p)
    const posts=M.moves(live,guard.id,false).filter(p=>p.cost<=guard.mp&&safe(p)&&
      p.path.every(safe)&&!'wk'.includes(tile(p))&&!(slots.length===1&&!d(slots[0],p)))
    const watch=[]
    for(const {u,priority,rays} of targets){
      if(guard===u||d(guard,u)>guard.mp+1||armored(M,u))continue
      const others=own.filter(g=>g!==guard&&g!==u&&d(u,g)===1&&armored(M,g))
      const open=rays.filter(({p})=>!others.some(g=>M.canScreen(p,u,g)))
      if(!open.length)continue
      watch.push({u,open,priority})
    }
    function score(p){
      const g={...guard,...xy(p)}
      let value=0,anchor,highest=0
      for(const {u,open,priority} of watch){
        if(d(u,g)!==1)continue
        let weight=0
        for(const {p:from,t} of open){
          if(d(from,g)>=d(from,u))continue
          weight+=(M.canScreen(from,u,g)?1:.35)/(1+Math.max(0,t)*.25)
        }
        const gain=priority*weight/open.length
        value+=gain
        if(gain>highest){anchor=u;highest=gain}
      }
      return {value,anchor}
    }
    const prior=score(guard).value
    for(const p of posts){
      const {value,anchor}=score(p)
      if(!anchor||value<=prior)continue
      const gain=value-prior-.025*p.cost+.004*(M.groundPower(guard,tile(p))-M.groundPower(guard,tile(guard)))
      if(gain<=best)continue
      best=gain
      pick={stage:'earlyPost',x:{...x,target:anchor.id,lord:anchor===lord,shield:armored(M,guard)},
        action:{kind:'move',id:guard.id,...xy(p)}}
    }
  }
  return pick
}

export function fortify(M,f,elapsed){
  const {s,targets,x,lord}=f,pool=s.commands?.[0]
  // Preserve enough points for the expected contact even at minimum
  // regeneration. Ward covers the group at issue time, including a new post.
  if(!elapsed||!pool||pool.used||pool.points<(elapsed===1?3:2))return
  const weights=new Map(targets.map(({u,priority})=>[u.id,priority]))
  let best=0,pick
  for(const {u} of targets){
    const team=M.recipients(s,u.id,'ward').filter(v=>!v.order)
    if(team.length<2)continue
    const gain=team.reduce((n,v)=>n+(weights.get(v.id)??0),0)
    if(gain<=best)continue
    best=gain
    pick={stage:'earlyWard',x:{...x,affected:team.map(v=>v.id),lord:team.some(v=>v.id===lord.id)},
      action:{kind:'order',id:u.id,order:'ward'}}
  }
  return pick
}

export function precontact(M,ctx,begin,start=sector){
  let opening=true,post
  function emit(event){
    ctx.notify?.({...event,opening})
    opening=false
    return event.action
  }
  const standard=start(M,{
    notify:e=>{post=null;emit(e)},
    fallback:v=>post?remain(M,v,post,ctx.fallback):ctx.fallback(v)
  })
  return live=>{
    post=null
    const {round,seat}=live,elapsed=round-begin
    if(elapsed<0||elapsed>2)return standard(live)
    let step=0,driver
    return {next(v=live){
      if(v.phase!=='playing'||v.side||v.round!==round||v.seat!==seat)return null
      while(step<2){
        const f=assembly(M,v)
        if(!f)break
        const e=step++===0?deploy(M,v,f):fortify(M,f,elapsed)
        if(!e)continue
        if(e.stage==='earlyPost'&&e.x.lord)post={seat,round,id:e.action.id}
        return emit({...e,round,elapsed})
      }
      // Build the ordinary sector queue from the latest observation.
      // It can still reassign a guard when an actual threat appears.
      driver??=standard(v)
      return driver.next(v)
    }}
  }
}
