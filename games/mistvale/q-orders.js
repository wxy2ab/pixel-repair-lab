// Persistent action indices for turn-level Q learning. The first order is
// optional. The formation controller replans the remaining moves after
// every real command, including after a miss or a defeated commander.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const labels=Object.freeze(['balance','muster','assault','guard','claim','supply','invest','train'])
  function qPlans(state,full=false){
    if(state.phase!=='playing'||!state.eco||state.fog)return []
    const s=M.strategyFork(state,0)
    const [attack,balance,hold]=M.strategyReplies(s)
    const choices=M.strategyChoices(s,balance.action)
    const pick=name=>choices.find(p=>p.name===name)?.action
    // strategyChoices deduplicates orders. Inspect the concrete order, too:
    // an affordable upgrade can already be in the baseline slot.
    const order=(op,type)=>choices.find(({action:a})=>
      a.kind==='economy'&&a.op===op&&(!type||type===a.type))?.action
    const recruit=attack.action?.kind==='recruit'?attack.action:undefined
    const item=['equip','use'].includes(hold.action?.kind)?hold.action:undefined
    const domain=M.domainAI?.(s)
    const claim=(domain?.kind==='move'?domain:null)??pick('village')??pick('mine')??pick('loot')??pick('cache')
    const defense=order('capital','citadel')??order('fortify')??recruit??item
    const invest=order('project')??(domain?.kind==='domain'?domain:null)??order('build')??
      order('capital','guild')??order('upgrade')??balance.action
    const train=order('train','flurry')??order('train','focus')??order('train')??
      order('heritage')??order('upgrade','academy')??order('build','academy')??order('capital')
    const plan=(id,style,action)=>({name:labels[id],style,...(action?{action}:{})})
    // In the full game keep purchases, captures, promotions, field orders
    // and task handling available after each chosen strategic opening.
    if(full)return [
      plan(0,'balanced'),
      plan(1,'balanced',recruit),
      plan(2,'raider'),
      plan(3,'warden'),
      plan(4,'settler',claim),
      plan(5,'balanced',item??order('craft','potion')??order('craft')??order('build','forge')),
      plan(6,'balanced',invest),
      plan(7,'balanced',train),
    ]
    return [
      balance,
      plan(1,'line',recruit??attack.action),
      plan(2,'spear'),
      plan(3,'screen',defense),
      plan(4,'wings',claim),
      plan(5,'rally',item??order('craft','potion')??order('craft')??order('build','forge')),
      plan(6,'wings',invest),
      plan(7,'line',train),
    ]
  }
  Object.assign(M,{qPlans,qPlanNames:labels})
})()
