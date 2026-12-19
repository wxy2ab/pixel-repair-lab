// Browser-safe. Supply the same public observer as the acting player.
// Extra movement is a hypothetical range, never an enemy inventory read.
const ground=u=>!u.z&&!u.transport&&!u.guard&&u.hp>0
const sum=(rows,f)=>rows.reduce((n,t)=>n+f(t),0)
const clip=(v,limit)=>Math.min(limit,Math.max(-limit,v))
export function observeThreat(P,v){
  const s=P.v4Visible(v)
  const own=s.units.filter(u=>!u.side&&ground(u)),lord=own.find(u=>u.type==='leader')
  if(!lord)return null
  const foes=s.units.filter(u=>u.side&&ground(u)&&(!s.fog||P.explored(s,u)))
  const d=u=>P.distance(u,lord)
  const screen=u=>['armor','line'].includes(P.formation(u))
  const near=own.filter(u=>d(u)===1),guards=near.filter(screen),circle=own.filter(u=>u!==lord&&d(u)<=3)
  const evade=P.evasion(s,lord),stats=P.stats(lord)
  const wave=foes.map(u=>{
    const r=P.stats(u),gap=d(u),screened=guards.some(t=>P.canScreen(u,lord,t))
    const slack=gap-r.reach-r.mp
    const raw=Math.max(0,...r.attacks.map(w=>w.damage*w.strikes*(screened&&!w.magic&&w.reach>1?.75:1)))
    return {side:u.side,mp:r.mp,gap,slack,raw,screened,range:r.reach,
      arrivals:slack/Math.max(1,r.mp),fly:r.mobility.fly}
  }).sort((a,b)=>a.arrivals-b.arrivals)
  const ready=wave.filter(t=>t.slack<=0),soon=wave.filter(t=>t.arrivals<=1)
  const risk=xs=>sum(xs,t=>t.raw)*Math.max(.15,1-evade/100)/lord.hp
  const distance=Math.min(36,...wave.map(t=>t.gap))
  const weak=near.filter(u=>u.hp<.5*P.stats(u).hp).length
  const count=fn=>soon.filter(fn).length
  return {
    round:s.round,players:s.config.sides,limited:s.config.townLimits.actions,
    fog:Number(!!s.fog),hp:lord.hp,health:lord.hp/stats.hp,evade,
    ward:Number(lord.order==='ward'),front:guards.length,adjacent:near.length,weak,close:circle.length,
    heal:circle.filter(u=>P.stats(u).heal>0).length,own:own.length,
    nearest:distance,arrive:clip(wave[0]?.arrivals??5,5),second:clip(wave[1]?.arrivals??5,5),
    third:clip(wave[2]?.arrivals??5,5),now:ready.length,soon:soon.length,
    flanks:new Set(soon.map(t=>t.side)).size,ranged:count(t=>t.range>1),
    open:count(t=>!t.screened),flying:count(t=>t.fly),
    fast:count(t=>t.mp>=8),unseen:Number(!wave.length),inRange:count(t=>t.gap<=t.range),
    risk:Math.min(4,risk(ready)),burst:Math.min(5,risk(soon)),
    exposed:Number(!guards.length&&soon.length>0),
    isolated:Number(near.length<2&&wave.length>0),
    far:wave.filter(t=>t.arrivals<=2).length
  }
}
