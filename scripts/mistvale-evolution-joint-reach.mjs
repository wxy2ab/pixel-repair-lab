// Public movement budget for a coordinated leader attack. Distances to
// firing cells use individual terrain costs. Fog adds planning uncertainty,
// never inspections of the actual tiles or occupants behind it.
export function firingLine(M,c,target){
  const {s,map,range,chief,line,foes}=c,{goal,lord}=target
  const z=chief.z??0,layer=map.layers[z],{w,h}=layer,d=M.distance
  if(z!==(goal.z??0))return []
  const idx=p=>p.y*w+p.x
  const known=p=>!s.fog||M.explored(s,p)
  const cells=Array.from({length:w*h},(_,i)=>({x:i%w,y:Math.floor(i/w),z}))
  const inside=p=>p.x>=0&&p.y>=0&&p.x<w&&p.y<h
  const visible=cells.map(known)
  const rows=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>
    visible[y*w+x]?layer.tiles[y][x]:'.'))
  const edges=cells.map(p=>M.neighbors(p.x,p.y,z).filter(inside).map(idx))
  const blocked=new Set(foes.filter(u=>(u.z??0)===z).map(idx))
  blocked.add(idx(goal))
  const fields=new Map(),team=[]
  // Reverse multi-source search. Other friendly units may vacate their
  // cells before arrival. Actual orders always recheck occupied hexes.
  function field(u,r){
    const key=JSON.stringify([u.type,u.hero?.id,r.mobility,r.reach])
    if(fields.has(key))return fields.get(key)
    const queue=[],cost=new Float64Array(w*h).fill(Infinity)
    const destination=new Int32Array(w*h).fill(-1),fee=new Uint16Array(w*h)
    // Six integer ticks per movement point. Assume one extra point per
    // six unseen hexes. This penalty is a prior, not a terrain lookup.
    function add(i,n,end){
      if(cost[i]<=n)return
      cost[i]=n
      destination[i]=end
      ;(queue[n]??=[]).push(i)
    }
    for(const [i,p] of cells.entries()){
      if(blocked.has(i))continue
      let transit=false
      if(!visible[i])fee[i]=7
      else{
        const tile=rows[p.y][p.x]
        if(tile==='m'||M.defensePreview?.(s,u,p)||M.wildAt?.(s,p))continue
        // The engine infers water depth from adjacent tiles. Never ask
        // it for that inference across a fog boundary.
        if(tile==='w'&&edges[i].some(j=>!visible[j])){
          if(!r.mobility.fly&&r.mobility.water!=='aquatic')continue
          fee[i]=6
          transit=true
        }else{
          const info=M.terrainInfo(s,p.x,p.y,u,z,r)
          if(!Number.isFinite(info.cost)||info.cost>r.mp)continue
          fee[i]=6*info.cost
          transit=info.transit
        }
      }
      if(!transit&&d(p,goal)<=r.reach&&M.sight(s,p,goal,rows))add(i,0,i)
    }
    for(let k=0;k<queue.length;k++)for(const i of queue[k]??[]){
      if(cost[i]!==k)continue
      for(const j of edges[i])if(fee[j])add(j,k+fee[i],destination[i])
    }
    const result={cost,destination}
    fields.set(key,result)
    return result
  }
  for(const u of line){
    const r=range.get(u)
    if(u.acted||u.guard||u.transport||(u.z??0)!==z||u.hp<r.hp/2||r.reach<2||!r.mp)continue
    const {cost,destination}=field(u,r),i=idx(u),end=cells[destination[i]]
    if(!end)continue
    const mp=cost[i]/6,need=Math.max(0,Math.ceil((mp-u.mp)/r.mp))
    const from={...u,x:end.x,y:end.y}
    let damage=0,counter=0
    for(const w of r.attacks){
      if(w.reach<d(end,goal))continue
      const forecast=lord&&visible[idx(end)]&&M.forecast(s,from,lord,w)
      const out=forecast?M.expected(forecast.attacker):w.damage*w.strikes*.67
      const back=forecast?M.expected(forecast.defender):0
      if(out-.25*back>damage-.25*counter){damage=out;counter=back}
    }
    if(damage>0)team.push({id:u.id,mp,need,damage,counter,point:idx(end)})
  }
  return team
}

// Compare now, including zero uses, with waiting until each affordable
// quantity. A future turn gives one natural move AND its craft budget.
// Current production may continue; no new captures or loot are credited.
export function stockPlan(M,c,target,team){
  const {s,chief,range,map}=c,E=M.economy,recipe=E.recipes.tailwind
  const site=s.eco.sites[E.plotIndex(s,recipe.need)],level=E.siteLevel(site)
  const stock=M.ecoStock(s,0),held=s.bag.tailwind??0
  const cap=M.townLimits(s),used=M.townCounts(s),income=E.production(s,0)
  const spendable=M.v11Orders.funds(s),required=target.lord?.hp??range.get(chief).hp
  const goal=required*(target.lord?1:1.15)
  const upgrades=Math.max(0,recipe.level-level)
  const able=!site?.side&&(!site?.branch||site.branch===recipe.branch)&&
    M.capitalLevel(s)>=M.buildingGate(s,recipe.need,recipe.level).capital
  const need={},prices={}
  function add(cost,n){
    for(const [k,x] of Object.entries(cost))need[k]=(need[k]??0)+x*n
  }
  function price(k){return prices[k]??=E.prices(s,k)}
  const turnCost=Object.entries(recipe.cost).reduce((a,[k,n])=>a+n*(k==='gold'?1:price(k).sell),0)
  const remaining=Math.max(0,map.limit-s.round)
  function budget(n){
    const craft=Math.max(0,n-held),build=craft?upgrades:0
    if(!craft)return {wait:0,cost:0}
    if(!able)return null
    for(const k of Object.keys(need))delete need[k]
    for(let j=1;j<=build;j++)add(E.rankOf({type:recipe.need,branch:recipe.branch,level:level+j}).cost,1)
    add(recipe.cost,craft)
    const delay=(k,steps)=>cap[k]?Math.max(0,Math.ceil((steps+used[k])/cap[k])-1):0
    for(let wait=Math.max(delay('actions',build+craft),delay('build',build),delay('craft',craft));wait<=remaining;wait++){
      let cost=need.gold??0,orders=0,available=spendable+wait*M.income(s,0)
      for(const k of Object.keys(stock)){
        const amount=stock[k]+wait*(income[k]??0),use=need[k]??0
        const missing=Math.max(0,use-amount),p=price(k)
        available+=wait*(income[k]??0)*p.sell
        cost+=Math.min(use,amount)*p.sell+missing*p.buy
        orders+=Math.ceil(missing/5)
      }
      if(cost>available||wait<delay('trade',orders)||wait<delay('actions',build+craft+orders))continue
      return {wait,cost}
    }
    return null
  }
  const plans=[]
  const max=Math.max(0,...team.map(t=>t.need))
  for(let n=0;n<=max;n++){
    const quote=budget(n)
    if(!quote)continue
    const {wait,cost}=quote
    const group=team.filter(t=>t.need<=n+wait).sort((a,b)=>a.need-b.need||b.damage-a.damage)
    let damage=0,counter=0,advance=0
    const shooters=[]
    for(const u of group){
      if(damage>=goal)break
      damage+=u.damage
      counter+=u.counter
      advance=Math.max(advance,u.need-n)
      shooters.push(u.id)
    }
    const power=Math.min(1,damage/goal)
    const value=power*power*100-wait*6-advance*1.5-counter*.2-
      (cost+Math.min(n,held)*turnCost)/Math.max(1,turnCost)*2
    plans.push({n,wait,cost,damage,advance,shooters,value})
  }
  const pick=plans.reduce((a,b)=>b.value>a.value?b:a)
  return {goal,held,plans,pick}
}

// Public controller. Replan on each friendly turn. During the column's
// movement recheck actual destinations, item eligibility and firing lanes
// after every action; stop the spending as soon as the target disappears.
export function reach(M,ctx){
  const E=M.economy,d=M.distance,recipe=E.recipes.tailwind
  const {craft,lesson,item,build,move}=M.v11Orders
  let opening=true
  function advance(live,c,u,goal,assault){
    const {s,range,foes,map}=c,before=d(u,goal)
    let dest,best=0
    for(const p of M.moves(live,u.id,false)){
      if((p.z??0)!==(u.z??0)||d(p,goal)>=before)continue
      const known=!s.fog||M.explored(s,p)
      if(known&&(M.defensePreview?.(s,u,p)||M.wildAt?.(s,p)))continue
      const terrain=known?M.groundPower(u,map.layers[p.z??0].tiles[p.y][p.x]):0
      const danger=foes.filter(t=>d(t,p)<=range.get(t).reach).length
      const value=before-d(p,goal)+.012*terrain+.02*(u.mp-p.cost)-danger*(assault?.1:2)
      if(value>best){dest=p;best=value}
    }
    return dest&&move(u,dest)
  }
  return live=>{
    const {round,seat}=live,s=M.v4Visible(live)
    if(!s.eco||!s.units.some(u=>!u.side&&u.hp>0&&u.type==='leader')||
      M.mapOf(s).rules.victory!=='leaders')return ctx.fallback(live)
    const init=M.v7Context(s),target=init.ranked.find(t=>t.goal)
    if(!target||init.threats.some(u=>d(init.chief,u)<=init.range.get(u).reach+2))return ctx.fallback(live)
    const team=firingLine(M,init,target)
    if(!team.length)return ctx.fallback(live)
    const plan=stockPlan(M,init,target,team),{pick,goal}=plan
    if(pick.damage<goal*.7||!pick.shooters.length)return ctx.fallback(live)
    const ids=new Set(team.map(t=>t.id)),moved=new Set()
    let driver,refills=0,spent=0
    function next(v){
      const view=M.v4Visible(v),c=M.v7Context(view),{range,chief}=c
      const t=c.ranked.find(a=>a.side===target.side&&a.goal)
      if(!t||!chief)return
      const wind=view.bag.tailwind??0
      if(!refills&&wind<pick.n){
        const order=E.has(view,0,recipe.need,recipe.branch,recipe.level)?
          craft(view,'tailwind'):build(view,recipe.need,recipe.level,recipe.branch)
        if(order)return order
      }
      const launch=refills>0||wind>=pick.n
      // Do not leave cover on a promised stockpile before the first
      // actual craft. While waiting, stage only the needed approach legs.
      if(!launch&&(!wind||!pick.advance||pick.wait>pick.advance))return
      if(t.lord){
        const shot=M.v12Orders.volley({...c,ranked:[t]},v)
        if(shot){
          if(shot.kind!=='attack')return shot
          const u=c.line.find(a=>a.id===shot.id)
          if(!u||!M.preview(view,u.id,shot.target,shot.attack))return
          const prep=(type,slot)=>M.usable(view,u,type)?item(u,type,slot):
            !view.bag[type]&&craft(view,type)
          return lesson(view,u,'flurry')||((!u.gear||u.gear==='boots')&&prep('prism','equip'))||
            (!u.tonic&&prep('hawkbrew','use'))||shot
        }
      }
      const queue=c.line.filter(u=>ids.has(u.id)&&!u.acted&&!u.guard&&u.hp>0).map(u=>{
        const r=range.get(u),gap=d(u,t.goal)-r.reach
        const n=Math.max(0,Math.ceil((gap-u.mp)/r.mp))
        const power=Math.max(...r.attacks.filter(w=>w.reach>=2).map(w=>(w.damage+2)*w.strikes))
        return {u,gap,value:.26*power+r.reach+.35*r.mp-.43*gap-2*n}
      }).sort((a,b)=>b.value-a.value)
      // A small front leaves the weakest reserves at home. Its size is
      // bounded by the number of adjacent entry directions.
      for(const {u,gap} of queue.slice(0,M.neighbors(t.goal.x,t.goal.y,t.goal.z??0).length)){
        if(!u.mp||moved.has(u.id)||gap<=0||(!launch&&gap<=range.get(u).mp))continue
        moved.add(u.id)
        const order=advance(v,c,u,t.goal,launch)
        if(order)return order
      }
      if(launch&&refills<pick.n&&wind&&M.usable(view,chief,'tailwind')){
        refills++
        moved.clear()
        return item(chief,'tailwind')
      }
    }
    return {next(v=live){
      if(v.phase!=='playing'||v.side||v.seat!==seat||v.round!==round)return null
      if(!driver&&spent<96){
        const action=next(v)
        if(action){
          if(action.kind==='economy'&&!E.quote(M.v4Visible(v),action))throw Error('Unquoted supply order')
          const stage='reach-'+(action.item??action.op??action.kind)
          ctx.notify?.({round,stage,opening,action,refills,...(!spent?{plan,team}: {})})
          opening=false
          spent++
          return action
        }
      }
      driver??=ctx.fallback(v)
      return driver.next(v)
    }}
  }
}
