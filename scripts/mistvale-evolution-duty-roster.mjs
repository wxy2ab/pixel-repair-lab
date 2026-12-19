// Public, per-turn assignments, portable as a single function. A target is a
// visible objective, not a promise of legal fire. The driver checks each order.
export function roster(M,live,prediction=null,previous=[]){
  const s=M.v4Visible(live),d=M.distance,map=M.mapOf(s)
  const old=new Map(previous.map(r=>[r.id,r]))
  const zones=prediction?.zones?.slice(0,3)??[]
  const chance=prediction?.chance??0
  const known=u=>!s.fog||M.explored(s,u)
  const clamp=(v,l,h)=>Math.min(h,Math.max(l,v))
  const round=v=>Math.round(v*100)/100
  const layer=u=>u.z??0
  const own=[],foes=[]
  // Only occupied public hexes. Do not call the route overlay, which can
  // reject destinations because of blockers outside the observer's vision.
  for(const u of s.units){
    if((u.side!==0&&!known(u))||u.hp<=0)continue
    const r=M.stats(u),form=M.formation(u),screen=form==='armor'||form==='line'
    const land=known(u)?(map.layers?.[layer(u)]??map).tiles[u.y][u.x]:null
    const ground=u.transport||!land?0:M.groundPower(u,land)
    const effects=M.skillEffects(s,u),c=M.combatProfile(s,u,effects)
    const sp=M.skillPoints(u)
    const skills=M.abilities(u).map(id=>M.skills[id]).filter(a=>a?.kind==='attack'&&a.spCost<=sp)
    const reach=Math.max(r.reach,...skills.map(a=>a.reach))
    const heal=r.heal??0,hpRatio=clamp(u.hp/r.hp,0,1)
    // Peak pre-target damage. Includes equipment, training, time of day,
    // ground, buffs and available attack spells. Not expected damage.
    const factor=magic=>1+clamp(c.allDamage+(magic?c.magicDamage:c.physicalDamage),-50,60)/100
    const weapon=Math.max(0,...r.attacks.map(w=>M.attackDamage(s,u,w)*w.strikes*
      Math.max(.25,factor(w.magic)+ground/100)))
    const spell=Math.max(0,...skills.map(a=>M.skillInfo(u,a.id,undefined,s).power*
      (a.damageType==='true'?1+c.allDamage/100:factor(a.damageType==='magic'))))
    const power=round(Math.max(weapon,spell))
    const cover=land&&'fbchkv'.includes(land)
    const bulk=u.hp*(1+(c.physicalDefense+c.magicDefense)/200)+
      (cover?3:0)+(u.gear==='phoenix'?12:0)+effects.evade*.2
    const growth=u.branch?0:clamp((u.xp??0)/Math.max(1,r.xp),0,1)
    const t={u,r,form,screen,reach,heal,power,hpRatio,bulk,growth,land,
      lord:u.type==='leader',physical:r.attacks.some(w=>!w.magic&&w.reach>=2),
      magic:spell>0||r.attacks.some(w=>w.magic),previous:old.get(u.id),
      pressure:0,risk:0,partner:null,target:null}
    ;(u.side===0?own:foes).push(t)
  }
  const result=new Map()
  // No cross-layer partners. Stickiness is only a tie breaker among
  // currently capable, living units, never a reason to follow a lost foe.
  for(const z of new Set(own.map(a=>layer(a.u)))){
    const us=own.filter(a=>layer(a.u)===z),them=foes.filter(a=>layer(a.u)===z)
    const lord=us.find(a=>a.lord)
    const opening=z===0?zones:[]
    const band=(a,b)=>d(a.u,b.u)
    function best(list,value){
      let pick=null,score=-Infinity
      for(const v of list){
        const n=value(v)
        if(n>score){pick=v;score=n}
      }
      return pick
    }
    // One-turn threat envelopes. They intentionally overestimate movement
    // through obstacles. No future SP, unseen attackers or extra orders.
    for(const a of us){
      for(const b of them){
        const gap=band(a,b)-b.reach
        const pressure=gap<=0?1:gap<=b.r.mp ? .55 : gap<=b.r.mp+3 ? .16 : 0
        a.pressure+=pressure*b.power
        if(b.physical)a.risk+=pressure
      }
      a.exposed=clamp(a.pressure/Math.max(1,a.bulk),0,3)
      a.need=12*a.exposed+5*a.risk+22*(1-a.hpRatio)+
        (a.lord?22:0)+(a.heal?9:0)+(a.reach>=3?6:0)
      const prev=a.previous?.role
      const retreat=a.hpRatio<(prev==='recover' ? .62 : .36)||
        (a.hpRatio<.55&&a.exposed>=1.15)
      if(a.lord)a.role='lord'
      else if(retreat)a.role='recover'
      else if(a.heal>0&&(!a.screen||!us.some(b=>b!==a&&b.heal>a.heal)))a.role='medic'
      else if(a.screen)a.role='front'
      else if(a.reach>=3)a.role='ranged'
      else if(a.r.mp>=7)a.role='harrier'
      else a.role=a.magic||a.power>=26?'burst':'front'
    }
    // A durable melee unit may hold the line when no shield is available.
    // Preserve a healer, and never grant the screen flag to a substitute.
    const fit=us.filter(a=>!a.lord&&a.role!=='recover')
    if(!fit.some(a=>a.role==='front')){
      const front=best(fit.filter(a=>a.role!=='medic'&&a.r.attacks.some(w=>w.range==='melee')&&
        (a.reach===1||a.screen)),a=>a.bulk+(a.previous?.role==='front'?4:0))
      if(front)front.role='front'
    }
    const shields=fit.filter(a=>a.screen&&a.role==='front')
    const wards=us.filter(a=>a.role!=='front'&&(a.lord||a.risk>0||a.role==='recover'))
    wards.sort((a,b)=>b.need-a.need)
    // A guard is a distinct escort. Spare shields are free to advance.
    const used=new Set()
    for(const ward of wards){
      const guard=best(shields,a=>{
        if(used.has(a)||a===ward)return -Infinity
        const formed=them.some(b=>b.physical&&M.canScreen(b.u,ward.u,a.u))
        const gap=band(a,ward)
        if(gap>a.r.mp+2&&!formed)return -Infinity
        return .25*a.bulk-3*gap+(formed?22:0)+(a.previous?.partner===ward.u.id?4:0)
      })
      if(!guard)continue
      guard.role='guard';guard.partner=ward
      used.add(guard)
      if(ward.role!=='recover')ward.partner=guard
    }
    const medics=fit.filter(a=>a.role==='medic')
    const assigned=new Map()
    for(const a of medics){
      const patient=best(us,b=>{
        if(a===b)return -Infinity
        return Math.min(b.r.hp-b.u.hp,a.heal+10)*2+.5*b.need-3*band(a,b)-
          (assigned.get(b)??0)*16+(a.previous?.partner===b.u.id?4:0)
      })
      if(!patient)continue
      a.partner=patient
      assigned.set(patient,1+(assigned.get(patient)??0))
      if(patient.role==='recover'&&!patient.partner)patient.partner=a
    }
    for(const a of us){
      const anchor=a.role==='guard'?a.partner:a
      a.target=best(them,b=>{
        const gap=band(a,b),left=Math.max(0,gap-a.reach)
        const danger=band(anchor,b)<=b.r.mp+b.reach
        const nearLord=lord&&band(lord,b)<=b.r.mp+b.reach
        const focus=opening.findIndex(p=>p.side===b.u.side)
        const match=Math.max(-30,...a.r.attacks.map(w=>M.matchup(w,b.u)))
        return -2*left+(left===0?19:0)+(danger?8:0)+(nearLord?12:0)+
          (b.lord?16:0)+.25*b.power+8*(1-b.hpRatio)+(b.heal?5:0)+
          .12*match+(focus<0?0:chance*(8-2*focus))+(a.previous?.target===b.u.id?3:0)
      })
      const lead=opening[0]?.own
      const urgency=lead?chance*clamp(12-d(a.u,{...lead,z}),0,12):0
      const base={lord:48,guard:38,front:30,medic:36,harrier:25,ranged:29,burst:31,recover:44}
      a.priority=round(base[a.role]+Math.min(a.need,38)*.5+.32*a.power+
        (a.role==='recover'?15*(1-a.hpRatio):urgency)+5*a.growth+(a.previous?.role===a.role?1:0))
    }
    for(const a of us){
      if(!a.partner)a.partner=best(us,b=>{
        if(a===b)return -Infinity
        const line=b.role==='front'||b.role==='guard'
        const pair=a.role==='recover'?b.heal*5:a.role==='front'||a.role==='guard'?
          b.reach*3+b.heal:line?14:b.heal
        return pair-2*band(a,b)+(a.target&&b.target===a.target?5:0)+
          (a.previous?.partner===b.u.id?3:0)+(b.partner===a?5:0)
      })
      const {u,role,partner,target,screen,reach,heal,power,hpRatio,priority}=a
      result.set(u.id,{id:u.id,role,partner:partner?.u.id??null,target:target?.u.id??null,
        screen,reach,heal,mobility:a.r.mp,power,hpRatio,priority})
    }
  }
  return own.map(a=>result.get(a.u.id))
}
