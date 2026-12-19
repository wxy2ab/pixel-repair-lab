// Elimination battles. A fallen lord removes the opponent's recruitment
// and production controller, but survivors still have to be defeated.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {frame} from './mistvale-evolution-delta-policy.mjs'
import {salvos} from './mistvale-evolution-tideline-hit-policy.mjs'

export const options={
  needle:{start:5,go:6,team:2,stock:true,safe:false,keep:0,stop:12},
  torrent:{start:6,go:7,team:5,stock:false,safe:true,keep:22,stop:14}
}
const ready=u=>!!u&&u.hp>0&&!u.acted&&!u.guard&&!u.transport&&!u.z
export function rank(routes,retired,focus,q){
  const choices=routes.filter(r=>r.t.lord||!retired.has(r.t.side))
  return choices.map(r=>{
    const {shooters,t}=r,second=shooters[1]?.doses??9
    const value=r.priority+(t.side===focus?16:0)-Math.min(8,second)*(q.team>2?4:1)
    return {r,value}
  }).sort((a,b)=>b.value-a.value)[0]?.r
}

export function sweep(M,ctx,base,record,q){
  const P=masked(visible(M)),retired=new Set()
  const {lesson,build,craft,item}=P.v11Orders
  let lock,watch
  return live=>{
    const round=live.round
    if(live.config.victory!=='eliminate'||M.townLimits(live).actions||round<q.start||round>q.stop)return base(live)
    const turn=frame(P,live)
    const plan=turn?.x&&rank(turn.routes,retired,lock,q)
    if(!plan)return base(live)
    const focus=lock=plan.t.side,ids=plan.shooters.slice(0,q.team).map(z=>z.u.id)
    let steps=0,doses=0,repeats=0,driver
    const moved=new Set(),fired=new Set()
    function action(v){
      const s=P.v4Visible(v)
      if(watch){
        if(!s.units.some(u=>u.id===watch&&u.hp>0)){
          retired.add(focus)
          lock=watch=undefined
          record({stage:'retire',round,focus})
          return
        }
        watch=undefined
      }
      if(!s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0&&!u.z&&!u.transport))return
      const c=P.v7Context(s),t=c.ranked.find(t=>t.side===focus)
      if(!t?.goal)return
      const lord=t.lord,goal=lord??t.goal
      const units=ids.map(id=>c.line.find(z=>z.id===id)).filter(ready)
      const supply=(u,k,kind='use',keep=0)=>P.usable(s,u,k)?item(u,k,kind):!s.bag[k]&&craft(s,k,keep)
      const stock=()=>!s.bag.skyhorn&&(craft(s,'skyhorn',q.keep)||build(s,'sanctum',4,1,q.keep))
      const go=round>=q.go||!!lord&&units.some(u=>P.distance(u,lord)<=u.mp+c.range.get(u).reach)
      if(!go&&units.length){
        const u=units[0]
        const a=q.stock&&stock()||lesson(s,u,'flurry',24)||
          !u.tonic&&supply(u,'hawkbrew','use',25)||lesson(s,u,'march',40)
        if(a)return a
      }
      if(go&&lord){
        const prior=c.line.find(u=>fired.has(u.id)&&u.acted&&P.inReach(s,u,lord,c.range.get(u).reach))
        if(prior&&repeats<3){
          const horn=supply(prior,'skyhorn')||build(s,'sanctum',4,1)
          if(horn){if(horn.kind==='use')repeats++;return horn}
        }
        const shot=salvos(P,s,c,lord,v,q)
        if(shot){
          const {u,p,attack,f}=shot,pool=s.commands[0]
          if(!pool.used&&pool.points>=3&&P.recipients(s,u.id,'charge').length)
            return {kind:'order',order:'charge',id:u.id}
          if(u!==p)return P.v11Orders.move(u,p)
          const a=lesson(s,u,'flurry')||q.stock&&f.kill<.85&&stock()||
            !u.tonic&&supply(u,'hawkbrew')||(!u.gear||u.gear==='boots')&&supply(u,'prism','equip')||
            u.gear==='prism'&&lesson(s,u,'temper',q.keep)
          if(a)return a
          watch=lord.id
          fired.add(u.id)
          record({stage:'aim',round,id:u.id,target:lord.id,hp:lord.hp,f,horn:s.bag.skyhorn??0})
          return {kind:'attack',id:u.id,target:lord.id,attack}
        }
      }
      for(const u of units){
        if(!u.mp||moved.has(u.id))continue
        moved.add(u.id)
        const step=approach(P,v,c,u,goal,go?0:6,u.id===ids[0]?1:-1)
        if(step)return step
      }
      if(!go||doses>=8)return
      const lacking=units.filter(u=>{
        const r=c.range.get(u)
        return u.mp<r.mp&&P.distance(u,goal)>r.reach
      })
      if(!lacking.length)return
      const a=q.team>2&&lacking.length>=2&&supply(c.chief,'tailwind','use',q.keep)||
        supply(lacking[0],'elixir','use',q.keep)
      if(a?.kind==='use'){
        doses++
        if(a.item==='tailwind')moved.clear()
        else moved.delete(a.id)
      }
      return a
    }
    return {next(v=live){
      if(!driver&&steps++<98){
        const a=action(v)
        if(a){ctx.notify({stage:'sweep',round,action:a,focus,doses,repeats});return a}
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
