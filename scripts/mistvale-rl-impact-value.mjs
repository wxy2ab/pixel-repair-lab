// Shared by archived extraction and the live player. The small basis is
// intentionally a subset of the published Watchtower strike description.
export function factors(t,round,players,leaders){
  const wall=t.role==='line'||t.role==='armor'
  return [1,t.lord,+!!(t.lord&&leaders),t.healer,t.hero,t.ranged,+wall,
    t.pressure,Math.min(2,t.threat/30),Math.min(1,round/24),+(players===2)]
}
export function vector(t,round,players,leaders,y=t){
  const g=factors(t,round,players,leaders)
  return [...g.map(x=>x*y.dealt/30),...g.map(x=>x*y.kill),
    -y.taken/30,-y.loss,-t.ownLord*y.taken/30,-t.ownLord*y.loss]
}
export function estimate(net,t,round,players,leaders){
  const x=vector(t,round,players,leaders)
  if(x.length!==net.length)throw Error('Invalid impact projection')
  const v=x.reduce((s,z,i)=>s+z*net[i],0)
  if(!Number.isFinite(v))throw Error('Invalid strike value')
  return v
}
