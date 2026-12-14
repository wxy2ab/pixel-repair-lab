// Refine a legal growth order. The ordinary hero planner still owns timing,
// chapter reserves, recruitment, study prerequisites and formation changes.
;(() => {
  'use strict'
  const M=globalThis.MV
  const plan=(action,zh,en)=>({action,reason:{zh,en}})
  const hurt=u=>M.stats(u).hp-u.hp
  const peak=r=>Math.max(...r.attacks.map(a=>a.damage*a.strikes))

  // Forecast both directions on the real hex, with the prospective unit in
  // the formation so its equipment, borrowed attacks and auras all apply.
  function exchanges(s,u,foes){
    const view={...s,units:s.units.map(v=>v.id===u.id?u:v)}
    const best=(a,b)=>{
      let score=0
      for(const hit of M.stats(a).attacks){
        if(!M.inReach(view,a,b,hit.reach))continue
        const odds=M.exchangeOdds(a,b,M.forecast(view,a,b,hit))
        score=Math.max(score,odds.dealt+odds.kill*(b.type==='leader'?30:12)-.55*odds.taken-12*odds.loss)
      }
      return score
    }
    let strike=0,risk=0
    for(const v of foes){
      if(!u.acted)strike=Math.max(strike,best(u,v))
      risk=Math.max(risk,best(v,u))
    }
    return strike-risk*(u.type==='leader'?1.3:.8)
  }

  function specialize(state,u,a,orders){
    const promote=a.kind==='promote',hero=M.heroInfo?.(u)
    if(promote?!M.promotable(u):!hero?.points)return null
    const s=state.fog?{...state,units:state.units.filter(v=>!v.side||M.explored(state,v))}:state
    const foes=s.units.filter(v=>v.side&&v.z===u.z)
    const allies=s.units.filter(v=>!v.side&&v!==u&&v.z===u.z)
    const wounded=allies.filter(v=>M.distance(v,u)<=2&&hurt(v)>=6).length
    const short=allies.length&&!allies.some(v=>M.stats(v).heal)
    const style=orders.style,warden=style==='warden',scout=style==='explore'||style==='settler'
    const cover=M.atLayer(s,u.z).tiles[u.y][u.x]
    const tree=promote?[]:M.heroTree(s,u)
    const options=promote?[1,2].map(branch=>({branch})):tree.filter(n=>!n.reason&&
      !(n.effect.mp&&u.mp&&u.type!=='leader'))
    let best=-Infinity,choice
    for(const n of options){
      const v=promote?{...u,branch:n.branch,xp:0}:
        {...u,hero:{...u.hero,talents:{...u.hero.talents,[n.id]:n.rank+1}}}
      const rank=M.stats(v)
      v.hp=rank.hp-(promote?0:hurt(u))
      if(n.effect?.reach&&rank.reach===M.stats(u).reach)continue
      const skills=M.abilities(v).map(k=>M.skills[k])
      const support=skills.some(k=>k?.kind==='heal'||k?.kind==='attack')
      const aura=M.auraOf(v)
      const range=rank.reach*(cover==='h'?4:2.5)
      const weapon=peak(rank)*(style==='raider'?.8:.52)
      const defense=rank.hp*(warden?.6:v.hp*2<=rank.hp?.72:.34)+
        .22*(rank.physicalDefense+rank.magicDefense)+.46*(rank.evade??0)
      const healing=rank.heal*((short?2.3:.45)+Math.min(2,wounded)*.8)
      const movement=rank.mp*(scout?4:1.35)
      const formation=aura?Math.min(3,allies.filter(w=>M.distance(w,v)<=aura.reach).length)*aura.power*.15:0
      let score=weapon+defense+range+movement+healing+formation+exchanges(s,v,foes)
      if(!promote){
        // A first rank opens the path. Value the next upgrade according
        // to the equipped attack, usable spell list and available study slots.
        const future=tree.find(t=>t.needs===n.id)?.effect
        if(!n.rank&&future){
          const value=(future.damage??0)*rank.attacks[0].strikes+(future.strikes??0)*rank.attacks[0].damage+
            (future.reach??0)*(rank.reach>1?5:0)+(future.mp??0)*(scout?7:3)+
            (future.power??0)*(support?6:1)+(future.heal??0)*(short?1.5:.5)
          score+=value*(hero.level>=8?.45:.3)
        }
        score+=(n.effect.power??0)*(support?4:1)
        if(n.effect.slots){
          if(hero.slots<=(v.learned?.length??0)+1)score+=5
          if(support)score+=style==='mystic'?3:1.5
        }
        if(n.id.startsWith(hero.id))score+=2
      }
      const prior=promote?n.branch===a.branch:n.id===a.talent
      if(prior)score+=.75
      if(score>best){best=score;choice=n}
    }
    if(!choice)return null
    if(promote){
      const r=M.stats({...u,branch:choice.branch})
      return plan({...a,branch:choice.branch},'晋升为'+r.name.zh+'，生命 '+r.hp+'，射程 '+r.reach+'，治疗 '+r.heal+'。',
        'Promote to '+r.name.en+' for '+r.hp+' HP, '+r.reach+' range and '+r.heal+' healing.')
    }
    return plan({...a,talent:choice.id},'学习'+choice.name.zh+'，'+choice.description.zh+'。',
      'Learn '+choice.name.en+' for '+choice.description.en+'.')
  }

  function superGrowth(s,orders,a){
    if(!orders?.super||!a||s.side||s.phase!=='playing')return null
    const u=s.units.find(v=>v.id===a.id&&!v.side)
    if(a.kind==='promote'||a.kind==='talent'){
      if(!u||orders.heroMode==='manual'&&M.heroInfo?.(u))return null
      return specialize(s,u,a,orders)
    }
    if(orders.heroMode!=='full'||!s.eco||a.method==='xp')return null
    const reserve=M.superInvestmentCost?.(s)
    if(!reserve)return null
    let cost
    if(a.kind==='levelHero')cost=M.heroUpgrade(s,u)?.cost
    if(a.kind==='hireHero')cost=M.heroOffers(s).find(o=>o.id===a.hero)?.cost
    if(a.kind==='learn')cost=M.studyList(s,u).find(k=>k.id===a.skill)?.cost
    if(a.kind==='economy'&&(['hall','armory'].includes(a.type)||M.items[a.type]?.heroOnly))
      cost=M.economy.quote(s,a)?.cost
    if(!cost)return null
    const funds={...M.ecoStock(s),gold:s.gold[0]}
    if(Object.entries(cost).some(([k,n])=>n>0&&reserve[k]>funds[k]-n))
      return {...plan(null,'保留下一项战略升级所需的资源。','Reserve resources for the next strategic upgrade.'),reserve}
    return null
  }
  M.superGrowth=superGrowth
})()
