// Replan after each order. Forecasts only use current production and scouted
// threats. No speculative captures, random drops or opponent orders.
;(() => {
  'use strict'
  const M=globalThis.MV??={}
  const known=(s,p)=>!s.fog||M.explored(s,p)
  const order=(op,type,detail)=>({kind:'economy',op,type,...detail})
  const stock=s=>({...M.ecoStock(s),gold:s.gold[0]})
  const entries=Object.entries
  const plus=(a,b,f=1)=>{
    const result={...a}
    for(const [k,n] of entries(b))result[k]=(result[k]??0)+n*f
    return result
  }
  function enabled(s,map){
    if(!s.eco||s.side||s.phase!=='playing')return false
    if(s.config)return !map.rules?.puzzle||M.puzzleSolved(s,3)
    // Preserve bespoke construction timetables, tribute and opening orders.
    return s.atlas===3&&s.round>2&&!s.mission&&!map.works&&!map.reserve&&!map.sealSupply&&
      map.mission!=='foundry'&&map.front!=='trade'&&
      !(s.campaign==='tide'&&[5,8,10,11].includes(s.chapter))
  }
  function projects(s){
    if(!s.eco.projects||M.projectLevel(s)>=3)return []
    const mode=s.eco.projects[0]?.type??M.mapOf(s).rules?.project
    return mode==='either'?['trade','beacon']:[mode]
  }
  // Cheap demand estimate for scouts. Do not invoke the search while
  // considering individual hexes.
  function superInvestmentCost(s){
    if(!enabled(s,M.mapOf(s)))return null
    const budget=stock(s),production=M.economy.production(s)
    const demand=projects(s).map(type=>{
      const level=M.projectLevel(s),stage=M.projects[type].stages[level]
      if(M.economy.projectReady(s,0,type,level))return stage.cost
      const b=s.eco.sites.find(b=>b?.side===0&&b.type===stage.need)
      const plan=M.ecoBuildings[stage.need]
      return plus(stage.cost,b?plan.choices[0].cost:plan.cost)
    })
    if(!demand.length){
      const heritage=M.heritagePlan(s).stages[M.heritageLevel(s)]
      if(heritage&&heritage.need<=M.capitalLevel(s))return heritage.cost
      const capital=s.eco.capitals?.[0]
      return M.capitalPaths[capital?.type??'guild'].stages[M.capitalLevel(s)-1]?.cost
    }
    const short=cost=>entries(cost).reduce((a,[k,n])=>a+Math.max(0,n-budget[k]-production[k]),0)
    return demand.sort((a,b)=>short(a)-short(b))[0]
  }
  function army(s,orders){
    const own=s.units.filter(u=>!u.side)
    const lord=own.find(u=>u.type==='leader'),keep=M.economy.keep(s,0)
    const foes=s.units.filter(u=>u.side&&!u.guard&&known(s,u))
    const danger=foes.some(v=>[lord,keep].some(p=>p&&M.distance(v,p)<=M.stats(v).mp+M.stats(v).reach))
    const eligible=own.filter(u=>orders.heroMode==='full'||(!u.hero&&u!==lord))
    const plan=M.heritagePlan(s)
    const supporters=own.filter(u=>{
      if(plan.type==='dawnBastion')return own.some(v=>u!==v&&M.distance(u,v)===1)
      if(plan.type==='skySpire')return M.stats(u).reach>1
      if(plan.type==='duskCrypt')return M.time(s)>=2
      const terrain=M.atLayer(s,u.z).tiles[u.y][u.x]
      return ({groveOak:'f',forgeVault:'hkc',tideReef:'wb'})[plan.type]?.includes(terrain)
    }).length
    const ranks=own.map(u=>M.stats(u))
    const uncovered=foes.filter(v=>!ranks.some(r=>r.attacks.some(a=>M.matchup(a,v)>=15))).length
    const magic=foes.filter(v=>M.stats(v).attacks[0].magic).length>foes.length/2
    const weapons=eligible.filter(u=>!u.training?.skill).map(u=>M.stats(u).attacks[0])
    // Flurry adds a strike, focus adds two points to every hit.
    const flurry=weapons.reduce((sum,a)=>sum+a.damage-2*a.strikes,0)
    return {danger,plan,supporters,magic,flurry,eligible,discipline:own.filter(u=>u.training?.discipline).length,
      injured:own.filter(u=>u.hp<M.stats(u).hp*.75).length,
      healers:own.filter(u=>M.abilities(u).some(id=>M.skills[id]?.kind==='heal')).length,
      gear:eligible.filter(u=>!u.gear).length,lessons:eligible.filter(u=>!u.training?.discipline).length,
      needArmy:own.length<4||foes.length>own.length+2||uncovered>2,
      size:own.length,guard:orders.style==='warden'}
  }

  // Ask the engine for structurally possible orders independently of today's
  // cash and action limits. Fill *only* the forecast ledger. A live order
  // still has to pass a second, unmodified quote.
  function options(s,context){
    const {team,rules,orders}=context
    const rich={...s,gold:[1e6,...s.gold.slice(1)],eco:{...s.eco,used:0,built:false,
      counts:{build:0,train:0,craft:0,trade:0,project:0},
      stocks:[Object.fromEntries(Object.keys(M.ecoStock(s)).map(k=>[k,1e6])),...s.eco.stocks.slice(1)]}}
    const list=[]
    const add=(action,stage,old,utility=0)=>{
      const q=M.economy.quote(rich,action)
      if(!q||q.p&&!known(s,q.p))return
      list.push({action,q,cost:q.cost,name:stage.name,effect:stage.effect,delta:plus(stage.output,old?.output??{},-1),utility})
    }
    for(const type of projects(s)){
      const stages=M.projects[type].stages,level=M.projectLevel(s)
      // Signing a charter locks its final two stages. Price their rare
      // ingredients too, even when they fall beyond the two-order search.
      let risk=0
      if(!level&&projects(s).length===2){
        const later=plus(stages[1].cost,stages[2].cost)
        const available=plus(context.future,stages[0].output,2)
        for(const k of ['gem','metal','crystal'])
          risk+=Math.max(0,(later[k]??0)-available[k])*context.prices[k]
      }
      add(order('project',type),stages[level],null,150-risk)
    }
    const level=M.capitalLevel(s),local=M.heritageLevel(s)
    const traditions=team.plan.stages
    if(local<3){
      const stage=traditions[local],old=traditions[local-1]
      const extra=stage.amount-(old?.amount??0)
      add(order('heritage',team.plan.type,{level:local+1}),stage,old,
        (team.supporters+.25*team.size)*extra*.66+team.discipline*2)
    }
    if(level<4)for(const [type,plan] of entries(M.capitalPaths)){
      const stage=plan.stages[level-1],old=plan.stages[level-2]
      const bonus=plus(stage.bonus,old?.bonus??{},-1)
      // This bonus augments a healing cast, never passive regeneration.
      const healing=bonus.healing*Math.min(team.injured,team.healers*3)*4
      const shield=bonus.guard*(team.danger?4:team.guard?2:.8)+bonus.damage*team.size*3
      add(order('capital',type,{level:level+1}),stage,old,healing+shield+5)
    }
    for(const [type,stage] of entries(M.ecoBuildings)){
      if(['armory','hall'].includes(type)&&orders.heroMode!=='full')continue
      const utility=type==='academy'?Math.min(10,team.lessons*2):type==='forge'?Math.min(9,team.gear*2):
        type==='sanctum'&&!team.healers?6:0
      const required=rules?.city&&M.ecoCount(s)<rules.buildings
      add(order('build',type),stage,null,utility+(required?38:0))
    }
    s.eco.sites.forEach((b,index)=>{
      if(b?.side!==0||M.economy.siteLevel(b)>=M.buildingCap(s,b.type)||
        ['armory','hall'].includes(b.type)&&orders.heroMode!=='full')return
      const type=b.type,level=M.economy.siteLevel(b)+1
      for(const branch of b.branch?[b.branch]:[1,2]){
        const action=order('upgrade',type,{branch,level,index})
        const specialty=team.plan.specialty===type?level:0
        const benefit=type==='academy'?team.lessons:type==='forge'?team.gear:0
        const skills=type==='academy'&&level===2?Math.max(-7,Math.min(7,team.flurry*(branch===1?1:-1))):0
        add(action,M.economy.rankOf(action),M.economy.rankOf(b),specialty+Math.min(8,benefit)+skills)
      }
    })
    return list
  }
  function advance(s,step){
    const eco={...s.eco},q=step.q
    for(const [key,value] of [['projects',q.project],['capitals',q.capital],['heritage',q.heritage],['sites',q.site]]){
      if(!value)continue
      eco[key]=[...(eco[key]??[])]
      eco[key][q.site?q.index:0]=value
    }
    return {...s,eco}
  }

  // Schedule each step against the remaining allowance this round, and
  // re-open work slots only at the next income tick. Compare buying a
  // missing input with waiting for it to arrive naturally.
  function schedule(s,state,step,ctx){
    const {action,cost,utility,delta}=step
    const group=action.op==='project'?'project':'build'
    const {limits,prices,turns}=ctx
    const bound=(k,n)=>limits[k]&&n>limits[k]
    const wait=Math.min(4,turns-state.elapsed)
    let best=null
    for(let t=0;t<=wait;t++){
      const elapsed=state.elapsed+t,counts=t?{trade:0,actions:0,build:0,project:0}:state.counts
      if(bound(group,counts[group]+1)||bound('actions',counts.actions+1))continue
      const after=plus(plus(state.cash,state.flow,t),cost,-1)
      const buys=[],payment={...cost}
      for(const [k,n] of entries(after)){
        if(k==='gold'||n>=0)continue
        // A material bought at this step must be reserved as gold, not as
        // inventory. A market opened on the first step changes later prices.
        const price=M.economy.prices(s,k).buy
        payment[k]+=n
        payment.gold=(payment.gold??0)-n*price
        for(let amount=-n;amount>0;){
          const batch=amount>=5?5:amount>=3?3:1
          buys.push(order('buy',k,{amount:batch}))
          amount-=batch
        }
        after.gold+=n*price
        after[k]=0
      }
      if(after.gold<0||bound('trade',counts.trade+buys.length)||bound('actions',counts.actions+1+buys.length))continue
      const urgent=action.op==='project'||action.op==='build'&&ctx.rules?.city&&utility>=38
      const basic=buys.some(b=>b.type==='wood'||b.type==='stone')
      if(basic&&turns-elapsed>3&&action.op!=='project'&&(!urgent||after.gold<ctx.floor))continue
      // Do not pay a merchant for readily replenished materials when a
      // single income tick clears the shortfall and no deadline is near.
      if(buys.length&&turns-elapsed>2&&buys.every(b=>state.flow[b.type]>0&&
        cost[b.type]<=state.cash[b.type]+state.flow[b.type]*(t+1)))continue
      if(!urgent&&buys.length&&(!s.config||counts.trade+buys.length>2))continue
      if(!urgent&&after.gold<ctx.floor&&after.gold<state.cash.gold+t*state.flow.gold)continue
      // Value the *increment* over the previous tier. An additional mine
      // of a resource already in surplus has little resale value.
      const value=k=>k==='gold'?1:prices[k]*(state.cash[k]>12||state.flow[k]>=4?.16:state.flow[k]? .42:.75)
      const ticks=Math.min(7,turns-elapsed)
      // Price scarce inputs up to the actual shortfall. A gem with no
      // near-term use should not be valued at its buy price for seven turns.
      const gain=entries(delta).reduce((sum,[k,n])=>{
        if(k==='gold'||n<=0)return sum+n*value(k)*ticks
        const demand=ctx.needs[k]??0
        const useful=Math.min(n*ticks,Math.max(0,demand-after[k]-state.flow[k]*2))
        const surplus=Math.min(value(k),M.economy.prices(s,k).sell*.35)
        return sum+useful*prices[k]+(n*ticks-useful)*surplus
      },0)
      const outlay=entries(cost).reduce((a,[k,n])=>a+n*value(k),0)
      const premium=(payment.gold??0)-(cost.gold??0)-buys.reduce((a,b)=>a+b.amount*value(b.type),0)
      const score=(utility+gain-outlay-premium)/(1+.3*elapsed)
      if(!best||score>best.score)best={cash:after,flow:plus(state.flow,delta),elapsed,score,buys,payment,
        counts:{...counts,[group]:counts[group]+1,trade:counts.trade+buys.length,actions:counts.actions+1+buys.length}}
      if(!buys.length)break
    }
    return best
  }
  // Only keep the best continuation of each opening. Compare two complete
  // orders, including unlocked specializations and the time until the second
  // can actually be paid for. Recompute the plan when the board changes.
  function routes(s,start,ctx){
    let best=null
    for(const first of options(s,ctx)){
      const state=schedule(s,start,first,ctx)
      if(!state)continue
      const next=advance(s,first)
      let route={first,state,score:state.score}
      for(const second of options(next,ctx)){
        const follow=schedule(next,state,second,ctx)
        if(!follow||follow.score<=0)continue
        const score=state.score+.7*follow.score
        if(score>route.score)route={first,state,second,follow,score}
      }
      if(!best||route.score>best.score)best=route
    }
    return best
  }
  function bill(s,a){
    if(a.kind==='recruit')return {gold:M.stats(M.twilightUnit(s,{type:a.type,side:0})).cost}
    if(a.kind==='domain'){
      // The domain catalog is private. Replay only its payment and upgrade
      // on an isolated ledger to measure the exact opportunity cost.
      const next={...s,gold:[...s.gold],domains:s.domains.map(d=>d&&{...d}),eco:{...s.eco,
        counts:s.eco.counts&&{...s.eco.counts},stocks:[{...M.ecoStock(s)},...s.eco.stocks.slice(1)]}}
      return M.domainAct(next,a,[])?plus(stock(s),stock(next),-1):null
    }
    const q=a.kind==='economy'&&M.economy.quote(s,a)
    return q?plus(q.cost,{gold:-(q.gold??0)}):null
  }
  function budget(route,flow){
    const {state,follow}=route
    const reserve={...state.payment}
    if(follow){
      for(const [k,n] of entries(follow.payment)){
        const extra=n-state.flow[k]*(follow.elapsed-state.elapsed)
        if(extra>0)reserve[k]=(reserve[k]??0)+extra
      }
    }
    for(const k in reserve){
      reserve[k]-=flow[k]*state.elapsed
      if(reserve[k]<=0)delete reserve[k]
    }
    return reserve
  }
  function explain(route,action,reserve){
    const {first,state,second,follow}=route
    const key=entries(first.delta).sort((a,b)=>b[1]-a[1])[0]
    const reason=lang=>{
      const zh=lang==='zh',label=first.name[lang]
      const turns=n=>n===1?'one turn':n+' turns'
      const eta=state.elapsed?zh?'约 '+state.elapsed+' 回合后':'in about '+turns(state.elapsed):zh?'本回合':'this turn'
      const purpose=!action?(zh?'预留资源，':'Save resources to '):
        action.op==='buy'?(zh?'补购'+M.ecoResourceNames[action.type].zh+'，':'Buy '+M.ecoResourceNames[action.type].en+' to '):''
      let line=zh?purpose+eta+'完成'+label+'。':purpose+(purpose?'finish ':'Finish ')+label+' '+eta+'.'
      if(first.action.op==='heritage')line+=(zh?'':' ')+first.effect[lang]+(zh?'。':'.')
      else if(first.action.op==='project')line+=zh?'推进城市目标。':' Advance the city objective.'
      else if(key?.[1]>0){
        const resource=key[0]==='gold'?(zh?'金币':'gold'):M.ecoResourceNames[key[0]][lang]
        line+=zh?'每回合'+resource+' +'+key[1]+'。':' '+resource+' +'+key[1]+' per turn.'
      }
      if(second){
        const delay=follow.elapsed-state.elapsed
        line+=zh?(delay?'再过 '+delay+' 回合':'接着')+'建设'+second.name.zh+'。':
          ' Follow with '+second.name.en+(delay?' after '+turns(delay):'')+'.'
      }
      return line
    }
    return {action,reason:{zh:reason('zh'),en:reason('en')},reserve,wait:state.elapsed,goal:first.action}
  }
  function lesson(s,team,reserve){
    const money=stock(s)
    let pick=null
    for(const u of team.eligible){
      if(M.operationReserved?.(s,u)||M.missionReserved?.(s,u))continue
      const rank=M.stats(u),attack=rank.attacks[0],hurt=u.hp<rank.hp*.7
      const course={vigor:hurt?22:7,march:rank.mp<6?9:4,flurry:attack.damage,focus:attack.strikes*2,
        aimcraft:rank.critSpecialist?12:6,warding:team.magic?11:4,ironhide:team.magic?4:11}
      for(const [type,value] of entries(course)){
        if(pick&&value<=pick.value)continue
        const action=order('train',type,{id:u.id}),q=M.economy.quote(s,action)
        if(!q||entries(q.cost).some(([k,n])=>money[k]-n<(reserve[k]??0)))continue
        const {name,effect}=M.economy.courses[type]
        pick={action,value,reason:{zh:'用结余训练'+name.zh+'。'+effect.zh+'。',
          en:'Spend surplus on '+name.en+'. '+effect.en+'.'}}
      }
    }
    return pick
  }
  function superInvestment(s,orders,candidate){
    if(!orders?.super||!candidate||!enabled(s,M.mapOf(s)))return null
    if(!['recruit','domain','economy','end'].includes(candidate.kind))return null
    const {kind,op}=candidate
    if(op==='fortify'||['hall','armory'].includes(candidate.type))return null
    const team=army(s,orders),map=M.mapOf(s)
    if(kind==='recruit'&&(team.danger||team.needArmy||!s.config))return null
    if(op==='sell'&&team.danger)return null
    const manual=op==='train'&&orders.heroMode!=='full'&&s.units.some(u=>u.id===candidate.id&&(u.hero||u.type==='leader'))
    const cash=stock(s),flow={...M.economy.production(s),gold:M.income(s,0)}
    const start={cash,flow,counts:M.townCounts(s),elapsed:0}
    const prices=Object.fromEntries(Object.keys(M.ecoStock(s)).map(k=>[k,M.economy.prices(s,k).buy]))
    const ctx={team,orders,prices,turns:map.limit-s.round,rules:map.rules,limits:M.townLimits(s),
      future:plus(cash,flow,3),floor:team.danger||team.needArmy?18:s.config?12:16}
    ctx.needs={wood:6,stone:5,metal:3}
    const goal=superInvestmentCost(s)
    for(const [k,n] of entries(goal??{}))ctx.needs[k]=Math.max(ctx.needs[k]??0,n)
    const route=routes(s,start,ctx)
    const structural=['build','upgrade','capital','heritage'].includes(op)
    // A surplus lesson still consumes a shared town action. Protect all
    // purchases and construction in the chosen route scheduled for today.
    const today=route?.follow?.elapsed===0?route.follow:route?.state
    const blocked=route?.score>=5&&today.elapsed===0&&kind!=='recruit'&&
      ctx.limits.actions&&today.counts.actions>=ctx.limits.actions
    if(!blocked&&op==='train'&&team.eligible.length){
      const spare=route?.score>=5?budget(route,flow):{}
      const course=lesson(s,team,spare)
      if(course)return course
    }
    if(!route||route.score<5){
      if(manual)return {action:null,reason:{zh:'保留英雄培养决定。',en:'Leave hero training to the player.'}}
      if(!structural)return null
      return {action:null,reason:{zh:'建设回报不足，保留资源应战。',en:'The upgrade would pay off too late. Save resources for battle.'}}
    }
    const {first,state,second}=route
    const reserve=budget(route,flow)
    const action=state.elapsed?null:state.buys[0]??first.action
    const objective=[first,second].some(x=>x?.action.op==='project')
    if(!manual&&!structural&&kind!=='end'&&op!=='project'&&op!=='buy'){
      const cost=bill(s,candidate)
      if(!cost)return null
      // Pay for a useful field order when it leaves the entire route
      // affordable. Emergency recruits and fortifications took priority above.
      const left=plus(cash,cost,-1)
      const stalls=entries(reserve).some(([k,n])=>left[k]<n&&left[k]<cash[k])
      if(!stalls&&!blocked&&(!objective||!action))return null
      if(!blocked&&!objective&&(team.danger||kind==='domain'||kind==='recruit'&&team.size<7))return null
    }
    if(!action&&kind==='end')return null
    if(action&&!M.economy.quote(s,action))return null
    return explain(route,action,reserve)
  }
  Object.assign(M,{superInvestment,superInvestmentCost})
})()
