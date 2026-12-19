// Only use one observation from measure(M, ownTurnView). These are scores
// for ranking unresolved siblings on the same clock, not win probabilities.
// The portable kernel has no external dependencies. A null model extracts
// the fitting vector, never a fallback decision.
export function value(model,x){
  const cap=(a,b=1)=>Math.min(b,Math.max(-b,a))
  const sat=(a,b)=>a/(Math.abs(a)+b)
  const frac=(a,b,k)=>(a-b)/(a+b+k)
  const own=Math.max(1,x.own),hp=Math.max(1,x.lordHp)
  const pressure=cap(x.lordReachRisk/3)
  const volley=cap(x.lordDamage/hp)
  const opportunity=cap(x.lordAttack)
  const reserves=x.gold+3*x.income
  const upkeep=x.wood+x.stone+2*(x.metal+x.gem+x.crystal)
  const harvest=x.woodIncome+x.stoneIncome+2*(x.metalIncome+x.gemIncome+x.crystalIncome)
  const active=1-x.eliminate
  const mix=[
    // Army, force relative to visible opposition, mobile firepower.
    sat(x.own,12),sat(x.hp,420),sat(x.power,500),x.powerLead,
    sat(x.strongestPower,500),sat(x.foePower,900),x.visibleSides/(x.players-1),
    sat(x.bow+x.magic,6),sat(x.healers,2),sat(x.heroes,4),x.wounded/own,
    // Current legal threats and their effect on a live commander.
    x.lordHealth,+(x.lordHp===0),pressure,volley,opportunity,cap(x.lordKill),
    active*pressure,active*volley,active*opportunity,active*cap(x.lordKill),
    x.visibleLords?1-x.weakestLordHealth:0,cap(x.lordGuards/3),cap(x.lordExits/4),
    // Exchange opportunities, protection and deployment.
    sat(x.readyDamage,100),sat(x.hostileDamage,100),sat(x.freeShots,6),
    frac(x.killTargets,x.atRisk,2),sat(x.shooters,6),x.exposed/own,
    x.shielded/own,x.isolated/own,sat(x.trios,2),cap((x.ownCover-16)/14),
    cap(x.ownGround/8),x.passLead,x.bridgeLead,x.ridgeLead,x.exploredShare,
    // Current resources and static income. No future purchases or rolls.
    sat(reserves,65),sat(x.income,14),sat(upkeep,40),sat(harvest,14),
    sat(x.buildings,6),x.project/3,sat(x.buildingGap+x.projectGap,3),
    sat(x.troopOptions,3),sat(x.recruitCells,3),sat(x.upgrades,3),
    cap(x.tailwind),cap(x.elixir),cap(x.potion),x.score
  ]
  if(!mix.every(Number.isFinite))throw Error('Incomplete public measure')
  if(model===null)return mix
  if(model?.version!==1||model.weights?.length!==mix.length)throw Error('Invalid branch value model')
  const result=mix.reduce((s,v,j)=>s+model.weights[j]*v,0)
  if(!Number.isFinite(result))throw Error('Nonfinite branch value')
  return result
}
