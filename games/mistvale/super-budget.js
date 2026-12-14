// The macro policy chooses which of two legal budget policies to use.
// Only the fitted coefficients and these public observations run in a browser.
;(() => {
  'use strict'
  const M=globalThis.MV
  function features(s,a={},route={},width){
    const {rules={},limit,w}=M.mapOf(s),own=s.units.filter(u=>!u.side)
    const lord=own.find(u=>u.type==='leader')
    const visible=s.units.filter(u=>u.side&&!u.guard&&(!s.fog||M.explored(s,u)))
    const threat=lord?visible.filter(v=>M.distance(v,lord)<=M.stats(v).mp+M.stats(v).reach):[]
    const wounded=own.filter(u=>u.hp<.65*M.stats(u).hp)
    const income=M.income(s,0),stock=M.ecoStock(s,0)
    const early=s.round<=2
    const planned=route.goal??route.action??{}
    const cash=route.reserve?.gold??0
    const hasIncome=income>=10
    const basic=t=>['mill','quarry','market'].includes(t)
    const troops=a.kind==='recruit'||a.op==='train'
    const buy=route.action?.op==='buy'
    const delay=route.wait??0
    // The first 40 observations are the original policy's public ABI.
    const city=!!rules.city
    const old=[1,Number(early),Number(s.round>5),Number(city),(rules.difficulty??1)-1,
      s.gold.length-4,Math.min(1,own.length/10),Math.min(1,visible.length/10),
      Math.min(1,threat.length/2),Math.min(1,wounded.length/3),lord?1-lord.hp/M.stats(lord).hp:1,
      Math.min(1,income/20),Math.min(1,s.gold[0]/45),Number(stock.wood<4),Number(stock.stone<4),
      Math.min(1,M.ecoCount(s,0)/4),Number(limit-s.round<8),Number(early&&city),
      Number(troops),Number(a.op==='build'),Number(a.op==='upgrade'),Number(basic(a.type)),
      Number(basic(planned.type)),Number(planned.op==='capital'),Number(planned.op==='heritage'),
      Number(planned.type==='academy'),Number(planned.type==='haven'),Number(buy),Number(!route.action),
      Math.min(1,delay/3),Math.min(1,cash/20),Number(!hasIncome&&basic(a.type)),
      Number(buy&&s.gold[0]-cash<16),Number(early&&planned.op==='capital'),
      Number(troops&&(threat.length>0||visible.length>own.length)),
      Math.min(1,w/20),Number(own.length<=2),Number(visible.length>own.length),
      Number(early&&basic(a.type)),Number(early&&planned.type==='forge')]

    if(width===40)return old
    // Compare the output of candidate projects. For workshop upgrades,
    // remove the prior tier's output because production does not stack.
    const flow=M.economy.production(s,0)
    const clip=n=>Math.max(-1,Math.min(1,n))
    const output=cmd=>{
      if(cmd.op==='build')return M.ecoBuildings[cmd.type]?.output
      if(cmd.op==='upgrade'){
        const b=s.eco.sites[cmd.index]
        if(!b)return
        const next=M.economy.rankOf({...b,branch:cmd.branch??b.branch,level:M.economy.siteLevel(b)+1})
        const current=M.economy.rankOf(b).output
        return Object.fromEntries(Object.keys(flow).map(k=>[k,(next.output[k]??0)-(current[k]??0)]))
      }
      if(cmd.op==='capital')return M.capitalPaths[cmd.type]?.stages[M.capitalLevel(s)-1]?.output
      if(cmd.op==='heritage')return M.heritagePlan(s).stages[M.heritageLevel(s)]?.output
    }
    const field=output(a)??{},plan=output(planned)??{}
    const change=k=>(field[k]??0)-(plan[k]??0)
    const shortage=k=>Math.max(0,5-stock[k]-flow[k])/5
    const remaining=Math.max(0,limit-s.round)
    const due=city&&M.ecoCount(s,0)<rules.buildings
    const slots=M.townLimits(s).actions
    const tight=slots&&M.townCounts(s).actions+1>=slots
    const pressure=threat.length>0
    const funds=s.gold[0]-cash
    const basicField=basic(a.type)
    const blocks=Object.entries(route.reserve??{}).some(([k,n])=>k!=='gold'&&
      stock[k]-(M.ecoBuildings[a.type]?.cost[k]??0)<n)
    const hp=army=>army.reduce((n,u)=>n+u.hp,0)
    const margin=clip((hp(own)-hp(visible))/160)
    return old.concat([
      Number(a.type==='mill'),Number(a.type==='quarry'),Number(a.type==='academy'),
      Number(planned.type==='mill'),Number(planned.type==='quarry'),Number(planned.type==='market'),
      Number(planned.op==='upgrade'),Number(planned.op==='build'),Number(tight),
      Number(due),Number(due&&a.op==='build'&&planned.op!=='build'),
      Number(due&&planned.op==='build'&&a.op!=='build'),Number(basicField&&pressure),
      Number(blocks),Number(basicField&&blocks),Number(basicField&&buy),Number(basicField&&!rules.city),
      Number(basicField&&planned.op==='heritage'),Number(basicField&&planned.op==='capital'),
      Number(pressure&&planned.op==='heritage'),Number(pressure&&buy),
      Number(pressure&&planned.op==='capital'),Number(troops&&buy),Number(buy&&due),
      margin,clip(funds/24),clip((funds+income-16)/16),clip(remaining/12),
      shortage('wood'),shortage('stone'),clip((flow.wood-flow.stone)/5),
      ...['gold','wood','stone','metal','gem','crystal'].map(k=>clip(change(k)/3)),
      ...['wood','stone','metal','gem'].map(k=>clip(change(k)/3)*shortage(k)),
      clip((change('gold')+change('wood')+change('stone'))/4)*Number(tight),
      Number(planned.type==='forge'&&flow.metal>0),Number(planned.type==='academy'&&stock.gem<2),
      Number(pressure&&own.length<=3),Number(pressure&&wounded.length>0),
    ])
  }

  function choose(s,weights,a,route){
    if(!weights)return 0
    const x=features(s,a,route,weights.length)
    if(x.length!==weights.length)return 0
    return weights.reduce((v,n,i)=>v+n*x[i],0)
  }

  // Both branches respect objective reserves and explicit hero permissions.
  // The field budget uses existing stock for immediate basics, incl. units
  // and cheap production. The development budget prices a two-step route.
  function optional(s,orders,a){
    if(!s.config||!s.eco||s.mission||s.side||s.phase!=='playing')return false
    const r=M.mapOf(s).rules
    if(r.puzzle&&!M.puzzleSolved(s,3)||r.project&&r.project!=='off'&&M.projectLevel(s)<3)return false
    if(a.kind==='recruit')return true
    if(a.kind!=='economy'||!['build','upgrade','capital','heritage','train'].includes(a.op))return false
    return !['armory','hall'].includes(a.type)&&!(a.op==='train'&&orders.heroMode!=='full'&&
      s.units.some(u=>u.id===a.id&&(u.hero||u.type==='leader')))
  }

  function fieldBudget(s,orders,a,route,w=M.budgetWeights){
    if(!orders?.super||!a||!optional(s,orders,a))return null
    if(!w||!route)return null
    if(w.length!==40){
      // The fitted comparison covers only a distinct, funded development
      // goal. Keep hard vetoes, training refinements and unsupported cases.
      if(M.budgetEnabled===false||!route.goal)return null
      if(route.action&&['kind','op','type','branch','id','index'].every(k=>a[k]===route.action[k]))return null
    }
    // No future income can be collected on the last turn.
    if(!route.action&&s.round===M.mapOf(s).limit)return null
    if(a.op==='train'&&M.townLimits(s).actions&&route.action)return null
    if(!(choose(s,w,a,route)>0))return null
    const basics=a.kind==='recruit'||a.op==='train'
    const reason=basics?{
      zh:'结合兵力和可见敌情，先用现有资源补强队伍。',
      en:'Given troop strength and visible opposition, reinforce with current supplies.'}:{
      zh:'根据库存和每回合收入，优先完成当前能负担的建设。',
      en:'Current reserves and income favor a building we can afford now.'}
    return {action:a,reason}
  }
  Object.assign(M,{budgetFeatures:features,fieldBudget,optionalBudget:optional,budgetValue:choose})
})()
