// Embedded verbatim in a worker or standalone page. All balances and
// production rates are in game units. Income assumes unchanged ownership.
export function budget(M,live){
  const s=M.v4Visible(live),E=M.economy,eco=s.eco
  const materials=['wood','stone','metal','gem','crystal']
  const stock=eco?M.ecoStock(s,0):{}
  const output=eco?E.production(s,0):{}
  const ownTurn=s.phase==='playing'&&s.side===0
  const gold=s.gold[0]
  const x={gold,income:M.income(s,0)}
  for(const k of materials){
    x[k]=stock[k]??0
    x[k+'Income']=output[k]??0
  }
  // A category can be open yet exhausted by the shared town cap. Use -1
  // only when neither cap applies, leaving zero for a genuinely closed slot.
  const limits=eco?M.townLimits(s):{},counts=eco?M.townCounts(s):{}
  const left=k=>limits[k]?Math.max(0,limits[k]-counts[k]):Infinity
  for(const k of ['actions','build','trade','train','craft','project']){
    const n=eco&&ownTurn?Math.min(left(k),left('actions')):0
    x[k+'Left']=n===Infinity?-1:n
  }
  for(const type of ['potion','elixir','tailwind']){
    x[type]=s.bag?.[type]??0
    x[type+'Ready']=+(x.craftLeft!==0&&!!E.quote(s,{kind:'economy',op:'craft',type}))
  }
  const known=p=>p&&(!s.fog||M.explored(s,p))
  const cells=ownTurn?M.recruitCells(s):[]
  x.recruitCells=cells.filter(known).length
  x.troopOptions=0
  let cheapest=Infinity
  for(const type of M.recruitTypes(s)??[]){
    const cost=M.stats(M.twilightUnit(s,{side:0,type})).cost
    cheapest=Math.min(cheapest,cost)
    if(x.recruitCells&&gold>=cost)x.troopOptions++
  }
  x.recruitFloor=cheapest===Infinity?0:cheapest
  x.recruitGap=Math.max(0,x.recruitFloor-gold)
  x.heroOptions=0
  x.heroFloor=0
  x.heroTroopPairs=0
  const map=M.mapOf(s)
  // The public shop handles discounts and unavailable offers. Only its
  // legal status and posted price matter, never a rolled hero preview.
  if(eco&&known(cells[0])&&E.has(s,0,'hall')){
    const space=x.recruitCells>=2&&(!map.fieldCap||
      s.units.filter(u=>!u.side).length+2<=map.fieldCap)
    for(const {reason,cost} of M.heroOffers(s)){
      if(reason)continue
      x.heroOptions++
      if(x.heroOptions===1||cost.gold<x.heroFloor)x.heroFloor=cost.gold
      if(space&&gold>=cost.gold+cheapest)x.heroTroopPairs++
    }
  }
  x.capitalReady=0
  x.upgradeOptions=0
  x.upgradeGoldGain=0
  x.marketLevel=0
  x.marketReady=0
  x.marketGoldGain=0
  x.marketGemGain=0
  x.marketGemSlack=0
  x.marketCrystalSlack=0
  x.marketGap=0
  x.marketGapGold=0
  x.marketNextGap=0
  x.marketCost=0
  x.marketElixirConflict=0
  if(!eco)return x
  const canBuild=x.buildLeft!==0
  if(canBuild&&known(E.keep(s,0))){
    for(const type of Object.keys(M.capitalPaths))
      if(E.quote(s,{kind:'economy',op:'capital',type}))x.capitalReady++
  }
  // Quote all legal upgrade paths. For a market also retain the posted
  // cost when unaffordable or out of actions, so a lost option is visible.
  // For multiple markets prefer a legal upgrade, then the least shortfall
  // at public buy prices and the largest marginal income.
  let candidate
  for(const [index,site] of eco.sites.entries()){
    if(!site||site.side!==0)continue
    const plot=map.economy.plots[index]
    if(!known(plot))continue
    const {type}=site,level=E.siteLevel(site)+1
    if(type==='market')x.marketLevel=Math.max(x.marketLevel,level-1)
    if((!canBuild&&type!=='market')||level>M.buildingCap(s,type,0))continue
    if(type==='market'){
      const gate=M.buildingGate(s,type,level,0)
      if(M.capitalLevel(s,0)<gate.capital||M.heritageLevel(s,0)<gate.heritage||
          E.invaded(s,plot)||E.uncollected(s,plot))continue
    }
    const old=E.rankOf(site).output
    for(const branch of site.branch?[site.branch]:[1,2]){
      const ready=+(canBuild&&!!E.quote(s,{kind:'economy',op:'upgrade',type,index,branch}))
      if(!ready&&type!=='market')continue
      const rank=E.rankOf({type,level,branch})
      const gain=(rank.output.gold??0)-(old.gold??0)
      if(ready){
        x.upgradeOptions++
        x.upgradeGoldGain=Math.max(x.upgradeGoldGain,gain)
      }
      if(type!=='market')continue
      const gemGain=(rank.output.gem??0)-(old.gem??0)
      const cost=rank.cost
      let gap=0,price=0,next=0,value=cost.gold??0
      for(const k of materials){
        const need=cost[k]??0
        if(!need)continue
        const rates=E.prices(s,k,0),missing=Math.max(0,need-x[k])
        gap+=missing
        price+=missing*rates.buy
        next+=Math.max(0,need-x[k]-x[k+'Income'])
        value+=need*rates.sell
      }
      if(!candidate||ready>candidate.ready||ready===candidate.ready&&(
        price<candidate.price||price===candidate.price&&(
          gain>candidate.gain||gain===candidate.gain&&gemGain>candidate.gemGain)))
        candidate={ready,cost,gain,gemGain,gap,price,next,value}
    }
  }
  if(candidate){
    const {ready,cost,gain,gemGain,gap,price,next,value}=candidate
    x.marketReady=ready
    x.marketGoldGain=gain
    x.marketGemGain=gemGain
    x.marketGemSlack=x.gem-(cost.gem??0)
    x.marketCrystalSlack=x.crystal-(cost.crystal??0)
    x.marketGap=gap
    x.marketGapGold=price
    x.marketNextGap=next
    // Opportunity cost if materials were sold at today's exchange rate.
    x.marketCost=value
    if(ready&&x.elixirReady){
      const recipe=E.recipes.elixir.cost
      x.marketElixirConflict=+(x.actionsLeft===1||
        materials.some(k=>(cost[k]??0)+(recipe[k]??0)>x[k]))
    }
  }
  return x
}
