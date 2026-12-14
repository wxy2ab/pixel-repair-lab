// Distil the multi-branch search into a single independent preview
// for each priority. No real random stream, search label or seed is input.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const actions=['build','upgrade','capital','heritage','project','fortify','buy','sell','craft','train',
    'recruit','use','equip','attack','skill','promote','loot','cache','village','mine','march']
  function strategyInputs(s,plan,before){
    const view=M.strategyFork(s,0xba21767f)
    const map=M.mapOf(view),action=plan.action
    const kind=action?.kind==='move'?plan.name:action?.op??action?.kind
    const initial=before??M.strategyParts(view)
    const prev=M.strategyBalance(initial)
    M.strategyTurn(view,plan)
    const live=view.phase==='playing'
    const raw=live?M.strategyParts(view):initial
    const {field,potential}=M.strategyBalance(raw)
    const features=[...actions.map(k=>Number(k===kind)),...M.frontStyles.map(k=>Number(k===plan.style)),
      Number(map.rules?.city??false),Number(map.rules?.victory==='leaders'),view.round/map.limit,
      s.gold[0]/45,(map.limit-s.round)/20,Number(view.phase==='won'),Number(view.phase==='lost'),
      field/500,potential/200,(field-prev.field)/160,(potential-prev.potential)/100,
      ...raw.map(v=>v/300),...raw.map((v,i)=>(v-initial[i])/100)]
    for(const side of [0,1]){
      const own=view.units.filter(u=>u.side===side),foes=view.units.filter(u=>u.side!==side)
      const leader=own.find(u=>u.type==='leader')
      const danger=leader?foes.filter(u=>M.distance(leader,u)<=M.stats(u).mp+M.stats(u).reach):[]
      const close=leader?danger.filter(u=>M.distance(leader,u)<=M.stats(u).reach):[]
      features.push(own.length/8,leader?leader.hp/M.stats(leader).hp:0,danger.length/4,close.length/3,
        own.filter(u=>u.hp<M.stats(u).hp*.35).length/3)
    }
    if(!features.every(Number.isFinite))throw Error('Nonfinite policy input')
    return features.map(x=>Math.round(10000*Math.max(-4,Math.min(4,x)))/10000)
  }
  function strategyRank(x,model=M.strategyModel){
    const {mean,scale,network}=model
    const z=x.map((v,i)=>Math.min(4,Math.max(-4,(v-mean[i])*scale[i])))
    let score=0
    for(const row of network){
      let h=row[x.length]
      for(let j=0;j<x.length;j++)h+=row[j]*z[j]
      score+=Math.tanh(h)*row[x.length+1]
    }
    return score
  }
  function strategyDecision(s){
    if(!M.strategyModel||!M.canSearchStrategy(s)||!s.eco)return null
    const view=M.strategyFork(s,0)
    const plans=M.strategyShortlist(view,6)
    if(!plans.length)return null
    const before=M.strategyParts(view).map(n=>Math.round(n*10000)/10000)
    const estimates=plans.map(p=>strategyRank(strategyInputs(view,p,before)))
    return plans[estimates.indexOf(Math.max(...estimates))]
  }
  Object.assign(M,{strategyInputs,strategyRank,strategyDecision})
})()
