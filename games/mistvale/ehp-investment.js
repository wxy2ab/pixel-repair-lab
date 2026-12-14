// Extra future damage in effective HP. The treasury already contains the
// entire discounted income stream, trade margins and ordinary muster value.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const seen=(s,p)=>!s.fog||M.explored(s,p)
  const output=rank=>Math.max(...rank.attacks.map(w=>w.strikes*w.damage))

  // The old ledger estimates the first fort hit in recruit equivalents.
  // Only add the uncovered part of the actual EHP loss on a legal approach.
  function forts(s,side,{own,foes,armor,unitValue,turns}){
    if(!armor||!s.eco.forts||!Object.keys(s.eco.forts).length)return 0
    const hits=new Map()
    for(const p of M.townSites(s)){
      if(p.side!==side||!M.fortLevel(s,p)||!seen(s,p))continue
      let target,eta=3
      for(const u of foes){
        const time=M.distance(u,p)/M.stats(u).mp
        if(time<eta){target=u;eta=time}
      }
      if(!target||eta>turns||!M.canStand(s,p,target))continue
      const hit=M.defensePreview(s,target,p)
      if(!hit)continue
      const booked=.45*unitValue(target)/Math.max(1,target.hp)
      const risk=.72*(1-eta/3)*(own.some(u=>!M.distance(u,p))?.38:1)
      const extra=risk*hit.damage*(armor(target).factor-booked)
      hits.set(target,Math.max(hits.get(target)??0,extra))
    }
    let total=0
    for(const n of hits.values())total+=n
    return total
  }

  // Do not price defenses, aim, direct skill power or current exchanges
  // again. Look one round ahead for the conditional strike bonuses and
  // recovery that are missing from the neutral-target output forecast.
  function fields(s,side,{own,foes,attackIncluded}){
    if(side&&s.fog){
      const map=M.mapOf(s)
      s=Object.assign(Object.create(s),{
        eco:Object.assign(Object.create(s.eco),{heritage:null}),
        domains:s.domains?.map((d,i)=>seen(s,map.sanctums[i])?d:null),
      })
    }
    const heritage=!attackIncluded&&s.eco.heritage?.[side]
    if(!heritage&&!s.domains?.some(d=>d?.side===side))return 0
    const next=Object.assign(Object.create(s),{round:s.round+1})
    const plan=heritage&&M.heritagePlan(s,side).stages[heritage.level-1]
    let total=0
    for(const u of own){
      const buff=M.domainBuff(next,u),r=M.stats(u)
      let enemy,d=Infinity
      for(const v of foes){
        const dist=M.distance(u,v)
        if(dist<d){d=dist;enemy=v}
      }
      if(!enemy)continue
      const delay=Math.max(0,d-r.reach)/r.mp
      let best=0
      for(const w of r.attacks){
        // A projected attack from ehpPotential uses the engine's forecast,
        // including matchup banners and racial terrain/time bonuses.
        let bonus=!attackIncluded&&buff.advantage&&M.matchup(w,enemy)>0?buff.advantage:0
        if(buff.retaliation&&M.stats(enemy).attacks.some(a=>a.range===w.range))bonus+=.4*buff.retaliation
        if(plan){
          const kind=heritage.type
          if(kind==='dawnBastion'&&own.some(v=>M.distance(v,u)===1)||
              kind==='duskCrypt'&&M.time(next)>=2||kind==='skySpire'&&w.reach>=2&&d>=2)bonus+=plan.amount
          if(kind==='tideReef'&&'wb'.includes(M.atLayer(s,u.z).tiles[u.y][u.x]))bonus+=plan.amount
        }
        best=Math.max(best,.008*w.damage*w.strikes*bonus)
      }
      if(buff.recovery&&M.skillPoints(u)+M.skillRegen(next,u)<=M.skillCap(u)&&M.abilities(u).length)
        best+=buff.recovery*1.5
      if(buff.trail&&M.neighbors(u.x,u.y,u.z).some(p=>seen(s,p)&&M.distance(p,enemy)<d&&
          ['f','h'].includes(M.atLayer(s,p.z).tiles[p.y]?.[p.x])&&M.domainBuff(s,{...u,...p}).trail&&
          M.terrainInfo(Object.assign(Object.create(s),{domains:null}),p.x,p.y,u,p.z,r).cost>1))
        best+=.08*output(r)
      total+=best/(1+delay)
    }
    return total
  }

  // A single affordable order competes for the same purse. Only the
  // improvement over an ordinary use of those supplies is an unlock.
  function options(s,side,{own,foes,turns}){
    if(side&&s.fog)return 0
    const E=M.economy,sites=s.eco.sites.filter(b=>b?.side===side)
    if(!sites.length&&!s.eco.heritage?.[side])return 0
    const race=M.townRace(s,side),active=s.side===side
    const free=op=>!active||!M.townBlocked(s,op)
    const allowed=spec=>(spec.race==null||spec.race===race)&&
      sites.some(b=>b.type===spec.need&&(!spec.branch||spec.branch===b.branch)&&E.siteLevel(b)>=(spec.level??1))
    const stock=s.eco.stocks[side]
    const market=sites.some(b=>b.type==='market')
    const limits=M.townLimits(s),used=active?M.townCounts(s):{}
    const trade=limits.trade?limits.trade-(used.trade??0):Infinity
    const actions=limits.actions?limits.actions-(used.actions??0):Infinity
    function affordable(cost,op='train'){
      let gold=cost.gold??0,orders=0
      for(const k in cost)if(k!=='gold'&&cost[k]>stock[k]){
        if(!market)return false
        const n=cost[k]-stock[k]
        orders+=Math.floor(n/5)+Math.floor(n%5/3)+(n%5)%3
        gold+=n*E.prices(s,k,side).buy
      }
      // Trading uses the same shared orders as the resulting purchase.
      // If a group is blocked, evaluate feasibility at next turn's reset.
      const next=op!=='hire'&&!free(op)
      return orders<=(next?limits.trade||Infinity:trade)&&
        orders+Number(op!=='hire')<=(next?limits.actions||Infinity:actions)&&gold<=s.gold[side]
    }
    const train=Object.entries(E.courses).filter(([,spec])=>allowed(spec)&&affordable(spec.cost))
    const craft=!side&&s.bag?Object.entries(E.recipes).filter(([id,spec])=>
      !s.bag[id]&&allowed(spec)&&affordable(spec.cost,'craft')):[]
    const study=(M.advancedStudies??[]).filter(a=>allowed({...a,need:'sanctum'})&&affordable(M.skills[a.id].cost))
    let best=0
    const ready=free('train')?1:.6
    if(train.length||craft.length||study.length)for(const u of own){
      const rank=M.stats(u),damage=output(rank)
      const gain=(v,r=M.stats(v))=>{
        const c=M.gearCombat(v),old=M.gearCombat(u)
        const bonus=k=>(c[k]??0)-(old[k]??0)
        return .8*(output(r)-damage)+.35*(r.hp-rank.hp)+1.5*(r.mp-rank.mp)+
          .25*((r.evade??0)-(rank.evade??0))+.01*damage*((r.accuracy??0)-(rank.accuracy??0))+
          .005*u.hp*(r.physicalDefense+r.magicDefense-rank.physicalDefense-rank.magicDefense)+
          .01*damage*(bonus('allDamage')+bonus(r.attacks[0].magic?'magicDamage':'physicalDamage')+
            .5*(r.crit-rank.crit))+
          (own.length>1?.55:0)*(r.heal-rank.heal)
      }
      for(const [id,t] of train){
        if(u.training?.[t.slot]||t.slot==='temper'&&!u.gear)continue
        const v={...u,training:{...u.training,[t.slot]:id}}
        let n=gain(v)
        if(t.slot==='discipline'){
          const c=M.townCombat(s,v)
          n+=.005*damage*(c.crit??0)+.005*u.hp*((c.physicalDefense??0)+(c.magicDefense??0))
        }
        if(id==='vigor'||id==='bulwark')n+=.65*(M.stats(v).hp-rank.hp)
        if(id==='pursuit'&&foes.some(e=>!foes.some(f=>e.side===f.side&&M.distance(e,f)===1)))n+=damage*.13
        if(id==='bulwark'&&own.some(v=>M.distance(v,u)===1))n+=.1*u.hp
        if(id==='exploit'&&foes.some(e=>rank.attacks.some(w=>M.matchup(w,e)>0)))n+=damage*.17
        if(id==='standard'&&own.length>=3||id==='thornwatch'&&M.atLayer(s,u.z).tiles[u.y][u.x]==='f')n+=damage*.2
        best=Math.max(best,n*ready)
      }
      for(const [id] of craft){
        const def=M.items[id]
        if(def.heroOnly&&u.type!=='leader'&&!u.hero||u.gear===id)continue
        let n=0
        if(def.kind==='equip')n=gain({...u,gear:id})*(u.gear&&u.acted?.6:1)
        else if(def.tonic&&!u.tonic){
          const c=def.combat
          n=.005*(damage*(c.crit??0)+u.hp*((c.physicalDefense??0)+(c.magicDefense??0)))
        }else if(id==='potion')n=Math.min(18,rank.hp-u.hp)+Math.min(3,M.skillCap(u)-M.skillPoints(u))
        else if(id==='daybreak')n=Math.min(36,own.reduce((sum,v)=>sum+(v.z===u.z?Math.min(20,M.stats(v).hp-v.hp):0),0))
        else if(id==='skyhorn'&&u.acted&&foes.some(v=>M.distance(u,v)<=rank.reach))n=damage*.6
        best=Math.max(best,n*(free('craft')?1:.6))
      }
      if(study.length&&(u.learned?.length??0)<M.studySlots(u)){
        const stats=M.affinities(u)
        for(const a of study){
          const t=M.skills[a.id]
          if(u.learned?.includes(a.id)||Object.keys(t.need).some(k=>t.need[k]>stats[k])||
              M.skillPoints(u)+(turns-1)*M.skillRegen(s,u)<t.spCost)continue
          const n=t.kind==='attack'?Math.max(0,t.power-.5*damage):
            t.kind==='heal'?Math.max(...own.map(v=>Math.min(t.power,M.stats(v).hp-v.hp))):
            t.kind==='restore'?Math.max(...own.map(v=>Math.min(t.power,M.skillCap(v)-M.skillPoints(v)))):Math.abs(t.power)*.01*damage
          best=Math.max(best,n*ready)
        }
      }
    }
    const hall=!side&&sites.some(b=>b.type==='hall')
    const access=!side&&!s.config&&M.specialistAccess(s,side)
    if(hall||access?.available){
      const view=Object.assign(Object.create(s),{side,seed:0})
      if(M.recruitCells(view).length){
        // Compare public templates, without using the live seed or awarding
        // an entire new body for a recruitment slot already in the ledger.
        const power=r=>.5*r.hp+.85*output(r)+r.reach
        if(hall)for(const h of M.heroOffers(view))if(!h.hired&&affordable(h.cost,'hire'))
          best=Math.max(best,power(h.rank)+.5*h.discount-36)
        if(access?.available)for(const type of access.types){
          const r=M.stats(M.twilightUnit(view,{type,side}))
          if(s.gold[side]>=r.cost)best=Math.max(best,power(r)-36)
        }
      }
    }
    return .45*best
  }

  function ehpInvestment(s,side,ctx){
    if(!s.eco||s.phase!=='playing'||ctx.turns<2||!ctx.own.length||ctx.map.frontDrill)return 0
    const horizon=1-Math.exp(-(ctx.turns-1)/2)
    return horizon*(options(s,side,ctx)+fields(s,side,ctx)+forts(s,side,ctx))
  }
  M.ehpInvestment=ehpInvestment
})()
