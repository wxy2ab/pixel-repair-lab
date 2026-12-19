// All observations are taken once, before issuing the first order of the
// turn. The active seat only sees its own treasury and consumables.
import {observeThreat} from './mistvale-evolution-inlet-early-threat-policy.mjs'
const sum=(xs,f)=>xs.reduce((n,t)=>n+Number(f(t)),0)
const active=t=>!t.z&&!t.guard&&!t.transport&&t.hp>0
const fixed=x=>Math.round(x*1e5)/1e5
export function accepts(v){
  const c=v.config
  return c.sides===2&&c.victory==='leaders'&&!!c.townLimits?.actions&&v.round<=14
}
export function scan(M,v){
  if(!accepts(v))return null
  const basic=observeThreat(M,v)
  if(!basic)return null
  const s=M.v4Visible(v),map=M.mapOf(s),d=M.distance
  const own=s.units.filter(u=>!u.side&&active(u)),lord=own.find(t=>t.type==='leader')
  const enemies=s.units.filter(u=>u.side&&active(u)&&(!s.fog||M.explored(s,u)))
  const rival=enemies.find(u=>u.type==='leader')
  const home=map.spawns.find(u=>!u.side&&u.type==='leader')
  const camp=map.spawns.find(u=>u.side&&u.type==='leader')
  if(!lord||!home||!camp)return null
  const side=Number(v.seat===1)
  const x={...basic,war:Number(v.config.mode==='war'),large:Number(map.w>33),secondSeat:side,
    nextRound:v.round+side,full:Number(v.config.fog==='all'),rich:v.config.richness,
    cash:s.gold[0],income:M.income(s,0),wind:s.bag?.tailwind??0,dew:s.bag?.elixir??0,
    points:s.commands?.[0]?.points??0,capital:M.capitalLevel(s,0),gem:M.ecoStock(s,0).gem,
    distance:d(home,camp),away:d(home,lord),toCamp:d(lord,camp),
    visible:enemies.length,enemyLeader:Number(!!rival),leaderGap:rival?d(lord,rival):d(lord,camp)}
  // Compare several plausible rally capacities, never assume an observed
  // enemy stock. Keep exposed back lines separate from shield support.
  for(const [key,units,base,target] of [['us',own,home,rival??camp],['them',enemies,camp,lord]]){
    const xs=units.map(u=>{
      const r=M.stats(u),distance=d(u,target)
      return {gap:distance,away:d(u,base),step:(distance-r.reach)/Math.max(1,r.mp),
        power:Math.max(0,...r.attacks.map(a=>a.damage*a.strikes))*(u.hp/r.hp),
        mobile:r.mp>=7,bow:r.reach>=2,wall:['armor','line'].includes(M.formation(u))}
    })
    x[key+'Advance']=sum(xs,t=>t.away>=6)
    x[key+'Beyond']=Math.max(0,...xs.map(t=>t.away))
    x[key+'Spread']=xs.length?sum(xs,t=>t.away)/xs.length:0
    x[key+'Close']=sum(xs,t=>t.gap<=10)
    x[key+'Step']=Math.min(7,...xs.map(t=>t.step))
    x[key+'Sprint']=sum(xs,t=>t.step<=3&&t.mobile)
    x[key+'Range']=sum(xs,t=>t.step<=3&&t.bow)
    x[key+'Raw']=sum(xs,t=>t.step<=3?t.power:0)
    for(let j=1;j<=4;j++)x[key+j]=sum(xs,t=>t.step<=j)
  }
  x.unattended=Number(x.close<2&&x.usAdvance>=4)
  x.garrison=sum(own,u=>u!==lord&&d(u,home)<=3)
  x.distant=sum(own,u=>u!==lord&&d(u,lord)>=9)
  x.shelter=sum(own,u=>u!==lord&&d(u,lord)<=3&&['line','armor'].includes(M.formation(u)))
  x.holes=M.neighbors(lord.x,lord.y).filter(p=>p.x>=0&&p.y>=0&&p.x<map.w&&p.y<map.h&&
    (!s.fog||M.explored(s,p))&&!own.some(u=>!d(p,u))&&map.tiles[p.y][p.x]!=='m').length
  if(!Object.values(x).every(Number.isFinite))throw Error('Invalid public raid observation')
  return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,fixed(v)]))
}
