// Extend the haven diversion to a visible second elimination in four-way
// play. Leave on the SAME turn. The last rival moves before our next turn.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {surge} from './mistvale-evolution-inlet-bridge-surge-policy.mjs'

export function heading(P,v,s,c,cover,q){
  const {home,first,last,origin}=cover,d=P.distance,l=c.chief
  const off=p=>d(p,home),now=off(l)
  const aim=q.lane==='first'?first:last
  const facing=p=>d(home,aim)-d(p,aim)
  const edge=p=>d(p,q.lane==='first'?last:first)
  const danger=p=>Math.min(12,...c.foes.map(t=>d(p,t)-2*c.range.get(t).mp-c.range.get(t).reach))
  const value=p=>off(p)*2+facing(p)*2.1+danger(p)*1.2+.04*P.evasion(s,{...l,x:p.x,y:p.y})+
    d(origin,p)*.15+(q.lane==='outer'?edge(p)*1.8:q.lane==='first'?edge(p)*.7:-edge(p)*.5)
  const cells=P.moves(v,l.id,true).filter(p=>!p.z&&p.path?.length&&off(p)>now&&off(p)<=q.radius&&
    p.path.every(t=>!s.fog||P.explored(s,t))&&(!s.fog||P.explored(s,p)))
  return cells.sort((a,b)=>value(b)-value(a))[0]
}
export function haven(M,ctx,base,create,q){
  const P=masked(visible(M)),d=P.distance,{move,craft,item}=P.v11Orders
  const chase=surge(M,ctx,base,create,{...q,steps:0,guard:[],chase:true})
  const defeats=new Map()
  let watch,cover
  return live=>{
    const turn=chase(live)
    let done=false,moved=false,n=0,used=0
    return {next(v=live){
      const s=P.v4Visible(v)
      if(watch){
        if(!s.units.some(u=>u.id===watch.id&&u.hp>0)&&(!s.fog||P.explored(s,watch))){
          const starts=P.mapOf(s).spawns.filter(t=>t.type==='leader')
          defeats.set(watch.id,starts.find(t=>t.side===watch.side))
          if(!cover&&defeats.size===2){
            const home=starts.find(t=>!t.side),[first,last]=defeats.values()
            const lord=s.units.find(t=>!t.side&&t.type==='leader')
            if(home&&first&&last&&lord)cover={home,first,last,origin:{x:lord.x,y:lord.y,z:0},round:v.round}
          }
        }
        watch=null
      }
      if(cover&&!done&&v.round===cover.round&&n++<48){
        const c=P.v7Context(s),u=c.chief
        if(u&&!u.acted){
          const off=d(u,cover.home)
          const report=(action,why)=>{
            ctx.notify({stage:'haven',round:v.round,action,why,mode:q.name,source:cover,
              used,off,to:action.kind==='move'?d(action,cover.home):off,funds:P.v11Orders.funds(s)})
            return action
          }
          if(off<q.radius){
            if(!moved&&u.mp){
              const p=heading(P,v,s,c,cover,q)
              if(p){moved=true;return report(move(u,p),'divert')}
            }
            if(used<q.refill&&u.mp<c.range.get(u).mp){
              const a=P.usable(s,u,'elixir')?item(u,'elixir'):!s.bag.elixir&&craft(s,'elixir')
              if(a){if(a.kind==='use'){used++;moved=false};return report(a,'replenish')}
            }
          }
          if(q.mist&&!u.tonic){
            const a=P.usable(s,u,'veilmist')?item(u,'veilmist'):!s.bag.veilmist&&craft(s,'veilmist')
            if(a)return report(a,'conceal')
          }
        }
        done=true
      }
      const a=turn.next(v)
      if(!cover&&a.kind==='attack')watch=s.units.find(t=>t.side&&t.id===a.target&&t.type==='leader')
      return a
    }}
  }
}
