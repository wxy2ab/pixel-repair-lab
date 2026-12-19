import {target,approach,shot,enlist} from './mistvale-evolution-outrider-wing.mjs'
const point=u=>({x:u.x,y:u.y,z:u.z??0})
const ready=u=>u.hp>0&&!u.acted&&!u.guard&&!u.z&&!u.transport
// Purchase materials in separate town windows. The ordinary pay helper
// rejects transactions when a buy and craft will not fit this turn.
export function exchange(M,s,cost){
  const E=M.economy,stock=M.ecoStock(s,0)
  const deficits=Object.keys(cost).filter(k=>k!=='gold'&&cost[k]>stock[k])
    .sort((a,b)=>(cost[b]-stock[b])-(cost[a]-stock[a]))
  const trade=(op,type,amount)=>({kind:'economy',op,type,amount})
  if(!deficits.length||M.townBlocked(s,'trade'))return
  for(const type of deficits){
    const diff=cost[type]-stock[type]
    for(const n of [5,3,1]){
      if(n>diff+1&&n!==1)continue
      const a=trade('buy',type,n)
      if(E.quote(s,a))return a
    }
  }
  const extras=Object.keys(stock).map(k=>({k,available:stock[k]-(cost[k]??0)}))
    .filter(t=>t.available>0).sort((a,b)=>b.available-a.available)
  for(const {k,available} of extras){
    for(const amount of [5,3,1]){
      const a=trade('sell',k,amount)
      if(amount<=available&&E.quote(s,a))return a
    }
  }
}
export function stockpile(M,s,spec){
  const E=M.economy,{build,craft}=M.v11Orders,level=M.capitalLevel(s,0)
  if(!s.eco||s.bag.tailwind>=spec.stock)return
  const at=E.plotIndex(s,'sanctum')
  if(at<0)return
  const site=s.eco.sites[at],tier=E.siteLevel(site)
  if(site?.side||site?.branch===2)return
  if(tier<3){
    if(level<2&&tier>=2)return build(s,'capital',2,1)
    const brick=build(s,'sanctum',3,1)
    if(brick&&brick.op!=='buy'&&brick.op!=='sell')return brick
    const cost=E.rankOf({type:'sanctum',level:tier+1,branch:1}).cost
    // Leave a small stock for the next tier. Each transaction is quoted.
    return exchange(M,s,{...cost,crystal:Math.max(5,cost.crystal??0),gem:2})||brick
  }
  if(!E.has(s,0,'sanctum',1,3))return
  return craft(s,'tailwind')||exchange(M,s,E.recipes.tailwind.cost)
}
export function column(M,ctx,spec,log){
  let focus,launched=false
  return live=>{
    const round=live.round
    if(round<spec.start||round>spec.stop)return ctx.fallback(live)
    const moved=new Set(),spent=new Set(),atStart=M.v4Visible(live)
    const stock=atStart.bag.tailwind??0
    if(stock>=spec.stock||round>=spec.launch)launched=true
    let driver,n=0,shop=0,refills=0,built=false
    function choose(v){
      const s=M.v4Visible(v)
      if(!s.units.some(u=>u.hp>0&&!u.side&&u.type==='leader'))return
      const c=M.v7Context(s),{chief,line,range}=c,d=M.distance
      const t=target(M,c,focus,spec.mode)
      if(!t)return
      focus=t.side
      const {goal}=t
      const offer=(action,stage,extra={})=>({round,goal:point(goal),visible:!!t.lord,focus,stage,action,...extra})
      const fighters=line.filter(ready)
      if(!n)log.push({round,n:fighters.length,focus,closest:Math.min(99,...line.map(u=>d(u,goal))),
        visible:!!t.lord,stock,launched,level:M.economy.siteLevel(s.eco.sites[M.economy.plotIndex(s,'sanctum')])})
      if(t.lord){
        const q=shot(M,v,c,t,false)
        if(q){
          const {act,enemy}=q,u=line.find(a=>a.id===act.id)
          if(act.kind==='attack'&&u){
            const a=M.v11Orders.lesson(s,u,'flurry')||(!u.tonic&&M.usable(s,u,'hawkbrew')&&M.v11Orders.item(u,'hawkbrew'))
            if(a)return offer(a,'power')
          }
          return offer(act,'chief',{target:enemy.id,health:enemy.hp})
        }
      }
      if(!built&&shop++<14&&!refills){
        const a=stockpile(M,s,spec)
        if(a)return offer(a,'stock')
        const b=line.length<10&&enlist(M,v,c,goal,spec)
        if(b)return offer(b,'reinforce')
        built=true
      }
      if(!launched){
        if((s.bag.tailwind??0)<spec.stock)return
        launched=true
      }
      const score=u=>d(u,goal)-range.get(u).reach-2*(range.get(u).reach>=3)
      const squad=fighters.sort((a,b)=>score(a)-score(b)).slice(0,spec.group)
      for(const u of squad){
        if(!u.mp||moved.has(u.id))continue
        moved.add(u.id)
        const move=approach(M,v,c,u,goal,0,spec.axis)
        if(!move)continue
        spent.add(u.id)
        return offer(move,'advance',{from:point(u),unit:u.type})
      }
      const useful=squad.filter(t=>spent.has(t.id)&&t.mp<range.get(t).mp)
      if(useful.length>=3&&refills<4&&M.usable(s,chief,'tailwind')){
        moved.clear()
        spent.clear()
        refills++
        return offer(M.v11Orders.item(chief,'tailwind'),'pace')
      }
      const raider=useful.find(u=>range.get(u).reach>=2&&score(u)<=range.get(u).mp)
      if(raider&&refills<4&&M.usable(s,raider,'elixir')){
        moved.delete(raider.id)
        spent.delete(raider.id)
        refills++
        return offer(M.v11Orders.item(raider,'elixir'),'pace')
      }
    }
    return {next(v=live){
      if(!driver&&n<95){
        const e=choose(v)
        if(e){
          if(e.action.kind==='economy'&&!M.economy.quote(M.v4Visible(v),e.action))throw Error('Bad quote')
          n++
          ctx.notify(e)
          return e.action
        }
      }
      driver??=ctx.fallback(v)
      return driver.next(v)
    }}
  }
}
