// Protect the recruiting keep against a rush. A public start is a bearing,
// never an assertion that a particular enemy is there or still alive.
export function shelterPlan(M,live,phase){
  if(live.phase!=='playing'||live.side!==0)return null
  const s=M.v4Visible(live),map=M.mapOf(s),d=M.distance
  if(map.rules.victory!=='leaders')return null
  const chief=s.units.find(u=>!u.side&&u.type==='leader'&&u.hp>0)
  if(!chief||chief.guard||chief.transport||chief.z)return null
  const known=p=>!s.fog||M.explored(s,p)
  const land=p=>(map.layers?.[0]??map).tiles[p.y][p.x]
  const own=s.units.filter(u=>!u.side&&u.hp>0&&!u.z&&u!==chief)
  const screen=u=>['armor','line'].includes(M.formation(u))
  const canMove=u=>!u.acted&&!u.guard&&!u.transport&&u.mp>0
  const forts=map.spawns.filter(p=>p.type==='leader'&&!p.z)
  const home=forts.find(t=>!t.side)
  if(!home||!known(chief))return null
  const here=d(chief,home)===0,atKeep=land(chief)==='k'
  if(phase==='return'&&(atKeep||!canMove(chief)||!known(home)))return null
  if(phase==='escape'&&!canMove(chief))return null
  const enemies=s.units.filter(u=>u.side&&u.hp>0&&!u.z&&known(u)).map(u=>{
    const r=M.stats(u)
    return {u,mp:u.guard?0:r.mp,reach:r.reach,attacks:r.attacks}
  })
  const guards=own.filter(screen)
  const adjacent=guards.filter(u=>d(chief,u)===1)
  // Raw one-activation damage is an exposure proxy, not an oracle for
  // pathfinding, unobserved consumables, actual hits or the next action.
  function danger(p){
    const point={...chief,x:p.x,y:p.y,z:0}
    const cover=land(p),protector=guards.filter(t=>d(t,p)===1)
    let near=0,locked=0,pressure=0
    for(const {u,mp,attacks} of enemies){
      const gap=d(p,u)
      let level=0,top=0
      for(const a of attacks){
        const steps=gap-a.reach
        const urgency=steps<=0?3:steps<=mp?2:mp&&steps<=mp+3?1:0
        if(!urgency)continue
        const ranged=!a.magic&&a.reach>=2
        const shield=ranged&&protector.some(t=>M.canScreen(u,point,t))
        const block=(shield?.25:0)+(cover==='k'?.20:cover==='f'&&ranged?.15:0)
        level=Math.max(level,urgency)
        top=Math.max(top,a.damage*a.strikes*(1-block)*[0,.25,.75,1][urgency])
      }
      if(level>=2)near++
      if(level===3)locked++
      pressure+=top
    }
    return {near,locked,pressure}
  }
  const before=danger(chief),range=d(home,chief)
  const ready=chief.gear||own.length>=6||before.near||before.pressure>0
  const x={players:s.gold.length,fog:+!!s.fog,city:+!!map.rules.city,atKeep:+atKeep,
    range,army:own.length,hp:chief.hp,screens:adjacent.length,visible:enemies.length,
    ...before}
  const offer=(stage,action,detail={})=>({stage,action,x:{...x,...detail}})
  const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:0})
  function safe(u,p){
    return !p.z&&known(p)&&!M.wildAt?.(s,p)&&!M.defensePreview?.(s,u,p)
  }
  const routes=u=>M.moves(live,u.id,false).filter(p=>p.path?.length&&
    p.cost<=u.mp&&safe(u,p)&&p.path.every(t=>safe(u,t)))

  if(phase==='return'){
    // Restore the ordinary shop before the original AI plans the turn.
    const p=routes(chief).find(t=>!d(t,home))
    if(!p||land(p)!=='k')return null
    const back=danger(p)
    if(back.near>before.near||back.locked>before.locked||
      back.pressure>Math.min(chief.hp*.55,before.pressure+4))return null
    return offer('return',move(chief,p),{after:back.pressure})
  }
  if(phase==='escape'){
    if(!before.near||before.pressure<chief.hp*.65)return null
    let best=before.pressure*.64,pick=null
    for(const p of routes(chief)){
      if(land(p)==='w')continue
      const post=danger(p)
      if(post.near>=before.near||post.locked>before.locked)continue
      const away=d(home,p),friends=own.filter(t=>d(p,t)<=1).length
      const cost=post.pressure+1.1*away+3*Math.max(0,away-M.stats(chief).mp)+
        (friends?0:4)+p.cost*.5-(land(p)==='f'?2:0)
      if(cost>=best)continue
      best=cost
      pick=offer('escape',move(chief,p),{after:post.pressure,remaining:post.near})
    }
    return pick
  }
  if(phase==='ward'){
    const pool=s.commands?.[0]
    if(!pool||pool.used||pool.points<2||chief.order||!ready||
      pool.points<4&&!before.near&&!before.pressure)return null
    return offer('ward',{kind:'order',id:chief.id,order:'ward'})
  }
  if(phase!=='screen'||!ready||adjacent.length>=2||!here&&range>5)return null
  const bearings=forts.filter(t=>t.side).map(p=>({p,weight:1}))
  for(const {u,mp,reach,attacks} of enemies){
    if(!attacks.some(a=>!a.magic&&a.reach>=2))continue
    const dist=d(u,chief)
    bearings.push({p:u,weight:dist<=reach?8:dist<=reach+mp?4:dist<=reach+2*mp?2:.5})
  }
  const open=bearings.filter(({p})=>!adjacent.some(u=>M.canScreen(p,chief,u)))
  if(!open.length)return null
  // Move only a spare local defender after the original queue is finished.
  // Keep the last free recruitment hex open, even when the treasury is empty.
  const slots=atKeep?M.recruitCells(s):[]
  let best=0,pick=null
  for(const u of guards){
    const dist=d(chief,u)
    if(dist<=1||!canMove(u)||dist>u.mp+1||u.hp<M.stats(u).hp*.55)continue
    for(const p of routes(u)){
      if(d(p,chief)!==1||land(p)==='w'||land(p)==='k'||
        slots.length===1&&!d(p,slots[0]))continue
      const guard={...u,x:p.x,y:p.y,z:0}
      const blocked=open.reduce((n,t)=>n+(M.canScreen(t.p,chief,guard)?t.weight:0),0)
      if(!blocked)continue
      const score=blocked+.1*u.hp/M.stats(u).hp-.025*p.cost
      if(score>best){
        best=score
        pick=offer('screen',move(u,p),{blocked})
      }
    }
  }
  return pick
}

// One instance per side. Delay creation of the fallback until a safe return
// has actually been applied. At the end, recompute each additional order
// on the updated board; never reuse a move or rerun an exhausted queue.
export function start(M,{fallback,notify},model,mode='shelter',decide=()=>true){
  let opened=false,off=false
  return live=>{
    if(off||mode!=='shelter'||M.mapOf(live).rules.victory!=='leaders')return fallback(live)
    const {round}=live
    let initial=true,driver,end=null,phase=0,relocated=false
    function emit(plan){
      if(!opened&&!decide(plan.x)){off=true;return null}
      notify?.({...plan,round,opening:!opened})
      opened=true
      return plan.action
    }
    return {next(v=live){
      if(v.phase!=='playing'||v.side||v.round!==round)return null
      if(initial){
        initial=false
        const plan=shelterPlan(M,v,'return')
        if(plan){
          const action=emit(plan)
          if(action){relocated=true;return action}
        }
      }
      if(!end){
        driver??=fallback(v)
        const a=driver.next(v)
        if(off||!a)return a
        if(!relocated&&(a.kind==='attack'||a.kind==='skill')){
          const s=M.v4Visible(v)
          const lord=s.units.find(t=>!t.side&&t.type==='leader')
          if(lord?.id===a.id&&!s.units.some(t=>t.side&&t.type==='leader'&&t.id===a.target)){
            const plan=shelterPlan(M,v,'escape')
            if(plan){
              const action=emit(plan)
              if(!action)return a
              relocated=true
              driver=null
              return action
            }
          }
        }
        if(a.kind!=='end')return a
        end=a
      }
      while(!off&&phase<3){
        const k=['escape','screen','ward'][phase++]
        if(k==='escape'&&relocated)continue
        const plan=shelterPlan(M,v,k)
        if(plan)return emit(plan)??end
      }
      return end
    }}
  }
}
