// Prefer covering an actual visible approach over pointing both units at
// the forecast centre. Only the first strict improvement changes a move.
import {landings} from './mistvale-evolution-contact-field.mjs'

export function chooseFacing(M,v,rearId,move){
  const s=M.v4Visible(v),known=u=>!s.fog||M.explored(s,u)
  const units=s.units.filter(t=>t.hp>0&&!t.guard&&!t.z&&!t.transport&&known(t))
  const own=id=>units.find(t=>t.id===id&&!t.side)
  const rear=own(rearId),guard=own(move.id)
  if(!rear||!guard||!['armor','line'].includes(M.formation(guard))||M.distance(rear,move)!==1)return
  const tiles=(M.mapOf(s).layers?.[0]??M.mapOf(s)).tiles
  const approaches=[]
  for(const u of units){
    if(!u.side)continue
    const r=M.stats(u),distance=M.distance(u,rear)
    const ranged=r.attacks.filter(w=>!w.magic&&w.reach>=2&&w.reach+r.mp>=distance)
    if(!ranged.length)continue
    // A plausible firing position has to be known and unoccupied.
    // One step either side estimates direction changes. It is a scoring
    // hypothesis only and grants no movement through blocked terrain.
    const from=[u,...M.neighbors(u.x,u.y,0).filter(p=>tiles[p.y]?.[p.x]&&known(p)&&
      !units.some(t=>!M.distance(t,p)))]
    const paths=from.filter(p=>M.distance(p,rear)>=2)
    const damage=Math.max(...ranged.map(w=>w.damage*w.strikes))
    const gap=Math.max(0,distance-Math.max(...ranged.map(w=>w.reach)))
    const weight=damage/(1+gap)
    for(const p of paths)approaches.push({from:{...u,x:p.x,y:p.y},weight:weight*(p===u?1:.5/paths.length)})
  }
  if(!approaches.length)return
  const options=landings(M,s,guard.id,{root:true}).filter(p=>!p.hold&&!p.z&&!p.special&&
    tiles[p.y][p.x]!=='w'&&M.distance(rear,p)===1)
  const score=p=>{
    const b={...guard,x:p.x,y:p.y}
    const protection=approaches.reduce((sum,t)=>sum+(M.canScreen(t.from,rear,b)?t.weight:0),0)
    const terrain=M.groundPower(guard,tiles[p.y][p.x])
    return {x:p.x,y:p.y,protection,score:protection+.06*terrain-.1*p.cost}
  }
  const list=options.map(score)
  const before=list.find(p=>!M.distance(p,move))
  if(!before)return
  const after=list.filter(p=>p.protection>before.protection&&p.score>before.score)
    .sort((a,b)=>b.score-a.score)[0]
  if(!after)return
  return {before,after,rear:rear.id,action:{...move,x:after.x,y:after.y}}
}

// The underlying driver asks for orders sequentially and checks the
// actual positions again before aiming or sending a supporting medic.
export function facing(M,ctx,launch){
  let active,prior,pending,changed=false
  const driver=launch({...ctx,notify:e=>{
    if(!changed&&e.escort&&e.mode==='hold'&&e.stage==='guard'&&prior?.stage==='rear'&&prior.round===e.round){
      const q=chooseFacing(M,active,prior.action.id,e.action)
      if(q){
        changed=true
        pending=q.action
        ctx.notify({...e,action:pending,redirect:{...q,original:e.action}})
        return
      }
    }
    prior=e
    ctx.notify(e)
  }})
  return live=>{
    active=live
    const turn=driver(live)
    return {next(v=live){
      active=v
      const order=turn.next(v)
      if(!pending)return order
      const action=pending
      pending=null
      if(order.kind!=='move'||order.id!==action.id)throw Error('Facing changed a different unit')
      return action
    }}
  }
}
