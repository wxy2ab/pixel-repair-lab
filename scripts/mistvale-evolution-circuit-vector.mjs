// A public, pre-attack row. The square can be an actual destination or
// a visible candidate on a projected board. The model sees neither IDs,
// future orders, command queues nor a seed. All distances use hexes.
export function vector(M,s,u,victim,attack,exchange){
  const d=M.distance,r=M.stats(u),w=M.stats(victim)
  const {taken,dealt,kill,loss}=exchange
  const map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  const friends=[],foes=[]
  for(const q of s.units){
    if(!q.hp||q.id===u.id||q.guard||q.transport||q.z)continue
    if(!q.side)friends.push(q)
    else if(q.side>0&&(!s.fog||M.explored(s,q)))foes.push(q)
  }
  const leader=friends.find(t=>t.type==='leader')
  const mask=s.fog?tiles.map((row,y)=>Array.from(row,(c,x)=>M.explored(s,{x,y,z:0})?c:'m')):tiles
  const ground=tiles[u.y][u.x],stats=q=>M.stats(q)
  const isLine=q=>['armor','line'].includes(M.formation(q))
  let adjacent=0,close=0,healing=0,ready=0,forward=0,support=0,follow=0
  for(const q of friends){
    const gap=d(q,u)
    if(gap>5)continue
    const mate=stats(q)
    if(gap<=1){adjacent++;healing+=mate.heal??0}
    if(gap<=2){close++;if(!q.acted)ready++}
    if(gap<=3&&isLine(q)&&d(q,victim)<d(u,victim))forward++
    if(!q.acted&&d(q,victim)<=mate.reach+q.mp)follow++
    support+=q.hp/(1+gap)
  }
  let sight=0,ranged=0,magic=0,blocked=0,possible=0,future=0,current=0,
      flank=0,enemyNear=0,exposed=0,max=0,nearest=30
  const sides=new Set()
  for(const q of foes){
    const gap=d(q,u),t=stats(q)
    if(gap<=3)enemyNear++
    nearest=Math.min(nearest,gap)
    if(gap>t.reach+t.mp)continue
    const alive=q.id===victim.id?1-kill:1
    if(alive<=0)continue
    sides.add(q.side)
    let hit=0,reach=0,screen=false,arcane=false
    for(const a of t.attacks){
      const power=a.damage*a.strikes
      if(a.reach+t.mp>=gap)reach=Math.max(reach,power)
      if(a.reach<gap)continue
      if(a.magic)arcane=true
      const cover=gap>=2&&!a.magic&&friends.some(g=>M.canScreen(q,u,g))
      screen||=cover
      hit=Math.max(hit,power*(cover?.75:1))
    }
    const direct=hit&&M.sight(s,q,u,mask)
    if(direct){
      current+=hit*alive
      blocked+=Number(screen)
      sight+=alive
      if(gap>=2)ranged+=alive
      if(arcane)magic+=alive
    }
    max=Math.max(max,(direct?hit:reach*.5)*alive)
    possible+=alive
    future+=reach*alive/(1+Math.max(0,gap-t.reach)/Math.max(1,t.mp))
    const closer=friends.filter(a=>d(a,q)<gap).length
    if(!closer)exposed+=alive
    if(q.side!==victim.side)flank+=alive
  }
  const hp=Math.max(1,u.hp-taken)
  const x=[s.gold.length,+!!s.fog,+(s.config?.victory==='eliminate'),friends.length,foes.length,
    +(u.type==='leader'),+!!u.hero,+isLine(u),r.hp,u.hp,u.hp/r.hp,r.heal??0,r.mp,r.reach,
    +(ground==='f'),+(ground==='h'),+(ground==='w'),M.evasion(s,u),M.groundPower(u,ground),
    d(u,victim),leader?d(u,leader):0,+!!r.attacks[attack].magic,
    victim.hp,w.reach,+(victim.type==='leader'),dealt,taken,kill,loss,hp,
    adjacent,close,healing,ready,forward,support,follow,
    sight,ranged,magic,blocked,possible,future,current,flank,enemyNear,exposed,max,nearest,sides.size,
    current/hp,future/hp,max/hp,future/(support+1),possible/(close+1),+!!u.order,
    u.effects?.length??0,victim.effects?.length??0]
  if(!x.every(Number.isFinite))throw Error('Invalid public exposure features '+x.findIndex(v=>!Number.isFinite(v)))
  return x
}
export function project(model,x){
  if(x.length!==model.n||!model.trees.length)throw Error('Wrong risk model')
  const sum=[0,0,0]
  for(let t of model.trees){
    while(t.length===4)t=x[t[0]]<=t[1]?t[2]:t[3]
    for(let j=0;j<3;j++)sum[j]+=t[j]
  }
  return sum.map(v=>v/model.trees.length)
}
