// One public observation. All values are gold equivalents at today's
// posted prices, except payback (turns), counts and the conflict flag.
// Material output is valued at resale, not assumed to be spendable cash.
export function economy(M,live){
  const x={stockValue:0,materialIncome:0,saleGold:0,safeSaleGold:0,
    supplyCost:0,supplyGapGold:0,marketCost:0,marketGapGold:0,marketNextGapGold:0,
    marketPayback:0,marketSupplyConflict:0,upgradeNet:0,upgradePayback:0,
    recruitCapacity:0,saleRecruits:0}
  const s=M.v4Visible(live),E=M.economy
  if(!s.eco||s.side!==0||s.phase!=='playing')return x
  const map=M.mapOf(s)
  if(!map.economy)return x
  const stock=M.ecoStock(s,0),income=E.production(s,0),gold=s.gold[0]
  const known=p=>p&&(!s.fog||M.explored(s,p))
  const kinds=['wood','stone','metal','gem','crystal'],sell={},buy={},reserve={}
  for(const k of kinds){
    const price=E.prices(s,k,0)
    sell[k]=price.sell
    buy[k]=price.buy
    x.stockValue+=stock[k]*price.sell
    x.materialIncome+=income[k]*price.sell
    reserve[k]=0
  }
  function value(v){
    let n=v.gold??0
    for(const k of kinds)n+=(v[k]??0)*sell[k]
    return n
  }
  // A funding gap quotes missing materials even when the trade slot is
  // closed. The one-tick estimate assumes the same sites and ownership.
  function gap(cost,next=false){
    let n=0
    for(const k of kinds)n+=buy[k]*Math.max(0,(cost[k]??0)-stock[k]-(next?income[k]:0))
    return n
  }
  // Reserve the ingredients for one missing dose per unlocked recipe.
  // Check simultaneous craft/upgrade conflicts only for actionable doses.
  const doses=[]
  for(const type of ['potion','elixir']){
    const recipe=E.recipes[type]
    if(s.bag?.[type]||!E.has(s,0,recipe.need,recipe.branch,recipe.level))continue
    for(const k of kinds)reserve[k]+=recipe.cost[k]??0
    const q=E.quote(s,{kind:'economy',op:'craft',type})
    if(q)doses.push(q.cost)
  }
  x.supplyCost=value(reserve)
  x.supplyGapGold=gap(reserve)

  const build=!M.townBlocked(s,'build')
  const horizon=Math.min(8,Math.max(0,(map.limit??s.round)-s.round))
  let market
  for(const [index,site] of s.eco.sites.entries()){
    if(!site||site.side!==0)continue
    const {type}=site,plot=map.economy.plots[index]
    if(!known(plot)||!build&&type!=='market')continue
    const level=E.siteLevel(site)+1
    if(level>M.buildingCap(s,type,0))continue
    // Retain a market's posted cost after a sale makes it unaffordable.
    // A locked rank or an occupied plot is not a materials shortage.
    if(type==='market'){
      const gate=M.buildingGate(s,type,level,0)
      if(M.capitalLevel(s,0)<gate.capital||M.heritageLevel(s,0)<gate.heritage||
          E.invaded(s,plot)||E.uncollected(s,plot))continue
    }
    const old=value(E.rankOf(site).output)
    for(const branch of site.branch?[site.branch]:[1,2]){
      const q=build&&E.quote(s,{kind:'economy',op:'upgrade',index,type,branch})
      if(!q&&type!=='market')continue
      const next=E.rankOf(q?.site??{type,level,branch}),cost=q?.cost??next.cost
      const gain=value(next.output)-old,price=value(cost)
      if(gain<=0)continue
      const payback=Math.ceil(price/gain),net=gain*horizon-price
      if(q&&(!x.upgradePayback||net>x.upgradeNet||net===x.upgradeNet&&payback<x.upgradePayback)){
        x.upgradePayback=payback
        x.upgradeNet=net
      }
      if(type!=='market')continue
      const missing=gap(cost),ready=+!!q
      if(!market||ready>market.ready||ready===market.ready&&(
        missing<market.missing||missing===market.missing&&net>market.net))
        market={ready,cost,price,missing,net,payback}
    }
  }
  if(market){
    const {ready,cost,price,missing,payback}=market
    x.marketCost=price
    x.marketGapGold=missing
    x.marketNextGapGold=gap(cost,true)
    x.marketPayback=payback
    if(ready&&doses.length){
      const limit=M.townLimits(s).actions
      x.marketSupplyConflict=+(limit-s.eco.used===1||
        doses.some(c=>kinds.some(k=>(cost[k]??0)+(c[k]??0)>stock[k])))
    }
    for(const k of kinds)reserve[k]+=cost[k]??0
  }
  // Largest single legal lot, and the best lot that consumes no protected
  // stock. A sale itself spends a town action. Recruitment does not.
  if(!M.townBlocked(s,'trade')){
    const lot=n=>n>=5?5:n>=3?3:n>=1?1:0
    for(const type of kinds){
      const amount=lot(stock[type])
      if(!amount)continue
      const quote=n=>E.quote(s,{kind:'economy',op:'sell',type,amount:n})?.gold??0
      const cash=quote(amount),safe=lot(stock[type]-reserve[type])
      x.saleGold=Math.max(x.saleGold,cash)
      x.safeSaleGold=Math.max(x.safeSaleGold,safe===amount?cash:safe?quote(safe):0)
    }
  }
  const cells=M.recruitCells(s).filter(known)
  if(cells.length){
    const cap=map.fieldCap?Math.max(0,map.fieldCap-s.units.filter(u=>!u.side).length):cells.length
    let floor=Infinity
    for(const type of M.recruitTypes(s)){
      const cost=M.stats(M.twilightUnit(s,{side:0,type})).cost
      if(cost>0)floor=Math.min(floor,cost)
    }
    const count=n=>Math.min(cells.length,cap,Math.floor(n/floor))
    x.recruitCapacity=count(gold)
    x.saleRecruits=count(gold+x.safeSaleGold)-x.recruitCapacity
  }
  return x
}
