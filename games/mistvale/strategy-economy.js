// Reserve combat strength for the private search evaluator. One fresh
// recruit is the reference unit (100), not a currency shown to the player.
;(() => {
  'use strict'
  const M=globalThis.MV
  const goods=['wood','stone','metal','gem','crystal']
  const zero=()=>({wood:0,stone:0,metal:0,gem:0,crystal:0,gold:0})
  const visible=(s,p)=>!s.fog||M.explored(s,p)
  const discount=n=>.77**n
  const duration=n=>(1-discount(n))/(1-.77)

  // Forecast enough time to muster, move out of the castle and fight.
  // Troops recruited this round start spent. A full field cap or a roster
  // with no legal recruits cannot turn even a huge treasury into troops.
  function muster(s,side,map,own,turns){
    const lord=own.find(u=>u.type==='leader')
    const room=!side&&map.fieldCap?map.fieldCap-own.length:Infinity
    if(!lord||room<=0||turns<2)return {slots:0,price:16}
    const roster=M.recruitTypes(s)??[]
    const costs=roster.map(type=>M.baseRank(M.twilightUnit(s,{side,type})).cost).filter(n=>n>0)
    if(!costs.length)return {slots:0,price:16}
    const price=costs.reduce((n,c)=>n+c,0)/costs.length
    const open=M.recruitCells(s).length
    const home=map.spawns.find(p=>p.side===side&&p.type==='leader')
    if(!open&&(!home||!visible(s,home)))return {slots:0,price}
    const delay=open?0:Math.max(1,Math.ceil(M.distance(lord,home)/M.stats(lord).mp))
    const future=Math.max(0,turns-delay-1)
    if(!open&&(!future||!M.neighbors(home.x,home.y,home.z??0)
        .some(p=>M.atLayer(s,p.z)?.tiles[p.y]?.[p.x]==='c')))return {slots:0,price}
    // Later openings are uncertain. Do not assume an unbounded supply
    // of empty ramparts as each reinforcement leaves the keep.
    const slots=(open||1)+1.5*.77*duration(future-1)
    return {slots:Math.min(room,slots)*discount(delay),price}
  }

  // Accumulate marginal demand, not the sum of every mutually exclusive
  // route. A course must have an unfilled slot, a recipe an eligible army.
  function outlets(s,side,own,map,turns,active){
    const E=M.economy,need=zero()
    const limits=M.townLimits(s),used=active?M.townCounts(s):{}
    const budget=key=>limits[key]?Math.max(0,turns*limits[key]-(used[key]??0)):Infinity
    const all=budget('actions')
    const quota=key=>Math.min(all,budget(key))
    const train=quota('train'),craft=quota('craft'),build=quota('build'),project=quota('project')
    const charge=cost=>{
      for(const k in cost)need[k]=Math.max(need[k],cost[k])
    }
    const sites=s.eco.sites,owned=sites.filter(b=>b?.side===side)
    const capital=M.capitalLevel(s,side),local=M.heritageLevel(s,side)
    const race=M.townRace(s,side),home=E.keep(s,side)
    const unlocked=t=>owned.some(b=>b.type===t.need&&(!t.branch||t.branch===b.branch)&&E.siteLevel(b)>=(t.level??1))&&
      (t.race===undefined||t.race===race)
    let lessons=0,recipes=0,works=0,projects=0
    const heroes=own.filter(u=>u.type==='leader'||u.hero)
    if(train){
      const slots=new Set()
      for(const course of Object.values(E.courses)){
        if(!unlocked(course))continue
        let eligible=false
        for(const u of own)if(!u.training?.[course.slot]&&(course.slot!=='temper'||u.gear)){
          slots.add(u.id+'-'+course.slot)
          eligible=true
        }
        if(eligible)charge(course.cost)
      }
      lessons=slots.size
      if(!side&&M.heroUpgrade)for(const u of heroes){
        const next=M.heroUpgrade(s,u)
        if(next?.methods.some(m=>m.id==='resources'||m.id==='both'&&u.hero?.xp>=next.xp)){
          charge(next.cost)
          lessons+=.35
        }
      }
    }
    if(craft&&!side&&s.bag)for(const [type,recipe] of Object.entries(E.recipes)){
      if(!unlocked(recipe)||M.items?.[type]?.heroOnly&&!heroes.length)continue
      charge(recipe.cost)
      recipes+=M.items?.[type]?.kind==='use'?.8:.5
    }
    if(build&&turns>1){
      for(const [i,p] of map.economy.plots.entries()){
        const b=sites[i]
        if((b?b.side:p.home)!==side||!visible(s,p)||E.invaded(s,p)||E.uncollected(s,p))continue
        if(!b){charge(M.ecoBuildings[p.type].cost);works++;continue}
        const level=E.siteLevel(b)+1,gate=M.buildingGate(s,b.type,level,side)
        if(level>M.buildingCap(s,b.type,side)||capital<gate.capital||local<gate.heritage)continue
        for(const branch of b.branch?[b.branch]:[1,2])charge(E.rankOf({type:b.type,branch,level}).cost)
        works++
      }
      if(home&&!E.invaded(s,home)){
        const city=s.eco.capitals?.[side]
        for(const path of city?[M.capitalPaths[city.type]]:Object.values(M.capitalPaths)){
          const stage=path.stages[capital-1]
          if(stage&&stage.need<=owned.length){charge(stage.cost);works++}
        }
        const stage=M.heritagePlan(s,side).stages[local]
        if(stage&&stage.need<=capital){charge(stage.cost);works++}
      }
    }
    if(project&&s.eco.projects){
      const stage=M.projectLevel(s,side)
      const route=s.eco.projects[side]?.type??map.rules.project
      if(stage<3)for(const type of route==='either'?['trade','beacon']:[route]){
        if(M.projects[type]&&E.projectReady(s,side,type,stage)){
          charge(M.projects[type].stages[stage].cost)
          projects=1
        }
      }
    }
    // Only option capacity. Already completed courses, purchased items and
    // building construction costs never enter the treasury as assets.
    const slots=Math.min(all,Math.min(train,lessons)+Math.min(craft,recipes)+
      Math.min(build,works,4,turns)+projects)
    return {need,trade:quota('trade'),slots}
  }

  // Promise output only as long as a location can reasonably be held.
  // Use the fort's actual on-capture hit, capped by the invader's HP.
  function security(s,side,ctx,sites,income){
    const {own,foes,unitValue}=ctx
    let defense=0
    for(const p of sites){
      if(p.side!==side)continue
      let attack,eta=3
      for(const u of foes){
        const d=M.distance(u,p),time=d/M.stats(u).mp
        if(time<eta){attack=u;eta=time}
      }
      if(!attack)continue
      const garrison=own.some(u=>M.distance(p,u)===0)
      const fort=M.defensePreview(s,attack,p)
      const risk=(1-eta/3)*(garrison?.38:1)
      if(fort)defense+=risk*.72*(unitValue?.(attack)??100)*fort.damage/Math.max(1,attack.hp)
      const loss=risk*(fort?.failed?.08:.68)
      if(p.kind==='building'){
        const output=M.economy.rankOf(s.eco.sites[p.index]).output
        for(const k in output)income[k]-=output[k]*loss
      }else income[p.type]-=p.amount*loss
    }
    return defense
  }

  // The two kinds of purchasing power compete for the same wallet.
  // Each material has at most one direct use or one liquidation price.
  function ledger(s,side,ctx){
    const {map,own,foes}=ctx
    const turns=Math.min(8,ctx.turns)
    if(!own.length||turns<=0||map.frontDrill||s.phase!=='playing')return null
    const active=side===s.side
    const hidden=!!side&&!!s.fog
    // A side switch must not copy or inspect combat RNG. Visible enemy
    // holdings are public, their private treasury in fog is not.
    const view=Object.assign(Object.create(s),{side,units:[...own,...foes]})
    if(hidden&&s.eco){
      view.eco=Object.assign(Object.create(s.eco),{
        sites:s.eco.sites.map((b,i)=>visible(s,map.economy.plots[i])?b:null),
        owners:s.eco.owners.map((owner,i)=>visible(s,map.economy.sources[i])?owner:-1),
        capitals:[],heritage:[],projects:null,
      })
      view.domains=s.domains?.map((d,i)=>visible(s,map.sanctums[i])?d:null)
      view.villages={}
      for(const p of map.economy.villages)if(visible(s,p)){
        const k=M.villageKey(p)
        view.villages[k]=s.villages[k]
      }
    }
    const army=muster(view,side,map,own,turns)
    const uses=s.eco?outlets(view,side,own,map,turns,active):{need:zero(),trade:0,slots:0}
    const ready=100*army.slots
    const capacity=ready+18*uses.slots
    const rate=100/army.price*(.31+.49*(1-Math.exp(-ready/120)))
    const income=s.eco?M.economy.production(view,side):zero()
    income.gold=hidden&&!s.eco?0:M.income(view,side)
    let defense=0
    if(s.eco){
      defense=security(view,side,ctx,M.townSites(view),income)
      const charter=view.eco.projects?.[side]
      const heal=charter?M.projects[charter.type].stages[charter.level-1].heal:0
      const clinic=M.cityBonus(view,side).healing
      if((heal||clinic)&&turns>Number(active)){
        let missing=0,casters=0
        for(const u of own){
          missing+=Math.max(0,M.stats(u).hp-u.hp)
          if(clinic&&M.abilities(u).some(id=>M.skills[id]?.kind==='heal'))casters++
        }
        defense+=Math.min(missing,heal*own.length+casters*clinic)*1.4
      }
    }
    if(!capacity)return {defense,value:()=>0}
    const prices=zero()
    const market=s.eco&&M.economy.has(view,side,'market')
    if(s.eco)for(const k of goods)prices[k]=M.economy.prices(view,k,side)
    // With a trade cap, never let a cheap extra log displace a sale of
    // more valuable gems. Treat a trade as at most five units.
    const order=s.eco&&Number.isFinite(uses.trade)
      ?goods.slice().sort((a,b)=>prices[b].sell-prices[a].sell):goods
    const funds=hidden?zero():{...zero(),...s.eco?.stocks[side],gold:s.gold[side]}
    // Current stock has already received this side's income. Non-active
    // sides collect before their next orders. The last payout has little
    // use if the only purchase would arrive after the deadline.
    const payments=Math.max(0,turns-Number(active)-(uses.slots?0:1))
    const receipts=duration(payments)*discount(active?1:.5)
    for(const k in income)funds[k]+=Math.max(0,income[k])*receipts
    function value(type,amount=0){
      let wallet=funds.gold+(type==='gold'?amount:0)
      if(s.eco){
        let trade=5*uses.trade
        for(const k of order){
          const n=funds[k]+(type===k?amount:0)
          const direct=Math.min(n,uses.need[k]),extra=Math.min(trade,n-direct)
          const {buy,sell}=prices[k]
          // The direct use of scarce materials is worth more than resale,
          // but never more than replacement. A cheaper market cannot
          // devalue materials the army already owns.
          wallet+=direct*Math.min(buy,sell+(market?1:.65))+extra*sell
          trade-=extra
        }
      }
      return -capacity*Math.expm1(-rate*wallet/capacity)
    }
    return {defense,value}
  }

  function strategyEconomy(s,side,ctx){
    const account=ledger(s,side,ctx)
    return account?account.defense+account.value():0
  }
  function strategyStockQuote(s,side,ctx){
    const account=ledger(s,side,ctx)
    if(!account)return ()=>0
    const start=account.value()
    return (type,amount)=>Number.isFinite(amount)&&amount>0&&(type==='gold'||goods.includes(type))
      ?account.value(type,amount)-start:0
  }
  function strategyStockGain(s,side,ctx,type,amount){
    return strategyStockQuote(s,side,ctx)(type,amount)
  }
  Object.assign(M,{strategyEconomy,strategyStockGain,strategyStockQuote})
})()
