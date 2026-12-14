// Incoming HP loss per point of raw threat. This is a private estimator,
// independent of the live combat stream and the player's save.
;(() => {
  'use strict'
  const M=globalThis.MV
  const limit=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
  const share=x=>limit(x??0,0,1)
  const empty=()=>({weight:0,skill:0,skillAim:0,aim:0,strikes:0,ranged:0})
  function add(group,weight,w,aim){
    group.weight+=weight
    if(!w){
      group.skill+=weight
      group.skillAim+=weight*aim
    }else{
      group.strikes+=weight*w.strikes
      group.aim+=weight*aim
      if(w.range==='ranged')group.ranged+=weight
    }
  }
  // Each unit receives one action budget, even with multiple weapons and
  // many spells. Assign its alternatives in proportion to raw power. Damage
  // bonuses change the relative mix, never scale the returned EHP again.
  function ehpMix(s,army){
    const physical=empty(),magic=empty()
    let pure=0,pureAim=0
    for(const u of army){
      if(u.hp<=0)continue
      const mods=M.skillEffects(s,u),profile=M.combatProfile(s,u,mods)
      const aim=M.attackAim(s,u,mods)
      const amplify=(spell,trueHit=false)=>1+limit(profile.allDamage+
        (trueHit?0:spell?profile.magicDamage:profile.physicalDamage),-50,60)/100
      let p=0,m=0,ps=0,ms=0,t=0,wp,wm,pa,ma,ta
      for(const w of M.stats(u).attacks){
        const n=M.attackDamage(s,u,w)*w.strikes*amplify(w.magic)
        if(w.magic){if(n>m){m=n;wm=w}}
        else if(n>p){p=n;wp=w}
      }
      for(const id of M.abilities(u)){
        const k=M.skills[id]
        if(k.kind!=='attack'||M.skillPoints(u)<k.spCost)continue
        const type=k.damageType??(k.school==='skill'?'physical':'magic')
        const power=M.skillInfo(u,id,undefined,s).power*amplify(type==='magic',type==='true')
        // True damage can come from either school. Magical hero arts
        // may carry a damage type without an explicit school.
        const accuracy=aim+M.skillAimBonus(k)
        if(type==='true'){
          if(power>t||power===t&&accuracy>ta){t=power;ta=accuracy}
        }else if(type==='magic'){
          if(power>ms||power===ms&&accuracy>ma){ms=power;ma=accuracy}
        }else if(power>ps||power===ps&&accuracy>pa){ps=power;pa=accuracy}
      }
      const sum=p+m+ps+ms+t
      if(!sum)continue
      if(p)add(physical,p*p/sum,wp,aim)
      if(m)add(magic,m*m/sum,wm,aim)
      if(ps)add(physical,ps*ps/sum,null,pa)
      if(ms)add(magic,ms*ms/sum,null,ma)
      if(t){
        pure+=t*t/sum
        pureAim+=t*t/sum*ta
      }
    }
    const total=physical.weight+magic.weight+pure
    if(!total)return {physical:.5,magic:.5,pure:0}
    const result={physical:physical.weight/total,magic:magic.weight/total,pure:pure/total,
      pureAim:pure?pureAim/pure:0}
    for(const [key,group] of [['physical',physical],['magic',magic]]){
      const weapons=group.weight-group.skill
      result[key+'Skill']=group.weight?group.skill/group.weight:0
      if(group.skill)result[key+'SkillAim']=group.skillAim/group.skill
      result[key+'Aim']=weapons?group.aim/weapons:0
      result[key+'Strikes']=weapons?group.strikes/weapons:3
      result[key+'Ranged']=weapons?group.ranged/weapons:0
    }
    return result
  }

  // Expected hit fraction over a volley, including the +20 follow-up
  // after a miss. Interpolate between integer volley lengths for a mix.
  function landed(chance,strikes){
    const n=limit(strikes??3,1,32),k=Math.floor(n)
    const rate=count=>M.expected({damage:1,chance,strikes:count})/count
    const a=rate(k)
    return n===k?a:a+(rate(k+1)-a)*(n-k)
  }
  const damage=n=>limit(100-n,35,200)/100
  function ehpArmor(s,u,mix={}){
    const mods=M.skillEffects(s,u),def=M.combatProfile(s,u,mods)
    const evade=M.evasion(s,u,mods)
    const land=u.transport?.airborne?'.':M.atLayer(s,u.z)?.tiles[u.y]?.[u.x]
    const cover=(land==='k'?20:0)+(M.domainBuff?.(s,u)?.guard??0)+(M.travelBuff?.(s,u)?.guard??0)
    const choke=(land==='b'||land==='c')&&['armor','line'].includes(M.formation(u))
    const allies=s.units.filter(v=>v.hp>0&&v.side===u.side&&v.id!==u.id&&M.distance(v,u)===1)
    const gear=u.gear||allies.some(v=>v.gear)
    const town=s.eco?.heritage||u.training?.mastery
    // Ask the engine for defensive gear/heritage effects versus a neutral
    // attacker. Directional screens and flankers need a concrete exchange.
    function armor(magic,ranged,resist){
      let n=cover+resist
      if(!ranged&&choke)n+=20
      if(ranged&&land==='f'&&!magic)n+=15
      if(ranged&&u.transport?.airborne&&!magic)n-=12
      if(gear||town){
        const ctx={s,target:u,unit:{side:-1},protectors:allies,to:land,
          distance:ranged?2:1,attack:{magic,range:ranged?'ranged':'melee'},supports:[],allies:[]}
        const apply=(_,amount)=>{n-=amount}
        if(gear)M.gearTactics?.(ctx,apply)
        if(town)M.townTactics?.(ctx,apply)
      }
      return damage(n)
    }
    function rate(key,resist){
      const magic=key==='magic'
      const direct=share(mix[key+'Skill']),ranged=share(mix[key+'Ranged'])
      const aim=(mix[key+'Aim']??0)+(magic?8:0)
      // A cast has one accuracy test and no miss-recovery sequence.
      const skill=direct?M.hitChance(evade,mix[key+'SkillAim']??aim)/100*damage(resist):0
      if(direct===1)return skill
      const hits=landed(M.hitChance(evade,aim),mix[key+'Strikes'])
      const normal=(ranged<1?(1-ranged)*armor(magic,false,resist):0)+
        (ranged?ranged*armor(magic,true,resist):0)
      return (1-direct)*hits*normal+direct*skill
    }
    const p=rate('physical',def.physicalDefense),m=rate('magic',def.magicDefense)
    const pw=Math.max(0,mix.physical??0),mw=Math.max(0,mix.magic??0),tw=Math.max(0,mix.pure??0)
    const t=M.hitChance(evade,mix.pureAim??0)/100
    const weight=pw+mw+tw
    const factor=weight?weight/(pw*p+mw*m+tw*t):2/(p+m)
    const reserve=u.gear==='phoenix'?Math.ceil(M.stats({...u,gear:undefined}).hp/2):0
    return {hp:u.hp>0?(u.hp+reserve)*factor:0,factor,physical:1/p,magic:1/m,pure:1/t}
  }
  Object.assign(M,{ehpMix,ehpArmor})
})()
