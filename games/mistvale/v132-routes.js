// Predict likely approaches from a visible contact. The graph is geometry
// only. Fog, traffic, mobility and ownership are sampled from this decision.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance,stats}=M
  const layouts=new WeakMap()
  const pos=p=>({x:p.x,y:p.y,z:p.z??0})
  function field(s,z){
    const layer=M.atLayer(s,z),{w,h,tiles}=layer
    const id=p=>p.y*w+p.x
    let graph=layouts.get(layer)
    if(!graph){
      graph=Array.from({length:w*h},(_,i)=>{
        const x=i%w,y=Math.floor(i/w)
        const edges=M.neighbors(x,y,z).filter(p=>p.x>=0&&p.x<w&&p.y>=0&&p.y<h).map(id)
        return {x,y,z,edges,key:M.villageKey({x,y,z})}
      })
      layouts.set(layer,graph)
    }
    const mask=s.fog?.[z],blocked=new Uint8Array(graph.length),dens=new Uint8Array(graph.length)
    for(const u of s.units)if((u.z??0)===z&&mask?.[id(u)]!=='1')blocked[id(u)]=1
    for(const u of M.wildUnits?.(s)??[])if((u.z??0)===z&&mask?.[id(u)]!=='1')dens[id(u)]=1
    let rows
    function sight(p,q){
      if(distance(p,q)===1)return true
      rows??=mask?tiles.map((row,y)=>Array.from(row,(_,x)=>mask[y*w+x]==='1'?'m':row[x]).join('')):tiles
      return M.sight(s,p,q,rows)
    }
    return {graph,tiles,id,mask,blocked,dens,sight}
  }

  // The enemy's next activation starts with fresh movement. Keep separate
  // second-turn labels for fords: a unit can wait on the bank but cannot
  // refresh on a crossing. Capturing a village uses up the rest of its turn.
  function predict(s,board,foe,goal,rank,horizon,maxSteps){
    const {graph,tiles,id,mask,blocked,dens,sight}=board
    const start=id(foe),mp=rank.mp,limit=horizon*mp,reach=rank.reach,gap=distance(foe,goal)
    const here=()=>[{...pos(foe),turn:1,weight:1,choke:0,cost:0}]
    if(!mp||gap<=reach&&sight(foe,goal))return here()
    const cells=[]
    function cell(j){
      if(cells[j])return cells[j]
      const p=graph[j]
      // A hidden neighbor can change whether a shore hex is deep. Without
      // a confirmed ford do not infer that a wading unit can cross it.
      const code=tiles[p.y][p.x]
      if(code==='w'&&mask&&rank.mobility.water==='wade'&&!foe.transport&&p.edges.some(k=>mask[k]==='1')){
        const water=p.edges.filter(k=>mask[k]==='1'||tiles[graph[k].y][graph[k].x]==='w')
        if(water.length>=4)return cells[j]={cost:Infinity}
      }
      const info=M.terrainInfo(s,p.x,p.y,foe,p.z,rank)
      const fort=s.eco?.forts&&M.defensePreview(s,foe,p)
      return cells[j]={cost:fort?.failed?Infinity:info.cost,cover:info.defense,
        transit:info.transit||dens[j],stop:fort||code==='v'&&s.villages[p.key]!==foe.side}
    }
    const best=[],queue=[],order=[],ends=[]
    function relax(i,cost,prev,transit){
      const key=transit&&cost>mp?i+graph.length:i
      const seen=best[key]
      if(seen&&seen.cost<=cost){
        if(seen.cost===cost)seen.parents.push(prev)
        return
      }
      const node={i,key,cost,transit,parents:prev?[prev]:[],mass:0}
      best[key]=node
      ;(queue[cost]??=[]).push(node)
    }
    relax(start,0,null,false)
    let until=limit
    for(let t=0;t<=until&&order.length<192;t++)for(const a of queue[t]??[]){
      if(best[a.key]!==a)continue
      order.push(a)
      const p=graph[a.i]
      if(!a.transit&&distance(p,goal)<=reach&&sight(p,goal)){
        ends.push(a)
        until=Math.min(until,t+1)
        continue
      }
      if(t===until)continue
      for(const j of p.edges){
        if(blocked[j]||mask?.[j]==='1'||foe.guard&&distance(foe.guard,graph[j])>3)continue
        // Keep a four-hex detour allowance on long approaches. Otherwise a
        // full circle behind a fast flier can consume the entire node budget.
        if(gap>8&&distance(foe,graph[j])+distance(graph[j],goal)>gap+4)continue
        const v=cell(j)
        if(v.cost>mp)continue
        let cost=t+v.cost
        if(t<mp&&cost>mp){
          if(a.transit)continue
          cost=mp+v.cost
        }
        if(cost>limit)continue
        if(v.stop)cost=cost<=mp?mp:2*mp
        if(cost>until)continue
        if(v.transit){
          if(!a.transit&&t<mp&&cost<=mp&&mp+v.cost<until)relax(j,mp+v.cost,a,true)
          if(cost===mp||cost===2*mp)continue
        }
        relax(j,cost,a,v.transit)
      }
    }
    // Favor firing positions if any can be reached. Otherwise sample the
    // most advanced frontier. Equal-cost paths share the resulting mass.
    const contact=ends.length>0
    if(!contact){
      let near=gap
      for(const a of order)if(!a.transit)near=Math.min(near,distance(graph[a.i],goal))
      for(const a of order)if(a.cost&&!a.transit&&distance(graph[a.i],goal)<=near+1&&
        distance(graph[a.i],goal)<gap)ends.push(a)
    }
    if(!ends.length)return here()
    let total=0
    for(const a of ends){
      const delay=contact?a.cost-ends[0].cost:distance(graph[a.i],goal)+a.cost*.07
      a.end=Math.exp(-delay+cell(a.i).cover*.01)
      total+=a.end
    }
    for(const a of ends)a.mass=a.end/total
    const options=[]
    for(let k=order.length-1;k>0;k--){
      const a=order[k]
      if(!a.mass)continue
      for(const parent of a.parents)parent.mass+=a.mass/a.parents.length
      if(a.transit)continue
      const p=graph[a.i]
      // A narrow bridge that nearly all approaches share is worth more
      // than a similar tile on a broad front. Unexplored exits are unknown.
      let exits=0
      for(const j of p.edges)if(mask?.[j]==='1'||cell(j).cost<=mp)exits++
      const choke=a.mass*Math.min(1,(6-exits)/4)
      const turn=a.cost<=mp?1:2
      const boundary=a.cost===mp||a.cost===limit
      const weight=(.12*a.mass+choke*1.55+(boundary?.9*a.mass:0)+(a.end||0)/total*1.7)*(turn===1?1:.68)
      let before=a
      do{
        before=before.parents.reduce((b,c)=>c.mass>b.mass?c:b)
      }while(before.transit)
      options.push({...pos(p),turn,weight,choke,cost:a.cost,prev:pos(graph[before.i])})
    }
    const top=options.sort((a,b)=>b.weight-a.weight).slice(0,maxSteps)
    total=top.reduce((n,p)=>n+p.weight,0)
    for(const p of top)p.weight/=total
    return top
  }

  M.v132Routes=(s,{foes=s.units,goals=s.units.filter(u=>u.side===0),maxFoes=6,maxSteps=6,horizon=2}={})=>{
    const known=p=>!s.fog||M.explored(s,p)
    const targets=goals.filter(known),tasks=[],boards=[],routes=[]
    for(const foe of foes){
      if(!(foe.side>0&&known(foe)&&foe.hp>0))continue
      const rank=stats(foe)
      let goal,priority=Infinity
      for(const p of targets){
        const gap=distance(foe,p)-rank.reach
        const score=gap-(p.type==='leader'?2:0)-(gap<=0?3:0)
        if(score<priority){priority=score;goal=p}
      }
      if(goal)tasks.push({foe,goal,rank,priority:priority/Math.max(1,rank.mp)})
    }
    if(s.fog&&s.domains){
      const sites=M.mapOf(s).sanctums
      s=Object.create(s,{domains:{value:s.domains.map((d,i)=>d&&known(sites[i])?d:null)}})
    }
    for(const {foe,goal,rank} of tasks.sort((a,b)=>a.priority-b.priority).slice(0,maxFoes)){
      const z=foe.z??0,board=boards[z]??=field(s,z)
      const steps=predict(s,board,foe,goal,rank,horizon===1?1:2,maxSteps)
      routes.push({foe,goal,steps})
    }
    return {routes}
  }
})()
