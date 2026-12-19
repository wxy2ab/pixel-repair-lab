// Current observer only. Enemy bags and hidden cash are never features.
export function observe(P,b){
  const {s,lord:l,foes,friends}=b,d=P.distance
  const c=P.v7Context(s),adj=friends.filter(u=>d(l,u)===1)
  const closest=(a,f)=>Math.min(64,...a.map(f))
  const waves=foes.filter(t=>t.u.type!=='leader')
  const depth=waves.map(({u,r})=>Math.max(0,Math.ceil((d(u,l)-r.reach)/r.mp)-1))
  const targeted=c.ranked.filter(t=>{
    if(!t.lord)return false
    const gap=d(l,t.lord)
    return c.ranked.every(o=>o===t||!o.lord||d(t.lord,o.lord)>=gap-2)
  })
  const guard=adj.filter(u=>['line','armor'].includes(P.formation(u))).length
  const norm=waves.filter(({u})=>u.gear==='boots'||u.training?.attribute==='march')
  const effects=P.skillEffects(s,l)
  const order=s.commands?.[0]
  const economic=(type,n)=>Number(P.economy.has(s,0,type,1,n))
  const spawn=c.map.spawns.find(t=>!t.side&&t.type==='leader')
  const enemyHomes=c.map.spawns.filter(t=>t.side&&t.type==='leader')
  const visible=c.ranked.filter(t=>t.lord)
  const arm=foes.filter(({r})=>r.reach>=2)
  const strength=arm.map(({r,u})=>(r.attacks[0].damage+2)*(r.attacks[0].strikes+1)/(Math.ceil(d(l,u)/r.mp)+2))
  return {round:s.round,players:s.gold.length,fog:+!!s.fog,full:+(c.map.fog?.mode==='all'),city:+!!c.map.rules.city,
    rich:c.map.rules.richness??2,move:spawn?d(l,spawn):0,gap:closest(enemyHomes,t=>d(l,t)),
    hp:l.hp,ratio:l.hp/P.stats(l).hp,cloak:+(l.gear==='cloak'),order:+(l.order==='ward'),guard,adj:adj.length,
    veil:effects.evade,defend:effects.guard,raised:+!!l.branch,team:friends.length,
    cash:P.v11Orders.funds(s),horn:economic('sanctum',4),dew:economic('sanctum',2),
    ready:order?.points??0,enemies:waves.length,visible:visible.length,targets:targeted.length,
    leaders:c.ranked.filter(t=>!!t.goal).length,local:friends.filter(t=>d(t,l)<=5).length,
    exposed:closest(foes,({u,r})=>d(l,u)-r.mp-r.reach),
    direct:depth.filter(v=>!v).length,wind:depth.filter(v=>v<=1).length,third:depth.filter(v=>v<=2).length,
    near:Math.min(9,...depth),bows:arm.length,power:Math.max(0,...strength),boots:norm.length,
    incoming:closest(norm,({u,r})=>d(u,l)/r.mp),hurt:foes.filter(({u,r})=>u.hp<r.hp).length,
    clear:visible.filter(t=>t.lord.hp<.7*P.stats(t.lord).hp).length,
    enemyRange:closest(arm,({u,r})=>d(l,u)/r.mp),enemyFront:closest(visible,t=>d(l,t.lord)),
    over:foes.filter(({u})=>!!u.branch).length}
}
