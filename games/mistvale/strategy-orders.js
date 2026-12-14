// A branch chooses a priority (including keeping the treasury intact)
// and a formation. Continue one side's turn, recomputing every order
// after damage, a pickup or loss of a unit.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const byDistance=(p,army)=>Math.min(30,...army.map(u=>M.distance(p,u)))
  const code=a=>[a.kind,a.op,a.type,a.id,a.index,a.item,a.branch,a.x,a.y,a.target,a.attack,a.skill].join('/')
  function staff(s){
    const cells=M.recruitCells(s),side=s.side
    if(!cells.length)return []
    const foes=s.units.filter(u=>u.side!==side)
    if(!foes.length)return []
    const cell=cells.sort((a,b)=>byDistance(a,foes)-byDistance(b,foes))[0]
    return M.recruitTypes(s).filter(type=>M.stats(M.twilightUnit(s,{side,type})).cost<=s.gold[side])
      .map(type=>({kind:'recruit',type,...cell}))
  }
  function supply(s,only){
    if(s.side||!s.bag)return
    let best=-Infinity,chosen
    for(const item of only?[only]:Object.keys(s.bag)){
      if(!s.bag[item])continue
      for(const u of s.units){
        if(u.side||!M.usable(s,u,item))continue
        const kind=M.items[item].kind
        if(kind==='equip'&&u.gear)continue
        const r=M.stats(u)
        const n=kind==='equip'?10+r.reach*2+r.hp/7:
          item==='potion'||item==='aurora'?Math.min(21,r.hp-u.hp)*2+M.skillCap(u)-M.skillPoints(u):9
        if(n>best){chosen={kind,item,id:u.id};best=n}
      }
    }
    return chosen
  }
  function sites(s){
    const map=M.mapOf(s),side=s.side,targets=new Map(),picks={}
    const add=(p,name)=>targets.set(M.villageKey(p),name)
    map.economy.sources.forEach((p,i)=>{if(s.eco.owners[i]!==side)add(p,'mine')})
    for(const p of map.economy.villages)if(s.villages[M.villageKey(p)]!==side)add(p,'village')
    for(const p of s.eco.caches)add(p,'cache')
    if(!side)map.loot.forEach((p,i)=>{if(!s.taken.includes(i))add(p,'loot')})
    const foes=s.units.filter(u=>u.side!==side)
    for(const u of s.units)if(u.side===side&&!u.acted&&u.mp>0&&!u.guard){
      for(const p of M.moves(s,u.id,true)){
        const name=targets.get(M.villageKey(p))
        if(!name)continue
        const cost=p.cost+Math.max(0,4-byDistance(p,foes))+(u.type==='leader'?6:0)
        if(!picks[name]||picks[name].cost>cost)
          picks[name]={cost,action:{kind:'move',id:u.id,x:p.x,y:p.y,z:p.z??0}}
      }
    }
    return Object.entries(picks).map(([name,p])=>({name,action:p.action}))
  }

  // Training and live inference enumerate exactly the same legal candidates.
  // An action identical to the baseline stays in the first slot.
  function strategyChoices(state,baseline){
    // ecoAI uses seed only as a capital-path tie break. Make that choice
    // identical in the training worker and the browser, with no live roll.
    const s=M.strategyFork(state,0)
    const results=[],seen=new Set()
    function add(name,action,style='line'){
      if(!action||action.kind==='end'||seen.has(code(action)))return
      if(action.kind==='economy'&&!M.economy.quote(s,action))return
      results.push({name,action,style})
      seen.add(code(action))
    }
    const side=s.side
    add('base',baseline??M.ecoAI(s))
    const options=staff(s)
    for(const a of options)add('recruit',a)
    add('supply',supply(s))
    const order=(op,type,detail)=>add(op,{kind:'economy',op,type,...detail})
    for(const type of Object.keys(M.ecoBuildings))order('build',type)
    for(const [i,b] of s.eco.sites.entries())if(b?.side===side)
      for(const branch of b.branch?[b.branch]:[1,2])order('upgrade',b.type,{index:i,branch})
    for(const type of Object.keys(M.capitalPaths))order('capital',type)
    order('heritage',M.heritagePlan(s,side).type)
    for(const type of Object.keys(M.projects))order('project',type)
    for(const type of Object.keys(M.economy.courses)){
      for(const u of s.units){
        if(u.side!==side||u.hero||u.type==='leader')continue
        const n=results.length
        order('train',type,{id:u.id})
        if(results.length>n)break
      }
    }
    if(!side)for(const type of Object.keys(M.economy.recipes)){
      if(!s.bag?.[type])order('craft',type)
    }
    const foes=s.units.filter(u=>u.side!==side)
    for(const p of M.townSites(s)){
      if(p.side===side&&byDistance(p,foes)<=5)order('fortify',p.kind,{x:p.x,y:p.y,z:p.z})
    }
    const stock=M.ecoStock(s,side)
    for(const [type,n] of Object.entries(stock)){
      if(n<3)order('buy',type)
      if(n>=6)order('sell',type,{amount:3})
    }
    for(const p of sites(s))add(p.name,p.action)
    for(const style of ['line','spear','screen','wings','rally'])add('march',M.frontAction(s,style),style)
    return results
  }

  // A compact set for the inner tree. Different red replies can build,
  // recruit, heal or launch a direct attack. A tactical drill has no town.
  function strategyReplies(s){
    if(!s.eco)return (s.side?['spear','screen','wings']:['spear','line','rally']).map(style=>({name:style,style}))
    const eco=M.ecoAI(s),army=staff(s)
    const recruit=army.find(a=>M.stats(M.twilightUnit(s,{side:s.side,type:a.type})).reach>=3)??army[0]
    const heal=supply(s)
    return [{name:'breakthrough',style:'spear',action:recruit??heal??eco},
      {name:'balance',style:'line',action:eco??heal??recruit},
      {name:'hold',style:'screen',action:heal??recruit??eco}]
  }
  function strategyTurn(s,plan,record){
    const side=s.side
    let n=0
    const apply=a=>{
      if(++n>150||!M.act(s,a))throw Error('Invalid strategy command '+JSON.stringify(a))
      if(record)record.push(a)
    }
    if(plan.action)apply(plan.action)
    if(s.phase==='playing'&&s.side===side&&plan.action?.op==='craft'){
      const use=supply(s,plan.action.type)
      if(use)apply(use)
    }
    while(s.phase==='playing'&&s.side===side)apply(M.frontAction(s,plan.style))
    return n
  }
  Object.assign(M,{strategyChoices,strategyReplies,strategyTurn,strategySupplyOrder:supply})
})()
