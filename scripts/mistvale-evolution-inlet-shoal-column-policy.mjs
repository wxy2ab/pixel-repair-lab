// A tactical controller for a single public seat. No model calibrated on
// this panel, previous result, board identifier or saved order is used.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {liveEdges} from './mistvale-evolution-inlet-ground-relay-policy.mjs'

export const arms=['column','screen']
const ready=t=>t.hp>0&&!t.acted&&!t.guard&&!t.z&&!t.transport
const force=r=>Math.max(...r.attacks.map(w=>w.damage*w.strikes))
const issue=(step,action,details={})=>({step,action,...details})
const count=(xs,f)=>xs.reduce((s,t)=>s+Number(f(t)),0)

// Never treat a known starting fort as an observed, occupied target.
export function observe(P,b){
  const {s,lord,foes,friends}=b
  if(s.gold.length!==2||!P.townLimits(s).actions)return
  const leader=foes.find(t=>t.u.type==='leader')?.u
  const goal=leader??P.mapOf(s).spawns.find(t=>!t.z&&t.type==='leader'&&t.side)
  if(!goal)return
  const bag=s.bag.tailwind??0,quote=P.v11Orders.craft(s,'tailwind')
  const stock=bag+ +(quote?.op==='craft')
  const power=u=>{
    const r=P.stats(u),d=P.distance(u,goal)
    return {u,r,d,reach:r.reach,force:force(r),can:d<=r.reach+u.mp,
      within:d<=r.reach+u.mp+r.mp*stock,next:d<=r.reach+u.mp+r.mp*(stock+1)}
  }
  const army=friends.filter(ready).map(power),chief=power(lord)
  const ranged=army.filter(t=>t.reach>=2)
  const pool=s.commands[0],points=pool.used?0:pool.points
  const danger=count(foes,t=>P.distance(t.u,lord)<=t.r.mp+t.r.reach)
  const x={round:s.round,stock,bag,points,danger,hp:lord.hp/chief.r.hp,visible:!!leader,
    crew:army.length,ranged:ranged.length,close:count(army,t=>t.can),reach:count(army,t=>t.within),
    follow:count(ranged,t=>t.next),fighters:count(ranged,t=>t.within),
    guards:count(army,t=>P.distance(t.u,lord)<=t.r.mp+1),
    chiefCan:chief.can,chiefNext:chief.reach>1&&chief.d<=chief.reach+chief.u.mp+chief.r.mp*(stock+3)+3,
    available:army.reduce((n,t)=>n+(t.within?t.force:0),0),targetHP:leader?.hp??null}
  return {x,army,chief,goal,leader,quote}
}

export function plan(x,arm){
  if(!arms.includes(arm))throw Error('Unknown formation')
  const screen=arm==='screen'
  const finish=x.visible&&x.reach>=2&&x.available>=(x.targetHP??Infinity)
  const ready=x.stock>=1&&x.follow>=2&&x.crew>=4&&x.ranged>=(screen?3:2)
  const admit=x.round>=4&&x.round<=12&&(finish||ready&&x.danger===0&&x.hp>=.65)
  const depart=!screen&&x.hp>=.82&&!x.danger&&x.guards>=1&&x.stock>0&&x.chiefNext&&x.ranged>=2
  const chiefShot=x.visible&&x.chiefCan&&(finish||x.hp>.85&&x.close>=2)
  const boost=x.points>=3&&(finish||x.fighters>=3&&x.stock>0)
  return {admit,depart,chiefShot,boost,finish,screen}
}

function command(P,b,t,decision){
  const {x,army,chief}=t
  const rally=decision.boost
  const kind=rally?'charge':'march'
  // Keep at least three points for next turn's charge after normal recovery.
  if(!rally&&(x.points<4||x.close>=2))return
  const units=(decision.depart||decision.chiefShot)&&ready(chief.u)?[...army,chief]:army
  const eligible=units.filter(a=>rally?a.within:a.u.mp<=2&&a.d>a.reach)
  if(eligible.length<2)return
  let best
  for(const {u} of units){
    const near=new Set(P.recipients(b.s,u.id,kind).map(t=>t.id))
    const crew=eligible.filter(t=>near.has(t.u.id))
    if(crew.length<2)continue
    const score=crew.reduce((s,t)=>s+t.force+(t.reach>1?10:0)+(t===chief?5:0),0)
    if(!best||score>best.score)best={u,score,crew}
  }
  if(best)return issue(kind,{kind:'order',order:kind,id:best.u.id},{group:best.crew.map(t=>t.u.id)})
}

function fire(P,v,b,t,decision){
  if(!t.leader||!(t.x.close||decision.chiefShot))return
  const crew=decision.chiefShot?[...b.friends,b.lord]:b.friends
  const edges=liveEdges(P,v,{...b,friends:crew},t.leader)
  const score=e=>e.dealt+40*e.kill-.15*e.taken-(e.id===b.lord.id?120:3)*e.loss+
    (e.p.hold?1:0)-.05*e.p.cost
  const best=edges.filter(e=>e.id!==b.lord.id||e.loss<.06||e.kill>.95)
    .sort((a,b)=>score(b)-score(a))[0]
  if(!best)return
  if(best.p.hold)return issue('hit',{kind:'attack',id:best.id,target:t.leader.id,attack:best.attack})
  return issue('aim',P.v11Orders.move(crew.find(u=>u.id===best.id),best.p))
}

function advance(P,v,b,t,decision,moved){
  const {s,foes,lord}=b,{army,chief,goal}=t,d=P.distance
  const front=u=>['line','armor'].includes(P.formation(u))
  const priority=a=>decision.screen?8*front(a.u)+a.r.mp-a.d/5:3*a.reach+a.r.mp-a.d/4
  const line=army.slice().sort((a,b)=>priority(b)-priority(a))
  if(decision.depart&&ready(lord))line.unshift(chief)
  for(const a of line){
    const {u}=a
    if(!u.mp||moved.has(u.id)||a.d<=a.reach)continue
    moved.add(u.id)
    const chiefMove=u===lord
    let best
    for(const p of P.moves(v,u.id,false)){
      if(p.z||!p.path?.length||p.cost>u.mp)continue
      const gain=a.d-d(p,goal)
      if(gain<=0)continue
      const known=!s.fog||P.explored(s,p)
      if(known&&(P.wildAt?.(s,p)||P.defensePreview?.(s,u,p)))continue
      const danger=count(foes,f=>d(p,f.u)<=f.r.mp+f.r.reach)
      const close=army.filter(t=>t!==a&&d(p,t.u)<=2)
      if(chiefMove&&(danger||!army.some(t=>d(p,t.u)<=4)))continue
      const escorts=close.filter(t=>front(t.u)&&d(t.u,goal)<d(p,goal))
      const terrain=known?P.evasion(s,{...u,x:p.x,y:p.y}):0
      const support=close.filter(t=>t.r.heal>0||front(u)&&t.reach>=2)
      const value=gain+.012*terrain-.03*p.cost+.22*Math.min(3,close.length)+
        .55* +(support.length>0)+.65* +(escorts.length>0&&a.reach>1)-
        Math.min(danger,4)*(decision.screen?1.25:front(u)?.25:.62)
      if(value>.2&&(!best||value>best.value))best={p,value}
    }
    if(best)return issue(chiefMove?'depart':'advance',P.v11Orders.move(u,best.p))
  }
}

function act(P,v,b,t,decision,state){
  const {x,quote,army}=t
  if(quote?.op==='craft'&&x.bag<3)return issue('stock',quote)
  const order=command(P,b,t,decision)
  if(order){
    if(order.step==='march')state.moved.clear()
    return order
  }
  const shot=fire(P,v,b,t,decision)
  if(shot)return shot
  const advanceMove=advance(P,v,b,t,decision,state.moved)
  if(advanceMove)return advanceMove
  const spent=army.filter(a=>a.within&&a.u.mp<a.r.mp&&a.d>a.reach)
  const needed=decision.screen?3:2
  if(state.refills<3&&(spent.length>=needed||decision.finish&&spent.length>=1)&&
    P.usable(b.s,b.lord,'tailwind')){
    state.refills++;state.moved.clear()
    return issue('refill',P.v11Orders.item(b.lord,'tailwind'),{group:spent.map(a=>a.u.id)})
  }
}

export function controller(arm){
  if(!arms.includes(arm))throw Error('Unknown formation')
  return (M,ctx,base,record)=>{
    const P=masked(visible(M))
    let start=0
    return view=>{
      if(view.round<4||view.round>12||start&&view.round>=start+4)return base(view)
      const b=situation(P,view),t=b&&observe(P,b)
      if(!t)return base(view)
      const decision=plan(t.x,arm)
      record({stage:'column',arm,x:t.x,decision})
      if(!decision.admit)return base(view)
      const state={moved:new Set(),refills:0}
      let steps=0,turn
      return {next(v=view){
        if(!turn&&steps++<64){
          const frame=situation(P,v),info=frame&&observe(P,frame)
          if(info){
            const now=plan(info.x,arm)
            const e=act(P,v,frame,info,now,state)
            if(e){
              start||=v.round
              ctx.notify({stage:'column',round:v.round,...e})
              return e.action
            }
          }
        }
        turn??=base(v)
        return turn.next(v)
      }}
    }
  }
}
