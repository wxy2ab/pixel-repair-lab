// Shared movement budget. The engine refills all unspent units on the
// layer, so finish the moves of both groups before paying for another dose.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {lanes,publicField,assign} from './mistvale-evolution-detach-lanes.mjs'

const unit=u=>u.hp>0&&!u.guard&&!u.transport&&!u.acted&&!u.z
const xy=t=>({x:t.x,y:t.y,z:0})
function heading(M,c,target){
  const d=M.distance
  const list=c.line.filter(unit).map(u=>{
    const r=c.range.get(u)
    return (d(u,target.goal)-r.reach)/Math.max(1,r.mp)
  }).sort((a,b)=>a-b)
  const contact=target.lord?1:0
  return (list[1]??list[0]??50)+.25*(list[0]??50)-contact+.12*target.guarded
}
export function routes(M,c,split,assigned=new Map()){
  const d=M.distance
  const goals=c.ranked.filter(t=>t.goal&&(!t.lord||unit({...t.lord,acted:false})))
    .map(t=>({...t,eta:heading(M,c,t)})).sort((a,b)=>a.eta-b.eta)
  const line=c.line.filter(t=>unit(t)&&t.hp>=.25*c.range.get(t).hp)
  if(!goals.length||!line.length)return []
  const wing=split&&line.length>=4&&goals.length>1
  const limit=wing?Math.floor(line.length*.5):0
  const weight=(u,t)=>{
    const r=c.range.get(u)
    return (d(u,t.goal)-r.reach)/Math.max(1,r.mp)-.14*r.reach-.75*(assigned.get(u.id)===t.side)+.25*(1-u.hp/r.hp)
  }
  const members=line.map(u=>({u,main:weight(u,goals[0]),second:wing?weight(u,goals[1]):0}))
  members.sort((a,b)=>(a.second-a.main)-(b.second-b.main))
  return members.map(({u,main,second},i)=>({u,objective:goals[i<limit?1:0],eta:i<limit?second:main,
    axis:i<limit?-1:1})).sort((a,b)=>a.eta-b.eta)
}
export function initial(M,v){
  const s=M.v4Visible(v)
  if(!s.eco||M.townLimits(s).actions)return null
  const c=M.v7Context(s)
  if(!c.chief||c.chief.z||c.chief.transport)return null
  const a=routes(M,c,true)
  if(a.length<2)return null
  const dest=new Set(a.map(t=>t.objective.side))
  const stock=M.ecoStock(s,0)
  return {round:s.round,players:s.gold.length,fog:!!s.fog,army:a.length,
    targets:dest.size,visible:c.ranked.filter(t=>t.lord).length,threats:c.threats.length,
    eta:a[1].eta,far:a.at(-1).eta,range:a.filter(t=>c.range.get(t.u).reach>=2).length,
    gold:s.gold[0],stock:{...stock},funds:M.v11Orders.funds(s),
    hp:c.chief.hp/M.stats(c.chief).hp,wind:s.bag.tailwind??0,dew:s.bag.elixir??0,
    canWind:!!(s.bag.tailwind||M.v11Orders.craft(s,'tailwind'))}
}
export function gale(M,ctx,intent,start,decide,record=()=>{}){
  const P=masked(M),prior=truce(M,ctx,intent,()=>'base')
  return live=>{
    const round=live.round
    if(round!==start)return prior(live)
    const situation=initial(P,live)
    if(!situation)return prior(live)
    const mode=decide(situation)
    if(mode==='base')return prior(live)
    if(!['focus','split'].includes(mode))throw Error('Unexpected attack plan')
    const split=mode==='split'
    const log={situation,mode,steps:[]}
    record(log)
    let driver,pending,n=0,paid=0,training=0
    const moved=new Set(),assigned=new Map()
    const send=(action,reason,detail={})=>{
      const e={round,stage:'gale',reason,action,...detail}
      log.steps.push(e)
      ctx.notify(e)
      return action
    }
    return {next(v=live){
      if(!driver&&n++<156){
        const s=P.v4Visible(v),c=P.v7Context(s),chief=c.chief
        if(pending){
          const a=pending;pending=null
          if(P.preview(s,a.id,a.target,a.attack))return send(a,'hit')
        }
        if(chief&&!chief.z){
          const visible=c.ranked.filter(t=>t.lord&&t.lord.hp>0&&!t.lord.z)
          const field=visible.length?publicField(P,s):null
          // Allocate disjoint firing cells again after every real command.
          let shot
          for(const target of visible){
            const lord=target.lord
            const rows=assign(lanes(P,s,lord,field,true)).sort((a,b)=>b.value-a.value)
            if(!rows.length)continue
            const q=rows[0],damage=rows.reduce((a,t)=>a+t.dealt,0)
            const value=q.value+28*Math.min(1,damage/lord.hp)+12*q.kill
            if(!shot||shot.value<value)shot={lord,q,value,damage}
          }
          if(shot){
            const {lord,q,damage}=shot,u=c.line.find(u=>u.id===q.id)
            const pool=s.commands?.[0]
            if(pool&&!pool.used&&pool.points>=M.commandTypes.charge.cost&&M.recipients(s,q.id,'charge').length)
              return send({kind:'order',id:q.id,order:'charge'},'charge')
            if(u&&training++<8&&damage<lord.hp*1.35){
              if(!u.tonic&&P.usable(s,u,'hawkbrew'))return send(P.v11Orders.item(u,'hawkbrew'),'brew')
              const a=P.v11Orders.lesson(s,u,'flurry')
              if(a)return send(a,'flurry')
            }
            const a={kind:'attack',id:q.id,target:lord.id,attack:q.attack}
            if(!q.p.hold){
              pending=a
              return send({kind:'move',id:q.id,...xy(q.p)},'fire-position',{side:lord.side})
            }
            if(P.preview(s,a.id,a.target,a.attack))return send(a,'hit')
          }
          const targets=routes(P,c,split,assigned)
          for(const {u,objective:t,axis} of targets){
            if(moved.has(u.id)||!u.mp)continue
            const a=approach(P,v,c,u,t.goal,0,axis*1.3)
            if(!a)continue
            assigned.set(u.id,t.side)
            moved.add(u.id)
            return send(a,'march',{side:t.side,visible:!!t.lord})
          }
          const available=targets.filter(({u})=>moved.has(u.id)&&P.usable(s,u,'elixir')||
            moved.has(u.id)&&u.mp<c.range.get(u).mp)
          if(available.length&&paid<7){
            const fields={heads:available.length,groups:new Set(available.map(t=>assigned.get(t.u.id))).size}
            if(available.length>=2){
              if(P.usable(s,chief,'tailwind')){
                moved.clear();paid++
                return send(P.v11Orders.item(chief,'tailwind'),'wind',fields)
              }
              const a=P.v11Orders.craft(s,'tailwind')
              if(!s.bag.tailwind&&a)return send(a,'pay-wind')
            }
            const u=available[0].u
            if(P.usable(s,u,'elixir')){
              paid++;moved.delete(u.id)
              return send(P.v11Orders.item(u,'elixir'),'dew',fields)
            }
            const a=P.v11Orders.craft(s,'elixir')
            if(!s.bag.elixir&&a)return send(a,'pay-dew')
          }
        }
      }
      driver??=prior(v)
      return driver.next(v)
    }}
  }
}
