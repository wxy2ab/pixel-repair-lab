// Public, seat-relative policy. A schedule fixes timing and intent only.
// All targets, roles, legal landings and reserves are refreshed in play.
import {continuation} from './mistvale-evolution-inlet-crown-command.mjs'

const ready=u=>u.hp>0&&!u.guard&&!u.acted&&!u.transport&&!u.z
const screen=(M,u)=>['armor','line'].includes(M.formation(u))
const tactical=new Set(['end','move','attack','skill','order'])
export const programs={
  gather:{stage:2,depth:14,team:12,guard:1,lead:false,press:2,priority:'bow'},
  column:{stage:2,depth:18,team:18,guard:0,lead:true,press:2,priority:'bow'},
  scout:{stage:1,depth:18,team:3,guard:2,lead:false,press:2,priority:'fast'},
  lure:{stage:2,depth:7,team:7,guard:3,lead:false,press:1,priority:'screen'},
  castle:{stage:2,depth:4,team:12,guard:1,lead:false,press:0,priority:'screen'},
  mobile:{stage:3,depth:14,team:10,guard:0,lead:true,press:0,priority:'screen'},
  volley:{stage:0,depth:0,team:14,guard:0,lead:true,press:2,priority:'bow'},
  wing:{stage:1,depth:22,team:12,guard:1,lead:false,press:2,priority:'fast'}
}
const forward=(M,chief,goal,p)=>M.distance(chief,goal)-M.distance(p,goal)
export function squad(M,c,goal,q,go){
  const units=c.own.filter(ready),d=M.distance
  const rank=u=>{
    const r=c.range.get(u)
    const role=q.priority==='fast'?r.mp*3+(r.mobility?.fly?5:0):q.priority==='screen'?screen(M,u)*14:r.reach*7
    return role+r.mp-.7*d(u,goal)+(u===c.chief?-30:0)
  }
  const keep=units.filter(u=>u!==c.chief).sort((a,b)=>
    d(a,c.chief)-d(b,c.chief)+4*(Number(screen(M,b))-Number(screen(M,a)))).slice(0,q.guard)
  return units.filter(u=>!keep.includes(u)&&(u!==c.chief||q.lead))
    .sort((a,b)=>rank(b)-rank(a)||a.id-b.id).slice(0,go?Math.max(10,q.team):q.team)
}
function route(M,c,v,u,goal,q,start,go){
  const {s,map,range,foes,own,chief}=c,d=M.distance
  const tile=p=>s.fog&&!M.explored(s,p)?0:M.groundPower(u,map.tiles[p.y][p.x])
  const mind=go?0:Math.max(0,d(start,goal)-q.depth+(screen(M,u)?-1:0)+(u===chief?3:0))
  const score=p=>{
    const left=d(p,goal)
    const support=own.filter(f=>f!==u&&d(f,p)<=2&&!f.z)
    const cover=support.some(f=>screen(M,f))
    const threats=foes.filter(t=>d(t,p)<=range.get(t).reach+range.get(t).mp)
    const danger=(u===chief?9:go?.2:screen(M,u)?.6:1.9)*Math.min(4,threats.length)
    const behind=u===chief&&support.length<2?4:0
    const hold=go?0:Math.max(0,d(start,p)-q.depth-1)*1.4
    return -(left>=mind?left-mind:1.8*(mind-left))-danger-behind-hold+
      (go?.009:.035)*tile(p)+Math.min(3,support.length)*(go?.03:.16)+(cover&&u===chief?1:0)
  }
  let best=score(u)+.05,move
  for(const p of M.moves(v,u.id,true)){
    if(p.z||!p.cost)continue
    const value=score(p)-.008*p.cost
    if(value>best){best=value;move={kind:'move',id:u.id,x:p.x,y:p.y,z:0}}
  }
  return move
}
function issue(M,c,v,q,origin,go,sent,cycle){
  const {s,chief,ranked,foes,range}=c
  const {lord,goal}=ranked[0]??{}
  if(!goal)return null
  if(lord&&c.own.some(t=>ready(t)&&M.distance(t,lord)<=t.mp+range.get(t).reach)){
    const a=continuation(M,v,'supply',lord.id,false)??M.v12Orders.volley(c,v)
    if(a)return a
  }
  if(!go&&foes.some(t=>M.distance(chief,t)<=range.get(t).mp+range.get(t).reach+2)){
    const a=M.v12Orders.repel(v,c)
    if(a)return a
  }
  const army=squad(M,c,goal,q,go)
  for(const u of army){
    if(sent.has(u.id)||!u.mp)continue
    sent.add(u.id)
    const step=route(M,c,v,u,goal,q,origin,go)
    if(step)return step
  }
  if(!go){
    const pool=s.commands[0]
    if(!pool.used&&pool.points>=M.commandTypes.ward.cost&&M.recipients(s,chief.id,'ward').length)
      return {kind:'order',order:'ward',id:chief.id}
    return {kind:'end'}
  }
  const short=army.filter(u=>u.mp<range.get(u).mp)
  if(cycle.value<5&&short.length&&M.usable(s,chief,'tailwind')){
    sent.clear()
    cycle.value++
    return {kind:'use',item:'tailwind',id:chief.id}
  }
  return null
}
export function policy(spec){
  const {arm,start}=spec,q=programs[arm]
  if(!q||!Number.isInteger(start)||start<2||start>10)throw Error('Invalid program')
  return (M,ctx,base,record)=>{
    let origin
    return initial=>{
      const round=initial.round,age=round-start
      if(age<0||age>=q.stage+q.press||initial.config.victory!=='leaders')return base(initial)
      const go=age>=q.stage,sent=new Set(),cycle={value:0}
      let original=base(initial),captured=false,back,count=0
      return {next(v=initial){
        if(back)return back.next(v)
        if(!captured){
          const a=original.next(v)
          if(!a||!tactical.has(a.kind)||a.kind==='attack')return a
          const c=M.v7Context(M.v4Visible(v)),goal=c.ranked[0]?.goal
          if(!goal||!c.chief||!c.own.length)return a
          origin??={x:c.chief.x,y:c.chief.y,z:0}
          captured=true
          record({stage:'formation',arm,start,round,go,prior:a,
            group:c.own.length,visible:c.foes.length,wind:c.s.bag.tailwind??0,
            distance:M.distance(c.chief,goal),line:Math.max(...c.own.map(u=>forward(M,c.chief,goal,u)))})
        }
        const c=M.v7Context(M.v4Visible(v))
        const a=++count<=100&&issue(M,c,v,q,origin,go,sent,cycle)
        if(!a){
          back=base(v)
          return back.next(v)
        }
        ctx.notify({stage:'formation',arm,go,round,action:a})
        return a
      }}
    }
  }
}
