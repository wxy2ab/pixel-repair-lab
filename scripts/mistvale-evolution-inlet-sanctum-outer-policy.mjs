// Defend in depth. Advance in pairs to an intercept line ahead of the
// commander instead of committing every recruit to the adjacent ring.
import {guard,danger} from './mistvale-evolution-inlet-sanctum-policy.mjs'
import {honest} from './mistvale-evolution-inlet-sanctum-refill.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {project} from './mistvale-evolution-inlet-shieldnet-policy.mjs'
const elite=(P,t)=>['line','armor'].includes(P.formation(t))
const point=p=>({x:p.x,y:p.y,z:0})
export const methods={
  outpost:{radius:5,quota:2,guild:true},
  corridor:{radius:10,quota:3,guild:true},
  column:{radius:16,quota:3,guild:true},
  mobile:{radius:10,quota:3,guild:false}
}
// Pick a flank from current contacts and publicly known original forts.
// A mobile vanguard may close the distance first. Support must prefer a
// screened adjacent cell behind the front. Retain one nearby line unit.
export function escort(P,v,b,q,issued){
  const {lord:l,s,friends,foes}=b,d=P.distance,field=publicField(P,s)
  const close=friends.filter(u=>d(l,u)<=3&&elite(P,u))
  const goals=foes.length?foes.map(t=>t.u):P.mapOf(s).spawns.filter(t=>t.side&&t.type==='leader')
  const priority=t=>d(l,t)-3*(t.type==='leader')-Math.min(3,friends.filter(u=>d(t,u)<=6).length)
  const goal=goals.sort((a,b)=>priority(a)-priority(b))[0]
  if(!goal)return
  const frontRange=Math.min(q.radius,d(l,goal)-1)
  if(frontRange<3)return
  let best
  for(const u of friends){
    if(!u.mp||u.acted||issued.has(u.id)||P.promotable(u)||u.hp<P.stats(u).hp*.75)continue
    const r=P.stats(u),front=elite(P,u),canHit=foes.some(t=>d(u,t.u)<=u.mp+r.reach)
    if(canHit||front&&close.length===1&&close[0].id===u.id)continue
    const origin=d(l,u)
    if(origin>frontRange+1)continue
    const post=front?frontRange:frontRange-1
    const value=(p,cost)=>{
      const gap=d(p,goal),at=d(p,l)
      const support=friends.filter(t=>t.id!==u.id&&d(t,p)===1)
      const behind=support.some(a=>P.canScreen(goal,p,a))
      const heal=support.some(a=>P.stats(a).heal>0)
      const reserve=(front?3:1)*Math.min(2,support.filter(t=>P.stats(t).reach>=2).length)
      const risk=foes.reduce((n,{u:e,r})=>n+Number(d(p,e)<=r.mp+r.reach),0)
      return -1.8*Math.abs(post-at)-.95*gap+.16*P.evasion(s,p)+reserve+
        3.6*behind+1.9*heal+.85*Math.min(3,support.length)-4*risk-.25*cost
    }
    const here=value(u,0)
    for(const p of landings(P,v,u.id,{root:true})){
      if(p.hold||p.special||p.z||!field.safe(p)||!p.path.every(field.safe))continue
      const depth=d(l,p)
      if(depth<2||depth>frontRange+1||d(p,goal)>=d(u,goal)||depth<=origin)continue
      const t={...u,...point(p)},gain=value(t,p.cost)-here
      if(gain<1)continue
      const benefit=gain+Number(origin===1)*6+Number(front)*4+.025*r.hp
      if(!best||benefit>best.benefit)best={benefit,depth,front,goal:point(goal),action:P.v11Orders.move(u,p)}
    }
  }
  return best
}
export function intercept(M,ctx,base,record,q){
  const P=masked(visible(M)),inner=guard(M,ctx,base,record,{guild:q.guild})
  return honest(M,live=>{
    if(live.round<4||!live.fog||live.config.sides<3||live.config.victory!=='leaders')return inner(live)
    let driver
    const assigned=new Set()
    return {next(v=live){
      if(!driver&&assigned.size<q.quota){
        const b=situation(P,v)
        if(b&&b.friends.length>=5&&!danger(P,b).danger){
          const move=escort(P,v,b,q,assigned)
          if(move){
            assigned.add(move.action.id)
            ctx.notify({stage:'sanctum-intercept',round:v.round,...move})
            return move.action
          }
        }
      }
      // Only displace the vanguard. The guard receives a real board for
      // every command and owns all subsequent choices, including attacks.
      driver??=inner(v)
      return driver.next(v)
    }}
  },base,record)
}
