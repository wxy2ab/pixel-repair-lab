// Bounded adverse scenarios through the next own turn. No opponent
// inventory, RNG, match identifiers or observations from later commands.
// The shared consumable limits below are priors, not inferred purchases.
const spot=p=>({x:p.x,y:p.y,z:p.z??0})
const round=n=>Math.round(n*100)/100
const empty=()=>({total:0,magic:0,hits:0,extra:0,refills:0})
function add(a,b){
  return {total:a.total+b.total,magic:a.magic+b.magic,hits:a.hits+b.hits,
    extra:a.extra+b.extra,refills:a.refills+b.refills}
}

// Each source can choose one attack hex. Movement refills allow travel
// before a strike. A horn instead buys another strike from the same hex.
// Extra spells also consume SP. Do not give every source its own stock.
export function allocate(attackers,budget,horns,team=0){
  let frontier=Array.from({length:budget+1},empty)
  for(const {lines} of attackers){
    const menu=Array.from({length:budget+1},empty)
    for(const {legs,power,magic=0,repeat=0,repeatMagic=0,limit=3} of lines){
      const refills=Math.max(0,legs-1),travel=Math.max(0,refills-team)
      for(let n=0;n<=Math.min(horns,limit)&&n+travel<=budget;n++){
        const k=n+travel
        const total=power+n*repeat
        if(total>menu[k].total)menu[k]={total,magic:magic+n*repeatMagic,hits:1+n,extra:n,refills}
      }
    }
    frontier=frontier.map((v,k)=>{
      let best=v
      for(let used=0;used<=k;used++){
        const prior=frontier[k-used],pick=menu[used]
        if(pick.total+prior.total>best.total)best=add(prior,pick)
      }
      return best
    })
  }
  return frontier[budget]
}

export function combine(attackers){
  let normal=empty(),boost=empty(),danger=empty(),sides=0
  for(const group of Object.values(Object.groupBy(attackers,t=>t.side))){
    const level=group[0].level
    const low=allocate(group,0,0)
    const medium=allocate(group,level>=3?1:0,0,level>=3?1:0)
    const high=allocate(group,level>=4?5:level>=3?3:1,level>=4?3:1,level>=3?1:0)
    if(high.total)sides++
    normal=add(normal,low)
    boost=add(boost,medium)
    danger=add(danger,high)
  }
  const risk=normal.total*.20+boost.total*.25+danger.total*.55
  return {normal:round(normal.total),boost:round(boost.total),risk:round(risk),peak:round(danger.total),
    magic:round(danger.magic),hits:danger.hits,extra:danger.extra,refills:danger.refills,sides}
}

export function board(M,live){
  if(live.phase!=='playing'||live.side)return
  const s=M.v4Visible(live),map=M.mapOf(s),d=M.distance
  const lord=s.units.find(u=>!u.side&&u.hp>0&&u.type==='leader')
  if(!lord||lord.guard||lord.transport)return
  const z=lord.z??0,{w,h,tiles}=map.layers[z]
  const known=p=>(p.z??0)===z&&(!s.fog||M.explored(s,p))
  const tile=p=>tiles[p.y][p.x],index=p=>p.x+p.y*w
  const units=s.units.filter(u=>u.hp>0&&known(u))
  const allies=units.filter(v=>!v.side&&v!==lord)
  const occupied=new Set(allies.map(index))
  const sides=new Map()
  for(const [i,p] of (map.economy?.plots??[]).entries()){
    if(!known(p))continue
    const b=s.eco?.sites?.[i]
    if(b?.side&&b.type==='sanctum'&&b.branch===1)sides.set(b.side,Math.max(sides.get(b.side)??0,b.level))
  }
  const foes=units.filter(v=>v.side>0)
  const sources=foes.map(u=>{
    const rank=M.stats(u),mp=u.guard?0:rank.mp,sp=M.skillPoints(u),level=sides.get(u.side)??0
    const spells=M.abilities(u).map(k=>M.skills[k]).filter(a=>a.kind==='attack'&&a.spCost<=sp)
    const reach=Math.max(rank.reach,...spells.map(t=>t.reach))
    const budget=mp*(level>=3?5:2)
    return {u,rank,mp,spells,sp,reach,budget,level,side:u.side}
  })
  const points=Array.from({length:w*h},(_,i)=>({x:i%w,y:Math.floor(i/w),z}))
  const visible=points.map(known)
  const rows=s.fog?Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>
    visible[y*w+x]?tiles[y][x]:'.')):tiles
  const edges=[]
  const around=i=>edges[i]??=M.neighbors(points[i].x,points[i].y,z)
    .filter(p=>p.x>=0&&p.y>=0&&p.x<w&&p.y<h).map(index)

  // One travel field per visible unit, reused for all lord destinations.
  // Allied defenders block travel. Rival units may vacate a space. Fog
  // is treated as open, and a water frontier never reads unseen shores.
  function travel(t){
    const {u,rank,mp,budget}=t
    const dist=new Int32Array(w*h).fill(budget+1),transit=new Set(),start=index(u)
    const buckets=[[start]]
    dist[start]=0
    for(let cost=0;cost<budget;cost++)for(const i of buckets[cost]??[]){
      if(dist[i]!==cost)continue
      for(const j of around(i)){
        if(occupied.has(j)||dist[j]<=cost+1)continue
        const p=points[j]
        let fee=1
        if(visible[j]){
          if(tile(p)==='w'&&around(j).some(k=>!visible[k])){
            if(!rank.mobility.fly&&rank.mobility.water!=='aquatic')transit.add(j)
          }else{
            const info=M.terrainInfo(s,p.x,p.y,u,z,rank)
            fee=info.cost
            if(!Number.isInteger(fee)||fee<=0||fee>mp)continue
            if(info.transit)transit.add(j)
          }
        }
        const left=mp-cost%mp,next=cost+fee+(fee>left?left:0)
        if(next>budget||next>=dist[j])continue
        dist[j]=next
        ;(buckets[next]??=[]).push(j)
      }
    }
    return {dist,transit}
  }
  function line(t,p,target,gap,legs){
    const foe={...t.u,...spot(p)}
    const forecast=known(p)&&tile(p)!=='w'&&tile(target)!=='w'
    let best
    for(const a of t.rank.attacks){
      if(a.reach<gap)continue
      let power,repeat
      if(forecast){
        const duel=M.forecast(s,foe,target,a)
        power=M.expected(duel.attacker)
        repeat=power*(1-Math.min(.9,M.expected(duel.defender)/Math.max(1,foe.hp)))
      }else{
        const blocked=!a.magic&&gap>=2&&allies.some(g=>M.canScreen(p,target,g))
        repeat=power=a.damage*a.strikes*.7*(blocked?.75:1)
      }
      if(power>(best?.power??0))best={legs,power,repeat,magic:a.magic?power:0,repeatMagic:a.magic?repeat:0}
    }
    const result=best?[best]:[]
    for(const a of t.spells){
      if(a.reach<gap)continue
      const base=a.power||10
      const effect=forecast?M.skillImpact(s,foe,target,base,a):null
      const power=effect?effect.damage*effect.chance/100:base*.7
      const magic=(a.damageType??(a.school==='skill'?'physical':'magic'))==='magic'?power:0
      result.push({legs,power,magic,repeat:power,repeatMagic:magic,
        limit:a.spCost?Math.max(0,Math.floor(t.sp/a.spCost)-1):3})
    }
    return result
  }

  function estimate(pos){
    const target={...lord,...spot(pos)},options=[]
    for(const t of sources){
      if(d(pos,t.u)>t.budget+t.reach)continue
      const {dist,transit}=t.field??=travel(t),lines=[]
      for(let y=Math.max(0,pos.y-t.reach);y<=Math.min(h-1,pos.y+t.reach);y++)
        for(let x=Math.max(0,pos.x-t.reach);x<=Math.min(w-1,pos.x+t.reach);x++){
          const i=x+y*w,cost=dist[i],p=points[i]
          if(cost>t.budget||transit.has(i))continue
          const gap=d(p,target)
          if(!gap||gap>t.reach||!M.sight(s,p,target,rows))continue
          lines.push(...line(t,p,target,gap,cost?Math.ceil(cost/t.mp):0))
        }
      if(lines.length)options.push({side:t.side,level:t.level,lines})
    }
    return combine(options)
  }
  function conceal(pos){
    // An explicit fog prior, independent of the unknown enemy classes.
    // Favor hard cover with few unblocked two-hex approaches, including
    // attacks that ignore the physical front-line screen.
    const target={...lord,...spot(pos)}
    let unguarded=0,open=0
    for(const p of points){
      if(d(pos,p)!==2||occupied.has(index(p))||rows[p.y][p.x]==='m'||!M.sight(s,p,pos,rows))continue
      open++
      if(!allies.some(g=>M.canScreen(p,target,g)))unguarded++
    }
    return .8*open+unguarded-.22*M.evasion(s,target)
  }
  return {s,lord,known,allies,d,tile,z,foes,sources,estimate,conceal,leaders:map.rules.victory==='leaders'}
}
