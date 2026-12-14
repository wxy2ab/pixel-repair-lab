// Reserve value in the same units as strategyUnit. The bag belongs to
// blue only. Both sides can collect loose materials, but not the same cache.
;(() => {
  'use strict'
  const M=globalThis.MV
  const known=(s,p)=>!s.fog||M.explored(s,p)
  const key=p=>M.villageKey(p)
  const heldRate=s=>s.side===0?.76:.6

  // Estimate collection, not full pathfinding. Charge for a legal landing
  // and a cheap approach along a decreasing hex distance. Neither portals
  // nor speculative shortcuts through unseen hexes are credited.
  function access(s,side,ctx,p,occupied){
    if(occupied.has(key(p)))return 0
    let best=0
    for(const u of ctx.own){
      if(u.guard)continue
      const r=M.stats(u),first=s.side===side?(u.acted?0:u.mp):r.mp
      const d=M.distance(u,p),budget=first+(ctx.turns-1)*r.mp
      if(!d||d>budget||d>2*r.mp||!M.canStand(s,p,u))continue
      let pos=p,cost=0,ok=true
      // Reverse from the prize. A mountain wall, a guard, an unexplored
      // step or an impassable bank interrupts the estimate.
      for(let left=d;left>0;left--){
        cost+=M.terrainInfo(s,pos.x,pos.y,u,pos.z??0,r).cost
        if(cost>budget){ok=false;break}
        if(left===1)break
        let next,low=Infinity
        for(const v of M.neighbors(pos.x,pos.y,pos.z??0)){
          if(M.distance(v,u)!==left-1||!known(s,v)||occupied.has(key(v)))continue
          const info=M.terrainInfo(s,v.x,v.y,u,v.z,r)
          if(!info.transit&&info.cost<low){next=v;low=info.cost}
        }
        if(!next){ok=false;break}
        pos=next
      }
      if(!ok)continue
      const wait=Math.ceil(Math.max(0,cost-first)/r.mp)
      best=Math.max(best,.67/(1+cost/r.mp+wait))
    }
    if(!best)return 0
    for(const v of ctx.foes){
      const d=M.distance(v,p),r=M.stats(v)
      if(d<=r.reach)return best*.25
      if(d<=r.mp)best*=.85
    }
    return best
  }

  // A crown changes the output of the entire formation. Price the aura
  // once, with no reference to the real random stream or the hidden map.
  function crownGain(s,own,value){
    const view=Object.create(s,{units:{value:own.map((u,i)=>i?u:{...u,gear:'crown'})}})
    return own.reduce((n,u)=>n+M.strategyUnit(view,u)-value(u),0)
  }

  // Compare every feasible improvement. Capacity is one slot per unit,
  // one use per copy, one crown per army and one tonic per recipient.
  function fit(s,ctx,units,stock,gear){
    const options=[],value=ctx.unitValue
    const view={side:0,phase:'playing',bag:stock}
    for(const item of Object.keys(stock)){
      const def=M.items[item]
      if(!(gear?def.kind==='equip':def.tonic))continue
      if(item==='crown'&&units.some(u=>u.gear===item))continue
      const aura=item==='crown'?crownGain(s,units,value):0
      for(const u of units){
        if(!M.usable(view,u,item)||gear&&u.gear==='crown')continue
        const v={...u}
        if(gear){
          v.gear=item
          const r=M.stats(v)
          v.hp=Math.min(v.hp,r.hp)
          v.mp=Math.min(v.mp,r.mp)
        }else v.tonic={item,until:s.round+1}
        let gain=value(v)-value(u)+aura
        // Equipping boots raises capacity but grants no current movement.
        if(gear&&ctx.turns===1&&s.side===0&&item==='boots')gain=0
        if(gain>0)options.push({u,item,gain})
      }
    }
    const used=new Set()
    let total=0
    // An uncertain future delivery must not displace a better option
    // already in the pack. Reprice the next copy after each assignment.
    while(used.size<units.length){
      let best=0,choice
      for(const row of options){
        if(used.has(row.u)||!stock[row.item].length)continue
        const net=row.gain*stock[row.item][0]
        if(net>best){choice=row;best=net}
      }
      if(!choice)break
      used.add(choice.u)
      total+=best
      stock[choice.item].shift()
      if(choice.item==='crown')stock[choice.item].length=0
    }
    return total
  }

  // Consume a virtual copy through the real item rules. Group effects
  // precede single-target ones so missing HP, XP, SP and spent actions
  // cannot be cashed in twice. Bound stacks by useful recipients.
  const order=['aurora','daybreak','skyhorn','hourglass','potion','laurel','medal','tailwind','elixir']
  function uses(s,ctx,units,stock){
    const value=ctx.unitValue
    let total=0
    const held=heldRate(s)
    for(const inHand of [true,false])for(const item of order){
      if(!stock[item])continue
      for(const discount of stock[item]){
        if((discount===held)!==inHand)continue
        let best=0,chosen
        const layers=new Set()
        for(const u of units){
          if(item==='daybreak'||item==='tailwind'||item==='aurora'){
            const scope=item==='aurora'?-1:u.z??0
            if(layers.has(scope))continue
            layers.add(scope)
          }
          const view={side:0,phase:'playing',round:s.round,bag:{[item]:1},units}
          if(!M.usable(view,u,item))continue
          view.units=units.map(v=>({...v}))
          if(!M.itemAction(view,view.units[units.indexOf(u)],{kind:'use',item},[]))continue
          let gain=0
          for(let i=0;i<units.length;i++){
            const a=units[i],b=view.units[i]
            if(a.hp!==b.hp||a.xp!==b.xp||a.sp!==b.sp||a.effects!==b.effects)
              gain+=value(b)-value(a)
            // An extra action must have a target or useful movement.
            if(a.acted&&!b.acted&&ctx.foes.some(v=>M.inReach(s,b,v)))
              gain+=.24*value(a)
            if(b.mp>a.mp)gain+=.09*value(a)*(b.mp-a.mp)/M.stats(b).mp
          }
          if(gain>best){best=gain;chosen=view.units}
        }
        if(!chosen)break
        units=chosen
        total+=discount*best
      }
    }
    return total
  }

  function strategySupply(s,side,ctx){
    const {own,foes,map,turns}=ctx
    if(turns<=0||!own.length||s.phase!=='playing')return 0
    const pack=!side&&s.bag,loose=s.eco?.caches??[]
    if(!pack&&!loose.length)return 0
    const occupied=new Set([...own,...foes].map(key))
    for(const guard of s.wild?M.wildUnits(s):[])if(known(s,guard))occupied.add(key(guard))
    const resources=new Map(),stock=Object.create(null)
    function resource(type,n,access){
      const row=resources.get(type)??{count:0,weighted:0}
      row.count+=n
      row.weighted+=n*access
      resources.set(type,row)
    }
    for(const p of loose)if(known(s,p)){
      const chance=access(s,side,ctx,p,occupied)
      if(chance)resource(p.type,p.amount,chance)
    }
    let total=0
    if(pack){
      const held=heldRate(s)
      for(const [item,n] of Object.entries(pack))if(n>0)
        stock[item]=Array(Math.min(n,own.length*3)).fill(held)
      let pieces=0,prospects=0
      function offer(p){
        if(!p||!known(s,p))return
        const chance=access(s,side,ctx,p,occupied)
        if(!chance)return
        if(p.item==='purse')resource('gold',12,chance)
        else if(p.item==='fragment')prospects+=chance
        else if(M.items[p.item])(stock[p.item]??=[]).push(held*chance)
      }
      for(const [i,p] of (map.loot??[]).entries()){
        if(s.taken.includes(i)){
          if(p.item==='fragment')pieces++
        }else offer(p)
      }
      if(!s.opened&&(pieces||prospects)){
        // The chest's location and contents are secret until the third
        // fragment. Value the *option* once, then replace it with the prize.
        if(pieces===3&&map.treasure&&known(s,map.treasure))offer(map.treasure)
        else total+=Math.min(24,own.length*6)*Math.min(1,Math.max(0,turns-1)/(4-pieces))*
          Math.min(1,(pieces+prospects)/3)**2
      }
      if(Object.keys(stock).length){
        for(const copies of Object.values(stock))copies.sort((a,b)=>b-a)
        const units=s.side?own.map(u=>({...u,acted:false,mp:M.stats(u).mp})):own
        total+=fit(s,ctx,units,stock,true)+fit(s,ctx,units,stock,false)+uses(s,ctx,units,stock)
      }
    }
    if(resources.size&&M.strategyStockQuote){
      const marginal=M.strategyStockQuote(s,side,ctx)
      for(const [type,row] of resources)
        total+=marginal(type,row.count)*row.weighted/row.count
    }
    return total
  }
  M.strategySupply=strategySupply
})()
