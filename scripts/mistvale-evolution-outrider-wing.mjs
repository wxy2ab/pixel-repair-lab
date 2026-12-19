// Scouting an unexplored public starting castle is legal. No planned enemy
// coordinates, guessed inventory or hidden tiles are supplied by the runner.
const xy=p=>({x:p.x,y:p.y,z:p.z??0})
const active=u=>u.hp>0&&!u.guard&&!u.z&&!u.transport&&!u.acted
const known=(M,s,p)=>!s.fog||M.explored(s,p)
const long=r=>r.reach>=3

export function target(M,c,focus,mode){
  const d=M.distance
  const groups=c.ranked.filter(t=>t.goal)
  if(!groups.length)return
  const weight=t=>{
    const distance=d(t.goal,c.chief)
    const attackers=t.units.filter(u=>!u.guard&&d(u,c.chief)<13).length
    const forward=c.line.filter(u=>d(u,t.goal)<=10).length
    const value=mode==='flank'?distance*.5-1.2*t.guarded:mode==='danger'?6*attackers-distance*.6:-distance
    return value+4*forward+10*(t.side===focus)+(t.lord?5:0)
  }
  return groups.sort((a,b)=>weight(b)-weight(a))[0]
}

// Price only one legal action per call. Recheck recruitment, spending
// limits and the treasury after every trade or real payment.
export function enlist(M,v,c,goal,spec){
  const {line,s,range}=c
  if(line.filter(u=>long(range.get(u))).length>=spec.bows)return
  const cells=M.recruitCells(v).filter(p=>!p.z&&known(M,s,p))
  if(!cells.length)return
  const types=M.recruitTypes(s).map(type=>{
    const u=M.twilightUnit(s,{type,side:0,branch:0}),r=M.stats(u)
    const damage=Math.max(0,...r.attacks.filter(w=>w.reach>=3).map(w=>w.strikes*w.damage))
    return {type,r,value:damage+2.5*r.mp-r.cost}
  }).filter(t=>long(t.r))
  const choice=types.sort((a,b)=>b.value-a.value)[0]
  if(!choice)return
  const p=cells.sort((a,b)=>M.distance(a,goal)-M.distance(b,goal))[0]
  const a={kind:'recruit',type:choice.type,...xy(p)}
  return M.v11Orders.pay(s,a,{gold:choice.r.cost},spec.keep)
}
export function approach(M,v,c,u,goal,gate,axis){
  const {s,foes,range}=c,d=M.distance,r=range.get(u)
  const before=d(u,goal),aim=Math.max(gate,r.reach)
  if(before<=aim||!u.mp)return
  const route=M.moves(v,u.id,false)
  const choices=[]
  for(const p of route){
    if(p.z||!p.path.length||p.cost>u.mp)continue
    const gap=d(p,goal)
    if(gap>=before||gap<gate)continue
    const seen=known(M,s,p)
    if(seen&&(M.wildAt?.(s,p)||M.defensePreview?.(s,u,p)?.failed))continue
    const tile=seen?M.mapOf(s).tiles[p.y][p.x]:null
    const exposed=foes.filter(t=>d(p,t)<=range.get(t).reach).length
    const direction=(goal.x-u.x)*(p.y-u.y)-(goal.y-u.y)*(p.x-u.x)
    const flank=axis*Math.sign(direction)
    const value=-6*Math.abs(gap-aim)-Math.min(4,exposed)*.8+
      1.4*(['h','f','c','k'].includes(tile))+.18*p.cost+flank
    choices.push({p,value})
  }
  const next=choices.sort((a,b)=>b.value-a.value)[0]
  return next&&{kind:'move',id:u.id,...xy(next.p)}
}

// Shoot the current leader if possible. A target designated as a blocker
// has to be visible, close to home or in the approach lane, and in reach.
export function shot(M,v,c,t,emergency){
  const {s,chief,line,foes,range}=c,d=M.distance
  const targets=emergency?foes.filter(u=>u.side>0&&!u.guard&&d(u,chief)<=10&&known(M,s,u)):t.lord?[t.lord]:[]
  let best
  for(const enemy of targets){
    if(!known(M,s,enemy))continue
    const nearby=line.filter(u=>active(u)&&d(u,enemy)<=u.mp+range.get(u).reach)
    if(!nearby.length)continue
    const act=M.v12Orders.volley({...c,line:nearby,ranked:[{lord:enemy}]},v)
    if(!act)continue
    if(act.kind==='attack'&&!M.preview(s,act.id,act.target,act.attack))continue
    const priority=60*(enemy.type==='leader')-2*d(chief,enemy)-.2*enemy.hp+
      3*range.get(enemy).reach+3*(act.kind==='attack')
    if(!best||priority>best.priority)best={act,enemy,priority}
  }
  return best
}

export function wing(M,ctx,spec,log){
  let focus,go=false
  return live=>{
    const round=live.round
    if(round<spec.start||round>spec.stop)return ctx.fallback(live)
    const moved=new Set(),reinforced=new Set()
    let driver,n=0,banked=false
    const {build,lesson,item,craft}=M.v11Orders
    function choose(v){
      const s=M.v4Visible(v)
      if(!s.units.some(u=>u.hp>0&&!u.side&&u.type==='leader'))return
      const c=M.v7Context(s),{chief,range,line}=c,d=M.distance
      const t=target(M,c,focus,spec.mode)
      if(!t)return
      if(focus!==t.side)go=false
      focus=t.side
      const {goal}=t
      const contingent=line.filter(u=>active(u)&&(!spec.ranged||range.get(u).reach>=2))
      const near=contingent.filter(u=>d(u,goal)<=range.get(u).reach+range.get(u).mp+2)
      if(near.length>=spec.quorum||t.lord&&near.length>=2||round>=spec.start+7)go=true
      const offer=(action,stage,extra={})=>action&&{action,stage,round,focus,goal:xy(goal),visible:!!t.lord,...extra}
      if(!n)log.push({round,focus,goal:xy(goal),visible:!!t.lord,ready:near.length,n:contingent.length,
        go,closest:Math.min(99,...line.map(u=>d(u,goal))),funds:M.v11Orders.funds(s)})
      const volley=shot(M,v,c,t,false)||(spec.mode==='danger'||!go)&&shot(M,v,c,t,true)
      if(volley){
        const {act,enemy}=volley,u=line.find(a=>a.id===act.id)
        if(act.kind==='attack'&&enemy.type==='leader'&&u&&!reinforced.has(u.id)){
          const a=lesson(s,u,'flurry')||(!u.tonic&&(M.usable(s,u,'hawkbrew')?
            item(u,'hawkbrew'):!s.bag.hawkbrew&&craft(s,'hawkbrew')))
          if(a)return offer(a,'power')
          reinforced.add(u.id)
        }
        return offer(act,enemy.type==='leader'?'chief':'intercept',{target:enemy.id,health:enemy.hp})
      }
      if(!banked){
        const shopping=spec.sanctum&&build(s,'sanctum',2,1)||enlist(M,v,c,goal,spec)
        if(shopping)return offer(shopping,'reinforce')
        banked=true
      }
      if(go&&t.lord){
        for(const u of line){
          if(!u.acted||!M.inReach(s,u,t.lord,range.get(u).reach))continue
          const a=M.usable(s,u,'hourglass')?item(u,'hourglass'):M.usable(s,u,'skyhorn')?
            item(u,'skyhorn'):!s.bag.skyhorn&&craft(s,'skyhorn')
          if(a)return offer(a,'repeat')
        }
      }
      const weight=u=>d(u,goal)-range.get(u).reach-(long(range.get(u))?4:0)
      const movers=contingent.sort((a,b)=>weight(a)-weight(b)).slice(0,spec.group)
      for(const u of movers){
        if(!u.mp||moved.has(u.id))continue
        const step=approach(M,v,c,u,goal,go?0:spec.gate,spec.axis)
        moved.add(u.id)
        if(step)return offer(step,'advance',{from:xy(u),unit:u.type})
      }
      if(go&&spec.sanctum){
        const group=movers.filter(u=>moved.has(u.id)&&u.mp<range.get(u).mp&&long(range.get(u))&&
          d(u,goal)>range.get(u).reach&&d(u,goal)<=range.get(u).reach+range.get(u).mp+1)
        if(group.length>=2&&M.usable(s,group[0],'tailwind')){
          moved.clear()
          return offer(item(group[0],'tailwind'),'pace')
        }
        const u=group[0]
        if(u){
          const a=M.usable(s,u,'elixir')?item(u,'elixir'):!s.bag.elixir&&craft(s,'elixir')
          if(a?.kind==='use')moved.delete(u.id)
          if(a)return offer(a,'pace')
        }
      }
    }
    return {next(v=live){
      if(!driver&&n<85){
        const proposal=choose(v)
        if(proposal){
          const {action}=proposal
          if(action.kind==='economy'&&!M.economy.quote(M.v4Visible(v),action))throw Error('Illegal transaction')
          ctx.notify(proposal)
          n++
          return action
        }
      }
      driver??=ctx.fallback(v)
      return driver.next(v)
    }}
  }
}
