// The macro policy chooses which of two legal budget policies to use.
// Only the fitted coefficients and these public observations run in a browser.
;(() => {
  'use strict'
  const M=globalThis.MV
  function features(s,a={},route={}){
    const {rules,limit,w}=M.mapOf(s),own=s.units.filter(u=>!u.side)
    const lord=own.find(u=>u.type==='leader')
    const visible=s.units.filter(u=>u.side&&!u.guard&&(!s.fog||M.explored(s,u)))
    const threat=visible.filter(v=>M.distance(v,lord)<=M.stats(v).mp+M.stats(v).reach)
    const wounded=own.filter(u=>u.hp<.65*M.stats(u).hp)
    const income=M.income(s,0),stock=M.ecoStock(s)
    const early=s.round<=2
    const planned=route.goal??route.action??{}
    const cash=route.reserve?.gold??0
    const hasIncome=M.income(s,0)>=10
    const basic=t=>['mill','quarry','market'].includes(t)
    const troops=a.kind==='recruit'||a.op==='train'
    const buy=route.action?.op==='buy'
    const delay=route.wait??0
    return [1,Number(early),Number(s.round>5),Number(rules.city),rules.difficulty-1,
      s.gold.length-4,Math.min(1,own.length/10),Math.min(1,visible.length/10),
      Math.min(1,threat.length/2),Math.min(1,wounded.length/3),1-lord.hp/M.stats(lord).hp,
      Math.min(1,income/20),Math.min(1,s.gold[0]/45),Number(stock.wood<4),Number(stock.stone<4),
      Math.min(1,M.ecoCount(s,0)/4),Number(limit-s.round<8),Number(early&&rules.city),
      Number(troops),Number(a.op==='build'),Number(a.op==='upgrade'),Number(basic(a.type)),
      Number(basic(planned.type)),Number(planned.op==='capital'),Number(planned.op==='heritage'),
      Number(planned.type==='academy'),Number(planned.type==='haven'),Number(buy),Number(!route.action),
      Math.min(1,delay/3),Math.min(1,cash/20),Number(!hasIncome&&basic(a.type)),
      Number(buy&&s.gold[0]-cash<16),Number(early&&planned.op==='capital'),
      Number(troops&&(threat.length>0||visible.length>own.length)),
      Math.min(1,w/20),Number(own.length<=2),Number(visible.length>own.length),
      Number(early&&basic(a.type)),Number(early&&planned.type==='forge')]
  }

  function choose(s,weights,a,route){
    const x=features(s,a,route)
    if(x.length!==weights?.length)return 0
    return x.reduce((v,n,i)=>v+n*weights[i],0)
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

  function fieldBudget(s,orders,a,route){
    if(!orders?.super||!a||!optional(s,orders,a))return null
    const w=M.budgetWeights
    if(!w||!route||choose(s,w,a,route)<=0)return null
    // No future income can be collected on the last turn.
    if(!route.action&&s.round===M.mapOf(s).limit)return null
    if(a.op==='train'&&M.townLimits(s).actions&&route.action)return null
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
