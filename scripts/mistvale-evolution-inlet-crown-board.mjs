// Portable, decision-time features. IDs only join the public shot menu
// with visible units. Neither the recorded action nor its outcome is an input.
const sum=(rows,f)=>rows.reduce((n,t)=>n+Number(f(t)),0)
const max=(rows,f)=>Math.max(0,...rows.map(f))
const roles=['lord','line','armor','blade','rider','wing','bow','spell','mend']
const ready=u=>u.hp>0&&!u.guard&&!u.transport&&!u.z

export function board(M,v,options){
  if(!options.length)return null
  const s=M.v4Visible(v),d=M.distance
  const units=s.units.filter(u=>ready(u)&&(!s.fog||M.explored(s,u)))
  const own=units.filter(u=>!u.side),foes=units.filter(u=>u.side)
  const chief=own.find(u=>u.type==='leader'),top=options[0],shots=top.shots
  const byId=new Map(units.map(u=>[u.id,u])),target=byId.get(top.target)
  if(!chief||!target?.side||target.type!=='leader'||top.hp!==target.hp)throw Error('Expected a visible enemy commander')
  const rank=new Map(units.map(u=>[u,M.stats(u)])),r=u=>rank.get(u)
  const shield=u=>['armor','line'].includes(M.formation(u))
  const gun=u=>r(u).reach>=2
  const support=(army,p,f)=>sum(army,u=>u!==p&&d(u,p)<=2&&f(u))
  const hurt=u=>u.hp*2<r(u).hp
  const cover=units.filter(u=>u.side===target.side)
  const attackers=[...new Set(shots.map(t=>byId.get(t.id)))]
  if(!attackers.length||attackers.some(u=>!u||u.side))throw Error('Missing friendly attacker')
  const profile=M.combatProfile(s,target,M.skillEffects(s,target))
  const ground=M.mapOf(s).tiles,terrain=u=>M.groundPower(u,ground[u.y][u.x])
  const high=p=>'fhck'.includes(ground[p.y][p.x])
  const reach=(units,p)=>sum(units,u=>d(u,p)<=r(u).mp+r(u).reach)
  const x={round:s.round,players:s.config.sides,limited:+!!M.townLimits(s).actions,
    fog:+!!s.fog,fullFog:+(s.config.fog==='all'),gold:s.gold[0],
    orders:s.commands[0].used?0:s.commands[0].points,skyhorn:s.bag?.skyhorn??0,hourglass:s.bag?.hourglass??0,
    enemies:new Set(foes.map(u=>u.side)).size,lords:sum(foes,u=>u.type==='leader'),
    options:options.length,topProb:top.prob,topHp:target.hp,topDamage:top.damage,topShots:shots.length,
    topFraction:target.hp/r(target).hp,topSurplus:top.damage-target.hp,topRatio:top.damage/target.hp,
    topLoss:sum(shots,t=>t.loss),topMove:sum(shots,t=>!!t.move),topRefresh:sum(shots,t=>!!t.refresh),
    topFirst:shots[0].damage,topFirstMove:+!!shots[0].move,topFirstLoss:shots[0].loss,
    topPeak:max(shots,t=>t.damage),topSecond:options[1]?.prob??0,topHigh:sum(shots,t=>high(t)),
    topDistance:d(chief,target),topGround:terrain(target),topDefense:profile.physicalDefense,
    topMagicDefense:profile.magicDefense,topShield:support(cover,target,shield),
    topHeal:support(cover,target,u=>r(u).heal>0),thirdThreat:reach(foes.filter(u=>u.side!==target.side),target),
    ownLeaderHp:chief.hp,ownLeaderFraction:chief.hp/r(chief).hp,ownLeaderGround:terrain(chief),
    ownLeaderUsing:+attackers.includes(chief),ownLeaderThreat:reach(foes,chief),
    ownLeaderFront:support(own,chief,shield),ownLeaderHeal:support(own,chief,u=>r(u).heal>0)}
  for(const [key,army] of Object.entries({own,foe:foes,shot:attackers})){
    const effects=army.flatMap(u=>M.skillEffects(s,u).list)
    const a={count:army.length,ready:sum(army,u=>!u.acted),hp:sum(army,u=>u.hp),weak:sum(army,hurt),
      heroes:sum(army,u=>!!u.hero),ranged:sum(army,gun),fly:sum(army,u=>!!r(u).mobility?.fly),
      speed:max(army,u=>r(u).mp),mp:sum(army,u=>u.mp??0),reach:max(army,u=>r(u).reach),
      heal:sum(army,u=>r(u).heal>0),high:sum(army,high),gear:sum(army,u=>!!u.gear),
      positive:sum(effects,t=>t.power>0),negative:sum(effects,t=>t.power<0),
      supported:sum(army,u=>support(key==='shot'?own:army,u,t=>t.side===u.side&&shield(t))>0)}
    for(const role of roles)a[role]=sum(army,u=>M.formation(u)===role)
    for(const [f,t] of Object.entries(a))x[key+'_'+f]=t
  }
  for(const [k,n] of Object.entries(x)){
    if(!Number.isFinite(n))throw Error('Invalid public crown field '+k)
    if(k!=='topProb'&&k!=='topDamage')x[k]=+n.toFixed(6)
  }
  return x
}
