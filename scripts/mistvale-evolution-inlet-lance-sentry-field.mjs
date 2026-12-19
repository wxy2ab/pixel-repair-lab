// Per-seat observation at the start of a friendly turn, under protectedView.
// Estimates cover a short trip toward a keep. No opposing private order,
// fogged unit, unvisited terrain, seed or outcome enters these fields.
import {position} from './mistvale-evolution-inlet-ferry-position.mjs'
const count=(a,f)=>a.reduce((s,t)=>s+Number(f(t)),0)
const round=n=>Math.round(n*10000)/10000
const clip=n=>Math.max(-2,Math.min(2,n))
const min=a=>Math.min(5,...a)
export function field(M,v){
  const s=M.v4Visible(v)
  const onBoard=u=>u.hp>0&&!u.guard&&!u.transport&&!u.z
  const known=p=>!s.fog||M.explored(s,p)
  const home=s.units.filter(t=>onBoard(t)&&!t.side)
  const lord=home.find(t=>t.type==='leader')
  if(!lord)return null
  const own=home.filter(t=>t!==lord),other=s.units.filter(t=>onBoard(t)&&t.side&&known(t))
  const map=M.mapOf(s),d=M.distance
  const nearest=a=>a.sort((a,b)=>d(lord,a)-d(lord,b))[0]
  const target=nearest(other.filter(t=>t.type==='leader'))??
    nearest(map.spawns.filter(t=>t.type==='leader'&&t.side&&!known(t)))
  const stats=new Map(home.concat(other).map(t=>[t,M.stats(t)])),rank=t=>stats.get(t)
  const shield=t=>['line','armor'].includes(M.formation(t))
  const eta=(u,p)=>{
    if(!p)return 9
    const z=rank(u)
    const pace=Math.max(1,z.mp*(z.mobility?.fly?1:.8))
    return Math.max(0,(d(u,p)-z.reach)/pace)
  }
  const approach=other.map(t=>eta(t,lord)).sort((a,b)=>a-b)
  const wave=own.map(t=>eta(t,target)).sort((a,b)=>a-b)
  const defenders=own.filter(t=>d(t,lord)<=3)
  const close=other.filter(t=>eta(t,lord)<=2)
  const staging=own.filter(t=>eta(t,target)<=2)
  const pressure=(team,p)=>count(team,t=>{
    const z=rank(t),hit=Math.max(0,...z.attacks.map(a=>a.damage*a.strikes))
    return hit*(t.hp/Math.max(1,z.hp))*Math.max(0,1-.3*eta(t,p))
  })
  const a=position(M,v)
  const extra={
    friends:own.length/10,foes:other.length/10,back:defenders.length/5,
    wall:count(defenders,shield)/3,adjacent:count(defenders,t=>d(t,lord)===1)/4,
    medic:count(defenders,t=>rank(t).heal>0)/2,
    reserve:count(own,t=>d(t,lord)<=rank(t).mp&&shield(t))/4,
    deep:count(own,t=>d(t,lord)>rank(t).mp+3)/6,
    together:count(own,t=>own.some(q=>t!==q&&d(t,q)<=2))/Math.max(1,own.length),
    bowCover:count(own,t=>rank(t).reach>=2&&own.some(q=>t!==q&&shield(q)&&d(q,t)===1))/4,
    sustain:count(own,t=>shield(t)&&own.some(q=>t!==q&&rank(q).heal>0&&d(q,t)<=2))/3,
    fast:count(own,t=>rank(t).mobility?.fly)/5,
    nearEnemy:min(approach)/5,thirdEnemy:(approach[2]??5)/5,
    one:count(approach,t=>t<=1)/3,two:close.length/4,hostileAir:count(close,t=>rank(t).mobility?.fly)/3,
    shot:count(close,t=>rank(t).reach>=2)/4,enemyPower:pressure(close,lord)/Math.max(1,lord.hp),
    ourPower:pressure(staging,target)/60,attack:min(wave)/5,third:(wave[2]??5)/5,
    contact:count(wave,t=>t<=1)/4,join:staging.length/4,found:+!!target,
    behind:(min(wave)-min(approach))/5,
    center:M.groundPower(lord,map.tiles[lord.y][lord.x])/15,
    effect:count(home,t=>(t.effects??[]).length)/8,enemyEffect:count(other,t=>(t.effects??[]).length)/8,
    first:+(s.seat===0),late:s.seat/(s.config.sides-1),full:+(s.config.fog==='all'),
    players:s.config.sides,round:s.round,race:s.config.race}
  const out={...a,...Object.fromEntries(Object.entries(extra).map(([k,v])=>[k,round(v)]))}
  if(!Object.values(out).every(Number.isFinite))throw Error('Incomplete visible field')
  return out
}
const features=['city','large','fog','rich','slots','full','late','power','health','gold','income','stock',
  'shield','heal','mobile','ranged','gear','clear','cover','water','advantage','distance','position','visible',
  'wave','exposed','covered','guard','back','wall','adjacent','medic','reserve','deep','together','bowCover',
  'sustain','fast','nearEnemy','thirdEnemy','one','two','hostileAir','shot','enemyPower','ourPower',
  'attack','third','contact','join','found','behind','center','effect','enemyEffect']
export function input(f){
  const a=[1,...features.map(k=>f[k]),...Array.from({length:6},(_,k)=>+(f.race===k)),
    f.late*f.full,f.late*f.exposed,f.late*f.behind,(1-f.wall)*f.two,f.stock*f.join,
    f.power*f.together,f.enemyPower*(1-f.reserve),f.third-f.thirdEnemy]
  if(!a.every(Number.isFinite))throw Error('Invalid public field')
  return a.map(clip)
}
