import {reach,stockPlan} from './mistvale-evolution-joint-reach.mjs'
import {boost} from './mistvale-evolution-joint-boost.mjs'
import {observeLane,exposure,firingOptions,reserveLanes} from './mistvale-evolution-muster-field.mjs'

// A leader removal is also useful in a full elimination match. Reassess
// after every turn and return cleanup and desperate defense to the champion.
export function sortie(M,ctx,live,c,target,pressure){
  const {s,range,chief,map}=c,recipe=M.economy.recipes.tailwind
  const {build,craft,move,item,lesson}=M.v11Orders
  if(c.threats.some(u=>M.distance(u,chief)<=range.get(u).reach+2))return ctx.fallback(live)
  if(!s.bag.tailwind&&M.capitalLevel(s)<M.buildingGate(s,recipe.need,recipe.level).capital)
    return ctx.fallback(live)
  const team=reserveLanes(firingOptions(M,c,target))
  if(!team.length)return ctx.fallback(live)
  const plan=stockPlan(M,c,target,team),{pick}=plan
  if(pick.damage<plan.goal*.7)return ctx.fallback(live)
  const {round,seat}=live,layer=map.layers[chief.z??0],key=p=>p.y*layer.w+p.x
  const front=team.filter(t=>t.need<=pick.n+pick.wait)
  const slots=new Map(front.map(t=>[t.point,t.id]))
  const moved=new Set()
  let steps=0,used=0,driver
  function choose(v){
    const view=M.v4Visible(v),now=M.v7Context(view)
    const next=now.ranked.find(t=>t.side===target.side&&t.goal)
    if(!next||!now.chief)return
    const stock=view.bag.tailwind??0
    if(!used&&stock<pick.n){
      const a=M.economy.has(view,0,recipe.need,recipe.branch,recipe.level)?
        craft(view,'tailwind'):build(view,recipe.need,recipe.level,recipe.branch)
      if(a)return a
    }
    if(next.lord){
      const shot=M.v12Orders.volley({...now,ranked:[next]},v)
      if(shot){
        if(shot.kind!=='attack')return shot
        const u=now.line.find(u=>u.id===shot.id)
        if(!u||!M.preview(view,u.id,shot.target,shot.attack))return
        return lesson(view,u,'flurry')||shot
      }
    }
    const launch=used>0||stock>=pick.n
    if(!launch&&(pressure.hold||!stock||!pick.advance||pick.advance<pick.wait))return
    // Front ranks go first to open the path, but must leave other firing
    // cells free. Every issued move must be legal on the current board.
    for(const lane of front){
      const u=now.line.find(t=>t.id===lane.id)
      if(!u||u.acted||!u.mp||moved.has(u.id)||key(u)===lane.point)continue
      moved.add(u.id)
      let best=0,dest
      const current=lane.path.indexOf(key(u))
      for(const p of M.moves(v,u.id,false)){
        const i=key(p),slot=slots.get(i)
        if(slot!==undefined&&slot!==u.id)continue
        const known=!view.fog||M.explored(view,p)
        if(known&&(M.defensePreview?.(view,u,p)||M.wildAt?.(view,p)))continue
        const gain=M.distance(u,next.goal)-M.distance(p,next.goal)
        const ahead=lane.path.indexOf(i)-current
        if(ahead<=0&&gain<=0)continue
        const risk=now.foes.filter(t=>{
          const r=now.range.get(t)
          return M.distance(t,p)<=r.reach+(launch?0:r.mp)
        }).length
        const score=gain+Math.max(0,ahead)*2+(i===lane.point?5:0)-risk*(launch?.15:2)
        if(score>best){best=score;dest=p}
      }
      if(dest)return move(u,dest)
    }
    if(launch&&used<pick.n&&M.usable(view,now.chief,'tailwind')){
      used++
      moved.clear()
      return item(now.chief,'tailwind')
    }
  }
  return {next(v=live){
    if(v.round!==round||v.seat!==seat||v.phase!=='playing'||v.side)return null
    if(!driver&&steps<96){
      const action=choose(v)
      if(action){
        if(action.kind==='economy'&&!M.economy.quote(M.v4Visible(v),action))throw Error('Unquoted purchase')
        ctx.notify({round,action,stage:'sortie-'+(action.item??action.op??action.kind),
          ...(!steps?{plan,lanes:front.map(({path,...t})=>t)}:{})})
        steps++
        return action
      }
    }
    driver??=ctx.fallback(v)
    return driver.next(v)
  }}
}

// Before committing a column, use recent contacts and screening units to
// detect risky blind staging. A committed column keeps one supply doctrine
// so a changing view cannot continually reset the order to save or advance.
export function muster(M,ctx){
  const memory=new Map()
  let selected,opening=true,policy,pressure,mode
  const scoped={...ctx,notify:e=>{
    if(!selected)selected=mode
    ctx.notify({...e,opening,doctrine:mode,...(opening?{pressure}:{})})
    opening=false
  }}
  const adaptive=reach(M,scoped),guarded=boost(M,scoped,undefined,'bank')
  return live=>{
    const view=M.v4Visible(live)
    if(!view.eco||!view.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0))return ctx.fallback(live)
    const c=M.v7Context(view),t=c.ranked.find(t=>t.goal)
    observeLane(M,c,memory)
    if(!t)return ctx.fallback(live)
    pressure=exposure(M,c,t,memory)
    if(c.map.rules.victory==='eliminate'){
      mode='sortie'
      return sortie(M,scoped,live,c,t,pressure)
    }
    if(c.map.rules.victory!=='leaders')return ctx.fallback(live)
    const cap=M.townLimits(view)
    const delay=pressure.hold&&!t.lord&&!!(cap.actions||cap.trade||cap.craft)
    mode=selected??(delay?'guarded':'adaptive')
    policy=mode==='guarded'?guarded:adaptive
    return policy(live)
  }
}
