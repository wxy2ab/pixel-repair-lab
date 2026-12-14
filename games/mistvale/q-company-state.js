// V3 augments the public board with mobility, terrain, formation and spending.
;(()=>{
  'use strict'
  const M=globalThis.MV
  function companyState(state){
    const obs=M.qObserve(state,true)
    if(!obs)return null
    const s=M.strategyView(state),map=M.mapOf(s)
    // V2's last 18 entries refer to a different set of actions.
    const x=obs.x.slice(0,-18)
    const tiles=map.tiles.flatMap(row=>Array.from(row))
    for(const t of ['h','w','f','m','v'])x.push(tiles.filter(v=>v===t).length*6/tiles.length)
    const c=s.config
    x.push(c.richness/3,+(c.project==='trade'),+(c.project==='beacon'),
      +(!!c.townLimits),Math.min(1,(c.townLimits?.actions??6)/6))
    const a=s.units.filter(u=>!u.side),b=s.units.filter(u=>u.side)
    for(const units of [a,b]){
      const ranks=units.map(u=>M.stats(u)),size=Math.max(1,ranks.length)
      x.push(ranks.filter(r=>r.mobility.fly).length/size,ranks.filter(r=>r.reach>=3).length/size,
        ranks.filter(r=>r.attacks.some(w=>w.magic)).length/size,
        ranks.reduce((total,r)=>total+r.mp,0)/size/8,
        units.filter(u=>M.evasion(s,u)>=40).length/size,
        units.filter(u=>(u.side?a:b).some(v=>M.distance(u,v)<=M.stats(u).reach)).length/size)
    }
    const cost=Object.entries(M.ecoStock(s,0)).reduce((n,[k,v])=>n+v*M.economy.prices(s,k).sell,0)
    x.push(cost/50,(cost+s.gold[0])/75,(a.length-b.length)/10)
    if(!x.every(Number.isFinite))throw Error('Invalid company state')
    return x.map(v=>Math.round(10000*Math.max(-4,Math.min(4,v)))/10000)
  }
  M.companyState=companyState
})()
