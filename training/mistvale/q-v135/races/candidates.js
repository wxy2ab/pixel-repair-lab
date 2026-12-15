// Replay-only competition between a return to the adaptive opening and
// lower-intervention supply orders. All spending still uses native quotes.
;(()=>{
  const M=globalThis.MV,{build,act}=M.v11Orders,E=M.economy
  function supply(c,live,tide){
    const {s,line,chief,threats,range}=c
    if(M.townBlocked(s,'actions')||chief.hp+10<range.get(chief).hp)return
    const cash=s.gold[0],cost=tide?15:14
    if(cash<cost*2&&line.length<17&&!M.townBlocked(s,'trade')&&M.recruitCells(live).length){
      const stock=M.ecoStock(s)
      const sell=k=>E.prices(s,k).sell
      const type=['stone','crystal','metal','wood','gem'].filter(k=>stock[k]>=(k==='gem'?9:6))
        .sort((a,b)=>sell(b)-sell(a))[0]
      if(type&&sell(type)>=2){
        const a=act('sell',type,{amount:5})
        if(E.quote(s,a))return a
      }
    }
    if(tide&&!threats.length&&M.income(s,0)<30&&line.length>=6){
      for(const [name,n,b] of [['mill',3,2],['market',3,1],['mill',4,2]]){
        const a=build(s,name,n,b)
        if(a&&['build','upgrade'].includes(a.op))return a
      }
    }
  }
  M.races135Pilot=(s,driver,mode,track)=>{
    if(!driver||mode==='base')return driver
    const tide=s.gold.length===4,round=s.round
    if(mode==='delay'){
      // Delay scarce forge actions on crowded four-way fronts. In duels
      // the adaptive opening has time for one more reinforcement wave.
      if(round<(tide?21:14)){
        track('opening')
        return M.v133Turn(s)
      }
      return driver
    }
    if(round<(tide?14:4)||round>(tide?27:13))return driver
    let check=true
    return {...driver,next(live=s){
      if(check){
        check=false
        const a=supply(M.v7Context(M.v4Visible(live)),live,tide)
        if(a){track(a.op);return a}
      }
      return driver.next(live)
    }}
  }
})()
