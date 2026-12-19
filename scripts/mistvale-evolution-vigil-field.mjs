// Forecast only. No enemy inventory, battlefield RNG, task ID or
// unrevealed terrain. Unknown terrain is open for a conservative warning.
const point=p=>({x:p.x,y:p.y,z:p.z??0})
export function field(M,live){
  if(live.phase!=='playing'||live.side!==0)return
  const s=M.v4Visible(live),map=M.mapOf(s),d=M.distance
  const known=p=>!s.fog||M.explored(s,p)
  const chief=s.units.find(u=>!u.side&&u.type==='leader'&&u.hp>0)
  if(!chief||chief.guard||chief.transport||!known(chief))return
  const z=chief.z??0,{w,h,tiles}=map.layers[z]
  const units=s.units.filter(u=>u.hp>0&&(u.z??0)===z&&known(u))
  const friends=units.filter(u=>!u.side),foes=units.filter(u=>u.side>0)
  if(!foes.length)return
  const index=p=>p.x+p.y*w
  const occupied=new Set(friends.map(index))
  const production=new Set()
  // A visible level-three branching sanctuary enables production. We do
  // not infer that its owner can pay or that a particular item is held.
  for(const [i,p] of (map.economy?.plots??[]).entries()){
    if(!known(p))continue
    const site=s.eco?.sites?.[i]
    if(site?.side>0&&site.type==='sanctum'&&site.level>=3&&site.branch===1)production.add(site.side)
  }
  const sources=[]
  for(const u of foes){
    const rank=M.stats(u),mp=u.guard?0:rank.mp
    const spells=M.abilities(u).map(k=>M.skills[k]).filter(k=>k.kind==='attack'&&k.spCost<=M.skillPoints(u))
    const shots=rank.attacks.map(a=>({reach:a.reach,power:a.damage*a.strikes,physical:!a.magic}))
    for(const a of spells)shots.push({reach:a.reach,power:a.power||10,physical:false})
    const reach=Math.max(...shots.map(a=>a.reach))
    const factory=production.has(u.side)
    const legs=mp?(factory?5:2):0
    if(d(u,chief)>reach+legs*mp)continue
    sources.push({u,mp,rank,reach,shots,legs,factory})
  }
  if(!sources.length)return
  const inside=p=>p.x>=0&&p.x<w&&p.y>=0&&p.y<h
  const points=Array.from({length:w*h},(_,i)=>({x:i%w,y:Math.floor(i/w),z}))
  const visible=points.map(known)
  const mask=s.fog?Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>
    visible[y*w+x]?tiles[y][x]:'.')):tiles
  let closed
  function clear(a,b){
    closed??=mask.map((row,y)=>Array.from({length:w},(_,x)=>visible[y*w+x]?row[x]:'m'))
    return M.sight(s,a,b,closed)
  }
  const neighbors=[]
  const around=i=>neighbors[i]??=M.neighbors(points[i].x,points[i].y,z).filter(inside).map(index)
  // True cost on known dry hexes. The engine checks adjacent terrain
  // for water depth, so make a local approximation at a fog boundary.
  // Assume other enemy units may vacate cells before their teammate acts.
  function route({u,mp,rank,reach,legs}){
    const budget=legs*mp,dist=new Int32Array(w*h).fill(budget+1)
    const queue=[[index(u)]],transit=new Set()
    dist[index(u)]=0
    for(let spent=0;spent<=budget;spent++)for(const i of queue[spent]??[]){
      if(spent!==dist[i])continue
      const p=points[i],gap=d(p,chief)
      if(gap<=reach&&!transit.has(i)&&M.sight(s,p,chief,mask))return {from:p,spent,gap}
      if(spent===budget)continue
      for(const j of around(i)){
        if(occupied.has(j)||dist[j]<=spent+1)continue
        const v=points[j]
        if(d(v,chief)>reach+budget-spent-1)continue
        let fee=1
        if(visible[j]){
          if(mask[v.y][v.x]==='w'&&around(j).some(k=>!visible[k])){
            if(!rank.mobility.fly&&rank.mobility.water!=='aquatic')transit.add(j)
          }else{
            const info=M.terrainInfo(s,v.x,v.y,u,z,rank)
            fee=info.cost
            if(fee>mp||!Number.isInteger(fee)||fee<=0)continue
            if(info.transit)transit.add(j)
          }
        }
        // A refill restores the cap. It cannot bank unused MP.
        const rest=mp-spent%mp
        const next=spent+fee+(fee>rest?rest:0)
        if(next>budget||next>=dist[j])continue
        dist[j]=next
        ;(queue[next]??=[]).push(j)
      }
    }
  }
  const dangers=[]
  for(const t of sources){
    const entry=route(t)
    if(!entry)continue
    const legs=entry.spent?Math.ceil(entry.spent/t.mp):0
    const strike=t.shots.filter(a=>a.reach>=entry.gap).sort((a,b)=>b.power-a.power)[0]
    // The first strike cell is a possible direction, never the only one.
    const weight=(t.factory?[1,.9,.65,.45,.3,.2]:[1,.88,.27])[legs]
    const power=strike.power*weight*.72
    dangers.push({...entry,legs,power,source:t.u,physical:strike.physical,factory:t.factory})
  }
  if(!dangers.length)return
  const guards=friends.filter(u=>u!==chief&&d(u,chief)===1&&['line','armor'].includes(M.formation(u)))
  const shielded=t=>t.physical&&guards.some(g=>M.canScreen(t.from,chief,g))
  const pressure=dangers.reduce((v,t)=>v+t.power*(shielded(t)?.75:1),0)
  const x={round:s.round,players:s.gold.length,leaders:+(map.rules.victory==='leaders'),
    pressure:Math.round(100*pressure)/100,hp:chief.hp,guards:guards.length,
    near:dangers.filter(t=>t.legs<=1).length,extended:dangers.filter(t=>t.legs>1).length,
    supply:dangers.filter(t=>t.factory).length,leg:Math.min(...dangers.map(t=>t.legs))}
  return {s,chief,guards,dangers,known,z,map,d,clear,shielded,friends,x,
    tile:p=>tiles[p.y][p.x],move:(u,p)=>({kind:'move',id:u.id,...point(p)})}
}
