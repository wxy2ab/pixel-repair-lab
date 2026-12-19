// Raw individual actions for the acting player's protected SEARCH view.
// No scoring, policy callbacks or simulated turns. Never keep a live board.
const catalogs=new WeakMap()
const visible=(M,v,p)=>p.x>=0&&p.y>=0&&(!v.fog||M.explored(v,p))
const pos=p=>({x:p.x,y:p.y,z:p.z??0})
const resources=['wood','stone','metal','gem','crystal']

// heroOffers also computes randomized hero attributes. Get just the fixed
// list prices once on a blank catalog with no live state or private streams.
// Native hire legality depends on these prices, the best allied hall, a
// vacant recruit cell, available funds and the public unavailable-hero list.
function heroes(M,v,add){
  const halls=v.eco?.sites.filter(b=>b?.side===0&&b.type==='hall')
  if(!halls?.length)return
  let prices=catalogs.get(M.heroOffers)
  if(!prices){
    prices=M.heroOffers({chapter:0,units:[]}).map(({id,cost})=>({
      id,gold:cost.gold,cost:Object.entries(cost).filter(([k])=>k!=='gold')
    }))
    catalogs.set(M.heroOffers,prices)
  }
  const budget=v.gold[0]+Math.max(...halls.map(M.economy.hallDiscount)),stock=M.ecoStock(v,0)
  const unavailable=new Set(v.hired)
  for(const u of v.units)if(u.hero)unavailable.add(u.hero.id)
  for(const {id,gold,cost} of prices){
    if(gold>budget||unavailable.has(id)||!cost.every(([k,n])=>stock[k]>=n))continue
    add({kind:'hireHero',hero:id})
  }
}
function muster(M,v,add){
  const cells=M.recruitCells(v)
  if(!cells.length)return
  // The hero menu always places the recruit in its first free cell.
  if(visible(M,v,cells[0]))heroes(M,v,add)
  const open=cells.filter(p=>visible(M,v,p))
  for(const type of M.recruitTypes(v)){
    const recruit=M.twilightUnit(v,{side:0,type})
    if(M.stats(recruit).cost<=v.gold[0])for(const p of open)add({kind:'recruit',type,...pos(p)})
  }
}
function inventory(M,v,us,add){
  if(!v.bag)return
  for(const u of us)if(u.gear&&!M.gearLocked(u))add({kind:'unequip',id:u.id})
  for(const item of Object.keys(v.bag)){
    if(!v.bag[item])continue
    const kind=M.items[item]?.kind
    if(kind!=='use'&&kind!=='equip')continue
    // Every active FFA army occupies one surface layer. These area items
    // therefore have identical recipients regardless of the chosen ally.
    const global=item==='aurora'||item==='tailwind'||item==='daybreak'
    for(const u of us){
      if(M.usable(v,u,item))add({kind,item,id:u.id})
      if(global)break
    }
  }
}
function economy(M,v,us,add){
  if(!v.eco)return
  const limits=M.townLimits(v)
  if(limits.actions&&v.eco.used>=limits.actions)return
  const E=M.economy,map=M.mapOf(v)
  // stageConfig copies every enumerable config property. For race-based
  // recipes only the active race is needed. The protected observer supplies
  // the same public map to every quote inside this decision.
  const s=Object.create(v,{config:{value:{race:v.config.race}}})
  const quote=a=>{if(E.quote(s,a))add(a)}
  if(!M.townBlocked(v,'build')){
    const plots=map.economy.plots
    for(const [index,p] of plots.entries()){
      if(!visible(M,v,p))continue
      const site=v.eco.sites[index]
      if(!site){
        if(p.home===0)quote({kind:'economy',op:'build',type:p.type})
      }else if(site.side===0){
        for(const branch of site.branch?[site.branch]:[1,2])
          quote({kind:'economy',op:'upgrade',type:site.type,index,branch})
      }
    }
    const home=E.keep(v,0)
    if(home&&visible(M,v,home)){
      for(const type of Object.keys(M.capitalPaths))quote({kind:'economy',op:'capital',type})
      quote({kind:'economy',op:'heritage',type:M.heritagePlan(s).type})
    }
    // A fort quote rebuilds the whole townSites list for one coordinate.
    // Batch its identical ownership, invasion, rank and payment checks.
    const stock=M.ecoStock(v,0),seen=new Set()
    for(const p of M.townSites(v)){
      if(!visible(M,v,p))continue
      const key=M.villageKey(p)
      if(seen.has(key))continue
      seen.add(key)
      if(p.side!==0||E.invaded(v,p))continue
      const rank=M.fortRanks[M.fortLevel(v,p)+1]
      if(rank&&Object.entries(rank.cost).every(([k,n])=>(k==='gold'?v.gold[0]:stock[k])>=n))
        add({kind:'economy',op:'fortify',type:p.kind,...pos(p)})
    }
  }
  if(v.eco.projects&&!M.townBlocked(v,'project'))
    for(const type of Object.keys(M.projects))quote({kind:'economy',op:'project',type})
  if(!M.townBlocked(v,'trade')){
    for(const type of resources)for(const op of ['buy','sell'])for(const amount of [1,3,5])
      quote({kind:'economy',op,type,amount})
  }
  if(!M.townBlocked(v,'craft')&&v.bag)
    for(const type of Object.keys(E.recipes))quote({kind:'economy',op:'craft',type})
  if(!M.townBlocked(v,'train')){
    for(const [type,{slot}] of Object.entries(E.courses)){
      // Only the slot and gear requirements vary among allied recipients.
      // Check town, race, price and budget once for the entire course.
      let checked=false
      for(const u of us){
        if(u.training?.[slot]||slot==='temper'&&!u.gear)continue
        const a={kind:'economy',op:'train',type,id:u.id}
        if(!checked&&!E.quote(s,a))break
        checked=true
        add(a)
      }
    }
  }
}
export function town(M,v){
  if(v.phase!=='playing'||v.side!==0)return []
  const actions=[],add=a=>actions.push(a)
  const us=v.units.filter(u=>u.side===0&&u.hp>0)
  muster(M,v,add)
  inventory(M,v,us,add)
  economy(M,v,us,add)
  return actions
}
