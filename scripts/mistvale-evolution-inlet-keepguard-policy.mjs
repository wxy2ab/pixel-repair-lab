// Public duel controller. After the ordinary driver is done, preserve
// recruitment but use a spare lord move, an escort, or a stored second wind.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {angles,situation} from './mistvale-evolution-toll-position.mjs'
import {liveEdges} from './mistvale-evolution-inlet-ground-relay-policy.mjs'
import {team} from './mistvale-evolution-inlet-ground-intercept-team.mjs'

const on=u=>!u.acted&&!u.guard&&!u.transport&&u.hp>0&&!u.z
const order=(P,s,u,k)=>!s.commands?.[0]?.used&&s.commands?.[0]?.points>=P.commandTypes[k].cost&&
  P.recipients(s,u.id,k).length?{kind:'order',order:k,id:u.id}:undefined
const guard=(P,u)=>['line','armor'].includes(P.formation(u))
const at=(u,p)=>({...u,x:p.x,y:p.y,z:0})
const address=u=>u.x+'/'+u.y
export function notice(P,b){
  if(!b||b.s.config.victory!=='leaders')return
  const {s,lord,foes}=b
  // This count is a stress test, not a claim about the opponent's bag.
  const extra=s.round<6?1:s.round<7?2:3
  const targets=foes.filter(t=>t.u.type!=='leader')
  const lines=targets.map(({u,r})=>({u,r,d:P.distance(lord,u)}))
  const threat=lines.filter(t=>t.d<=t.r.mp*(1+extra)+t.r.reach)
  const hidden=!lines.length&&!!s.fog&&s.round>=7&&(s.bag.tailwind??0)>=1
  if(!hidden&&!threat.length)return
  const target=foes.find(t=>t.u.type==='leader')?.u
  const origin=P.mapOf(s).spawns.find(u=>u.side&&u.type==='leader')
  const goal=target??origin
  if(!goal)return
  return {goal,target,hidden,extra,lines:threat}
}
function exposure(P,b,w,field,occupied,p){
  const {lord,s,friends}=b,t=at(lord,p),d=P.distance
  const adjacent=friends.filter(u=>d(t,u)===1)
  const shields=adjacent.filter(u=>guard(P,u))
  const {area}=angles(P,s,field,t,shields,occupied)
  const gaps=w.lines.map(({u,r})=>d(t,u)-r.reach)
  const nearest=Math.min(d(t,w.goal),...gaps)
  const gap=gaps.length?gaps.reduce((a,v)=>a+v,0)/gaps.length:nearest
  // Price lanes around the prospective lord instead of assuming that
  // today's closest opponent is the one who will finish an assault.
  const value=1.5*nearest+.9*gap+.25*d(w.goal,t)+.10*P.evasion(s,t)-
    .80*area+2*shields.length+Number(adjacent.some(u=>P.stats(u).heal>0))-.1*p.cost
  return {p,nearest,area,value}
}
export function shelter(P,b,w){
  const {s,lord,friends}=b
  if(!lord.mp||!on(lord))return
  const field=publicField(P,s),occupied=new Set(friends.map(address))
  const choices=landings(P,s,lord.id,{root:true}).filter(p=>!p.special&&field.safe(p)&&p.path.every(field.safe))
    .map(p=>exposure(P,b,w,field,occupied,p))
  const here=choices.find(t=>t.p.hold),best=choices.sort((a,b)=>b.value-a.value)[0]
  if(!here||!best||best.value<here.value+2)return
  return {here:here.value,value:best.value,range:[here.nearest,best.nearest],
    open:[here.area,best.area],action:P.v11Orders.move(lord,best.p)}
}

function post(P,b,w,held){
  const {s,lord,friends}=b,d=P.distance,field=publicField(P,s)
  const focus=w.lines.slice().sort((a,b)=>a.d-b.d)[0]?.u??w.goal
  const options=[]
  for(const u of friends){
    if(held.has(u.id)||!on(u)||d(lord,u)>u.mp+1)continue
    const role=guard(P,u)?6:P.stats(u).heal>0?4:0
    for(const p of landings(P,s,u.id,{root:true})){
      if(p.special||!field.safe(p)||d(lord,p)!==1)continue
      const score=role+.05*u.hp+.04*P.evasion(s,at(u,p))+.2*(d(lord,focus)-d(p,focus))+
        6*Number(P.canScreen(focus,lord,at(u,p)))-.08*p.cost
      options.push({id:u.id,score,action:p.hold?null:P.v11Orders.move(u,p)})
    }
  }
  return options.sort((a,b)=>b.score-a.score)[0]
}

function advance(P,v,b,u,target){
  const d=P.distance,before=d(u,target),{s}=b
  if(!u.mp||before<=P.stats(u).reach)return
  let best
  for(const p of P.moves(v,u.id,false)){
    if(p.z||!p.path?.length||d(p,target)>=before||p.cost>u.mp)continue
    // A scout can enter public menu cells in fog, without reading them.
    if((!s.fog||P.explored(s,p))&&(P.wildAt?.(s,p)||P.defensePreview?.(s,u,p)))continue
    const cost=d(p,target)+.03*p.cost
    if(!best||cost<best.cost)best={cost,p}
  }
  if(best)return P.v11Orders.move(u,best.p)
}
export function band(P,b,target){
  const n=b.s.bag.tailwind??0
  return b.friends.filter(on).map(u=>{
    const r=P.stats(u),gap=P.distance(u,target)-r.reach
    const slack=u.mp+n*r.mp-gap
    const power=Math.max(...r.attacks.map(t=>t.damage*t.strikes))
    return {u,slack,score:power+Math.min(8,slack)*2+4*r.reach}
  }).filter(t=>t.slack>=0).sort((a,b)=>b.score-a.score).slice(0,7)
}
function sweep(P,v,b,w,state){
  const {lord,s}=b
  if(w.target){
    const value=e=>e.dealt+35*e.kill-.12*e.taken-2*e.loss-.05*e.p.cost+Number(e.p.hold)
    const e=liveEdges(P,v,b,w.target).sort((a,b)=>value(b)-value(a))[0]
    if(e){
      const u=s.units.find(t=>t.id===e.id)
      const charge=order(P,s,u,'charge')
      if(charge)return {step:'charge',action:charge}
      if(!e.p.hold)return {step:'land',action:P.v11Orders.move(u,e.p)}
      return {step:'hit',action:{kind:'attack',id:u.id,target:w.target.id,attack:e.attack}}
    }
  }
  const group=band(P,b,w.goal)
  if(!state.launched&&group.length<2)return
  state.launched=true
  for(const {u} of group){
    if(state.moved.has(u.id))continue
    state.moved.add(u.id)
    const a=advance(P,v,b,u,w.goal)
    if(a)return {step:'advance',action:a}
  }
  if(group.some(({u})=>u.mp<P.stats(u).mp)&&P.usable(s,lord,'tailwind')&&state.used<3){
    state.used++
    state.moved.clear()
    return {step:'refill',action:P.v11Orders.item(lord,'tailwind')}
  }
}
export function keepguard(q,mode){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M)),normal=team(q)(M,ctx,base,record)
    return view=>{
      if(view.round<6||view.round>14)return normal(view)
      const held=new Set(),state={moved:new Set(),used:0}
      let driver,end,evaded=false,n=0,checked=false
      const lock=v=>!held.size?v:{...v,units:v.units.map(t=>!t.side&&held.has(t.id)&&t.mp?{...t,mp:0}:t)}
      function report(v,step,action,info={}){
        ctx.notify({stage:'keepguard',step,round:v.round,action,...info})
        return action
      }
      return {next(v=view){
        if(!driver){
          const b=situation(P,v),w=notice(P,b)
          if(mode==='escort'&&w){
            while(held.size<2){
              const guard=post(P,b,w,held)
              if(!guard)break
              held.add(guard.id)
              if(guard.action)return report(v,'escort',guard.action)
            }
            const ward=order(P,b.s,b.lord,'ward')
            if(ward&&!checked){checked=true;return report(v,'ward',ward,{held:[...held]})}
          }
          driver=normal(lock(v))
        }
        if(!end){
          const a=driver.next(lock(v))
          if(a.kind!=='end')return a
          end=a
        }
        if(++n>44)return end
        const b=situation(P,v),w=notice(P,b)
        if(!w)return end
        if(!evaded){
          evaded=true
          record({stage:'keepguard',mode,round:v.round,winds:b.s.bag.tailwind??0,held:[...held],
            mp:b.lord.mp,hostiles:w.lines.length,nearest:w.lines.length?Math.min(...w.lines.map(t=>t.d)):null})
          if(mode!=='escort'||!held.size){
            const move=shelter(P,b,w)
            if(move)return report(v,'escape',move.action,{range:move.range,open:move.open})
          }
        }
        if(mode==='sortie'){
          const a=sweep(P,v,b,w,state)
          if(a)return report(v,a.step,a.action)
        }
        const ward=order(P,b.s,b.lord,'ward')
        return ward?report(v,'ward-end',ward):end
      }}
    }
  }
}
