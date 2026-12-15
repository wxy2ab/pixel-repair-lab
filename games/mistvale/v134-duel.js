// Two low-durability factions can vary the range and prices of their draft.
// Do not spend an extra training action. Recruit only at the proposed cell.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const cohort={arms:['c5'],bias:[1],cells:[]}
  const reserve={open:cohort,duel:cohort,land:cohort,coast:cohort}
  M.v134DuelPilot=(s,mode,model=M.v133Model,search=true)=>{
    const race=M.stageConfig(s.config,s.chapter).race
    const sea=race===4
    const forced=mode==='cohort'||mode==='academy'
    const m=forced?{...model,prior:{...model.prior,choice:reserve}}:model
    const driver=M.v133Turn(s,m,search)
    if(!driver)return driver
    return {...driver,next(live=s){
      const a=driver.next(live)
      if(a?.kind!=='recruit')return a
      const shooter=sea?'reefbow':'archer',mage=sea?'siren':'wispwing'
      const own=live.units.filter(u=>!u.side)
      const cast=own.filter(u=>u.type===mage).length
      const magic=mode!=='long'&&mode!=='cohort'&&(mode==='arcane'||cast<own.length*.4)
      const type=magic&&live.gold[0]>=18?mage:shooter
      if(type===a.type||!M.recruitTypes(live).includes(type))return a
      const cost=M.stats(M.twilightUnit(live,{type,side:0})).cost
      return cost<=live.gold[0]?{...a,type}:a
    }}
  }
  // Selection pooled by seat across the two development draws. Both
  // mobile factions narrowly favoured V13.1 in duels only. Never change
  // a multiplayer deployment based on these two-player samples.
  M.v134Duel=(s,model=M.v133Model,search=true)=>{
    if(!model||!M.v7Supported(s))return null
    const race=M.stageConfig(s.config,s.chapter).race
    if(s.gold.length===2&&(race===1||race===4))return M.v131Turn(s,model.prior,search)
    return M.v133Turn(s,model,search)
  }
})()
