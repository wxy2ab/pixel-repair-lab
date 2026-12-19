// One proposal from the current active observer. A future lane is an
// alignment with visible pressure, never a predicted enemy command.
import {frame,measure,same} from './mistvale-evolution-inlet-lance-merlin-field.mjs'
import {predict} from './mistvale-evolution-inlet-lance-merlin-joint.mjs'
import {extras} from './mistvale-evolution-inlet-lance-merlin-cost-view.mjs'

const ready=u=>!u.side&&!u.acted&&!u.guard&&!u.transport&&!u.z&&u.hp>0&&u.mp>0&&u.type!=='leader'
const fixed=x=>+x.toFixed(5)
function lines(b){
  const {M,v,us,them,d,ground,map}=b
  const lanes=[],held=new Set()
  // The observer can have unknown terrain between two visible units.
  // Treat those cells as opaque, including for the longer approach test.
  const {tiles,w,h}=map.layers?.[0]??map
  let rows=v.fog?null:tiles
  function clear(a,t){
    rows??=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>{
      const c=ground({x,y})
      return c==='?'?'m':c
    }))
    return M.sight(v,a,t,rows)
  }
  for(const t of us){
    const back=t.chief||t.heal>0||t.reach>1
    const settled=t.u.acted||t.u.mp<t.rank.mp
    const value=t.chief?1.45:t.heal>0?1.15:1
    for(const a of them){
      const gap=d(a.u,t.u)
      if(gap<2)continue
      const direct=a.shot&&a.rank.attacks.some(w=>!w.magic&&w.reach>=gap)
      const pace=a.rank.mp
      const stride=gap-a.reach
      if(!direct){
        // Never report melee alignment or a magical attack as a blocked shot.
        if(!back||!settled||stride<=0||!pace||stride>2*pace||
          !a.rank.attacks.some(w=>!w.magic&&w.reach===a.reach))continue
      }
      const gain=a.last?d(a.last,t.u)-gap:0
      if(!direct&&gain<0||!clear(a.u,t.u))continue
      const covered=us.filter(r=>r.wall&&M.canScreen(a.u,t.u,r.u))
      if(covered.length){
        if(direct&&covered.length===1)held.add(covered[0])
        continue
      }
      if(!back)continue
      const weight=direct?10:(stride<=pace?4:2)+(gain>0?1:0)
      lanes.push({a,t,direct,weight:weight*value})
    }
  }
  return {lanes,held}
}

// A move must have an actual continuous path in the live legal menu.
// Reject interaction cells along that path as well as at the endpoint.
function ordinary(b,u,p){
  const {M,map,v,ground,d}=b
  if(!Number.isInteger(p.cost)||p.cost<=0||p.cost>u.mp||!p.path?.length||
    !same(p,p.path.at(-1)))return false
  let prev=u
  for(const q of p.path){
    if(d(prev,q)!==1||!'.rfhbc'.includes(ground(q))||M.wildAt?.(v,q)||M.defensePreview?.(v,u,q)||
      v.eco?.forts?.['0:'+q.x+','+q.y]||map.treasure&&same(map.treasure,q)||
      map.portals?.some(t=>same(t.a,q)||same(t.b,q))||
      [map.loot,map.economy?.plots,map.economy?.sources,v.eco?.caches].some(xs=>xs?.some(t=>same(t,q))))return false
    prev=q
  }
  return true
}

function prices(b,lanes,held){
  const {M,v,d,us,them}=b
  const mobile=[]
  for(const r of us){
    const {u}=r
    if(!r.wall||held.has(r)||!ready(u)||u.hp<.55*r.rank.hp)continue
    // A hybrid frontliner can also be a ranged or healing target. The
    // guard's projected position cannot protect its own vacated hex.
    const near=lanes.filter(l=>l.t.u.id!==u.id&&d(u,l.t.u)<=u.mp+1)
    if(!near.length||them.some(a=>d(a.u,u)<=r.reach&&M.inReach(v,u,a.u,r.reach)))continue
    const priority=Math.max(...near.map(l=>l.weight-.2*d(u,l.t.u)))+u.hp/r.rank.hp
    mobile.push({r,near,priority})
  }
  const picks=[]
  for(const {r,near} of mobile.sort((a,b)=>b.priority-a.priority).slice(0,2)){
    const {u}=r
    for(const p of M.moves(v,u.id,false)){
      if(p.z||!near.some(l=>d(p,l.t.u)===1))continue
      const guard={...u,x:p.x,y:p.y,z:0}
      const gains=near.filter(l=>M.canScreen(l.a.u,l.t.u,guard))
      if(!gains.length||!ordinary(b,u,p))continue
      const lane=gains.reduce((a,t)=>a.weight>=t.weight?a:t)
      const target=lane.t.u.id
      const hits=gains.filter(t=>t.t===lane.t)
      const direct=hits.filter(t=>t.direct).length
      const priority=hits.reduce((sum,t)=>sum+t.weight,0)-.12*p.cost
      picks.push({r,p,target,direct,future:hits.length-direct,priority})
    }
  }
  return picks.sort((a,b)=>b.priority-a.priority).slice(0,4)
}

export function escort(M,v,net,old){
  if(v.phase!=='playing'||v.side!==0||!v.units.some(u=>ready(u)&&['armor','line'].includes(M.formation(u)))||
    !v.units.some(u=>u.side>0&&!u.z&&!u.guard&&!u.transport&&u.hp>0&&(!v.fog||M.explored(v,u))))return null
  const b=frame(M,v,old)
  if(!b)return null
  const {lanes,held}=lines(b)
  if(!lanes.length)return null
  let best=null
  for(const {r,p,target,direct,future,priority} of prices(b,lanes,held)){
    const {u}=r
    const a=measure(b,r,p)
    if(!a||a.pressure>a.support+2*u.hp)continue
    let raw=0
    for(const t of b.them){
      const gap=b.d(t.u,p)
      if(gap<=t.reach&&M.inReach(v,t.u,{...u,x:p.x,y:p.y},t.reach))
        raw+=Math.max(0,...t.rank.attacks.map(w=>w.reach>=gap?w.damage*w.strikes:0))
    }
    if(raw>=u.hp)continue
    const y=predict(net,[...a.x,...extras(M,v,u,p)])
    if(y.fall>(direct?.38:.25)||y.lost3>(direct?.78:.65))continue
    const score=priority+.035*a.ground+.5*(a.healNear>0)+.6*y.fire3-
      5*y.fall-1.5*y.lost3-1.6*raw/u.hp-.9*y.repeat
    if(score<.5||score<=(best?.score??0))continue
    best={action:{kind:'move',id:u.id,x:p.x,y:p.y,z:0},target,score:fixed(score),direct,future,
      fall:fixed(y.fall),lost3:fixed(y.lost3),repeat:fixed(y.repeat),raw}
  }
  return best
}
