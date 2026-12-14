// All estimates are private to analysis and planning. A healthy line unit
// is roughly 100. Only the engine can award an absorbing win or loss.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const sum=(xs,f)=>xs.reduce((n,v)=>n+f(v),0)
  function omit(source,...keys){
    const fields=Object.getOwnPropertyDescriptors(source)
    for(const key of keys)delete fields[key]
    return Object.defineProperties({},fields)
  }
  // config.seed identifies public terrain. The live combat and cache
  // streams must never be copied even just to roll an alternative.
  function publicBoard(s){
    const view=omit(s,'seed','rng','eco')
    if(s.eco)view.eco=omit(s.eco,'rng')
    if(s.fog)view.units=s.units.filter(u=>!u.side||M.explored(s,u))
    if(s.quest)M.bookOf?.(s)?.copyHints?.(s,view)
    return view
  }
  function strategyFork(s,stream){
    const view=publicBoard(s),copy=structuredClone(view)
    if(view.quest)M.bookOf?.(view)?.copyHints?.(view,copy)
    copy.seed=copy.rng=stream>>>0
    if(copy.eco)copy.eco.rng=(stream^0xa3476be5)>>>0
    return copy
  }
  function context(s,side,value){
    const map=M.mapOf(s)
    return {map,turns:Math.max(0,map.limit-s.round+Number(s.side<=side)),
      own:s.units.filter(u=>u.side===side),foes:s.units.filter(u=>u.side!==side),unitValue:value}
  }

  // Mission progress changes the value of time and position. Keep it
  // separate from the income of villages and the outputs of workshops.
  function objective(s,ctx){
    const {map,own,foes,turns}=ctx
    const urgency=1/Math.max(1,turns)
    const lord=foes.find(u=>u.type==='leader')
    const near=(army,p,range=false)=>{
      let best=4
      for(const u of army){
        if((u.z??0)!==(p.z??0))continue
        const r=M.stats(u)
        best=Math.min(best,Math.max(0,M.distance(u,p)-(range?r.reach:0))/Math.max(1,r.mp))
      }
      return best
    }
    if(map.mission==='hold'){
      const keep=map.spawns.find(u=>!u.side&&u.type==='leader')
      const left=map.limit-s.round+1
      return 90/left-(near(own,keep)>0?80/(.5+near(foes,keep)):0)
    }
    if(map.mission==='villages'||map.mission==='beacons'){
      const {current,required}=M.progress(s),need=Math.max(0,required-current)
      const sites=map.beacons??map.economy?.villages??M.frontSites(map).goals
      const missing=sites.filter(p=>s.villages[M.villageKey(p)]!==0)
      const delay=missing.map(p=>near(own,p)).sort((a,b)=>a-b).slice(0,need)
      const unsafe=sites.filter(p=>s.villages[M.villageKey(p)]===0&&near(own,p)>0&&near(foes,p)<=1)
      return (Math.min(1,current/required)-.5)*(230+160*urgency)-
        (16+28*urgency)*sum(delay,k=>k)-16*Math.max(0,unsafe.length-Math.max(0,current-required))
    }
    const rules=map.rules
    let score=0
    if(rules?.city){
      const missing=Math.max(0,rules.buildings-M.ecoCount(s,0))
      score-=missing*(20+90*urgency)
      if(rules.project&&rules.project!=='off')score-=(3-M.projectLevel(s,0))*(28+90*urgency)
    }
    if((map.mission==='commander'||rules?.victory==='leaders')&&lord){
      const hp=lord.hp/M.stats(lord).hp
      // Time to the objective, discounted if an approach leaves a unit
      // exposed (the actual retaliation cost is charged by strategyField).
      score+=(1-hp)*(55+75*urgency)-near(own,lord,true)*(13+52*urgency)
    }else if(rules?.victory==='eliminate'&&foes.length){
      score-=Math.max(...foes.map(p=>near(own,p,true)))*(6+38*urgency)
    }
    return score
  }

  // Expose individual measurements only to offline calibration and tests.
  // Sum one formation at a time so a cloned equipment preview can have
  // the same unit id as its wearer without sharing cached stats.
  function strategyParts(state){
    const s=publicBoard(state)
    const memo=new Map()
    const value=u=>{
      if(!memo.has(u))memo.set(u,M.strategyUnit(s,u))
      return memo.get(u)
    }
    const parts=[0,0,0,0,0]
    for(let side=0;side<s.gold.length;side++){
      const ctx=context(s,side,value)
      if(!ctx.own.length&&side)continue
      const sign=side?-1:1
      parts[0]+=sign*sum(ctx.own,value)
      parts[1]+=sign*M.strategyField(s,side,ctx)
      if(!side)parts[2]=objective(s,ctx)
      parts[3]+=sign*M.strategyEconomy(s,side,ctx)
      parts[4]+=sign*M.strategySupply(s,side,ctx)
    }
    if(!parts.every(Number.isFinite))throw Error('Nonfinite strategic estimate')
    return parts
  }
  function strategyBalance(parts,weights=M.strategyWeights?.conversion??[1,1,1,1,1]){
    return {field:parts[0]+weights[1]*parts[1]+weights[2]*parts[2],
      potential:weights[3]*parts[3]+weights[4]*parts[4]}
  }
  function strategyValue(s,weights){
    if(s.phase!=='playing')return s.phase==='won'?1:-1
    const {field,potential}=strategyBalance(strategyParts(s),weights)
    return .98*Math.tanh((field+potential)/420)
  }
  function strategyDelta(s,action,samples=8){
    if(s.phase!=='playing'||s.fog||!Number.isInteger(samples)||samples<1||samples>128)return null
    const before=strategyValue(s)
    let total=0
    for(let i=1;i<=samples;i++){
      const v=strategyFork(s,Math.imul(i,0x9e3779b9))
      if(!M.act(v,action))return null
      total+=strategyValue(v)
    }
    return total/samples-before
  }
  Object.assign(M,{strategyFork,strategyParts,strategyBalance,strategyValue,strategyDelta,
    strategyView:publicBoard,strategyContext:context,strategyObjective:objective})
})()
