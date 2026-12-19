// Called only at a real, public first proposal. In fog a possible unseen
// leader is represented by its last known objective, never a hidden unit.
const count=(row,f)=>row.filter(f).length
const sum=(row,f)=>row.reduce((s,t)=>s+f(t),0)
const min=(row,f)=>row.reduce((s,t)=>Math.min(s,f(t)),96)
const live=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
export function reserve(M,v){
  const s=M.v4Visible(v),visible=t=>!s.fog||M.explored(s,t)
  const own=s.units.filter(t=>!t.side&&live(t)),ready=own.filter(t=>!t.acted)
  const foes=s.units.filter(t=>t.side&&live(t)&&visible(t))
  const chiefs=foes.filter(t=>t.type==='leader'),leader=own.find(t=>t.type==='leader')
  const {ranked}=M.v7Context(s),goal=ranked[0]?.goal
  const gap=u=>goal?M.distance(u,goal):96
  const reaches=(u,extra)=>chiefs.some(t=>M.distance(t,u)<=M.stats(u).reach+u.mp+extra)
  const canHelp=(u,p)=>M.distance(u,p)<=2
  const ranged=ready.filter(t=>M.stats(t).reach>=2)
  const ranks=new Map(ready.map(u=>[u.id,M.stats(u)]))
  const speed=u=>ranks.get(u.id).reach+u.mp
  const inSight=ready.filter(u=>foes.some(t=>M.distance(t,u)<=speed(u)))
  const lim=M.townLimits(s),used=M.townCounts(s)
  const slots=lim.actions?Math.max(0,lim.actions-used.actions):20
  const x={
    gold:s.gold[0],funds:M.v11Orders.funds(s),slots,
    enemyLords:chiefs.length,nearestLord:min(chiefs,t=>M.distance(t,leader)),
    objectives:ranked.length,nearestGoal:min(ready,gap),runner:count(ranged,u=>gap(u)<=speed(u)),
    reserve:count(ranged,u=>gap(u)<=speed(u)+M.stats(u).mp),
    distanceToShot:min(ready,u=>Math.max(0,gap(u)-speed(u))),
    canMarch:+(!s.commands[0].used&&s.commands[0].points>=2),
    canSurge:+(!s.commands[0].used&&s.commands[0].points>=3),
    leaderSpeed:leader.mp,scouts:count(inSight,u=>speed(u)>=8),
    indirect:count(inSight,u=>!reaches(u,0)),expected:count(ready,u=>reaches(u,0)),
    afterMarch:count(ready,u=>reaches(u,3)),extraRange:count(ready,u=>reaches(u,M.stats(u).mp)),
    rested:count(ranged,t=>t.hp>=M.stats(t).hp*.75),
    unsupported:count(ranged,u=>!own.some(t=>u.id!==t.id&&canHelp(t,u)&&['armor','line'].includes(M.formation(t)))),
    heroes:count(ready,t=>!!t.hero),upgraded:count(ready,t=>!!t.branch),
    shields:count(ready,t=>['armor','line'].includes(M.formation(t))),
    regeneration:sum(ready,t=>ranks.get(t.id).heal??0),
    hostile:count(foes,u=>M.distance(leader,u)<=M.stats(u).reach+M.stats(u).mp+3),
    safeLord:+(leader.gear==='phoenix'),volley:sum(ranged,u=>Math.max(0,...ranks.get(u.id).attacks.map(a=>a.strikes*a.damage))),
    fight:count(foes,u=>own.some(t=>M.distance(u,t)<=M.stats(u).reach+M.stats(u).mp)),
    ability:count(ready,u=>M.abilities(u).some(id=>M.skillCost(id)<=M.skillPoints(u))),
  }
  for(const item of ['skyhorn','elixir','tailwind']){
    x[item]=s.bag[item]??0
    const a=M.v11Orders.craft(s,item)
    x[item+'Craft']=+(a?.op==='craft')
    x[item+'Market']=+(!!a&&a.op!=='craft')
  }
  x.hourglass=s.bag.hourglass??0
  if(!Object.values(x).every(Number.isFinite))throw Error('Invalid public resource observation '+JSON.stringify(x))
  return x
}
