// Public state for turn-level control. Browser and replay workers use the
// same feature order. The dice and map id are never policy inputs.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const clip=x=>Math.round(10000*Math.max(-4,Math.min(4,x)))/10000
  function qSupported(s){
    if(s?.phase!=='playing'||s.side!==0||!s.config||!s.eco||s.fog||s.shifts||s.config.book||
       s.mission||s.quest||s.puzzles||s.wards?.length||s.gold.length<2||s.gold.length>3||![1,2].includes(s.config.size))return false
    const m=M.mapOf(s)
    return ['war','city'].includes(s.config.mode)&&m.realms?.length===1&&m.realms[0]===0&&!m.docks?.length
  }
  function qMask(plans){
    const seen=new Set()
    let mask=0
    for(const [i,plan] of plans.entries()){
      const key=plan.style+'/'+JSON.stringify(plan.action??null)
      if(seen.has(key))continue
      seen.add(key)
      mask|=1<<i
    }
    return mask
  }
  function qObserve(state,full=false){
    if(!qSupported(state))return null
    const s=M.strategyView(state),plans=M.qPlans(s,full),mask=qMask(plans)
    const board=M.ehpBoard(s,false),map=M.mapOf(s),c=s.config,rules=map.rules
    const progress=M.progress(s)
    const friendly=s.units.filter(u=>!u.side),hostile=s.units.filter(u=>u.side)
    const base=friendly.find(u=>u.type==='leader')
    const missing=rules.city?Math.max(0,rules.buildings-M.ecoCount(s,0)):0
    const project=rules.project!=='off'
    const stock=M.ecoStock(s,0)
    const x=[s.round/map.limit,(map.limit-s.round+1)/25,c.size-1,s.gold.length-2,c.difficulty-1,
      +rules.city,+(rules.victory==='leaders'),+project,+!!s.domains,missing/4,project?M.projectLevel(s,0)/3:0,
      progress.current/Math.max(1,progress.required),s.gold[0]/60,M.income(s,0)/15,M.recruitCells(s).length/5,
      ...['wood','gem','stone','metal','crystal'].map(key=>stock[key]/14),
      ...M.clans.map((_,i)=>Number(c.race===i)),...Array.from({length:4},(_,i)=>Number(M.time(s)===i))]
    // A third side keeps its own HP, threats and exposed commander.
    for(let i=0;i<3;i++){
      const t=board.teams[i],own=s.units.filter(u=>u.side===i)
      const lord=own.find(u=>u.type==='leader'),foes=i?friendly:hostile
      let danger=0,near=0,wounded=0,ranged=0
      for(const v of own){
        const r=M.stats(v)
        if(v.hp<r.hp*.5)wounded++
        if(r.reach>1)ranged++
      }
      if(lord)for(const v of foes){
        const gap=M.distance(lord,v),r=M.stats(v)
        if(gap<=r.reach)near++
        if(gap<=r.reach+r.mp)danger++
      }
      x.push((t?.hp??0)/350,(t?.actual??0)/100,(t?.potential??0)/175,
        own.length/8,wounded/5,ranged/5,lord?lord.hp/M.stats(lord).hp:0,
        danger/4,near/3,lord&&i&&base?M.distance(lord,base)/20:0,
        t?Object.values(s.villages).filter(v=>v===i).length/4:0)
    }
    const has=kind=>Number(plans.some(p=>p.action?.kind===kind||p.action?.op===kind))
    x.push(...['recruit','build','upgrade','capital','train','project','equip','use','move','domain'].map(has))
    for(const p of plans)x.push(Number(!!p.action))
    // Bounded shaping potential. Absent at terminal states. A change in
    // potential telescopes out of every complete discounted return.
    const phi=clip(.23*M.ehpSixScore(board)+.07*progress.current/Math.max(1,progress.required))
    if(!mask||!x.every(Number.isFinite)||!Number.isFinite(phi))throw Error('Invalid Q state')
    return {x:x.map(clip),mask,phi,plans,full}
  }
  Object.assign(M,{qSupported,qObserve,qMask})
})()
