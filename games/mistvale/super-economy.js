// Economic alternatives for the player-only advanced controller. Return a
// single public order. Budgets, movement and ownership stay in the engine.
;(() => {
  'use strict'
  const M=globalThis.MV??={}
  const seen=(s,p)=>!s.fog||M.explored(s,p)
  const bid=(s,op,type,more)=>{
    const a={kind:'economy',op,type,...more}
    const quote=M.economy.quote(s,a)
    return quote&&(!quote.p||seen(s,quote.p))?a:null
  }
  const point=p=>({x:p.x,y:p.y,z:p.z??0})
  const {distance}=M

  // Give each scouted threat a weight. The first answer to a counter is
  // worth more than adding another copy. Dual defenses matter even when
  // the two opponents have the same formation but different equipment.
  function superRecruit(s,orders,ordinary,{budget=s.gold[0]}={}){
    if(s.side||s.phase!=='playing'||!orders?.super)return null
    const own=s.units.filter(u=>!u.side),foes=s.units.filter(v=>v.side&&seen(s,v))
    const home=own.find(u=>u.type==='leader')
    if(!home)return null
    const cells=M.recruitCells(s).filter(p=>seen(s,p))
    if(!cells.length)return null
    const choices=M.recruitTypes(s).map(type=>{
      const u=M.twilightUnit(s,{side:0,type,branch:0})
      return {type,u,rank:M.stats(u)}
    })
    const cap=s.config||ordinary?.kind!=='recruit'?budget:choices.find(c=>c.type===ordinary.type)?.rank.cost
    const limit=Math.min(s.gold[0],budget,cap)
    const affordable=choices.filter(c=>c.rank.cost<=limit)
    if(!affordable.length)return null
    const ranks=own.map(u=>M.stats(u))
    const heal=ranks.some(r=>r.heal)
    const screen=own.some(u=>['line','armor'].includes(M.formation(u)))
    const layer=M.atLayer(s,home.z)
    let water=0,wood=0,hills=0,land=0
    for(let y=Math.max(0,home.y-6);y<=Math.min(layer.h-1,home.y+6);y++)
      for(let x=Math.max(0,home.x-6);x<=Math.min(layer.w-1,home.x+6);x++){
        const p={x,y,z:home.z}
        if(distance(p,home)>6||!seen(s,p))continue
        const t=layer.tiles[y][x]
        if(t==='w')water++
        else if(t==='h')hills++
        else if(t==='f')wood++
        land++
      }
    const threatened=foes.map(v=>{
      const rank=M.stats(v),def=M.combatProfile(s,v)
      const air=v.transport?.airborne||rank.mobility.fly
      const weight=(distance(v,home)<=rank.reach+rank.mp?2:1)*
        (v.side===orders.focus?1.5:v.guard ? .6 : 1)
      const pressure=r=>Math.max(...r.attacks.map(a=>M.matchup(a,v)-
        (a.magic?def.magicDefense:def.physicalDefense)+(air&&a.school==='bow'?14:0)))
      const answers=ranks.filter(r=>pressure(r)>=15).length
      return {v,air,rank,def,covered:answers>0||v.type==='leader',weight:weight/(1+answers*.5)}
    })
    // Building and puzzle maps already have a planned composition. Change
    // it when an actual threat is in striking distance or goes unanswered.
    const rules=M.mapOf(s).rules
    if((rules?.city||rules?.puzzle)&&threatened.every(({v,rank,covered})=>
      covered&&distance(v,home)>rank.mp+rank.reach))return null
    const total=threatened.reduce((a,t)=>a+t.weight,0)||1
    function score({type,u,rank:r}){
      const fit=threatened.reduce((sum,{v,air,rank,def,weight})=>{
        const answer=Math.max(...r.attacks.map(a=>{
          const armor=a.magic?def.magicDefense:def.physicalDefense
          const counter=M.matchup(a,v)-armor
          const unique=air&&a.school==='bow'?(type==='boltguard'?16:7):0
          return a.damage*a.strikes*(1+counter/100)+counter*.36+unique
        }))
        const exposed=Math.max(...rank.attacks.map(a=>M.matchup(a,u)-
          (a.magic?r.magicDefense:r.physicalDefense)))
        return sum+weight*(answer-.22*exposed)
      },0)/total
      const front=['line','armor'].includes(M.formation(u))
      const mobile=r.mobility.fly||(home.z!==1&&r.mobility.water==='aquatic')
      const terrain=(mobile?water*19:0)+wood*(2-r.mobility.woods)*8+hills*(2-r.mobility.hills)*8
      const role=(!heal&&r.heal?11:0)+(!screen&&front?7:0)
      const style=orders.style==='warden'&&front?4:orders.style==='raider'||orders.style==='settler'?r.mp*.6:
        orders.style==='mystic'&&r.attacks.some(a=>a.magic)?4:0
      return fit+role+style+terrain/Math.max(1,land)+r.hp*.23+r.mp*.65+r.reach*1.7-
        r.cost*.32-4*own.filter(v=>v.type===type).length
    }
    const best=affordable.map(c=>({...c,value:score(c)})).sort((a,b)=>b.value-a.value)[0]
    // Fresh recruits cannot act. Keep a fragile replacement out of firing
    // lanes, and let line troops cover an adjacent caster or archer.
    const front=['line','armor'].includes(M.formation(best.u))
    function placement(p){
      const nearest=Math.min(18,...foes.map(v=>distance(v,p)))
      const threats=foes.filter(v=>M.inReach(s,v,p)).length
      const partners=own.filter(v=>distance(v,p)===1&&
        (front?M.stats(v).reach>1:['line','armor'].includes(M.formation(v)))).length
      return (front?2:1)*partners-nearest-(front?2:8)*threats
    }
    const place=cells.map(p=>({p,value:placement(p)})).sort((a,b)=>b.value-a.value)[0].p
    return {kind:'recruit',type:best.type,...point(place)}
  }

  // Fortify only if one affordable level changes a visible, adjacent
  // assault from a capture into a repulse. Do not spend a project reserve.
  function protectSite(s,foes,reserve){
    if(M.townBlocked(s,'fortify'))return null
    const raiders=foes.filter(v=>!v.guard&&v.hp<=M.fortRanks.at(-1).damage)
    if(!raiders.length)return null
    for(const p of M.townSites(s)){
      if(p.side!==0||!seen(s,p)||s.units.some(u=>distance(u,p)===0))continue
      const level=M.fortLevel(s,p),next=M.fortRanks[level+1]
      if(!next||!raiders.some(v=>distance(v,p)===1&&v.hp>M.fortRanks[level].damage&&
          v.hp<=next.damage&&M.canStand(s,p,v)))continue
      if(Object.entries(next.cost).some(([t,n])=>M.ecoStock(s)[t]<n+(reserve[t]??0)))continue
      const action=bid(s,'fortify',p.kind,{...point(p),level:level+1})
      if(action)return action
    }
    return null
  }

  function sellForDefense(s,own,foes,home,cost){
    if(M.townCounts(s).trade||own.length>=13||!M.recruitCells(s).length)return null
    if(!foes.some(v=>!v.guard&&distance(v,home)<=M.stats(v).reach+M.stats(v).mp))return null
    const cheapest=Math.min(...M.recruitTypes(s).map(type=>M.stats(M.twilightUnit(s,{type,side:0})).cost))
    const short=cheapest-s.gold[0]
    if(short<=0)return null
    // One sale must pay for an actual recruit. Never sell the next project
    // installment, trade against ourselves or liquidate all rare materials.
    const offers=[]
    for(const [type,n] of Object.entries(M.ecoStock(s))){
      const price=M.economy.prices(s,type).sell
      const surplus=n-(cost[type]??0)-2
      const amount=[1,3,5].find(q=>q<=surplus&&q*price>=short)
      if(amount)offers.push({type,amount,spare:surplus-amount})
    }
    const offer=offers.sort((a,b)=>b.spare-a.spare)[0]
    return offer?bid(s,'sell',offer.type,{amount:offer.amount}):null
  }

  function reserve(s,map){
    // Include campaign upkeep and a route planner's chosen upgrade. The
    // same reserve also protects these resources against emergency sales.
    const cost={...M.superInvestmentCost?.(s)}
    const protect=amounts=>{
      for(const [k,n] of Object.entries(amounts))cost[k]=Math.max(cost[k]??0,n)
    }
    if(map.front==='foundry'||s.campaign==='forge'&&s.chapter===5)protect({stone:3,metal:2})
    if(s.campaign==='forge'&&s.chapter===10)protect({wood:2})
    if(s.campaign==='forge'&&s.chapter===11)protect({metal:2,crystal:1})
    if(s.eco&&!M.economy.has(s,0,'market')&&M.income(s,0)<10)protect(M.ecoBuildings.market.cost)
    return cost
  }

  // Resource networks can connect a visible village to a hidden enemy
  // tree. Before forecasting, remove unseen links and rival improvements.
  function publicHoldings(s,map){
    if(!s.fog||!s.eco)return s
    const {sources,plots,villages}=map.economy
    const view={...s,villages:{},eco:{...s.eco}}
    for(const p of villages)if(seen(s,p)){
      const k=M.villageKey(p)
      view.villages[k]=s.villages[k]
    }
    view.eco.owners=sources.map((p,i)=>seen(s,p)?s.eco.owners[i]:-1)
    view.eco.sites=plots.map((p,i)=>seen(s,p)?s.eco.sites[i]:null)
    if(s.domains)view.domains=map.sanctums.map((p,i)=>seen(s,p)?s.domains[i]:null)
    return view
  }

  // A per-decision evaluator. Forecast both sides' actual income with
  // changes of ownership, never run an action or roll a supply refill.
  function superSiteValues(s,cost){
    if(s.side||s.phase!=='playing')return ()=>0
    const map=M.mapOf(s),left=Math.max(0,map.limit-s.round)
    // Control and future purchases grow less certain with each round.
    // Rivals collect on their turn before our next payment, even on the
    // last round. A loose cache, in contrast, pays exactly once, now.
    const cycles=n=>4*(1-.75**n)
    const held=cycles(left),denied=cycles(left+1)
    const stock={...M.ecoStock(s,0),gold:s.gold[0]}
    const results=new Map(),prior=[]
    let view
    const flow=(state,side)=>({...M.economy.production(state,side),gold:M.income(state,side)})
    const before=side=>prior[side]??=flow(view,side)
    // Gold buys immediate combat power. Other materials have resale
    // value, but avoiding an actual missing purchase is worth more.
    const scales={gold:24,wood:6,stone:6,metal:4,crystal:3,gem:3}
    const rate=t=>t==='gold'?1:(M.economy.prices(s,t,0).buy+M.economy.prices(s,t,0).sell)/2
    function gain(t,n,now=false){
      const available=stock[t]+(now?0:before(0)[t])
      const missing=Math.max(0,(cost[t]??0)-available)
      const value=t==='gold'?1.35:.7*rate(t)
      return value*n/(1+(available+n/2)/scales[t])+Math.min(n,missing)*rate(t)
    }
    return (u,p)=>{
      if(!u||u.side||u.guard||!p||!seen(s,p))return 0
      const k=M.villageKey(p)
      const hero=['yuno','vora'].includes(u.hero?.id)?u.hero.id:''
      const key=hero+k
      if(results.has(key))return results.get(key)
      const here=q=>q.x===p.x&&q.y===p.y&&(q.z??0)===(p.z??0)
      const village=M.atLayer(s,p.z)?.tiles[p.y]?.[p.x]==='v'&&s.villages[k]!==0
      const node=s.eco?map.economy.sources.findIndex(here):-1
      const plot=s.eco?map.economy.plots.findIndex(here):-1
      const building=s.eco?.sites[plot]
      const domain=s.domains?map.sanctums.findIndex(here):-1
      const cache=s.eco?.caches.find(here)
      const deposit=node>=0&&s.eco.owners[node]!==0
      const claim=domain>=0&&s.domains[domain]?.side!==0
      if(!village&&!deposit&&!claim&&!building?.side&&!cache)return 0
      if(M.wildAt?.(s,p))return 0
      view??=publicHoldings(s,map)
      cost??=reserve(s,map)
      const after={...view},losses=new Set()
      if(village){
        after.villages={...view.villages,[k]:0}
        losses.add(s.villages[k])
      }
      if(deposit||building?.side){
        const eco=after.eco={...view.eco}
        if(deposit){
          eco.owners=view.eco.owners.slice()
          eco.owners[node]=0
          losses.add(s.eco.owners[node])
        }
        if(building?.side){
          eco.sites=view.eco.sites.slice()
          eco.sites[plot]={type:building.type,side:0,level:1,branch:0}
          losses.add(building.side)
        }
        // The old palisade cannot boost the new owner's harvest network.
        if(M.fortLevel(s,p)){
          eco.forts={...eco.forts}
          M.clearFort(after,p)
        }
      }
      if(claim){
        after.domains=view.domains.slice()
        after.domains[domain]={side:0,level:1,branch:0}
        losses.add(s.domains[domain]?.side)
      }
      if(hero)after.units=view.units.map(v=>v.id===u.id?{...v,...point(p)}:v)
      let value=cache?gain(cache.type,cache.amount,true):0
      if(held&&losses.size){
        const next=flow(after,0)
        for(const t in next){
          const extra=next[t]-before(0)[t]
          if(extra>0)value+=gain(t,extra*held)
        }
      }
      // Value lost public production without assuming access to a rival's
      // private stockpile. A looted high-tier building resets to tier one.
      let denial=0
      for(const side of losses){
        if(!(side>0)||!s.fog&&M.defeated(s,side))continue
        const next=flow(after,side)
        for(const t in next){
          const lost=before(side)[t]-next[t]
          if(lost>0)denial+=lost*denied*(t==='gold'?.6:.32*rate(t))
        }
      }
      value=Math.min(26,value+Math.min(13,denial))
      results.set(key,value)
      return value
    }
  }

  function harvest(s,orders,map,own,foes,home,ordinary,cost){
    if(s.mission)return null
    if(foes.some(v=>distance(v,home)<=M.stats(v).reach+2))return null
    const value=superSiteValues(s,cost)
    let score=orders.style==='settler'||map.rules.city?2:4,choice
    if(ordinary.kind==='move'){
      const u=own.find(v=>v.id===ordinary.id)
      if(!u||!seen(s,ordinary)||M.lootAt?.(s,ordinary)||foes.some(v=>M.inReach(s,ordinary,v,M.stats(u).reach)))return null
      score+=value(u,ordinary)
    }
    for(const u of own){
      if(u.acted||u.guard||u.type==='leader'||!u.mp||M.missionReserved?.(s,u)||M.operationReserved?.(s,u))continue
      if(ordinary.kind==='move'&&ordinary.id!==u.id)continue
      const rank=M.stats(u)
      if(u.mp<rank.mp||foes.some(v=>M.inReach(s,u,v)))continue
      const places=M.moves(s,u.id,true)
      for(const p of places){
        const benefit=value(u,p)
        if(!benefit||s.fog&&!p.path.every(t=>seen(s,t)))continue
        const toll=M.defensePreview(s,u,p)?.damage??0
        if(toll>=u.hp)continue
        const waiting=foes.filter(v=>M.inReach(s,v,p))
        const danger=waiting.reduce((sum,v)=>{
          const d=distance(v,p)
          const target={...u,...point(p),hp:u.hp-toll}
          return sum+Math.max(0,...M.stats(v).attacks.filter(a=>a.reach>=d)
            .map(a=>M.expected(M.forecast(s,v,target,a).attacker)))
        },0)
        if(toll+danger>=u.hp*.65)continue
        const detour=ordinary.kind==='move'?distance(p,ordinary):0
        const val=benefit-detour*1.15-toll-danger*1.2-p.cost*.55
        if(val>score){score=val;choice={kind:'move',id:u.id,...point(p)}}
      }
    }
    return choice??null
  }

  function superEconomy(s,orders,ordinary){
    if(s.side||s.phase!=='playing'||!s.eco||!orders?.super||!ordinary||
      !['recruit','move','end'].includes(ordinary.kind))return null
    const map=M.mapOf(s)
    // Scripted campaigns have their own resource schedules and staging
    // orders. Preserve them and their gold reserves, including puzzle maps.
    if(!s.config&&(ordinary.kind!=='recruit'||s.round<=2||s.atlas!==3))return null
    if(map.rules?.puzzle&&!M.puzzleSolved(s,3))return null
    if(ordinary.kind==='recruit')return superRecruit(s,orders,ordinary)
    const own=s.units.filter(u=>!u.side)
    const home=own.find(u=>u.type==='leader')
    if(!home)return null
    const foes=s.units.filter(v=>v.side&&seen(s,v))
    if(s.fog)s={...s,units:s.units.filter(v=>!v.side||foes.includes(v))}
    const cost=reserve(s,map)
    return (ordinary.kind==='end'?protectSite(s,foes,cost):null)??
      sellForDefense(s,own,foes,home,cost)??harvest(s,orders,map,own,foes,home,ordinary,cost)
  }
  M.superEconomy=superEconomy
  M.superRecruit=superRecruit
  M.superSiteValues=superSiteValues
  M.superSiteValue=(s,u,p)=>superSiteValues(s)(u,p)
})()
