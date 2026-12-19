// A keep must have an adjacent castle cell free before either purchase
// programme can even start. Only move a ready unit within explored terrain.
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {enlist} from './mistvale-evolution-tideline-draft.mjs'

export function clear(M,v){
  if(M.recruitCells(v).length||M.atCapacity?.(v))return
  const b=situation(M,v)
  if(!b||b.direct)return
  const {s,lord,foes,friends}=b,{tiles,safe}=publicField(M,s),d=M.distance
  if(!safe(lord)||tiles[lord.y][lord.x]!=='k')return
  const goal=M.v7Context(s).ranked.find(t=>t.goal)?.goal
  let best
  for(const u of friends){
    if(u.guard||u.acted||!u.mp||d(u,lord)!==1||tiles[u.y][u.x]!=='c')continue
    const r=M.stats(u)
    for(const p of M.moves(v,u.id,false)){
      if(p.z||!p.cost||!safe(p)||d(p,lord)<2||!p.path.every(safe))continue
      if(M.wildAt?.(s,p)||M.defensePreview?.(s,u,p))continue
      if(foes.some(t=>d(p,t.u)<=t.r.reach+t.r.mp))continue
      const cover=M.evasion(s,{...u,x:p.x,y:p.y})
      const advance=goal?d(u,goal)-d(p,goal):0
      const guarded=foes.some(t=>M.canScreen(t.u,lord,u))
      const support=friends.filter(t=>u!==t&&d(t,p)===1).length
      const score=3*advance+.18*cover+1.8*support+1.2*r.reach-12*guarded-.4*p.cost
      if(!best||score>best.score)best={score,action:M.v11Orders.move(u,p)}
    }
  }
  return best?.action
}
export function release(M,ctx,base,record,q){
  const recruit=enlist(M,ctx,base,record,q)
  return live=>{
    const round=live.round
    if(round<5||round>q.until||!M.townLimits(live).actions)return base(live)
    let driver,freed=false
    return {next(v=live){
      if(!driver&&!freed){
        const action=clear(M,v)
        if(action){
          freed=true
          ctx.notify({stage:'clear',round,action,why:q.role})
          return action
        }
      }
      if(!driver&&freed)record({round,open:M.recruitCells(v).length})
      driver??=recruit(v)
      return driver.next(v)
    }}
  }
}
