// One order at the current decision. The caller must replan from the next
// observation after an edit. Never simulate a purchase or reuse its change.
export function townAlternatives(M,s,a){
  if(!a||s?.phase!=='playing'||s.side!==0)return []
  const rows=[]
  const own=id=>s.units.find(u=>u.id===id&&u.side===0&&u.hp>0)
  const known=p=>!!p&&(!s.fog||M.explored(s,p))
  const add=(name,action,priority,x)=>rows.push({name,action,x:{priority,...x}})
  function budget(cost,original){
    const gold=s.gold[0],price=cost.gold??0
    const x={gold,price,reserve:gold-price,saving:(original.gold??0)-price}
    for(const [k,n] of Object.entries(M.ecoStock(s,0))){
      x['cost_'+k]=cost[k]??0
      x['left_'+k]=n-x['cost_'+k]
    }
    return x
  }
  function profile(r){
    const power=Math.max(0,...r.attacks.map(w=>w.strikes*w.damage))
    return {hp:r.hp,mp:r.mp,reach:r.reach,power,heal:r.heal??0,fly:+!!r.mobility?.fly}
  }
  function change(u,r){
    const base=profile(M.stats(u)),x=profile(r)
    return {...x,leader:+(u.type==='leader'),life:u.hp,reachGain:x.reach-base.reach,
      powerGain:x.power-base.power}
  }
  if(a.kind==='economy'){
    if(!s.eco||!['capital','build','upgrade','train'].includes(a.op))return []
    const E=M.economy
    const plots=M.mapOf(s).economy.plots
    if(a.op==='build'&&!known(plots[E.plotIndex(s,a.type)]))return []
    if(a.op==='upgrade'&&!known(plots[a.index]))return []
    if(a.op==='capital'&&!known(E.keep(s,0)))return []
    const base=E.quote(s,a)
    if(!base)return []
    function offer(name,action,priority){
      const q=E.quote(s,action)
      if(!q)return
      const x={...budget(q.cost,base.cost),['type_'+action.type]:1}
      // An upgrade replaces its previous yield. The founding town continues
      // to pay separately, so only subtract a previous capital specialization.
      let rank,old
      if(q.site){
        x.branch=q.site.branch
        x.level=q.site.level
        rank=E.rankOf(q.site)
        if(s.eco.sites[q.index])old=E.rankOf(s.eco.sites[q.index])
      }else if(q.capital){
        x.level=q.capital.level
        rank=M.capitalPaths[action.type].stages[x.level-2]
        if(x.level>2)old=E.capitalRank(s,0)
        Object.assign(x,rank.bonus)
      }
      if(rank)for(const k of ['gold',...Object.keys(M.ecoStock(s,0))])
        x['yield_'+k]=(rank.output[k]??0)-(old?.output[k]??0)
      add(name,action,priority,x)
    }
    if(a.op==='capital'){
      for(const type of Object.keys(M.capitalPaths))if(type!==a.type)
        offer('capital',{kind:'economy',op:'capital',type},.96)
    }else if(a.op==='train'){
      // A substitute must consume the same trainee's same training slot.
      if(!own(a.id))return []
      for(const [type,course] of Object.entries(E.courses))
        if(type!==a.type&&course.slot===base.slot)
          offer('train',{kind:'economy',op:'train',id:a.id,type},.54)
    }else{
      // Keep the original site first. A locked branch is never switched,
      // even when a subsequent upgrade omits its branch in the command.
      for(const [index,p] of plots.entries()){
        if(!known(p))continue
        const site=s.eco.sites[index]
        if(!site){
          if(p.home===0&&index!==base.index&&E.plotIndex(s,p.type)===index)
            offer('build',{kind:'economy',op:'build',type:p.type},.48)
        }else if(site.side===0){
          const same=index===base.index
          for(const branch of site.branch?[site.branch]:[1,2]){
            if(same&&branch===base.site.branch)continue
            offer(same?'branch':'upgrade',{kind:'economy',op:'upgrade',type:site.type,index,branch},
              same?.98:.52)
          }
        }
      }
    }
  }else if(a.kind==='hireHero'){
    if(!s.eco)return []
    // The UI produces seeded variants as well as availability. Use a neutral
    // origin and only price the public template, never the rolled attributes.
    const offers=M.heroOffers(Object.create(s,{seed:{value:0}}))
      .filter(o=>!o.reason&&known(o.cell))
    const base=offers.find(o=>o.id===a.hero)
    if(!base)return []
    for(const {id,type,cost} of offers)if(id!==a.hero){
      const r=profile(M.baseRank(M.twilightUnit(s,{side:0,type})))
      const x={...r,...budget(cost,base.cost)}
      const priority=Math.max(.2,Math.min(.85,.4+.025*x.saving+.05*x.reach+.02*x.mp))
      add('hireHero',{kind:'hireHero',hero:id},priority,x)
    }
  }else{
    const u=own(a.id)
    if(!u)return []
    const {id}=u
    if(a.kind==='promote'&&[1,2].includes(a.branch)&&M.promotable(u)){
      const branch=3-a.branch
      add('promote',{kind:'promote',id,branch},.82,{branch,...change(u,M.stats({...u,branch}))})
    }else if(a.kind==='bond'){
      const choices=M.heroBonds(s,u).filter(b=>!b.reason)
      const base=choices.find(b=>b.type===a.type&&b.branch===a.branch)
      if(!base)return []
      for(const b of choices)if(b!==base){
        const {type,branch}=b,x=change(u,M.stats(b.candidate))
        const priority=Math.min(.85,.35+.09*x.reach+.005*x.power)
        add(type?'bond':'restore',{kind:'bond',id,type,branch},priority,{branch,...x})
      }
    }else if(a.kind==='levelHero'){
      const info=M.heroUpgrade(s,u)
      const choices=info?.methods.filter(m=>!m.reason)??[]
      if(!choices.some(m=>m.id===a.method))return []
      const cost=method=>method==='xp'?{}:info.cost
      for(const {id:method} of choices)if(method!==a.method)
        add('levelHero',{kind:'levelHero',id,method},.53,
          {...budget(cost(method),cost(a.method)),level:info.level,paid:+(method!=='xp')})
    }
  }
  return rows.sort((a,b)=>b.x.priority-a.x.priority)
}
