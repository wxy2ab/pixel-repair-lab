// Also embedded verbatim in the offline player. Replacing a move does
// not commit to an attack. The ordinary driver replans from the new hex.
export function position(M,live,original,style){
  if(original?.kind!=='move'||(style!=='hold'&&style!=='support'))return null
  const s=M.v4Visible(live)
  if(s.phase!=='playing'||s.side!==0)return null
  const u=s.units.find(t=>!t.side&&t.id===original.id)
  if(!u||u.type==='leader'||u.guard||u.transport||u.acted||!u.mp||u.hp<=0)return null
  const z=u.z??0,d=M.distance,hold=style==='hold'
  const explored=p=>!s.fog||M.explored(s,p)
  if((original.z??0)!==z||!explored(original))return null
  const nearby=s.units.filter(t=>t!==u&&d(t,original)<=8&&explored(t)&&!t.guard&&t.hp>0)
  if(!nearby.some(t=>t.side&&d(t,original)<=5)||!nearby.some(t=>!t.side))return null
  const map=M.mapOf(s),layer=map.layers?.[z]??map
  const tile=p=>p.x>=0&&p.y>=0&&p.x<layer.w&&p.y<layer.h&&explored(p)?layer.tiles[p.y][p.x]:null
  const source=tile(original)
  // Avoid overriding captures, water crossings or deliberate assaults.
  if(!source||'vkwm'.includes(source)||M.defensePreview?.(s,u,original))return null
  const moves=M.moves(live,u.id,false)
  const safe=p=>d(original,p)<=3&&explored(p)&&(!p.path||p.path.every(explored))&&
    !'wm'.includes(tile(p))&&!M.defensePreview?.(s,u,p)
  const current=moves.find(p=>d(p,original)===0)
  if(!current||!safe(current))return null

  const troop=t=>{
    const r=M.stats(t)
    return {u:t,r,front:['line','armor'].includes(M.formation(t)),rear:r.reach>=2||!!r.heal,
      power:Math.max(0,...r.attacks.map(w=>w.damage*w.strikes))}
  }
  const self=troop(u),friends=[],foes=[]
  for(const t of nearby)(t.side?foes:friends).push(troop(t))
  // Local line-of-sight grids. Unknown terrain cannot justify a shot or
  // prove safety from a visible opponent. Never read the hidden tile.
  const known=[],possible=[]
  for(let y=Math.max(0,original.y-8);y<=Math.min(layer.h-1,original.y+8);y++){
    known[y]=[];possible[y]=[]
    for(let x=Math.max(0,original.x-8);x<=Math.min(layer.w-1,original.x+8);x++){
      const code=tile({x,y,z})
      known[y][x]=code??'m'
      possible[y][x]=code??'.'
    }
  }
  const land=p=>!!known[p.y]?.[p.x]&&!'wm'.includes(known[p.y][p.x])
  // At most six land steps. Count shortest routes once per endpoint,
  // with unknown cells allowed as bypasses but never as evidence for
  // intercepting a route. This ignores occupancy and future orders.
  const fields=new Map(),key=p=>p.y*layer.w+p.x
  function field(from){
    if(fields.has(from))return fields.get(from)
    const cells=new Map(),start={p:from,n:0,ways:1,seen:1}
    cells.set(key(from),start)
    for(const a of cells.values()){
      if(a.n>=6)continue
      for(const p of M.neighbors(a.p.x,a.p.y,z)){
        const code=possible[p.y]?.[p.x]
        if(!code||code==='w'||code==='m')continue
        const id=key(p)
        let t=cells.get(id)
        if(!t){t={p,n:a.n+1,ways:0,seen:0};cells.set(id,t)}
        if(t.n!==a.n+1)continue
        t.ways+=a.ways
        if(land(p))t.seen+=a.seen
      }
    }
    fields.set(from,cells)
    return cells
  }
  const lanes=[]
  if(hold){
    for(const b of foes){
      const travel=b.r.mobility
      if(!land(b.u)||travel?.fly||travel?.water==='aquatic'||b.u.transport)continue
      for(const a of friends){
        const gap=d(a.u,b.u)
        if(gap<2||gap>6||!land(a.u))continue
        const head=field(b.u),end=head.get(key(a.u))
        if(end?.seen)lanes.push({head,tail:field(a.u),end,priority:a.u.type==='leader'?1.5:a.rear?1.2:1})
      }
    }
    if(!lanes.length)return null
  }
  function route(p){
    let share=0
    for(const {head,tail,end,priority} of lanes){
      const a=head.get(key(p)),b=tail.get(key(p))
      if(a&&b&&a.n+b.n===end.n)share=Math.max(share,priority*a.seen*b.seen/end.ways)
    }
    return share
  }
  // A deterministic fire estimate, not a combat roll. A screen only
  // mitigates physical fire on the appropriate incoming ray.
  function fire(a,from,to,gap,screen){
    const origin=known[from.y][from.x],target=known[to.y][to.x]
    const ground=a.u.transport?0:M.groundPower(a.u,origin)
    let best=0
    for(const w of a.r.attacks){
      if(w.reach<gap)continue
      let bonus=ground
      if(gap>=2&&origin==='h'&&target!=='h')bonus+=12
      if(gap>=2&&target==='f'&&!w.magic)bonus-=15
      if(screen&&!w.magic)bonus-=20
      best=Math.max(best,w.damage*w.strikes*(1+bonus/100))
    }
    return best*(1-M.groundEvasion(target)/100)
  }
  function assess(p){
    const code=known[p.y][p.x],cover=M.groundEvasion(code)
    const actor={...u,x:p.x,y:p.y,z}
    const adjacent=[],guards=[]
    let company=0,healing=0,formation=0,screened=0,protects=0
    for(const a of friends){
      const g=d(p,a.u)
      if(g>3)continue
      company++
      if(g<=2&&a.r.heal)healing=Math.max(healing,a.r.heal)
      if(g===1){
        adjacent.push(a)
        if(a.front)guards.push(a.u)
      }
      if(g<=2&&(self.front&&a.rear||self.rear&&a.front))formation++
    }
    let attack=0,exposure=0,approach=0,lord=0,focus=0,shots=0
    for(const b of foes){
      const g=d(p,b.u)
      if(g<=self.r.reach&&M.sight(s,p,b.u,known)){
        const damage=Math.min(b.u.hp,fire(self,p,b.u,g,false))
        if(damage>0){
          shots++
          attack=Math.max(attack,damage)
          if(b.u.type==='leader')lord=damage
          if(friends.some(a=>!a.u.acted&&d(a.u,b.u)<=a.r.reach&&M.sight(s,a.u,b.u,known)))focus++
        }
      }
      if(g<=b.r.reach&&M.sight(s,b.u,p,possible)){
        const screen=guards.some(t=>M.canScreen(b.u,actor,t))
        if(screen&&b.r.attacks.some(w=>!w.magic&&w.reach>=g))screened++
        exposure+=fire(b,b.u,p,g,screen)
      }else if(g<=b.r.mp+b.r.reach){
        approach+=b.power/(1+Math.max(1,g-b.r.reach))
      }
      if(self.front&&g<b.r.reach)for(const a of adjacent){
        if(!a.rear||!M.canScreen(b.u,a.u,actor)||!M.sight(s,b.u,a.u,known))continue
        if(b.r.attacks.some(w=>w.reach>g&&!w.magic))protects++
      }
    }
    const intercept=hold?route(p):0
    let exits=0
    if(intercept)for(const n of M.neighbors(p.x,p.y,z)){
      const c=possible[n.y]?.[n.x]
      if(c&&c!=='w'&&c!=='m')exits++
    }
    const choke=intercept>0&&exits>=2&&exits<=4
    const strong=choke||'bcvk'.includes(code)||cover>=20
    const block=strong?intercept*(choke?16:10):0
    const cooperation=2*Math.min(formation,2)+3*Math.min(screened+protects,2)+
      Math.min(3,company)+Math.min(2,healing/2)+Math.min(2,focus)
    const danger=exposure+.18*approach
    const score=block+cooperation+attack+.4*lord+.22*cover-
      (.48+6/Math.max(8,u.hp))*danger-5*Number(exposure>=u.hp)-1.45*d(p,current)
    return {x:p.x,y:p.y,z,code,cover,intercept,choke,block,company,healing,formation,
      screened,protects,attack,lord,shots,focus,exposure,approach,cooperation,score}
  }
  const before=assess(current)
  let best=null
  for(const p of moves){
    if(p===current||!safe(p))continue
    const after=assess(p),gain=after.score-before.score
    if(gain<4.5||best&&gain<=best.gain||!after.company||
      before.lord>after.lord||before.shots&&!after.shots||after.exposure>=u.hp&&after.exposure>before.exposure)continue
    if(hold){
      if(after.block<6||after.block<=before.block)continue
    }else{
      if(!(after.formation||after.protects||after.screened))continue
      if(after.cooperation<=before.cooperation&&after.exposure>=before.exposure&&after.attack<=before.attack)continue
    }
    best={style,type:u.type,gain,before,after}
  }
  if(!best)return null
  return {action:{kind:'move',id:u.id,x:best.after.x,y:best.after.y,z},features:best}
}
