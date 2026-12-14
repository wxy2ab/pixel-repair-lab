// One healthy footguard is roughly 100. This is the material part of the
// search evaluation. Nothing here rolls dice, issues commands or writes a save.
;(() => {
  'use strict'
  const M=globalThis.MV
  const clamp=(n,min,max)=>Math.max(min,Math.min(n,max))
  const health=u=>u.hp+(u.gear==='phoenix'?Math.ceil(M.stats(u).hp/2):0)
  // Keep a public unit list for forecast's aura, pincer and screening checks.
  function visible(s){
    if(!s.fog||!s.units.some(v=>v.side&&!M.explored(s,v)))return s
    return Object.assign(Object.create(s),{units:s.units.filter(v=>!v.side||M.explored(s,v))})
  }

  // Neutral opponent, 15 evade and 5 resist. Calibrate an attack in expected
  // HP, including the game's miss recovery and independent critical outcomes.
  function strategyUnit(s,u){
    if(!u||u.hp<=0||s.fog&&u.side&&!M.explored(s,u))return 0
    s=visible(s)
    const r=M.stats(u),mods=M.skillEffects(s,u),p=M.combatProfile(s,u,mods)
    const mult=(magic,pure=false)=>clamp(100+p.allDamage+
      (pure?0:(magic?p.magicDamage:p.physicalDamage)-5),35,200)/100
    const critical=magic=>1.01+(magic?p.magicCrit:p.crit)/200
    const aim=M.attackAim(s,u,mods)
    let weapon=0
    for(const w of r.attacks){
      const chance=M.hitChance(15,aim+(w.magic?8:0))
      const damage=M.attackDamage(s,u,w)*mult(w.magic)*critical(w.magic)
      weapon=Math.max(weapon,M.expected({damage,strikes:w.strikes,chance}))
    }

    // A cast replaces one attack. Price the strongest ready alternative
    // and only a modest option value for the other uses of that action.
    let burst=0,support=0
    const sp=M.skillPoints(u)
    const boost=M.heroPower?.(u)??0
    for(const id of M.abilities(u)){
      const skill=M.skillInfo(u,id,boost,s)
      const ready=sp<skill.spCost ? .2 : .75+.25*sp/M.skillCap(u)
      if(skill.kind==='attack'){
        const pure=skill.damageType==='true',magic=skill.damageType==='magic'
        const hit=skill.power*mult(magic,pure)*(pure?1:critical(magic))*M.hitChance(15,aim+M.skillAimBonus(skill))/100
        burst=Math.max(burst,hit*ready*(1+.03*(skill.reach-1)))
      }else{
        const effect=skill.kind==='heal'?(skill.power+r.heal)*.45:
          skill.kind==='restore'?skill.power:Math.abs(skill.power)*.20
        support=Math.max(support,ready*effect)
      }
    }
    const output=Math.max(weapon,burst)+.13*Math.min(weapon,burst)+support+.55*r.heal
    const resist=(p.physicalDefense+p.magicDefense)/2
    const avoid=clamp(85-(r.evade??0)-mods.evade-(u.order==='ward'?15:0),60,98)
    // The small reserve in max HP distinguishes upgrading capacity from
    // actually healing a wound. It is discounted further at very low HP.
    const hp=Math.min(u.hp,r.hp)
    const reserve=Math.min(hp,r.hp-hp)*.12+(u.gear==='phoenix'?Math.ceil(r.hp/2):0)
    const endurance=(hp+reserve)*85/avoid*95/(100-resist)
    const mobility=1+.025*(r.mp-5)+.04*(r.reach-1)
    const progress=!u.branch&&r.xp?Math.min(1,(u.xp??0)/r.xp):0
    const growth=9*progress*progress+(progress===1?10:0)
    return 100*mobility*Math.sqrt(endurance/34*output/18)+growth
  }

  // A conservative one-turn approach. Walk only downhill in hex distance.
  // Failed detours award nothing. No reaching across a mountain, closed
  // channel, occupied hex or between layers by straight-line distance.
  function post(s,map,u,v,budget,reach,occupied,rows){
    let a=u,d=M.distance(a,v)
    if(d>budget+reach)return
    while(d>0){
      if(d<=reach&&M.sight(s,a,v,rows)&&
          (a===u||M.canStand(s,a,u)))return a===u?u:{...u,...a,mp:budget}
      if(!budget||d===1)return
      let next,low=Infinity
      for(const p of M.neighbors(a.x,a.y,a.z)){
        if(M.distance(p,v)!==d-1||occupied.has(M.villageKey(p)))continue
        if(u.guard&&M.distance(u.guard,p)>3||s.fog&&!M.explored(s,p))continue
        const info=M.terrainInfo(s,p.x,p.y,u,p.z)
        if(info.cost<=budget&&info.cost<low&&(!info.transit||d>2)){
          if(s.eco&&M.defensePreview(s,u,p))continue
          next=p
          low=info.cost
        }
      }
      if(!next)return
      budget-=low
      const code=(map.layers?.[next.z]??map).tiles[next.y][next.x]
      if(code==='v'&&s.villages[M.villageKey(next)]!==u.side)budget=0
      a=next
      d--
    }
  }

  // A wound removes less value than a kill. Account for the end of an
  // exchange on a lethal hit (including first strikes and plume activations).
  function command(map,u){
    return u.type==='leader'&&(!u.side||map.mission==='commander'||map.rules?.victory==='leaders')?145:0
  }
  function loss(map,u,harm,fatal,power){
    return power*(.60*harm/health(u)+.40*fatal)+command(map,u)*fatal
  }
  function exchange(s,map,a,v,w,actor,target){
    const odds=M.forecast(s,a,v,w)
    const {attacker,defender}=odds
    if(M.maxHit(attacker)*attacker.strikes<v.hp&&(!defender||M.maxHit(defender)*defender.strikes<a.hp)){
      return loss(map,v,M.expected(attacker),0,target)-loss(map,a,M.expected(defender),0,actor)
    }
    const r=M.exchangeOdds(a,v,odds)
    return loss(map,v,r.dealt,r.kill,target)-loss(map,a,r.taken,r.loss,actor)
  }
  function spell(s,map,a,v,skill,target){
    const hit=M.skillImpact(s,a,v,M.skillInfo(a,skill.id,undefined,s).power,skill)
    return loss(map,v,hit.expected,v.gear==='phoenix'?0:hit.killChance,target)
  }

  function strategyField(s,side,{map,turns,own,foes,unitValue}){
    s=visible(s)
    const occupied=new Set(s.units.map(M.villageKey)),focus=new Map()
    for(const p of M.wildUnits?.(s)??[])if(!s.fog||M.explored(s,p))occupied.add(M.villageKey(p))
    // Unknown hexes cannot prove a line of sight even between two visible endpoints.
    const rows=s.fog?map.layers.map((layer,z)=>layer.tiles.map((line,y)=>
      Array.from(line,(tile,x)=>M.explored(s,{x,y,z})?tile:'m').join(''))):null
    const ranks=new Map(own.map(u=>[u,M.stats(u)]))
    let total=0
    for(const u of own){
      if(u.hp<=0||s.fog&&u.side&&!M.explored(s,u))continue
      const r=ranks.get(u),power=unitValue(u)
      const here=(map.layers?.[u.z??0]??map).tiles[u.y][u.x]
      const land=u.transport?.airborne?'.':here
      const active=s.side===side
      const canStrike=turns>Number(active&&!!u.acted)
      const moves=active&&!u.acted?u.mp:r.mp
      let healing=here==='v'?8:here==='k'?5:0
      for(const ally of own)if(M.distance(ally,u)===1)
        healing=Math.max(healing,ranks.get(ally).heal)
      if(turns>Number(active)&&u.hp<r.hp){
        const regen=(M.heroPassive?.(u)?.regen??0)+(u.perks?.healer??0)*3
        const amount=Math.min(healing+regen,r.hp-u.hp)
        total+=power*.55*(Math.sqrt(1+amount/health(u))-1)
      }

      const skills=[]
      let reach=r.reach
      if(canStrike)for(const id of M.abilities(u)){
        const skill=M.skills[id]
        if(skill.kind==='attack'&&M.skillPoints(u)>=skill.spCost){
          skills.push(skill)
          reach=Math.max(reach,skill.reach)
        }
      }
      let best=0,pick,nearest=Infinity
      for(const v of foes){
        if(v.hp<=0||s.fog&&v.side&&!M.explored(s,v))continue
        const d=M.distance(u,v)
        nearest=Math.min(nearest,d)
        if(!canStrike||d>moves+reach)continue
        const a=post(s,map,u,v,moves,reach,occupied,rows?.[u.z??0])
        if(!a)continue
        const range=M.distance(a,v),value=unitValue(v)
        let net=0
        for(const w of r.attacks)if(w.reach>=range)
          net=Math.max(net,exchange(s,map,a,v,w,power,value))
        for(const skill of skills)if(skill.reach>=range)
          net=Math.max(net,spell(s,map,a,v,skill,value))
        // Projected moves commit to terrain and may compete for a hex.
        // The opponent can still reposition before a later side attacks.
        const availability=active?(u.acted ? .24 : 1):.63
        const opportunity=net*availability*(u===a?1:.78)
        if(opportunity>best){pick=v;best=opportunity}
      }
      if(pick)focus.set(pick,(focus.get(pick)??0)+best)
      if(nearest<=r.mp+r.reach+1){
        // Only terrain-specific cover remains. Equipment, orders and
        // timed buffs already contribute to the material term.
        const cover=M.evasion(s,u,{evade:0})-15-(r.evade??0)-(u.order==='ward'?15:0)
        const ground=u.transport&&M.travelMode(s,u)?0:M.groundPower(u,land)
        total+=power*(cover*.0026+ground*.0015+(land==='k' ? .035 : 0))
      }
    }
    // Every attacker has one action. Overkill does not collect the same
    // casualty or commander premium once per attacker.
    for(const [v,value] of focus)
      total+=.59*Math.min(value,unitValue(v)+command(map,v))
    return total
  }
  Object.assign(M,{strategyUnit,strategyField,ehpPost:post})
})()
