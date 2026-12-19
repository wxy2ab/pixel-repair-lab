// Resource screens, not legality checks. An occupied plot, capacity,
// previous hires and whether a unit can vacate a wall still need the engine.
const materials=['wood','metal','stone','gem','crystal']
export function costs(M,view){
  const s=M.v4Visible(view)
  const masked=Object.create(s,{seed:{value:0},rng:{value:0},chapter:{value:0}})
  const hall=M.ecoBuildings.hall
  const offers=M.heroOffers(masked).filter(t=>!t.hired)
  if(!offers.length||offers.some(t=>t.discount))throw Error('Need a public undiscounted price list')
  return {build:hall.cost,upgrade:hall.choices[0].cost,discount:M.economy.hallDiscount({branch:1,level:2}),
    prices:offers.map(t=>({...t.cost}))}
}
// Build the hall, optionally upgrade it, and pay the hero from the same
// stock. Hiring itself does not debit an economy action. Reserve is optional.
export function project(t,book){
  const built=!!t.shop_built_hall,actions=t.shop_limit_actions||Infinity
  const construction=Math.min(actions,t.shop_limit_build||Infinity)
  const canUpgrade=!built&&construction>=2
  const upgrades=canUpgrade?[false,true]:[false]
  let direct=0,improved=0,afterLine=0,withReserve=0,gap=Infinity,upgradeOnly=0
  for(const hero of book.prices){
    let ok=false
    for(const up of upgrades){
      const cost=k=>(built?0:book.build[k]??0)+(up?book.upgrade[k]??0:0)+(hero[k]??0)
      const cash=cost('gold')-(up?book.discount:0)
      const need=materials.reduce((s,k)=>s+Math.max(0,cost(k)-t['shop_stock_'+k])*t['shop_buy_'+k],0)
      gap=Math.min(gap,Math.max(0,cash+need-t.shop_gold))
      if(need||cash>t.shop_gold)continue
      if(up){improved++;upgradeOnly+=+!ok}
      else{direct++;ok=true}
      if(!up||!ok){
        withReserve+=+(cash+9<=t.shop_gold)
        afterLine+=+(cash+t.shop_cheap<=t.shop_gold)
      }
    }
  }
  const slots=t.shop_slots
  const raw={direct,improved,upgradeOnly,afterLine,withReserve,gap,room:+(slots>0),
    ready:+(slots>0&&direct+upgradeOnly>0),blocked:+(slots===0&&direct+upgradeOnly>0),
    onlyHero:+(direct+upgradeOnly>0&&afterLine===0),upgrade:+canUpgrade,
    tradeOff:Math.max(0,direct+upgradeOnly-afterLine),needsBuild:+!built}
  if(!Object.values(raw).every(Number.isFinite))throw Error('Missing town resources')
  return raw
}
