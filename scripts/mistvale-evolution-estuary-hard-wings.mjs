// Split the commander and strike troops. A support order can move the
// whole group. Once a hostile lord falls, the next ray is planned afresh.
import {search} from './mistvale-evolution-estuary-hard.mjs'
import {drive as previous,leaders} from './mistvale-evolution-estuary-hard-withdraw.mjs'
import {driver} from './mistvale-evolution-cairn-deepen.mjs'
import {control} from './mistvale-evolution-toll-eval-control.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {duty,restrict} from './mistvale-evolution-harbor-retain.mjs'
import {hire} from './mistvale-evolution-delta-cover.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {react} from './mistvale-evolution-delta-hard-reply.mjs'
import {rebuild,repairs} from './mistvale-evolution-cairn-rebuild.mjs'

export const key='62986cfdcc57f1a516af24cc3158c56a29f40a716f16d0ef81973ea4eb36cdea'
export function rank(P,c,lock,removed,q){
  const rows=[]
  for(const t of c.ranked){
    if(!t.goal||removed.has(t.side))continue
    const goal=t.lord??t.goal
    const group=c.line.filter(u=>!u.acted&&!u.z&&!u.guard&&!u.transport&&u.hp>0&&u.id!==c.chief.id).map(u=>{
      const r=c.range.get(u),gap=P.distance(goal,u)
      const damage=Math.max(...r.attacks.map(w=>(w.damage+2)*(w.strikes+1)+5*w.reach))
      const value=damage+12*Number(r.reach>1)+3*r.mp-(gap-r.reach)*13/r.mp
      return {u,r,gap,value}
    }).sort((a,b)=>b.value-a.value).slice(0,q.size)
    if(!group.length)continue
    const distance=P.distance(goal,c.chief)
    const risk=t.units.filter(u=>P.distance(u,c.chief)<13).length
    const priority=group[0].value+18*(t.side===lock)+(t.lord?40-t.lord.hp*.42:0)+
      4*risk+(q.far?2.2:-.4)*distance
    rows.push({group,goal,t,priority})
  }
  return rows.sort((a,b)=>b.priority-a.priority)[0]
}
export function wings(M,ctx,base,q){
  const P=masked(visible(M)),{craft,item,lesson,build}=P.v11Orders
  const removed=new Set()
  let lock
  return live=>{
    const round=live.round
    if(round<q.start||round>18)return base(live)
    const spent=new Set(),held=new Set()
    let driver,watch,n=0,refills=0,horns=0
    function step(v){
      const b=situation(P,v)
      if(!b)return
      const {s,lord}=b,c=P.v7Context(s)
      const buy=(u,k,equip=false,keep=0)=>P.usable(s,u,k)?item(u,k,equip?'equip':'use'):!s.bag[k]&&craft(s,k,keep)
      if(watch){
        if(!s.units.some(u=>u.id===watch.id&&u.hp>0)){removed.add(watch.side);lock=undefined;spent.clear()}
        watch=null
      }
      const plan=rank(P,c,lock,removed,q)
      if(!plan)return
      const {t,group,goal}=plan
      lock=t.side
      if(q.guard&&round>=q.fire-1){
        const a=lesson(s,lord,'vigor',32)||!lord.gear&&buy(lord,'cloak',true,32)||hire(P,v,b,true)
        if(a)return a
        for(const i of [lord.id,...duty(P,b,true)])held.add(i)
        if(round>=q.fire){
          const pool=s.commands?.[0]
          if(pool&&!pool.used&&pool.points>=P.commandTypes.ward.cost&&P.recipients(s,lord.id,'ward').length)
            return {kind:'order',id:lord.id,order:'ward'}
        }
      }
      if(t.lord){
        const line=c.line.filter(u=>!held.has(u.id)&&u.id!==lord.id)
        const a=P.v12Orders.volley({...c,line,ranked:[t]},v)
        if(a){
          if(a.kind!=='attack')return a
          const u=line.find(u=>u.id===a.id)
          if(!u||!P.preview(s,u.id,t.lord.id,a.attack))return
          const improve=lesson(s,u,'flurry')||(!u.gear||u.gear==='boots')&&buy(u,'prism',true)||
            lesson(s,u,'temper',12)||!u.tonic&&buy(u,'hawkbrew')||lesson(s,u,'sight',12)
          if(improve)return improve
          watch=t.lord
          return a
        }
        if(horns<3){
          const u=line.find(u=>u.acted&&c.range.get(u).reach>1&&P.inReach(s,u,t.lord,c.range.get(u).reach))
          if(u){
            const a=buy(u,'skyhorn')||build(s,'sanctum',4,1)
            if(a){if(a.kind==='use')horns++;return a}
          }
        }
      }
      const ranged=group.filter(({r,u})=>r.reach>=2&&!held.has(u.id))
      if(round<q.fire&&ranged.length){
        const {u}=ranged[0]
        const a=!u.gear&&buy(u,'boots',true,30)||lesson(s,u,'march',24)
        if(a)return a
      }
      for(const {u} of group){
        if(held.has(u.id)||spent.has(u.id))continue
        spent.add(u.id)
        const step=approach(P,v,c,u,goal,round<q.fire?6:0,q.axis)
        if(step)return step
      }
      if(round>=q.fire&&refills<8){
        const need=ranged.filter(({u,gap,r})=>u.mp<r.mp&&gap>r.reach)
        if(!need.length)return
        const wind=need.length>=2&&q.wind
        const a=wind&&(buy(lord,'tailwind')||build(s,'sanctum',3,1,24))||buy(need[0].u,'elixir')
        if(a?.kind==='use'){
          refills++
          if(a.item==='tailwind')spent.clear()
          else spent.delete(a.id)
        }
        return a
      }
    }
    return {next(v=live){
      if(!driver&&n++<96){
        const a=step(v)
        if(a){ctx.notify({stage:'wings',action:a,round,refills,horns});return a}
      }
      const view=restrict(v,[...held])
      driver??=base(view)
      return driver.next(view)
    }}
  }
}
export function menu(prior){
  const top=leaders(prior)[0],r=top.report
  const last=prior.filter(t=>t.q?.kind).sort((a,b)=>20*(b.report.kills-a.report.kills)+b.report.alive-a.report.alive)[0]
  const at=Math.max(4,Math.min(10,(r.own.find(t=>t.removed)?.round??r.hit??5)+1))
  const press=(start,fire,guard,axis,far=false)=>({start,fire,guard,axis,far,size:guard?3:5,wind:true})
  return [
    {origin:top.proposal,...press(at,at,true,1)},
    {origin:top.proposal,...press(Math.max(4,at-1),at,false,-1)},
    {prior:last.q,...press(Math.max(4,(last.report.hit??4)+1),5,true,0)},
    press(2,5,false,0),press(3,6,true,1),press(1,4,false,-1,true),
    press(2,4,true,-1,true),press(1,6,false,1),
    {reaction:'mirage'},{reaction:'intercept'},{reaction:'reprisal'},{reaction:'pursuit'}
  ]
}
export function drive(M,ctx,spec,record,risk,q){
  const base=q.prior?previous(M,ctx,spec,record,risk,q.prior):q.origin?
    driver(M,ctx,spec,record,risk,q.origin):control(M,ctx,spec)
  const turn=q.reaction?react(q.reaction)(M,ctx,spec,record):wings(M,ctx,base,q)
  return rebuild(M,ctx,turn,record,repairs.return)
}
await search({url:new URL(import.meta.url),main:import.meta.main,keys:[key],round:'wings',menu,drive})
