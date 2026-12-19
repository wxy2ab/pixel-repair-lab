// Portable evaluation of this seat's public board at the start of a turn.
// Straight-line pressure estimates use rank, gear and terrain evasion.
// These are not legal paths, full combat forecasts or kill probabilities.
// A hypothetical enemy resupply is a scenario, never an inventory read.
const sum=(a,f)=>a.reduce((n,t)=>n+f(t),0)
const ratio=(a,b,c=1)=>(a-b)/(a+b+c)
const active=u=>u.hp>0&&!u.guard&&!u.z&&!u.transport
const lord=t=>t.u.type==='leader'
const round=x=>Math.round(x*10000)/10000
const clip=(v,m)=>Math.min(m,Math.max(-m,v))
const power=(a,h)=>a.raw*(.45+.55*h)+.32*a.u.hp
const count=(xs,f)=>sum(xs,t=>Number(f(t)))
export function life(P,t){
  return t.u.hp+(t.u.gear==='phoenix'?Math.ceil(P.stats({...t.u,gear:undefined}).hp/2):0)
}

// A long-range weapon may reach earlier than a powerful melee option.
// Each refill extends the same unspent turn for all eligible units.
export function attack(P,a,t,ownTurn){
  const distance=P.distance(a.u,t.u),mp=ownTurn?a.u.mp:a.r.mp
  const ready=Math.max(1,a.r.mp)
  const need=Math.max(0,Math.ceil((distance-a.r.reach-mp)/ready))
  const shield=t.guards.some(x=>P.canScreen(a.u,t.u,x.u))
  const damageByRefill=[0,0,0,0]
  for(const w of a.r.attacks){
    const damage=w.damage*w.strikes*(shield&&!w.magic&&w.reach>1?.72:1)*Math.max(.1,1-t.evasion/100)
    const first=Math.max(0,Math.ceil((distance-mp-w.reach)/ready))
    for(let n=first;n<=3;n++)damageByRefill[n]=Math.max(damageByRefill[n],damage)
  }
  return {distance,need,now:damageByRefill[0],damageByRefill}
}

export function frame(P,live){
  const s=P.v4Visible(live)
  const units=s.units.filter(u=>active(u)&&(!u.side||!s.fog||P.explored(s,u))).map(u=>{
    const r=P.stats(u)
    const raw=Math.max(0,...r.attacks.map(w=>w.damage*w.strikes))
    const f=P.formation(u),hp=u.hp/Math.max(1,r.hp)
    return {u,r,raw,hp,shield:f==='armor'||f==='line',evasion:P.evasion(s,u),strength:power({u,raw},hp)}
  })
  const own=units.filter(a=>!a.u.side),foes=units.filter(a=>a.u.side)
  const chief=own.find(lord)
  if(!chief)return null
  for(const u of units){
    const near=units.filter(a=>a.u.side===u.u.side&&P.distance(a.u,u.u)===1)
    u.guards=near.filter(a=>a.shield)
    u.heal=near.some(a=>a.r.heal>0)
    u.support=near.length
  }
  const groups=[...Map.groupBy(foes,t=>t.u.side).values()]
  const best=f=>Math.max(0,...groups.map(f))
  const strength=xs=>sum(xs,a=>a.strength)
  const visibleLords=foes.filter(lord)
  const risk=foes.map(a=>attack(P,a,chief,false))
  const durability=life(P,chief)
  const incoming=n=>best(group=>sum(group,a=>{
    const v=risk[foes.indexOf(a)]
    return v.damageByRefill[n]
  }))/Math.max(1,durability)
  const supply=s.bag?.tailwind??0
  const enemy=visibleLords.map(t=>{
    const shots=own.filter(a=>!a.u.acted).map(a=>attack(P,a,t,true))
    const target=life(P,t)
    return {ready:sum(shots,a=>a.now)/target,
      extended:sum(shots,a=>a.damageByRefill[Math.min(supply,3)])/target,
      close:count(shots,a=>a.need===0),guard:t.guards.length}
  })
  const opportunity=f=>Math.max(0,...enemy.map(f))
  let friendsAtRisk=0,reachableFoes=0,isolated=0,localOurs=0,localTheirs=0
  for(const a of own){
    const threatened=foes.some(t=>P.distance(a.u,t.u)<=t.r.reach+t.r.mp)
    if(threatened){
      friendsAtRisk++
      localOurs+=a.strength
      if(!a.support)isolated++
    }
  }
  for(const t of foes){
    if(own.some(a=>P.distance(a.u,t.u)<=a.r.reach+a.u.mp)){
      reachableFoes++
      localTheirs+=t.strength
    }
  }
  const total=strength(own),other=best(strength),near=risk.map(t=>t.distance)
  const cmd=s.commands[0]
  const x={
    round:s.round,players:s.config.sides,fog:Number(!!s.fog),full:Number(s.config.fog==='all'),
    limited:P.townLimits(s).actions,rich:s.config.richness??2,
    health:chief.hp,hp:chief.u.hp,ward:Number(chief.u.order==='ward'),cover:chief.evasion,
    guards:chief.guards.length,heal:Number(chief.heal),adjacent:chief.support,
    enemies:foes.length,own:own.length,fronts:groups.length,visible:enemy.length,
    theirs:other,strength:total,lead:ratio(total,other,100),crowd:ratio(total,strength(foes),100),
    mass:ratio(own.length,best(a=>a.length),3),
    ranged:count(own,a=>a.r.reach>=2),healers:count(own,a=>a.r.heal>0),
    armor:count(own,a=>a.shield),heroes:count(own,a=>a.u.hero!=null),
    injured:count(own,a=>a.hp<.6),supported:count(own,a=>a.guards.length>0||a.heal),
    clustered:count(own,a=>a.support>=2),ground:sum(own,a=>a.evasion)/own.length,
    distance:Math.min(60,...near),approach:Math.min(8,...risk.map(t=>t.need)),
    income:P.income(s,0),gold:s.gold[0],capital:P.capitalLevel(s,0),
    supplies:supply,horns:s.bag?.skyhorn??0,points:cmd.used?0:cmd.points,
    exposure:count(risk,t=>t.now>0),danger:incoming(0),oneRefill:incoming(1),surge:incoming(3),
    push:opportunity(t=>t.ready),burst:opportunity(t=>t.extended),attackers:opportunity(t=>t.close),
    friendsAtRisk,reachableFoes,isolated,contact:ratio(localOurs,localTheirs,100),
    contested:ratio(reachableFoes,friendsAtRisk,3),
    pressure:clip(opportunity(t=>t.ready)-incoming(0),4),
    exchange:clip(opportunity(t=>t.extended)-incoming(3),4)}
  for(const [k,v] of Object.entries(x)){
    if(!Number.isFinite(v))throw Error('Non-finite public feature '+k)
    x[k]=round(v)
  }
  return x
}

const changes=['lead','strength','own','enemies','contact','danger','hp','income','supplies','push','distance','guards','surge']
export function trajectory(){
  const history=[]
  return x=>{
    if(!x)return null
    if(history.length&&history.at(-1).round>=x.round)throw Error('Expected one observation per new turn')
    const t=history[0]??x,out={...x,lag:x.round-t.round}
    for(const k of changes)out['change_'+k]=round(x[k]-t[k])
    history.push({...x})
    if(history.length>3)history.shift()
    return out
  }
}
