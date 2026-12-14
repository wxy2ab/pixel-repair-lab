// Private, blue-relative search utility. A hit is resolved by the game
// first. Multiplying the lost HP by its owner's conversion factor expresses
// the loss in incoming damage units without applying armor a second time.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0)
  const base=Object.freeze([1,1,1,1,1,1,1])
  // An ordinary 34 HP foot soldier with cover has about 45 effective HP.
  // Retain the existing shop's scarcity and capacity calculations, convert
  // the reference recruit once. Never add purchase prices to active units.
  const recruit=.45
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))

  function recovery(s,u,army){
    const rank=M.stats(u)
    if(rank.hp<=u.hp)return 0
    const t=M.atLayer(s,u.z)?.tiles[u.y]?.[u.x]
    let n=t==='v'?8:t==='k'?5:0
    for(const v of army)if(M.distance(u,v)===1)n=Math.max(n,M.stats(v).heal)
    return Math.min(rank.hp-u.hp,n+(u.perks?.healer??0)*3+(M.heroPassive?.(u)?.regen??0))
  }
  // Keep the ability to threaten *later* when no attack is yet in range.
  // One action per unit, priced against a reference target. Actual upcoming
  // exchanges use ehpThreat instead. No extra HP for an attack upgrade.
  function output(s,u,foes){
    const r=M.stats(u),mods=M.skillEffects(s,u),p=M.combatProfile(s,u,mods)
    const nearest=foes.reduce((d,v)=>Math.min(d,M.distance(u,v)),Infinity)
    if(!Number.isFinite(nearest))return 0
    const mult=(magic,pure=false)=>1+clamp(p.allDamage+(pure?0:magic?p.magicDamage:p.physicalDamage),-50,60)/100
    const aim=M.attackAim(s,u,mods)
    let best=0
    for(const w of r.attacks){
      const crit=w.magic?p.magicCrit:p.crit
      const hit=M.hitChance(16,aim+(w.magic?8:0))
      const damage=M.attackDamage(s,u,w)*mult(w.magic)*(1+crit*.005)
      const eta=Math.max(0,nearest-w.reach)/Math.max(1,r.mp)
      best=Math.max(best,M.expected({damage,chance:hit,strikes:w.strikes})/(1+.35*eta))
    }
    for(const id of M.abilities(u)){
      const skill=M.skills[id]
      if(!['attack','heal'].includes(skill.kind)||M.skillPoints(u)<skill.spCost)continue
      const type=skill.damageType??(skill.school==='skill'?'physical':'magic')
      const n=M.skillInfo(u,id,undefined,s).power
      const rate=M.hitChance(16,aim+M.skillAimBonus(skill))/100
      best=Math.max(best,skill.kind==='heal'?n:n*mult(type==='magic',type==='true')*rate)
    }
    return best
  }
  function ehpHealth(state){
    const s=M.strategyView(state)
    return s.gold.map((_,side)=>{
      const mix=M.ehpMix(s,s.units.filter(u=>u.side!==side))
      return sum(s.units.filter(u=>u.side===side),u=>M.ehpArmor(s,u,mix).hp)
    })
  }
  function ehpSnapshot(state,collect){
    const s=M.strategyView(state),live=s.phase==='playing',map=M.mapOf(s)
    const cache=new Map(),stock=new Map()
    const value=u=>{
      if(!stock.has(u))stock.set(u,M.strategyUnit(s,u))
      return stock.get(u)
    }
    const contexts=s.gold.map((_,side)=>M.strategyContext(s,side,value))
    const mixes=contexts.map(ctx=>M.ehpMix(s,ctx.foes))
    const armor=u=>{
      if(!cache.has(u))cache.set(u,M.ehpArmor(s,u,mixes[u.side]))
      return cache.get(u)
    }
    const teams=contexts.map(({own,foes,turns},side)=>{
      const king=own.find(u=>u.type==='leader')
      const health=sum(own,u=>armor(u).hp)
      const hostile=king?foes.filter(v=>{
        const rank=M.stats(v)
        return M.distance(v,king)<=rank.mp+rank.reach
      }):[]
      return {hp:health,bodies:own.length,ready:sum(own,u=>Number(side!==s.side||!u.acted)),
        king:king?armor(king).hp:0,close:hostile.length,
        lethal:king?clamp(sum(hostile,u=>{
          const w=M.stats(u).attacks
          return Math.max(...w.map(a=>a.damage*a.strikes))
        })/Math.max(1,armor(king).hp),0,3):0,
        turns,threat:0,incoming:0,retaliation:0,
        healing:0,forecast:0,commandRisk:0,future:0,economy:0,supplies:0,reserve:0}
    })
    if(live)for(let side=0;side<teams.length;side++){
      const ctx=contexts[side],{turns,own,foes}=ctx
      if(!own.length)continue
      const team=teams[side]
      ctx.armor=armor
      team.economy=recruit*M.strategyEconomy(s,side,ctx)
      team.supplies=recruit*M.strategySupply(s,side,ctx)
      team.reserve=team.economy+team.supplies
      if(!turns)continue
      const recovers=turns>Number(side===s.side)
      const battle=M.ehpThreat(s,side,ctx)
      team.retaliation=Math.min(team.hp,battle.taken)
      team.healing=sum(own,u=>{
        const factor=armor(u).factor
        const passive=recovers?recovery(s,u,own)*factor:0
        const missing=Math.max(0,M.stats(u).hp-u.hp)*factor
        return Math.min(missing,passive+(battle.healedByUnit?.[u.id]??0))
      })
      team.commandRisk+=battle.loss
      for(let v=0;v<teams.length;v++)if(v!==side){
        const damage=battle.byTargetSide?.[v]??(teams.length===2?battle.dealt:0)
        const risk=battle.killBySide?.[v]??(teams.length===2?battle.kill:0)
        const opponent=teams[v]
        opponent.incoming+=damage
        opponent.commandRisk+=risk
        team.threat+=damage
      }
      if(turns>1){
        const delay=1-Math.exp(-(turns-1)/2)
        team.future=delay*sum(own,u=>output(s,u,foes))
      }
    }
    for(const [side,team] of teams.entries()){
      team.commandRisk=clamp(team.commandRisk,0,1)
      if(side&&map.mission!=='commander'&&map.rules?.victory!=='leaders')team.commandRisk=0
      team.incoming=Math.min(team.incoming,team.hp+team.healing)
      team.forecast=Math.max(0,team.hp+team.healing-team.retaliation-team.incoming)
      if(!Object.values(team).every(Number.isFinite))throw Error('Invalid HP forecast')
    }
    const net=k=>teams[0][k]-sum(teams.slice(1),team=>team[k])
    // Real objectives and leader death remain non-fungible. Measure their
    // urgency separately from combat and avoid turning them into actual HP.
    const objective=live?recruit*M.strategyObjective(s,contexts[0]):0
    const parts=[net('hp'),net('forecast')-net('hp'),net('future'),-100*net('commandRisk'),
      objective,net('economy'),net('supplies')]
    const view={teams,parts,phase:s.phase,side:s.side,city:Number(!!map.rules?.city),
      leaders:Number(map.mission==='commander'||map.rules?.victory==='leaders'),
      fraction:s.round/map.limit,canEstimate:!!s.config&&teams.length===2&&
        !s.fog&&!map.rules?.puzzle&&!s.config.book&&map.realms?.length===1&&s.config.size<=1}
    if(collect)return collect(s,view,contexts)
    if(live&&view.canEstimate&&M.ehpPredict)M.ehpPredict(view)
    return view
  }
  function ehpScore(view,weights){
    if(view.phase!=='playing')return view.phase==='won'?1:-1
    if(!weights&&view.estimate!==undefined)return view.estimate
    weights??=M.ehpWeights??base
    const n=view.parts.reduce((total,x,i)=>total+x*weights[i],0)
    return .98*Math.tanh(n/190)
  }
  const ehpValue=(s,weights)=>s.phase==='playing'?ehpScore(ehpSnapshot(s),weights):s.phase==='won'?1:-1
  function ehpSearch(s,options={}){
    return M.strategySearch(s,{...options,evaluate:ehpValue})
  }

  // Resolve the requested command on independent game copies. The after
  // column is the mean immediately after resolution. Each column also
  // carries a separate forward estimate for the following exchanges.
  function ehpProject(s,action,samples=16){
    if(s.phase!=='playing'||s.fog||!action||!Number.isInteger(samples)||samples<1||samples>128)return null
    const before=ehpSnapshot(s)
    const report=v=>v.teams.map((t,i)=>v.next?{...t,next:v.next[i]}:
      before.next?{...t,next:t.hp}:t)
    const current=report(before)
    const teams=current.map(t=>Object.fromEntries(Object.keys(t).map(k=>[k,0])))
    let value=0,wins=0,losses=0
    function add(v,weight){
      const after=ehpSnapshot(v)
      for(const [n,team] of report(after).entries())for(const k in team)teams[n][k]+=team[k]*weight
      value+=ehpScore(after)*weight
      wins+=Number(v.phase==='won')*weight
      losses+=Number(v.phase==='lost')*weight
    }
    const draws=ehpOutcomes(s,action,samples,add)
    if(!draws)return null
    return {before:current,after:teams,delta:teams.map((t,i)=>({
      hp:t.hp-current[i].hp,threat:t.threat-current[i].threat,forecast:t.forecast-current[i].forecast})),
      change:value-ehpScore(before),...draws,winProbability:wins,lossProbability:losses}
  }
  function ehpOutcomes(s,action,samples,add){
    if(['order','use','equip','unequip','autoEquip','bond','talent','learn','puzzle','dial'].includes(action.kind))samples=1
    function simulate(i){
      const v=M.strategyFork(s,Math.imul(i,0x9e3779b9))
      const events=M.act(v,action)
      if(!events)return null
      if(s.fog){
        // A hypothetical scout cannot use a newly uncovered enemy or reward.
        // Keep the original exploration mask, and never infer victory just
        // because the public board contained no enemy commander.
        v.fog=s.fog.slice()
        if(v.phase==='won'){v.phase='playing';delete v.reason}
      }
      return {v,events}
    }
    // A single true-damage cast has exactly two combat results. Find a
    // representative of each on disposable copies, then weight by the
    // exact odds. This also handles dispels, plumes and terminal kills.
    let binary=false
    if(action.kind==='skill'&&M.skills[action.skill]?.damageType==='true'){
      const cast=M.skillPreview(M.strategyView(s),action.id,action.skill,action.target)
      if(!cast)return null
      let hit,miss
      for(let i=1;(!hit||!miss)&&i<=512;i++){
        const out=simulate(i)
        if(!out)return null
        if(out.events.find(e=>e.kind==='skill')?.miss)miss=out.v
        else hit=out.v
      }
      if(hit&&miss){
        binary=true
        add(hit,cast.chance/100)
        add(miss,1-cast.chance/100)
      }
    }
    if(!binary)for(let i=1;i<=samples;i++){
      const out=simulate(i)
      if(!out)return null
      add(out.v,1/samples)
    }
    return {samples:binary?2:samples,binary}
  }
  Object.assign(M,{ehpHealth,ehpSnapshot,ehpScore,ehpValue,ehpSearch,ehpProject,ehpOutcomes})
})()
