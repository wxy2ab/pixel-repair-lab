// The arena already conceals unseen fortifications. The browser and
// CLI pass a full board so that legal movement still respects blockers.
// Hide the fort preview there too, without touching the live state.
;(()=>{
  'use strict'
  const M=globalThis.MV,turn=M.v135Turn
  function protect(s){
    const forts=s.eco?.forts
    if(!s.fog||!forts||!Object.keys(forts).length)return s
    const economy=M.mapOf(s).economy
    if(!economy)return s
    let copy
    for(const group of [economy.villages,economy.sources,economy.plots]){
      for(const p of group){
        const key=M.villageKey(p)
        if(!Object.hasOwn(forts,key)||M.explored(s,p))continue
        copy??={...forts}
        delete copy[key]
      }
    }
    if(!copy)return s
    // Keep the live occupancy list for the legal overlay. Every tactical
    // read goes through v4Visible, which filters enemy units by exploration.
    const view=M.strategyView(s)
    view.units=s.units
    view.eco.forts=copy
    return view
  }
  M.v135Turn=(s,model=M.v135Model,search=true,running)=>{
    const wrap=t=>running?Promise.resolve(t):t
    if(!model||running&&!running())return wrap(null)
    const seat=s.seat,driver=turn(protect(s),model,search)
    if(!driver||running&&!running())return wrap(null)
    return wrap({...driver,next(live=s){
      if(running&&!running()||live.seat!==seat)return null
      return driver.next(protect(live))
    }})
  }
})()
