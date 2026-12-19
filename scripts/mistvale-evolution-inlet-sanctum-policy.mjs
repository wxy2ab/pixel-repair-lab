// The policy has no reference to experimental seats, traces or map keys.
// Recompute from the public, rotated board at the beginning of every turn.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {alternatives,pressure,project} from './mistvale-evolution-inlet-shieldnet-policy.mjs'
import {screenChoice} from './mistvale-evolution-inlet-shieldnet-garrison-policy.mjs'
import {release} from './mistvale-evolution-tideline-gate.mjs'
import {plans} from './mistvale-evolution-tideline-draft.mjs'
import {honest} from './mistvale-evolution-inlet-sanctum-refill.mjs'

export const methods={
  post:{},relay:{scout:true},fort:{guild:true},picket:{guild:true,scout:true}
}
const point=p=>({x:p.x,y:p.y,z:0})
const front=(P,u)=>['line','armor'].includes(P.formation(u))
export function danger(P,b){
  const threats=b.foes.filter(({u,r})=>P.distance(b.lord,u)<=r.reach+r.mp+2)
  return {danger:threats.length>0,targets:threats.map(t=>t.u.id),arrows:threats.filter(t=>t.r.attacks.some(w=>!w.magic&&w.reach>1)).length}
}
// A single fast observer advances into known empty ground next to unexplored
// tiles, leaving the main line, support and shooters available. Initial forts
// are a direction prior. Their current occupants are not assumed.
export function observe(P,v,b,last){
  const {s,friends,foes,lord:l}=b,d=P.distance
  if(!s.fog||foes.length||friends.length<4)return
  const field=publicField(P,s),map=P.mapOf(s)
  const homes=map.spawns.filter(t=>t.type==='leader'&&t.side).sort((a,b)=>d(l,a)-d(l,b))
  if(!homes.length)return
  const u=friends.find(t=>t.id===last)??friends.filter(t=>!t.acted&&t.mp&&P.formation(t)==='wing')
    .sort((a,b)=>b.mp-a.mp||P.stats(a).cost-P.stats(b).cost||a.id-b.id)[0]
  if(!u||u.acted||!u.mp||P.promotable(u)||d(u,l)>16)return
  let best
  for(const p of landings(P,v,u.id,{root:true})){
    if(p.hold||p.special||p.z||d(l,p)<3||d(l,p)>17||!field.safe(p)||!p.path.every(field.safe))continue
    const frontier=P.neighbors(p.x,p.y,0).filter(q=>q.x>=0&&q.y>=0&&q.x<map.w&&q.y<map.h&&!field.safe(q)).length
    const towards=d(u,homes[0])-d(p,homes[0]),advance=d(l,p)-d(l,u)
    if(!frontier&&towards<2||advance<=0&&towards<=0)continue
    const score=1.7*towards+1.2*advance+.9*frontier+.07*P.evasion(s,{...u,...point(p)})-.12*p.cost
    if(score>0&&(!best||score>best.score))best={score,frontier,towards,advance,action:P.v11Orders.move(u,p)}
  }
  return best
}
export function guard(M,ctx,base,record,q){
  const P=masked(visible(M)),original=q.guild?release(M,ctx,base,record,plans.guild):base
  let seen=false,scout
  return honest(M,live=>{
    if(live.round<3||live.config.victory!=='leaders'||live.config.sides<3)return original(live)
    const locks=new Set(),posts=[]
    let driver,probe=false,buys=0,n=0,alarm,sites,keep,afterMove,origin
    function prepare(v){
      const b=situation(P,v)
      if(!b)return
      const {lord:l,s,friends,foes}=b
      seen||=!!foes.length
      if(!seen&&q.scout&&!probe){
        probe=true
        const t=observe(P,v,b,scout)
        if(t){
          scout=t.action.id
          locks.add(scout)
          ctx.notify({stage:'sanctum-scout',round:v.round,...t})
          return t.action
        }
      }
      if(afterMove){
        const g=friends.find(t=>t.x===afterMove.x&&t.y===afterMove.y)
        if(!g||!front(P,g))throw Error('Unconfirmed guard')
        locks.add(g.id)
        posts.push({id:g.id,...point(g)})
        afterMove=null
      }
      if(!sites){
        alarm=danger(P,b)
        if(!alarm.danger)return
        sites=alternatives(P,b)
        if(!sites.length)return
        // A real observed shooter deserves weight even where a hidden
        // flank could not be simulated on the known part of the board.
        origin=point(l)
        const funds=P.v11Orders.funds(s)
        keep=Math.max(6,funds-(alarm.arrows>=2?34:19))
      }
      while(posts.length<3){
        const t=screenChoice(P,v,b,sites,locks,(alarm.arrows>=2?2:1)-buys,keep)
        if(!t)return
        const {guard:g,action:a}=t
        if(!a){
          locks.add(g.id)
          posts.push({id:g.id,...point(g)})
          continue
        }
        if(a.kind==='recruit')buys++
        if(a.kind==='move'||a.kind==='recruit')afterMove=point(g)
        ctx.notify({stage:'sanctum-front',round:v.round,action:a,before:t.before,after:t.after,keep})
        return a
      }
    }
    return {next(v=live){
      if(!driver){
        const a=n++<15&&prepare(v)
        if(a)return a
        if(afterMove)throw Error('Incomplete guard move')
        if(sites?.length){
          const b=situation(P,v),l=b.lord,guards=b.friends.filter(t=>locks.has(t.id))
          const hold=guards.length>0&&P.recruitCells(v).length>0
          if(hold)locks.add(l.id)
          record({stage:'sanctum',round:v.round,alarm,posts,origin,hold,buys,before:pressure(P,l,sites,[]),
            after:pressure(P,l,sites,guards),sites:sites.length,visible:sites.filter(t=>t.id).length})
        }
        driver=original(project(v,locks))
      }
      const a=driver.next(project(v,locks))
      if(a.kind==='move'&&locks.has(a.id))throw Error('Reserved guard lost')
      if(a.kind==='use'&&a.item==='tailwind')locks.clear()
      if(a.kind==='use'&&['elixir','hourglass'].includes(a.item))locks.delete(a.id)
      return a
    }}
  },base,record)
}
