// Browser-safe observation. Compare travel estimates to the actual current
// position, with no reference to a replay, opponent inventory or map ID.
export const turns=[4,6]
export const choices=['scout','lure','raid']
export const options=turns.flatMap(start=>choices.map(arm=>({arm,start,name:arm+'-'+start})))
const total=(a,f)=>a.reduce((m,t)=>m+Number(f(t)),0)
const ratio=(x,y)=>Math.round(1000*x/Math.max(1,y))/1000
export function position(M,v){
  const s=M.v4Visible(v)
  if(!s.units.some(u=>!u.side&&u.type==='leader'))return null
  const {chief,foes,range,line,ranked,map}=M.v7Context(s)
  const {goal,lord,guarded}=ranked[0]??{}
  const d=M.distance,c=s.config,target=goal??chief,dist=d(chief,target)
  const team=line.filter(u=>!u.z&&!u.guard&&!u.transport)
  const unit=u=>range.get(u),count=(a,f)=>ratio(total(a,f),a.length)
  const boost=s.bag.tailwind??0
  const arrival=team.map(u=>{
    const r=unit(u),walk=goal?M.distanceTo(s,u,[goal])(u):10000
    return Math.max(0,(walk-r.reach)/Math.max(1,r.mp))
  })
  const tiles=[]
  if(goal)for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
    const p={x,y,z:0}
    if(d(chief,p)+d(p,target)>dist+2)continue
    tiles.push(s.fog&&!M.explored(s,p)?null:map.tiles[y][x])
  }
  const known=tiles.filter(Boolean)
  const merit=u=>ratio(total(known,k=>M.groundPower(u,k)),15*known.length)
  const close=(u,t)=>d(u,t)<=unit(u).mp+unit(u).reach
  const x={
    city:+(c.mode==='city'),large:+(c.size===4),fog:+!!s.fog,rich:ratio(c.richness,3),
    second:+(v.seat===1),slots:ratio(c.townLimits?.actions??0,3),
    gold:ratio(s.gold[0],60),income:ratio(M.income(s,0),20),stock:ratio(boost,3),
    horn:+!!(s.bag.skyhorn||s.bag.hourglass),points:ratio(s.commands[0].points,6),
    health:ratio(chief.hp,unit(chief).hp),power:ratio(team.length,10),
    mobile:count(team,u=>unit(u).mp>=7),ranged:count(team,u=>unit(u).reach>=2),
    shield:count(team,u=>['armor','line'].includes(M.formation(u))),
    heal:count(team,u=>!!unit(u).heal),gear:count(team,u=>!!u.gear),
    scout:+!!goal,visible:+!!lord,guard:ratio(guarded??0,10),opposition:ratio(foes.length,10),
    danger:ratio(total(foes,u=>close(u,chief)),4),
    reach:count(arrival,a=>a<=1+boost),wave:count(arrival,a=>a<=2+boost),
    lead:ratio(Math.min(9,...arrival),9),distance:ratio(dist,42),
    position:ratio(Math.max(0,...team.map(u=>dist-d(u,target))),32),
    exposed:count(team,u=>foes.some(f=>close(f,u))),
    covered:count(team,u=>team.some(f=>f!==u&&d(f,u)<=2&&['armor','line'].includes(M.formation(f)))),
    clear:ratio(known.length,tiles.length),water:count(known,k=>k==='w'),
    cover:count(known,k=>'fhk'.includes(k)),advantage:count(team,merit)-count(foes,merit)
  }
  if(!Object.values(x).every(Number.isFinite))throw Error('Invalid public feature')
  return x
}
