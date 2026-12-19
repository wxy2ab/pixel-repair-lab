// Browser-safe, one instance per seat and match. Threat *bands* are not
// legal attacks or probabilities. Combine with a separate legal reply scan.
const radius=7,keep=2
const clip=x=>Math.max(0,Math.min(1,x))
const clamp=x=>+x.toFixed(5)
const blank=()=>({visible:0,direct:0,march:0,remembered:0,closing:0,
  fog:0,edge:radius+1,intent:0,screen:0,exposure:0,extra:0,total:0})
const ground=u=>u.hp>0&&!u.guard&&!u.transport&&!u.z
export function createRisk(M){
  const d=(a,b)=>M.distance(a,b)
  let past=new Map(),previous=new Map(),round=-1,seat,chapter
  function read(v){
    const s=M.v4Visible(v),map=M.mapOf(s),{w,h}=map.layers?.[0]??map
    const inside=p=>!p.z&&p.x>=0&&p.x<w&&p.y>=0&&p.y<h
    // Never look up terrain behind fog, not even water depth via adjacent
    // banks. The boundary needs only the current public exploration mask.
    const visibility=s.fog?new Map():null
    function known(p){
      if(!inside(p))return false
      if(!visibility)return true
      const k=p.y*w+p.x
      if(!visibility.has(k))visibility.set(k,!!M.explored(s,p))
      return visibility.get(k)
    }
    const enemies=[],guards=[],seen=new Set()
    for(const u of s.units){
      if(!known(u)||!ground(u))continue
      if(!u.side){
        if(['line','armor'].includes(M.formation(u)))guards.push({id:u.id,x:u.x,y:u.y,z:0})
        continue
      }
      const {mp,reach}=M.stats(u)
      if(!Number.isFinite(mp)||!Number.isFinite(reach))continue
      const key=u.side+'/'+u.id
      const here={key,x:u.x,y:u.y,z:0,mp,reach,round:v.round}
      seen.add(key)
      enemies.push(here)
    }
    return {w,h,known,enemies,guards,seen,fog:!!s.fog}
  }
  function observe(v){
    if(v.side!==0)throw Error('Expected an own-side observation')
    const reset=v.round<round||seat!==v.seat||chapter!==v.chapter
    if(reset){previous.clear();past.clear()}
    if(!reset&&round===v.round)return
    round=v.round;seat=v.seat;chapter=v.chapter
    previous=new Map([...past].filter(([,u])=>round-u.round<=keep))
    const current=read(v)
    past=new Map(previous)
    // Copy only scalar snapshots. A mutable game unit never changes history.
    for(const u of current.enemies)past.set(u.key,u)
  }
  function risk(v,p){
    const out=blank()
    if(v.side!==0||!p||p.z||!Number.isInteger(p.x)||!Number.isInteger(p.y))return out
    // A fresh view after a move can change sight and screens, but must not
    // advance history or compare new observations with a different seat.
    const active=round===v.round&&seat===v.seat&&chapter===v.chapter
    const board=read(v)
    const {w,h,known,enemies,guards,seen}=board
    if(p.x<0||p.y<0||p.x>=w||p.y>=h)return out
    out.visible=enemies.length
    for(const t of guards)if(t.id!==p.id&&d(t,p)>0&&d(t,p)<=2)out.screen++
    let mass=0,advance=0,extension=0
    const fronts=[]
    for(const u of enemies){
      const gap=d(u,p),regular=u.mp+u.reach
      const left=gap-regular
      const old=active?previous.get(u.key):null
      const step=old?(d(old,p)-gap)/Math.max(1,v.round-old.round):0
      // March restores up to three points after a partial move. This is
      // an opportunity band, never a query of the opponent's order pool.
      const bonus=Math.min(3,u.mp)
      if(left<=0)out.direct++
      else if(left<=bonus){
        out.march++
        extension+=(.28+.42*clip(step/3))*(1-.12*(left-1))
      }
      if(step>0&&left<=bonus)out.closing++
      if(left<=bonus+3){
        const weight=1/(1+Math.max(0,left)*.25)
        const push=old?clip(step/3):.2
        mass+=weight;advance+=weight*push
        if(gap>0)fronts.push({u,gap,weight:weight*(.5+push)})
      }
    }
    out.intent=mass?clamp(advance/mass):0
    if(board.fog){
      fronts.sort((a,b)=>b.weight-a.weight)
      let unknown=0,all=0,aligned=0
      for(let y=Math.max(0,p.y-radius);y<=Math.min(h-1,p.y+radius);y++){
        for(let x=Math.max(0,p.x-radius);x<=Math.min(w-1,p.x+radius);x++){
          const q={x,y,z:0},gap=d(q,p)
          if(!gap||gap>radius)continue
          all++
          if(known(q))continue
          unknown++
          out.edge=Math.min(out.edge,gap)
          // A hidden approach directly behind an advancing contact is
          // more concerning than an equally close flank in open view.
          if(gap<=5)for(const t of fronts){
            if(d(q,t.u)<t.gap){aligned+=t.weight/(1+gap);break}
          }
        }
      }
      out.fog=clamp(unknown/Math.max(1,all))
      let shadow=0
      if(unknown&&active)for(const [key,t] of previous){
        if(seen.has(key))continue
        const age=v.round-t.round
        if(age<1||age>keep||d(t,p)>(age+1)*(t.mp+3)+t.reach)continue
        // Loss of contact can also mean death. Count only where a hidden
        // endpoint is plausible, and downweight old observations.
        let possible=false
        for(let y=Math.max(0,p.y-radius);!possible&&y<=Math.min(h-1,p.y+radius);y++){
          for(let x=Math.max(0,p.x-radius);x<=Math.min(w-1,p.x+radius);x++){
            const q={x,y,z:0}
            if(d(q,p)>Math.min(radius,t.mp+3+t.reach)||known(q)||d(t,q)>age*(t.mp+3))continue
            possible=true;break
          }
        }
        if(possible){out.remembered++;shadow+=.42/age}
      }
      const edge=clip((8-out.edge)/6),corridor=clip(aligned/5)
      const blind=edge*Math.sqrt(out.fog)*(1+.5*out.intent+.5*corridor)
      // Do not count a suspected hidden formation twice.
      out.exposure=clamp(Math.max(blind,shadow)+.25*Math.min(blind,shadow))
    }
    out.extra=clamp(extension+out.exposure)
    out.total=clamp(out.direct+out.extra)
    return out
  }
  return {observe,risk}
}
