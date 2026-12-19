// Pure observer policy. No path, RNG, physical seat, map identifier,
// opponent stock, future action or terminal label is a model input.
export const catalog=['surge','column','solo','salvo','cross','reserve',
  'rampart','grove','pickets','watch','march','widen']
export const deferred=['salvo','cross','reserve','rampart','grove','pickets','watch']

// Approximate distance through public ground. Unknown hexes have a fixed
// cost. The field is used only to compare timing, never to issue a move.
export function travelTime(terrain,from,goals,unit){
  if(!goals.length)return 80
  const w=terrain[0].length,h=terrain.length,n=w*h
  const address=p=>p.y*w+p.x
  const distance=new Int32Array(n).fill(1000),start=address(from)
  const costs={f:unit?.woods??2,h:unit?.hills??2,w:unit?.water==='aquatic'?1:5}
  const queue=[[start]],finish=new Set(goals.map(address))
  distance[start]=0
  for(let i=0;i<queue.length&&i<=160;i++){
    if(!queue[i])continue
    for(const a of queue[i]){
      if(distance[a]!==i)continue
      if(finish.has(a))return i/2
      const x=a%w,y=Math.floor(a/w)
      for(let j=0;j<6;j++){
        const nx=x+(j<2?0:j<4?-1:1),ny=y+(j===0?-1:j===1?1:j%2?(x%2?1:-1):0)
        if(nx<0||ny<0||nx>=w||ny>=h)continue
        const t=terrain[ny][nx],b=ny*w+nx
        if(t==='m')continue
        const fee=t==='?'?3:unit?.fly?2:Math.max(1,Math.round(2*(costs[t]??1)))
        const next=i+fee
        if(next>=distance[b])continue
        distance[b]=next
        ;(queue[next]??=[]).push(b)
      }
    }
  }
  return 80
}
export function observe(M,live){
  const s=M.v4Visible(live),map=M.mapOf(s),layer=map.layers?.[0]??map,d=M.distance
  const {w,h}=layer
  const known=p=>!s.fog||M.explored(s,p)
  const units=s.units.filter(u=>u.hp>0&&!u.guard&&!u.transport&&!u.z&&known(u))
  const chief=units.find(u=>!u.side&&u.type==='leader')
  if(!chief)return null
  const us=units.filter(u=>!u.side&&u!==chief),them=units.filter(u=>u.side)
  const homes=map.spawns.filter(t=>t.type==='leader'&&t.side&&!t.z)
  const goals=homes.flatMap(p=>{
    const target=them.find(t=>t.side===p.side&&t.type==='leader')
    return target?[target]:known(p)?[]:[p]
  })
  const least=(xs,f,defaultValue=80)=>Math.min(defaultValue,...xs.map(f))
  const total=(xs,f)=>xs.reduce((a,b)=>a+Number(f(b)),0)
  const headroom=least(goals,g=>d(chief,g))
  const nearby=[],forward=[]
  const field=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>{
    const p={x,y,z:0}
    if(!known(p))return '?'
    const code=layer.tiles[y][x],gap=d(p,chief)
    if(gap<=4)nearby.push(code)
    if(gap>2&&gap<=9&&least(goals,g=>d(p,g))<headroom)forward.push(code)
    return code
  }).join(''))
  const count=(xs,set)=>total(xs,t=>set.includes(t))
  const foes=them.map(u=>({u,r:M.stats(u)}))
  const team=us.map(u=>({u,r:M.stats(u),form:M.formation(u)}))
  const line=a=>a.form==='armor'||a.form==='line'
  const damage=r=>Math.max(0,...r.attacks.map(t=>t.damage*t.strikes))
  const march=team.map(({u,r})=>Math.max(0,(least(goals,g=>d(u,g))-r.reach)/Math.max(1,r.mp))).sort((a,b)=>a-b)
  const shooters=team.filter(t=>t.r.reach>1).sort((a,b)=>b.r.mp-a.r.mp||b.r.reach-a.r.reach)
  const runner=shooters[0]
  const lane=runner?travelTime(field,runner.u,goals,runner.r.mobility):80
  const demand=runner?Math.max(0,Math.ceil((lane-runner.r.reach-runner.u.mp)/Math.max(1,runner.r.mp))):12
  const gold=M.v11Orders.funds(s),stock=M.ecoStock(s,0)
  const support=team.filter(t=>d(t.u,chief)===1)
  const strength=group=>total(group,({u,r})=>damage(r)*Math.sqrt(u.hp/Math.max(1,r.hp)))
  const movements=foes.map(({u,r})=>d(u,chief)-r.reach-r.mp)
  const objectives=goals.map(g=>least(us,u=>d(g,u)))
  const shadow=foes.filter(({u,r})=>d(u,chief)<=2*r.mp+r.reach)
  const pairing=shooters.filter(({u})=>team.some(t=>line(t)&&t.u!==u&&d(t.u,u)<=2))
  const corridor=count(forward,'fkhv')
  const scores={
    duel:+(s.gold.length===2),triple:+(s.gold.length===3),four:+(s.gold.length===4),
    fog:+!!s.fog,city:+!!map.rules.city,richness:map.rules.richness??0,width:w,height:h,
    approach:Math.min(50,headroom),directions:goals.length,
    contact:Math.min(30,...movements),raiders:shadow.length,
    rivals:new Set(shadow.map(t=>t.u.side)).size,
    visibleCommanders:total(them,u=>u.type==='leader'),enemies:them.length,
    enemyRange:Math.max(0,...foes.map(t=>t.r.reach)),danger:strength(shadow),
    fieldPower:strength(team)-strength(foes)/Math.max(1,s.gold.length-1),
    units:us.length,hp:chief.hp,armored:+!!chief.gear,
    coreCover:field[chief.y][chief.x]==='k'?1:0,
    screens:total(team,line),protectors:total(support,line),escorts:support.length,
    healer:total(team,t=>t.r.heal>0),recovery:total(support,t=>t.r.heal>0),
    ready:total(team,t=>t.u.hp>=t.r.hp*.8),frontHp:total(team,t=>line(t)?t.u.hp:0),
    shooters:shooters.length,pairs:pairing.length,uncovered:shooters.length-pairing.length,
    spells:total(team,t=>t.r.attacks.some(w=>!!w.magic)),flight:total(team,t=>!!t.r.mobility?.fly),
    heroes:total(team,t=>!!t.u.hero),rangedPower:strength(shooters),
    speed:runner?.r.mp??0,range:runner?.r.reach??0,route:lane,doses:demand,
    vanguard:Math.min(12,march[0]??12),second:Math.min(12,march[1]??12),
    formationLag:Math.min(12,(march[2]??12)-(march[0]??0)),
    nearbyRivals:total(objectives,x=>x<=12),nearest:Math.min(45,...objectives),
    homeWoods:count(nearby,'f'),homeChoke:count(nearby,'mw'),homeCover:count(nearby,'fkhv'),
    obstacles:count(forward,'mw'),corridor,explored:forward.length,
    terrainRatio:corridor/Math.max(1,forward.length),
    cash:gold,coins:s.gold[0],gem:stock.gem??0,wood:stock.wood??0,crystal:stock.crystal??0,
    boost:(s.bag.elixir??0)+(s.bag.tailwind??0),salvos:s.bag.skyhorn??0,
    available:gold/Math.max(1,demand+1)
  }
  if(!Object.values(scores).every(Number.isFinite))throw Error('Incomplete public evaluation')
  return scores
}
export function predict(model,x){
  if(!x)return []
  const z=model.keys.map((k,j)=>Math.min(3,Math.max(-3,(x[k]-model.means[j])*model.inverse[j])))
  const mean=model.bias.slice()
  if(model.coef)for(let j=0;j<z.length;j++)for(let a=0;a<mean.length;a++)mean[a]+=z[j]*model.coef[j][a]
  if(model.trees)for(let tree of model.trees){
    while(tree.length===4&&typeof tree[2]==='object')tree=z[tree[0]]<=tree[1]?tree[2]:tree[3]
    for(let a=0;a<mean.length;a++)mean[a]+=tree[a]/model.trees.length
  }
  return mean
}
export function pick(model,x){
  const values=predict(model,x)
  let arm='base',max=model.floor
  for(let i=0;i<values.length;i++)if(values[i]>max){max=values[i];arm=model.arms[i]}
  return arm
}
export function route(M,live,policy){
  if(policy?.kind!=='bay-1'||live.side!==0||M.townLimits(live).actions||
    live.config.victory!=='leaders'||live.round!==policy.round)return 'base'
  const arm=pick(policy.model,observe(M,live))
  return (policy.round===4?deferred:catalog).includes(arm)?arm:'base'
}
// During rounds 1–3 staged() only records a sighting before invoking
// fallback. Hydrate that history for each deferred alternative, without
// executing or even requesting fallback orders. The normal controller
// alone chooses the actual moves. No simulated turns appear on the board.
export function direct(M,ctx,spec,record,policy,base,make){
  let chosen,priming=false
  const warm=new Map()
  const shadow={...ctx,fallback:(...args)=>priming?null:ctx.fallback(...args),
    notify:e=>{if(!priming)ctx.notify(e)}}
  return live=>{
    if(chosen)return chosen(live)
    if(policy?.kind!=='bay-1'||!live.config||live.config.victory!=='leaders'||M.townLimits(live).actions){
      chosen=base
      return base(live)
    }
    if(live.round<policy.round){
      priming=true
      try{
        for(const k of policy.model.arms){
          if(!deferred.includes(k))continue
          if(!warm.has(k))warm.set(k,make(k)(M,shadow,spec,record))
          warm.get(k)(live)
        }
      }finally{priming=false}
      return base(live)
    }
    const arm=route(M,live,policy)
    record({stage:'bay',round:live.round,arm})
    chosen=arm==='base'?base:warm.get(arm)??make(arm)(M,ctx,spec,record)
    warm.clear()
    return chosen(live)
  }
}
