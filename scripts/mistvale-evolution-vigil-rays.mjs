// Same retrospective start clock. Forecast origins from reachable
// hexes, retaining a separate uncertainty prior for unseen approaches.
import {assembly,fortify} from './mistvale-evolution-vigil-precontact.mjs'
import {approaches} from './mistvale-evolution-vigil-directions.mjs'
import {sector} from './mistvale-evolution-vigil-sector.mjs'
import {remain} from './mistvale-evolution-vigil-hold.mjs'
const xy=p=>({x:p.x,y:p.y,z:p.z??0})
const shield=(M,u)=>['line','armor'].includes(M.formation(u))

export function lines(M,f,{u}){
  const {s,own,z,known,d}=f,map=M.mapOf(s)
  const guards=own.filter(t=>d(u,t)===1&&shield(M,t))
  const forecast=approaches(M,{...f,map,chief:u,guards})
  const sides=new Set()
  for(const [j,p] of (map.economy?.plots??[]).entries()){
    if(!known(p))continue
    const site=s.eco?.sites?.[j]
    if(site?.side>0&&site.type==='sanctum'&&site.branch===1&&site.level>=3)sides.add(site.side)
  }
  const near=s.units.filter(v=>v.side&&v.hp>0&&known(v)&&M.stats(v).attacks.some(a=>!a.magic&&a.reach>=2))
    .sort((a,b)=>d(a,u)-d(b,u)).slice(0,4)
  const lines=[]
  for(const source of near){
    const factory=sides.has(source.side),r=M.stats(source)
    if(d(source,u)>r.reach+r.mp*(factory?5:2))continue
    const {options}=forecast({source,factory})
    for(const t of options){
      if(t.shield>=t.loss||d(t.p,u)<2||own.some(v=>!d(t.p,v)))continue
      lines.push({p:t.p,value:t.loss-t.shield,observed:true})
    }
  }
  // No visible source: sample the two-hex ring on unobstructed lines.
  // No claim is made about the presence or class of an unseen attacker.
  if(!f.x.visible&&s.fog){
    const {w,h,tiles}=map.layers[z],c={x:w>>1,y:h>>1,z}
    const mask=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>known({x,y,z})?tiles[y][x]:'.'))
    for(let y=Math.max(0,u.y-3);y<=Math.min(h-1,u.y+3);y++)
      for(let x=Math.max(0,u.x-3);x<=Math.min(w-1,u.x+3);x++){
        const p={x,y,z}
        if(d(p,u)!==2||mask[y][x]==='m'||own.some(v=>!d(p,v))||!M.sight(s,p,u,mask))continue
        lines.push({p,value:Math.max(.5,3+d(c,u)-d(c,p)),observed:false})
      }
  }
  return lines
}

export function station(M,live,f,phase,origins=lines){
  const {s,own,d,z,lord,known,tile}=f
  const slots=tile(lord)==='k'?M.recruitCells(s):[]
  const posts=[]
  for(const u of own){
    if(!shield(M,u)||!u.mp||u.guard||u.acted||u.transport||u.hp<M.stats(u).hp*.55)continue
    const safe=p=>known(p)&&!M.defensePreview?.(s,u,p)&&!M.wildAt?.(s,p)
    for(const p of M.moves(live,u.id,false)){
      if(p.cost>u.mp||!safe(p)||!p.path.every(safe)||'wk'.includes(tile(p))||
        slots.length===1&&!d(slots[0],p))continue
      posts.push({u,p})
    }
  }
  if(!posts.length)return
  const watch=f.targets.filter(t=>!shield(M,t.u)&&posts.some(q=>d(t.u,q.p)===1))
    .sort((a,b)=>b.priority-a.priority).slice(0,5).map(t=>({...t,rays:origins(M,f,t)}))
  let best=.08,pick
  for(const {u,p} of posts){
    const moved={...u,...xy(p)}
    let gain=0,anchor,peak=0,rays
    for(const t of watch){
      if(!t.rays.length)continue
      let value=0,covered=0
      for(const line of t.rays){
        if(own.some(v=>v!==u&&M.canScreen(line.p,t.u,v)))continue
        const before=M.canScreen(line.p,t.u,u),after=M.canScreen(line.p,t.u,moved)
        value+=line.value*(Number(after)-Number(before))
        if(after&&!before)covered++
      }
      value*=t.priority/t.rays.length
      gain+=value
      if(value>peak){anchor=t.u;peak=value;rays=covered}
    }
    if(!anchor||gain<=0)continue
    gain+=.003*M.groundPower(u,tile(p))-.021*p.cost
    if(gain<=best)continue
    best=gain
    pick={stage:'earlyPost',x:{...f.x,target:anchor.id,lord:anchor===lord,shield:true,phase,rays},
      action:{kind:'move',id:u.id,...xy(p)}}
  }
  return pick
}

export function rays(M,ctx,begin,start=sector){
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
    let step=0,driver,end
    return {next(v=live){
      if(v.phase!=='playing'||v.side||v.round!==round||v.seat!==seat)return null
      while(step<2){
        const f=assembly(M,v)
        if(!f)break
        const e=step++===0?station(M,v,f,'initial'):fortify(M,f,elapsed)
        if(!e)continue
        if(e.stage==='earlyPost'&&e.x.lord)post={seat,round,id:e.action.id}
        return emit({...e,round,elapsed})
      }
      // Build the ordinary sector queue from the latest observation.
      // It can still reassign a guard when an actual threat appears.
      driver??=standard(v)
      if(end)return end
      const action=driver.next(v)
      if(action?.kind!=='end')return action
      end=action
      const f=assembly(M,v),e=f&&station(M,v,f,'final')
      return e?emit({...e,round,elapsed}):end
    }}
  }
}
