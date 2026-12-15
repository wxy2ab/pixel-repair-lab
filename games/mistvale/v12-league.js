// Public opening features. Recomputing them after a reload gives the
// same commitment even if the lord moves or the army changes composition.
;(()=>{
  'use strict'
  const M=globalThis.MV
  M.v12LeagueNames=Object.freeze({
    duel:Object.freeze(['muster','salvo','pincer','expedition']),
    melee:Object.freeze(['bastion','intercept','investment','encircle'])
  })
  M.v12LeagueInputs=s=>{
    const m=M.mapOf(s),r=m.rules
    const posts=m.spawns.filter(p=>p.type==='leader'),home=posts.find(p=>!p.side)
    const gaps=posts.filter(p=>p.side&&p.side<s.gold.length).map(p=>M.distance(home,p))
    const x=M.v12Features(s)
    x[0]=(Math.min(...gaps)-26)/8
    return x.concat(s.gold.length-3,+(r.victory==='eliminate'),+r.city,
      r.city&&r.project!=='off'?1:0,r.city?(r.buildings-4)/2:0,
      +(M.townLimits(s).actions===1)).map(n=>Math.round(n*1e4)/1e4)
  }
  M.v12LeagueOption=function(s,label,k,search=true,running){
    if(running&&!running())return Promise.resolve(null)
    const name=M.v12LeagueNames[label]?.[k]
    if(!name||!Number.isInteger(k))throw Error('Unknown league plan')
    const t=label==='melee'?M.v12Fronts(s,k,search,running):
      k===3?M.v12BudgetOption(s,2):M.v12Fortress(s,k)
    const wrap=turn=>turn&&(!running||running())?{...turn,index:k,plan:{name}}:null
    return running?Promise.resolve(t).then(wrap):wrap(t)
  }
})()
