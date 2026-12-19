// Hand off to a fresh unit after an opening assault. Preserve the public
// view and the opposing commander. Only our own spending is constrained.
import {search} from './mistvale-evolution-estuary-hard.mjs'
import {drive as withdraw} from './mistvale-evolution-estuary-hard-withdraw.mjs'
import {drive as wings,key as first} from './mistvale-evolution-estuary-hard-wings.mjs'
import {driver} from './mistvale-evolution-cairn-deepen.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'

export const keys=[first,'b8d0a2b2f4dc3f98cde658d7572972c27f21520aaf3def02d102cb6bdb9c0b09']
export function value(r){
  const groups=[...Map.groupBy(r.own,t=>t.target).values()]
  const damage=groups.reduce((s,shots)=>s+Math.max(0,...shots.map(t=>1-t.left/Math.max(1,...shots.map(e=>e.hp)))),0)
  const first=r.own.find(t=>t.removed)?.round
  return 50*r.kills+30*damage+8*groups.length+Math.min(r.alive,18)-(first??12)
}
export function entry(t){
  if(t.proposal)return {version:'old',p:t.proposal}
  if(t.arm.startsWith('estuary-withdraw-'))return {version:'withdraw',p:t.q}
  if(t.arm.startsWith('estuary-wings-'))return {version:'wings',p:t.q}
  throw Error('Unexpected source')
}
export function menu(prior){
  const order=prior.slice().sort((a,b)=>value(b.report)-value(a.report)),top=order[0]
  const first=top.report.own.find(e=>e.removed)?.round
  const start=Math.min(10,first+1||6)
  const quick=order.filter(t=>t.report.kills).sort((a,b)=>a.report.own.find(e=>e.removed).round-b.report.own.find(e=>e.removed).round)[0]??top
  const focus=entry(top),early=entry(quick)
  const shot=top.report.own[0]?.round??5
  const pivot=Math.min(shot+1,start)
  return [
    {focus,at:start,save:1,kind:'charge'},
    {focus,at:start,save:1,kind:'single'},
    {focus,at:start,save:0,kind:'rider'},
    {focus:early,at:start,save:0,kind:'bow'},
    {focus,at:shot,save:2,kind:'charge'},
    {focus,at:shot,save:1,kind:'rider'},
    {focus,at:pivot,save:0,kind:'single'},
    {focus:early,at:Math.max(4,shot-1),save:2,kind:'rider'},
    {focus,at:5,save:2,kind:'far'},
    {focus,at:6,save:2,kind:'far'},
    {focus,at:4,save:0,kind:'single'},
    {focus,at:5,save:1,kind:'bow'}
  ]
}
export function candidate(M,ctx,spec,record,risk,focus){
  const {p,version}=focus
  if(version==='old')return driver(M,ctx,spec,record,risk,p)
  if(version==='withdraw')return withdraw(M,ctx,spec,record,risk,p)
  if(version==='wings')return wings(M,ctx,spec,record,risk,p)
  throw Error('Unrecognized controller')
}
export function choose(P,c,q,removed){
  const d=P.distance
  const rows=[]
  for(const t of c.ranked){
    if(!t.goal||removed.has(t.side))continue
    const goal=t.lord??t.goal
    for(const u of c.line){
      if(u.acted||u.guard||u.transport||u.z||u.hp<=0||u.type==='leader')continue
      const r=c.range.get(u)
      const gap=d(u,goal)
      const shots=Math.max(...r.attacks.map(w=>(w.strikes+Number(!u.training?.skill))*(w.damage+(u.gear==='prism'?0:3))))
      const legs=Math.ceil(Math.max(0,gap-u.mp-r.reach)/Math.max(1,r.mp))
      const range=q.kind==='bow'?16*r.reach:q.kind==='rider'||q.kind==='far'?5*r.mp:0
      const power=shots+range-14*legs-.55*gap+4*r.reach+2*r.mp
      const score=power+(t.lord?25-.28*t.lord.hp:0)+(q.kind==='far'?2:-.25)*d(c.chief,goal)
      rows.push({side:t.side,id:u.id,score})
    }
  }
  return rows.sort((a,b)=>b.score-a.score)
}
export function rush(M,ctx,base,q){
  const P=masked(visible(M)),{lesson,item,craft,build}=P.v11Orders
  const removed=new Set()
  return live=>{
    const r=live.round
    if(r<q.at-q.save||r>q.at+5)return base(live)
    let controller,n=0,priority,watch,horns=0,doses=0
    const moved=new Set(),finished=new Set()
    const mask=v=>{
      if(r>=q.at||!v.commands?.[0])return v
      const commands=v.commands.slice()
      commands[0]={...commands[0],used:true}
      return {...v,commands}
    }
    function attempt(v){
      const b=situation(P,v)
      if(!b)return
      const {s}=b,c=P.v7Context(s)
      const charge=u=>{
        const pool=s.commands?.[0]
        if(pool&&!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,u.id,'charge').length)
          return {kind:'order',id:u.id,order:'charge'}
      }
      if(q.kind==='charge'){
        if(r!==q.at)return
        const u=c.line.find(t=>!t.acted&&P.stats(t).reach>=2)
        return u&&charge(u)
      }
      if(watch){
        if(!s.units.some(u=>u.id===watch.id&&u.hp>0)){
          removed.add(watch.side);priority=null
        }
        watch=null
      }
      const buy=(u,k,equip=false)=>P.usable(s,u,k)?item(u,k,equip?'equip':'use'):!s.bag[k]&&craft(s,k)
      for(let i=0;i<4;i++){
        priority??=choose(P,c,q,removed).find(t=>!finished.has(t.id))
        if(!priority)return
        const t=c.ranked.find(t=>t.side===priority.side),u=c.line.find(u=>u.id===priority.id)
        if(!u||!t?.goal)return
        const gear=c.range.get(u),goal=t.lord??t.goal
        if(t.lord&&P.inReach(s,u,t.lord,gear.reach)){
          if(u.acted&&horns<3){
            const extra=buy(u,'skyhorn')||build(s,'sanctum',4,1,0)
            if(extra){if(extra.kind==='use')horns++;return extra}
          }
          if(!u.acted){
            const hit=gear.attacks.map((w,j)=>({w,j,view:P.preview(s,u.id,t.lord.id,j)}))
              .filter(t=>t.view).sort((a,b)=>P.expected(b.view.attacker)-P.expected(a.view.attacker))[0]
            if(hit){
              const a=charge(u)||lesson(s,u,'flurry')||(!u.gear||u.gear==='boots')&&buy(u,'prism',true)||
                (u.gear==='prism'&&lesson(s,u,'temper'))||!u.tonic&&buy(u,'hawkbrew')||lesson(s,u,'sight')
              if(a)return a
              watch=t.lord
              return {kind:'attack',id:u.id,target:t.lord.id,attack:hit.j}
            }
          }
        }
        if(!u.acted&&!moved.has(u.id)&&u.mp){
          const a=approach(P,v,c,u,goal,0,0)
          moved.add(u.id)
          if(a)return a
        }
        if(!u.acted&&doses<8&&u.mp<gear.mp&&P.distance(u,goal)>gear.reach){
          const a=buy(u,'elixir')
          if(a){
            if(a.kind==='use'){moved.delete(u.id);doses++}
            return a
          }
        }
        finished.add(u.id);priority=null
      }
    }
    return {next(v=live){
      if(!controller&&r>=q.at&&n++<86){
        const a=attempt(v)
        if(a){ctx.notify({stage:'charge',round:r,action:a,horns,doses});return a}
      }
      const view=mask(v)
      controller??=base(view)
      return controller.next(view)
    }}
  }
}
export function drive(M,ctx,spec,record,risk,q){
  const base=candidate(M,ctx,spec,record,risk,q.focus)
  return rush(M,ctx,base,q)
}
await search({url:new URL(import.meta.url),main:import.meta.main,round:'charge',keys,menu,drive,stop:3})
