// A live predictor consumes a short window of successive PUBLIC frames.
// Coordinates are odd-column offset hexes. A predicted region may be in
// fog; we never infer a tile value or a hidden unit from the underlying map.
export function gap(a,b){
  const q=a.x-b.x,r=a.y-(a.x>>1)-b.y+(b.x>>1)
  return Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))
}
export function zones(history){
  const s=history.at(-1),previous=history.at(-2)
  if(!s)return null
  const d=gap,pos=({x,y})=>({x,y}),plans=[],bySide=[]
  const kinds=['home','away','hold','push','balance','flank','siege','track']
  const past=new Map((previous?.units??[]).map(t=>[t.id,t]))
  const moving=t=>past.has(t.id)?d(t,past.get(t.id)):0
  const mean=arr=>arr.length?arr.reduce((a,b)=>a+b,0)/arr.length:0
  const point=(a,b,t)=>{
    const q=a.x+(b.x-a.x)*t
    const r=a.y-(a.x>>1)+(b.y-(b.x>>1)-a.y+(a.x>>1))*t
    let best,cost=Infinity
    for(let x=Math.max(0,Math.floor(q)-1);x<=Math.min(s.w-1,Math.ceil(q)+1);x++){
      const y0=Math.round(r+(x>>1))
      for(let y=Math.max(0,y0-1);y<=Math.min(s.h-1,y0+1);y++){
        const v=y-(x>>1)-r,u=x-q,tile=s.tiles[y][x]
        const value=u*u+v*v+(u+v)**2+Number(tile==='m')*8
        if(value<cost){cost=value;best={x,y}}
      }
    }
    return best??pos(a)
  }
  for(let side=0;side<s.players;side++){
    const units=s.units.filter(u=>u.side===side)
    const last=history.slice(0,-1).reverse().find(f=>f.units.some(u=>u.side===side&&u.type==='leader'))
    const spawn=s.homes.find(t=>t.side===side)
    if(!spawn)return null
    const chief=units.find(t=>t.type==='leader')
    const center=chief??last?.units.find(u=>u.side===side&&u.type==='leader')??spawn
    const active=units.length?units:[{...center,reach:2,mp:5,hp:40}]
    const motion=units.map(moving)
    const profile=[units.length,+!!chief,chief?.hp??0,d(center,spawn),
      mean(motion),Math.max(0,...motion),units.filter(u=>u.reach>=2).length,
      Math.max(...active.map(t=>t.mp)),Math.max(...active.map(t=>t.reach)),
      Math.max(...active.map(u=>d(center,u))),units.filter(u=>d(u,center)<=3).length,
      units.filter(u=>!past.has(u.id)).length,last?s.round-last.round:10]
    bySide.push({side,center,spawn,active,units,profile})
  }
  const ours=bySide[0],ch=ours.center
  let closest=Infinity,soon=Infinity,baseline
  const global=[s.round,s.players,s.city,s.fog,s.leaders,s.limited,s.gold,s.wind,s.dew,s.w,s.h,...ours.profile]
  for(const them of bySide.slice(1)){
    const {center:lord,side}=them
    let lead,other,best=Infinity,min=Infinity,speed=Infinity
    for(const a of ours.active)for(const b of them.active){
      const dist=d(a,b),threat=Math.max(a.reach,b.reach)
      const eta=Math.max(0,(dist-threat)/(a.mp+b.mp))
      const score=dist-.6*threat-.15*(a.mp+b.mp)
      if(score<best){lead=a;other=b;best=score}
      speed=Math.min(speed,eta)
      min=Math.min(min,dist)
    }
    const flank=them.active.reduce((u,v)=>d(v,ch)-v.reach<d(u,ch)-u.reach?v:u)
    const siege=ours.active.reduce((u,v)=>d(v,lord)-v.reach<d(u,lord)-u.reach?v:u)
    const closing=(a,b)=>past.has(a.id)?d(past.get(a.id),b)-d(a,b):0
    const a=lead,b=other,n=d(a,b)
    const v1=a.mp+.8*closing(a,b),v2=b.mp+.8*closing(b,a)
    const front=[...them.profile,min,n,speed,d(ch,lord),d(ch,flank),d(lord,siege),d(ch,a),d(lord,b),
      a.mp,b.mp,a.reach,b.reach,a.hp,b.hp,moving(a),moving(b),closing(a,b),closing(b,a),
      closing(siege,lord),closing(flank,ch),ours.units.filter(t=>d(t,b)<=10).length,
      them.units.filter(t=>d(t,a)<=10).length,+(a.type==='leader'),+(b.type==='leader')]
    function add(kind,u,v,frac,range){
      const dist=Math.max(1,d(u,v)),reach=Math.min(dist,Math.max(1,Math.round(range)))
      const own=point(u,v,(dist-reach)*frac/dist)
      const foe=point(v,u,(dist-reach)*(1-frac)/dist)
      const local=[]
      for(const [army,p] of [[ours,own],[them,foe]]){
        const tile=s.tiles[p.y][p.x]
        const costs=army.active.map(t=>d(t,p)/t.mp)
        local.push(Math.min(...costs),costs.filter(v=>v<=1).length,costs.filter(v=>v<=2).length,
          d(army.center,p),d(army.spawn,p),+(tile==='?'),+('fhbck'.includes(tile)),+(tile==='w'))
      }
      const rounding=Math.min(5,Math.max(1,Math.ceil(speed)))
      const plan={side,kind,own,foe,step:rounding,front,local}
      plans.push(plan)
      if(kind==='balance'&&speed<soon){
        soon=speed
        baseline={side,own,foe,step:rounding}
      }
    }
    add('balance',a,b,a.mp/(a.mp+b.mp),Math.max(a.reach,b.reach))
    add('track',a,b,Math.max(.05,Math.min(.95,v1/Math.max(1,v1+v2))),Math.max(a.reach,b.reach))
    add('home',ch,flank,0,Math.max(2,flank.reach))
    add('away',siege,lord,1,Math.max(2,siege.reach))
    add('hold',a,b,0,b.reach)
    add('push',a,b,1,a.reach)
    add('flank',ch,flank,.27,flank.reach)
    add('siege',siege,lord,.73,siege.reach)
    closest=Math.min(closest,min)
  }
  const near=plans.filter(t=>t.kind==='balance').sort((a,b)=>a.front[15]-b.front[15])
  const context=[...global,closest,soon,near[1]?.front[15]??12,...near[0].front]
  for(const t of plans){
    const front=t.front
    t.x=[...global,closest,soon,front[13]-closest,front[15]-soon,...front,...t.local,...kinds.map(k=>+(t.kind===k))]
    delete t.front;delete t.local
  }
  return {baseline,context,plans}
}

export function value(forest,x){
  const out=forest.mean.map(()=>0)
  for(const tree of forest.trees){
    let node=tree
    while(typeof node[0]==='number'&&node.length===4)node=x[node[0]]<=node[1]?node[2]:node[3]
    for(let i=0;i<out.length;i++)out[i]+=node[i]
  }
  return out.map(t=>t/forest.trees.length)
}
export function predict(model,design){
  if(!design)return null
  const {plans,baseline,context}=design
  const [chance]=value(model.clock,context)
  const [eta,init]=value(model.when,context)
  const ranked=plans.map(({x,...p})=>{
    const [score,utility]=value(model.locations,x)
    return {...p,score,step:Math.max(1,Math.min(5,Math.round(eta))),init,utility}
  }).sort((a,b)=>b.score+.35*b.utility-a.score-.35*a.utility)
  // Region hit probabilities are independent estimates. Do not add them.
  const zones=[]
  for(const p of ranked){
    if(zones.some(q=>p.side===q.side&&Math.max(gap(p.own,q.own),gap(p.foe,q.foe))<4))continue
    zones.push(p)
    if(zones.length===3)break
  }
  return {chance,zones,baseline}
}
