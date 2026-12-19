// Public deployment policy. Delay the first large departure, not the
// economic plan. Rebuild the roster each turn so new recruits, wounded
// veterans and a newly visible second front all change the assignments.
export function formation(M,v){
  const s=M.v4Visible(v),map=M.mapOf(s),d=M.distance
  if(map.rules.victory!=='eliminate'||s.round<5||s.round>30||s.side)return null
  const us=s.units.filter(t=>!t.side&&t.hp>0&&!t.z&&!t.guard&&!t.transport)
  const chief=us.find(t=>t.type==='leader')
  if(!chief||us.length<8)return null
  const home=map.spawns.find(t=>!t.side&&t.type==='leader')??chief
  const enemy=s.units.filter(t=>t.side>0&&t.hp>0&&!t.z&&!t.guard&&!t.transport&&(!s.fog||M.explored(s,t)))
    .map(u=>({u,r:M.stats(u)}))
  const members=us.map(u=>{
    const r=M.stats(u),role=u===chief?'leader':r.heal?'medic':
      ['armor','line'].includes(M.formation(u))?'guard':r.reach>=3?'bow':r.mp>=7?'scout':'striker'
    const strength=Math.max(...r.attacks.map(a=>a.damage*a.strikes),0)
    const station=d(u,home)+3*u.hp/r.hp-.02*strength
    return {u,r,role,station}
  })
  const sectors=new Set(enemy.filter(t=>d(home,t.u)<=t.r.mp+t.r.reach+5).map(t=>t.u.side))
  const gap=Math.min(60,...enemy.map(t=>d(home,t.u)-t.r.mp-t.r.reach))
  const slots=members.filter(t=>d(t.u,home)<=6).length
  const x={round:s.round,players:s.gold.length,city:+!!map.rules.city,fog:+!!s.fog,
    stock:s.gold[0],limit:M.townLimits(s).actions,size:us.length,slots,foes:enemy.length,
    fronts:sectors.size,gap,chief:chief.hp,healers:members.filter(t=>t.role==='medic').length,
    bows:members.filter(t=>t.role==='bow').length,guards:members.filter(t=>t.role==='guard').length,
    nearby:enemy.filter(t=>d(home,t.u)<=9).length}
  if(!Object.values(x).every(Number.isFinite))throw Error('Invalid deployment observation')
  return {home,chief,members,enemy,x}
}
export function assign(group,spec,age){
  const order=new Map()
  const {members,x}=group
  const ratio=Math.min(1,spec.share+(x.fronts>1?.25:0))
  const line=spec.radius+Math.max(0,age-spec.wait+1)*spec.pace
  for(const [role,list] of Map.groupBy(members,t=>t.role)){
    const keep=role==='leader'?1:role==='medic'?Math.ceil(list.length*.75):
      role==='scout'&&spec.scout?0:Math.round(list.length*ratio)
    const units=list.toSorted((a,b)=>a.station-b.station)
    for(const [j,t] of units.entries()){
      if(j>=keep)continue
      const depth=role==='guard'?1:role==='leader'?-2:role==='medic'?-1:0
      order.set(t.u.id,{role,limit:Math.max(2,line+depth)})
    }
  }
  return order
}
export function allowed(M,group,order,u,p){
  const post=order.get(u.id)
  if(!post||u.side||p.z||u.z||u.guard||u.transport)return true
  const d=M.distance,r=d(p,group.home)
  if(r<=post.limit||r<=d(u,group.home))return true
  // Permit a short counterattack against an intruder, not a chase which
  // draws the reserve into the next army. No inference through fog.
  if(r>post.limit+2||post.role==='leader')return false
  const reach=M.stats(u).reach
  return group.enemy.some(t=>d(p,t.u)<=reach&&d(t.u,group.home)<=post.limit+2)
}
// Scope the menu to a single synchronous planner call. Never touch the
// engine while applying commands or issuing rivals' orders. Sub-searches
// with their own cloned configuration retain the complete move overlay.
export function restrict(M,v,group,order,fn){
  const moves=M.moves
  M.moves=function(s,id,...rest){
    const menu=moves.call(this,s,id,...rest)
    if(s.config!==v.config||s.side||!order.has(id))return menu
    const u=s.units.find(t=>t.id===id)
    return u?menu.filter(p=>allowed(M,group,order,u,p)):menu
  }
  try{return fn()}finally{M.moves=moves}
}
export function frontier(M,ctx,spec,log=[]){
  let start=null
  return initial=>{
    const round=initial.round
    if(start!==null&&round>=start+spec.span)return ctx.fallback(initial)
    const group=formation(M,initial)
    if(!group||start===null&&(round<spec.from||round>20||group.x.slots<6))return ctx.fallback(initial)
    const order=assign(group,spec,start===null?0:round-start)
    let driver=ctx.fallback(initial),filtered=false
    function reject(v,a){
      if(a?.kind!=='move'||!order.has(a.id))return false
      const u=v.units.find(t=>t.id===a.id)
      return u&&!allowed(M,group,order,u,a)
    }
    return {next(v=initial){
      const ask=()=>driver.next(v)
      const original=filtered?restrict(M,v,group,order,ask):ask()
      if(!reject(v,original))return original
      const role=order.get(original.id).role
      let action
      if(!filtered){
        action=restrict(M,v,group,order,()=>{
          driver=ctx.fallback(v)
          return driver.next(v)
        })
        filtered=true
      }
      // An inherited queue may have picked a move from a speculative
      // clone. Never run a stale sequence or loop trying the same move.
      if(!action||reject(v,action))action={kind:'end'}
      const opening=start===null
      start??=round
      const entry={round,role,post:order.get(original.id).limit,assigned:order.size,
        changed:action.kind,stopped:+(action.kind==='end'),x:group.x}
      log.push(entry)
      ctx.notify?.({round,stage:'frontier',role,opening,action,original,x:Object.values(group.x)})
      return action
    }}
  }
}
