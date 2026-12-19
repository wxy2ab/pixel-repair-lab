// Tactical observations are made only from an already filtered player
// view. Retain a recent contact lane, not a claim that its scout survived.
export function observeLane(M,c,memory){
  const now=c.s.round
  for(const [id,p] of memory)if(now-p.round>2)memory.delete(id)
  for(const u of c.foes){
    const r=c.range.get(u)
    memory.set(u.id,{x:u.x,y:u.y,z:u.z??0,round:now,mp:r.mp,reach:r.reach})
  }
}
export function exposure(M,c,target,memory){
  const {range,s,chief,line}=c,d=M.distance
  const shooters=line.filter(u=>u.hp>=range.get(u).hp/2&&!u.guard&&!u.acted&&
    (u.z??0)===(chief.z??0)&&range.get(u).reach>=2)
  const screens=line.filter(u=>u.hp>=range.get(u).hp/2&&range.get(u).reach<2)
  let risk=0
  const threatened=[]
  for(const u of shooters){
    const gap=d(u,target.goal)-range.get(u).reach
    if(gap<=u.mp&&target.lord)continue
    let danger=0
    for(const p of memory.values()){
      const age=s.round-p.round
      if(p.z!==(u.z??0)||d(p,target.goal)>gap+range.get(u).reach+p.reach)continue
      // A fast unit recently seen crossing this axis is evidence of traffic
      // even after vanishing into fog. The evidence decays each turn.
      const distance=d(u,p),radius=p.mp+p.reach+Math.min(gap,u.mp)
      if(distance>radius)continue
      danger+=Math.max(0,1-distance/(radius+1))*(1-age*.25)
    }
    const cover=screens.filter(t=>d(t,u)<=2&&d(t,target.goal)<=d(u,target.goal)).length
    const value=Math.min(1,danger)/(1+cover)
    if(value>.15)threatened.push(u.id)
    risk+=value
  }
  return {count:shooters.length,threatened,risk,hold:risk>=Math.max(.5,shooters.length*.22)}
}

// A high-cost tile may leave unused points before the next refill. They
// cannot be carried into the next segment. No stopping in transit water.
export function stepCost(spent,fee,first,full,transit){
  if(fee>full)return Infinity
  const prior=Math.max(0,Math.ceil((spent-first)/full))
  const left=first+prior*full-spent
  if(fee<=left)return spent+fee
  return transit?Infinity:spent+left+fee
}

// Project a handful of candidate firing positions per unit. The assignment
// below only reserves distinct destinations, not every intermediate hex.
export function firingOptions(M,c,target){
  const {s,range,chief,line,map}=c,z=chief.z??0,goal=target.goal
  if((goal.z??0)!==z)return []
  const {w,h,tiles}=map.layers[z]
  const key=p=>p.y*w+p.x
  const points=Array.from({length:w*h},(_,i)=>({x:i%w,y:Math.floor(i/w),z}))
  const edges=points.map(p=>M.neighbors(p.x,p.y,z).filter(
    q=>q.x>=0&&q.y>=0&&q.x<w&&q.y<h).map(key))
  const known=points.map(p=>!s.fog||M.explored(s,p))
  const publicTiles=Array.from({length:h},(_,y)=>Array.from({length:w},
    (_,x)=>known[w*y+x]?tiles[y][x]:'.'))
  const blocked=new Set(c.foes.filter(u=>(u.z??0)===z).map(key))
  blocked.add(key(goal))
  const team=line.filter(u=>!u.acted&&!u.transport&&!u.guard&&(u.z??0)===z&&
    range.get(u).reach>=2&&range.get(u).mp>0&&u.hp>=range.get(u).hp*.5)
  const rank=u=>{
    const r=range.get(u)
    return (M.distance(u,goal)-r.reach)/r.mp-
      Math.max(...r.attacks.map(w=>w.damage*w.strikes))*.04
  }
  const cells=new Map()
  function routes(u){
    const r=range.get(u),start=key(u)
    const mobility=JSON.stringify([u.type,u.hero?.id,r.mobility])
    if(!cells.has(mobility))cells.set(mobility,points.map((p,i)=>{
      if(blocked.has(i))return {cost:Infinity}
      if(!known[i])return {cost:1}
      const tile=publicTiles[p.y][p.x]
      if(tile==='m'||M.wildAt?.(s,p)||M.defensePreview?.(s,u,p))return {cost:Infinity}
      if(tile==='w'&&edges[i].some(j=>!known[j]))
        return {cost:r.mobility.fly||r.mobility.water==='aquatic'?1:Infinity,transit:true}
      return M.terrainInfo(s,p.x,p.y,u,z,r)
    }))
    const fees=cells.get(mobility)
    const queue=[[start]],cost=new Float64Array(w*h).fill(Infinity)
    const parent=new Int32Array(w*h).fill(-1),blind=new Int32Array(w*h)
    cost[start]=0
    const options=[]
    for(let n=0;n<queue.length&&options.length<12;n++)for(const i of queue[n]??[]){
      if(cost[i]!==n)continue
      const p=points[i],gap=M.distance(p,goal)
      if(!fees[i].transit&&gap<=r.reach&&M.sight(s,p,goal,publicTiles)){
        let damage=0,counter=0
        for(const attack of r.attacks){
          if(attack.reach<gap)continue
          const f=target.lord&&known[i]&&M.forecast(s,{...u,...p},target.lord,attack)
          const out=f?M.expected(f.attacker):attack.damage*attack.strikes*.65
          const back=f?M.expected(f.defender):0
          if(out-.25*back>damage-.25*counter){damage=out;counter=back}
        }
        if(damage>0){
          const path=[]
          for(let j=i;j!==start;j=parent[j])path.push(j)
          const estimate=n+Math.floor(blind[i]/r.mp)
          const need=Math.max(0,Math.ceil((estimate-u.mp)/r.mp))
          options.push({id:u.id,point:i,need,damage,counter,spent:n,blind:blind[i],path:path.reverse()})
        }
      }
      for(const j of edges[i]){
        const next=stepCost(n,fees[j].cost,u.mp,r.mp,fees[i].transit)
        if(next>=cost[j])continue
        cost[j]=next
        parent[j]=i
        blind[j]=blind[i]+Number(!known[j])
        ;(queue[next]??=[]).push(j)
      }
    }
    return options.sort((a,b)=>a.need-b.need||b.damage-a.damage||a.spent-b.spent)
  }
  return team.sort((a,b)=>rank(a)-rank(b)).slice(0,8).map(routes).filter(o=>o.length)
}

// Augment an existing matching when a later unit has only one firing cell.
// Try to keep each reassignment inside the same movement budget.
export function reserveLanes(options){
  const occupied=new Map(),picked=new Map()
  function place(list,seen,limit){
    for(const o of list){
      if(o.need>limit||seen.has(o.point))continue
      seen.add(o.point)
      const other=occupied.get(o.point)
      if(!other||place(other,seen,limit)){
        occupied.set(o.point,list)
        picked.set(o.id,o)
        return true
      }
    }
    return false
  }
  const ordered=options.filter(t=>t.length).sort((a,b)=>a[0].need-b[0].need||b[0].damage-a[0].damage)
  for(const cap of [...new Set(ordered.flat().map(t=>t.need))].sort((a,b)=>a-b)){
    for(const list of ordered)if(!picked.has(list[0].id))place(list,new Set(),cap)
  }
  return [...picked.values()]
}
