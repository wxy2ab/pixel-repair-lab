// Public prediction only. Find the set of attack origins within the
// warning's movement budget. Allow vacating units during transit. Never
// assume a possible consumable is held or that a projected shot will hit.
const xy=p=>({x:p.x,y:p.y,z:p.z??0})
const round=n=>Math.round(n*1000)/1000
export function approaches(M,f){
  const {s,d,chief,known,z}=f,{w,h,tiles}=f.map.layers[z]
  const points=Array.from({length:w*h},(_,i)=>({x:i%w,y:Math.floor(i/w),z}))
  const index=p=>p.y*w+p.x,inside=p=>p.x>=0&&p.x<w&&p.y>=0&&p.y<h
  const visible=points.map(known)
  const rows=s.fog?Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>
    visible[y*w+x]?tiles[y][x]:'.')):tiles
  const distance=points.map(p=>d(p,chief))
  const edges=[],rays=[]
  const neighbors=i=>edges[i]??=M.neighbors(points[i].x,points[i].y,z).filter(inside).map(index)
  const ray=i=>rays[i]??=M.sight(s,points[i],chief,rows)
  return function origins(t){
    const u=t.source,rank=M.stats(u),mp=u.guard?0:rank.mp
    const spells=M.abilities(u).map(k=>M.skills[k]).filter(a=>a.kind==='attack'&&a.spCost<=M.skillPoints(u))
    const reach=Math.max(rank.reach,...spells.map(a=>a.reach))
    const budget=mp*(t.factory?5:2),cost=new Int32Array(points.length).fill(budget+1)
    const start=index(u),queue=[[start]],transit=new Set(),options=[]
    cost[start]=0
    for(let used=0;used<=budget;used++)for(const i of queue[used]??[]){
      if(cost[i]!==used)continue
      const p=points[i],gap=distance[i],legs=used?Math.ceil(used/mp):0
      if(gap<=reach&&!transit.has(i)&&ray(i)){
        // No terrain inference across fog. Water depth also depends on
        // neighboring tiles, so use the simpler damage proxy on water.
        const forecast=visible[i]&&rows[p.y][p.x]!=='w'&&rows[chief.y][chief.x]!=='w'
        const foe={...u,...p},weapons=[]
        for(const a of rank.attacks){
          if(a.reach<gap)continue
          const physical=!a.magic&&gap>=2
          let loss=a.damage*a.strikes*.7,blocked=loss*.75
          if(forecast){
            const duel=M.forecast(s,foe,chief,a),hit=duel.attacker
            const odds=M.exchangeOdds(foe,chief,duel)
            const screened=physical&&f.guards.some(v=>M.canScreen(p,chief,v))
            const raw=hit.multiplier+(screened?25:0)
            const ratio=Math.max(35,raw-25)/raw
            // Include retaliation risk. Do not count a screen twice
            // when a guard currently stands on the candidate ray.
            loss=(odds.dealt+chief.hp*.45*odds.kill)*(.7+.3*(1-odds.loss))
            if(screened)loss/=ratio
            blocked=loss*ratio
          }
          weapons.push({loss,shield:physical?blocked:loss})
        }
        for(const a of spells)if(a.reach>=gap){
          const loss=(a.power||10)*.78
          weapons.push({loss,shield:loss})
        }
        if(weapons.length){
          const weight=(t.factory?[1,.95,.82,.60,.45,.30]:[1,.9,.34])[legs]
          options.push({p,legs,used,loss:weight*Math.max(...weapons.map(t=>t.loss)),
            shield:weight*Math.max(...weapons.map(t=>t.shield))})
        }
      }
      if(used===budget)continue
      for(const j of neighbors(i)){
        if(!distance[j]||distance[j]>budget-used-1+reach||cost[j]<=used+1)continue
        const dest=points[j]
        let fee=1
        if(visible[j]){
          const tile=rows[dest.y][dest.x]
          if(tile==='m')continue
          if(tile==='w'&&neighbors(j).some(k=>!visible[k])){
            if(!rank.mobility.fly&&rank.mobility.water!=='aquatic')transit.add(j)
          }else{
            const info=M.terrainInfo(s,dest.x,dest.y,u,z,rank)
            fee=info.cost
            if(!Number.isInteger(fee)||fee<1||fee>mp)continue
            if(info.transit)transit.add(j)
          }
        }
        const left=mp-used%mp,next=used+fee+(left<fee?left:0)
        if(next<cost[j]){
          cost[j]=next
          ;(queue[next]??=[]).push(j)
        }
      }
    }
    return {source:u.id,options}
  }
}

// A screen helps only on rays matching the game's directional test.
// Occupied landing hexes are denied, even to magical attacks. Mix the
// strongest and next strongest replies to prefer robust directional cover.
export function exposure(M,f,fronts,move){
  const allies=f.friends.map(t=>move?.id===t.id?{...t,...xy(move)}:t)
  const guards=allies.filter(t=>f.d(t,f.chief)===1&&['line','armor'].includes(M.formation(t)))
  const risks=fronts.map(({source,options})=>{
    let a=0,b=0,best=null,screened=0,count=0
    for(const t of options){
      if(allies.some(u=>!f.d(u,t.p)))continue
      const guard=t.shield<t.loss&&guards.find(g=>M.canScreen(t.p,f.chief,g))
      const loss=guard?t.shield:t.loss
      count++
      if(guard)screened++
      if(loss>a){
        b=a
        a=loss
        best={from:xy(t.p),legs:t.legs,guard:guard?.id??null}
      }else if(loss>b)b=loss
    }
    return {source,count,screened,best,risk:round(.78*a+.22*b)}
  })
  return {total:round(risks.reduce((n,t)=>n+t.risk,0)),risks}
}

export function cover(M,live,f,phase){
  const {s,chief,d,z,known,tile,friends}=f
  const keep=tile(chief)==='k',slots=keep?M.recruitCells(s):[]
  const safe=(p,u)=>(p.z??0)===z&&known(p)&&!M.wildAt?.(s,p)&&!M.defensePreview?.(s,u,p)
  const posts=[]
  for(const u of friends){
    if(u===chief||u.acted||!u.mp||u.transport||u.guard||d(u,chief)>u.mp+1||
        u.hp<M.stats(u).hp*.48||!['line','armor'].includes(M.formation(u)))continue
    for(const p of M.moves(live,u.id,false)){
      if(d(p,chief)!==1||p.cost>u.mp||!p.path.every(q=>safe(q,u))||
        !safe(p,u)||'kw'.includes(tile(p))||slots.length===1&&!d(p,slots[0]))continue
      posts.push({u,p,cost:p.cost,ground:M.groundPower(u,tile(p))})
    }
  }
  if(!posts.length)return
  const origins=approaches(M,f)
  const fronts=f.dangers.slice().sort((a,b)=>b.power-a.power).slice(0,5).map(origins)
  const before=exposure(M,f,fronts)
  let score=phase==='final'?.6:1.1,best
  for(const {u,p,cost,ground} of posts){
    const action=f.move(u,p),after=exposure(M,f,fronts,action)
    const saved=before.total-after.total
    if(saved<.5)continue
    const net=saved+.025*ground-.13*cost+.25*u.hp/M.stats(u).hp
    if(net<=score)continue
    score=net
    best={action,protection:{phase,before,after,saved:round(saved)}}
  }
  return best
}
