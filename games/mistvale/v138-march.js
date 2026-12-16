// Cross a wide, quiet front in formation. Only geometry is shared across
// turns. Path costs and destinations belong to this player's observations.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d}=M
  const {move,item,near,sum}=M.v11Orders
  const layouts=new WeakMap()
  const known=(s,p)=>!s.fog||M.explored(s,p)
  const free=u=>!u.guard&&!u.acted
  function destination(c,side){
    let best=-Infinity,pick
    for(const t of c.ranked){
      if(side&&t.side!==side)continue
      const goal=t.goal??t.units.slice().sort((a,b)=>near(a,c.line)-near(b,c.line))[0]
      if(!goal)continue
      // A sighted commander supersedes an unverified, closer starting
      // keep. Visible enemy troops provide evidence for a hidden keep.
      const score=(t.lord?90:t.units.length?45:0)-near(goal,c.line)+Math.min(6,t.region)*2
      if(score>best){best=score;pick={goal,side:t.side}}
    }
    return pick
  }
  function geometry(layer){
    let graph=layouts.get(layer)
    if(graph)return graph
    const {w,h}=layer
    graph=Array.from({length:w*h},(_,i)=>{
      const x=i%w,y=Math.floor(i/w)
      const edges=M.neighbors(x,y,0).filter(p=>p.x>=0&&p.y>=0&&p.x<w&&p.y<h).map(p=>p.x+p.y*w)
      return {x,y,z:0,edges}
    })
    layouts.set(layer,graph)
    return graph
  }
  // Reverse Dijkstra. The objective is decreasing *travel cost*, so a
  // detour around a cliff may increase the straight-line hex distance.
  // No terrain lookup on unexplored cells, no inference of a ford from
  // an unobserved bank. The engine still validates each entire crossing.
  function field(c,u,goal){
    const {s,map,range}=c,r=range.get(u),layer=map.layers[0],graph=geometry(layer)
    const w=layer.w,id=p=>p.x+p.y*w,mask=s.fog?.[0],root=id(goal)
    const cost=new Uint16Array(graph.length).fill(65535)
    const queue=[[root]],blocked=new Set(c.foes.map(id))
    cost[root]=0
    for(let k=0;k<queue.length;k++){
      if(!queue[k])continue
      for(const i of queue[k]){
        if(cost[i]!==k)continue
        const p=graph[i]
        let fee=1
        if(i!==root&&mask?.[i]!=='1'){
          const tile=layer.tiles[p.y][p.x]
          if(tile==='m')continue
          if(tile==='w'&&mask&&p.edges.some(j=>mask[j]==='1')){
            if(!r.mobility.fly&&r.mobility.water!=='aquatic')fee=4
          }else if(tile==='w'||tile==='f'||tile==='h'){
            fee=M.terrainInfo(s,p.x,p.y,u,0,r).cost
            if(!Number.isFinite(fee))continue
          }
          if(blocked.has(i))fee+=5
        }
        const next=k+fee
        for(const j of p.edges)if(next<cost[j]){
          cost[j]=next
          ;(queue[next]??=[]).push(j)
        }
      }
    }
    return p=>cost[id(p)]
  }
  function step(c,live,u,goal,fields){
    const {s,range,foes,line}=c,r=range.get(u),m=r.mobility
    const key=[goal.x,goal.y,m.fly,m.water,m.ford,m.hills,m.woods,M.travelRoute?.(u)].join('/')
    if(!fields.has(key))fields.set(key,field(c,u,goal))
    const cost=fields.get(key),start=cost(u)
    let best=-Infinity,pick
    for(const p of M.moves(live,u.id,false,true)){
      const gain=start-cost(p)
      if(gain<=0)continue
      const knownCell=known(s,p)
      if(knownCell&&M.wildAt?.(s,p))continue
      const fort=knownCell&&M.defensePreview?.(s,u,p)
      if(fort?.failed||fort?.damage>=u.hp*.35)continue
      const threats=sum(foes,v=>d(p,v)<=range.get(v).reach+range.get(v).mp)
      const cover=sum(line,v=>v!==u&&d(p,v)<=3)
      const inRange=foes.some(v=>d(p,v)<=r.reach&&M.inReach(s,p,v,r.reach))
      // Stop short of an unsupported charge into a defended keep. A
      // following wave or an available shot can change that decision.
      if(threats>cover+1&&!inRange||threats>cover+3)continue
      const score=gain*6+Math.min(3,cover)*1.7-threats*2.5+(inRange?7:0)-
        (fort?.damage??0)+p.cost*.15-d(p,goal)*.04
      if(score>best){best=score;pick=p}
    }
    if(pick)return move(u,pick)
  }
  function extend(c,goal,moved){
    const {s,line,range,chief}=c
    const tired=line.filter(u=>moved.has(u.id)&&free(u)&&range.get(u).mp-u.mp>=3&&
      d(u,goal)>range.get(u).reach+u.mp&&near(u,c.foes)>range.get(u).reach)
    if(tired.length<2)return
    if(tired.length>=3&&M.usable(s,chief,'tailwind'))return item(chief,'tailwind')
    const pool=s.commands?.[0]
    if(!pool||pool.used||pool.points<2)return
    let center,high=1
    for(const u of tired){
      const n=sum(tired,v=>d(u,v)<=1)
      if(n>high){high=n;center=u}
    }
    if(center)return {kind:'order',id:center.id,order:'march'}
  }
  M.v138March=(s,base,track)=>{
    if(!base)return base
    const {seat,round}=s,fields=new Map(),moved=new Set(),tried=new Set()
    let side=0,extended=false,done=false,steps=0
    function plan(live){
      const view=M.v4Visible(live)
      if(!view.units.some(u=>!u.side&&u.type==='leader'))return
      const c=M.v7Context(view),{range,chief,threats,line,foes}=c
      if(threats.length>1||threats.length&&chief.hp<range.get(chief).hp*.75)return
      const target=destination(c,side)
      if(!target)return
      side=target.side
      const {goal}=target
      const troops=line.filter(u=>free(u)&&u.hp>=range.get(u).hp*.5&&(!threats.length||d(u,chief)>8))
      if(troops.length<2)return
      // Keep units with a local shot available to the underlying player.
      // A leading unit vacates its tile before the rear rank advances.
      const hidden=!known(view,goal)
      const candidates=troops.filter(u=>u.mp&&!tried.has(u.id)&&
        (hidden||d(u,goal)>u.mp+range.get(u).reach)&&near(u,foes)>range.get(u).reach)
      candidates.sort((a,b)=>d(a,goal)-d(b,goal)||a.mp-b.mp)
      for(const u of candidates){
        const a=step(c,live,u,goal,fields)
        tried.add(u.id)
        if(a){moved.add(u.id);return a}
      }
      if(!extended&&!threats.length){
        extended=true
        const a=extend(c,goal,moved)
        if(a){tried.clear();fields.clear();return a}
      }
    }
    return {...base,next(live=s){
      if(live.phase!=='playing'||live.side||live.round!==round||live.seat!==seat)return null
      if(!done&&++steps<=30){
        const a=plan(live)
        if(a){track?.(a.item||a.order||'advance');return a}
        done=true
      }
      return base.next(live)
    }}
  }
})()
