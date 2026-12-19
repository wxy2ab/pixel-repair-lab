// Research only. Call inside protectedView on the active side's current
// view. No trace, physical seat, scenario index, seed, RNG or future state.
export function early(M,v,mode='approach'){
  if(!['approach','pressure'].includes(mode))throw Error('Unknown early order mode')
  if(v.side!==0||v.phase!=='playing')return
  const pool=v.commands?.[0]
  if(!pool||pool.used||pool.points<M.commandTypes.charge.cost)return
  const s=M.v4Visible(v),refill=(s.bag.tailwind??0)>0,pressure=mode==='pressure'
  const active=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
  const foes=s.units.filter(u=>u.side&&active(u)&&(!s.fog||M.explored(s,u)))
  const crew=s.units.filter(u=>!u.side&&active(u)&&!u.acted&&u.type!=='leader').map(u=>({u,r:M.stats(u)}))
  if(crew.length<2)return
  const goals=foes.filter(u=>u.type==='leader').map(u=>({p:u,target:'lord'}))
  // Starting locations are public. Never assume current occupation or
  // health at a spawn, and never query an unseen unit for its strength.
  if(!goals.length)for(const p of M.mapOf(s).spawns){
    if(p.type==='leader'&&p.side)goals.push({p,target:'spawn'})
  }
  if(pressure)for(const p of foes)if(p.type!=='leader')goals.push({p,target:'contact'})
  let best
  for(const {p,target} of goals){
    const hp=target==='spawn'?null:p.hp
    // Movement budget is an optimistic screening bound, not a prediction
    // of legal paths. This policy issues no movement or attacks.
    const line=crew.filter(({u,r})=>(pressure||r.reach>1)&&
      M.distance(u,p)<=u.mp+r.reach+(refill?r.mp:0))
    if(line.length<2)continue
    for(const {u} of line){
      const nearby=new Set(M.recipients(s,u.id,'charge').map(f=>f.id))
      const group=line.filter(t=>nearby.has(t.u.id))
      if(group.length<2)continue
      const power=group.reduce((n,{r})=>n+Math.max(...r.attacks.map(w=>(w.damage+2)*w.strikes)),0)
      if(!pressure&&hp!==null&&power<hp)continue
      const score=(target==='lord'?1000:target==='spawn'?500:0)+power
      if(!best||score>best.score)best={score,order:{action:{kind:'order',order:'charge',id:u.id},
        ids:group.map(t=>t.u.id),target,point:[p.x,p.y],hp,power,refill}}
    }
  }
  return best?.order
}

