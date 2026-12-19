import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {salvos} from './mistvale-evolution-tideline-hit-policy.mjs'
import {choice,partner} from './mistvale-evolution-inlet-exchange.mjs'

export const roles=['solo','screen','bow','column']
const active=u=>u.type!=='leader'&&!u.acted&&!u.guard&&!u.transport&&!u.z&&u.hp>0
// Determine companions when the original striker starts moving, while
// there is still a choice between one dose and a simultaneous refill.
export function team(P,c,leader,goal,role){
  const pool=c.line.filter(u=>active(u)&&u.id!==leader.id)
  const ids=[leader.id]
  const take=screen=>{
    const score=u=>{
      const r=c.range.get(u)
      const legs=(P.distance(u,goal)-u.mp-r.reach)/Math.max(1,r.mp)
      const power=Math.max(...r.attacks.map(w=>(w.strikes+1)*(w.damage+2)))
      const shield=['line','armor'].includes(P.formation(u))
      return -25*legs+power+(screen?u.hp*.45+25*shield:20*r.reach)+2*r.mp
    }
    const best=pool.filter(u=>!ids.includes(u.id)).sort((a,b)=>score(b)-score(a))[0]
    if(best)ids.push(best.id)
  }
  if(role==='screen'||role==='column')take(true)
  if(role==='bow'||role==='column')take(false)
  return ids
}
export function departure(trace,seat,offset){
  const round=trace[offset][1]
  const cut=trace.findIndex(([actor,r,a],j)=>j<offset&&actor===seat&&r===round&&a.kind==='move')
  if(cut<0||trace[cut+1]?.[0]!==seat)return
  return {cut:cut+1,round}
}
export function advance(M,ctx,base,original,q){
  const P=masked(visible(M)),{craft,build,lesson,item}=P.v11Orders
  return live=>{
    if(live.round!==q.round)return original(live)
    const start=original(live)
    let lead,selected,focus,driver,n=0,doses=0,horns=0,supported=false
    const moved=new Set(),fired=new Set()
    function step(v){
      const b=situation(P,v)
      if(!b)return
      const {s,lord}=b,c=P.v7Context(s)
      const u=c.line.find(t=>t.id===lead)
      if(!u||u.type==='leader')return
      const target=c.ranked.find(t=>t.goal&&(focus===undefined||t.side===focus))
      if(!target)return
      const enemy=target.lord,goal=enemy??target.goal
      focus=target.side
      selected??=team(P,c,u,goal,q.mode)
      const line=selected.map(id=>c.line.find(a=>a.id===id)).filter(Boolean)
      const supply=(a,k,equip=false)=>P.usable(s,a,k)?item(a,k,equip?'equip':'use'):!s.bag[k]&&craft(s,k)
      if(enemy){
        const shot=salvos(P,s,{...c,line},enemy,v,{safe:q.mode==='screen'})
        if(shot){
          const {u,p,attack}=shot
          if(p!==u)return P.v11Orders.move(u,p)
          const a={kind:'attack',id:u.id,target:enemy.id,attack}
          if(q.mode!=='solo'&&!supported){
            const move=partner(P,s,a,choice(P,s,a))
            if(move){supported=true;return move}
          }
          const pool=s.commands?.[0]
          if(pool&&!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,u.id,'charge').length)
            return {kind:'order',id:u.id,order:'charge'}
          const buff=lesson(s,u,'flurry')||(!u.gear||u.gear==='boots')&&supply(u,'prism',true)||
            u.gear==='prism'&&lesson(s,u,'temper')||!u.tonic&&supply(u,'hawkbrew')||lesson(s,u,'sight')
          if(buff)return buff
          fired.add(u.id)
          return a
        }
        const again=line.find(a=>a.acted&&fired.has(a.id)&&P.inReach(s,a,enemy,c.range.get(a).reach))
        if(again&&horns<3){
          const a=supply(again,'skyhorn')
          if(a){if(a.kind==='use')horns++;return a}
        }
      }
      if(fired.size&&!enemy)return
      for(const a of line){
        if(!active(a)||moved.has(a.id)||!a.mp)continue
        moved.add(a.id)
        const order=approach(P,v,c,a,goal,0,a.id===lead?1:-1)
        if(order)return order
      }
      if(doses>=9)return
      const need=line.filter(a=>active(a)&&a.mp<c.range.get(a).mp&&P.distance(a,goal)>c.range.get(a).reach)
      if(!need.length)return
      const shared=need.length>=2
      const order=shared&&(supply(lord,'tailwind')||build(s,'sanctum',3,1,22))||supply(need[0],'elixir')
      if(order?.kind==='use'){
        doses++
        if(order.item==='tailwind')moved.clear()
        else moved.delete(order.id)
      }
      return order
    }
    return {next(v=live){
      if(lead===undefined){
        const a=start.next(v)
        if(a.kind==='move')lead=a.id
        return a
      }
      if(!driver&&n++<100){
        const action=step(v)
        if(action){
          ctx.notify({stage:'column',action,round:v.round,role:q.mode,selected:[...selected],lead,doses,horns})
          return action
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
