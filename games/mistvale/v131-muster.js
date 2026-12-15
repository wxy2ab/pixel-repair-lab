// Reprice missiles vs spells at the moment a recruit is ordered. The
// spellcaster can attack plated guards without the wing-vs-bow penalty.
;(()=>{
  'use strict'
  const M=globalThis.MV
  function adapt(live,a,guard){
    const s=M.v4Visible(live),army=M.recruitTypes(s)
    const sky=army.includes('tempest'),reef=army.includes('siren')
    if(!sky&&!reef)return a
    const troops=s.units.filter(u=>!u.side)
    const shield=sky?'windward':'turtle',caster=sky?'tempest':'siren'
    const roster=t=>troops.filter(u=>u.type===t).length
    const armored=guard&&roster(shield)<troops.length/7
    const type=armored?shield:caster
    if(!army.includes(type)||M.stats(M.twilightUnit(s,{side:0,type})).cost>s.gold[0])return a
    return {...a,type}
  }
  M.v131Muster=(s,k=0,model=M.v13Model,search=true)=>{
    const driver=k===0?M.v131Flow(s,0,model,search):k===1?M.v131Economy(s,0,model,search):
      k===2?M.v131Air(s,0,model,search):M.v131Air(s,2,model,search)
    return {index:k,plan:{name:'muster'+k},next(live=s){
      const a=driver.next(live)
      return a?.kind==='recruit'?adapt(live,a,k===1||k===3):a
    }}
  }
})()
