// Open slots in the existing controller at turn boundaries. The old AI
// still makes its own decisions, including its staged engagements. Never
// submit a stored command or restore speculative MP.
import {front,order,support} from './mistvale-evolution-rally-field-policy.mjs'
import {sell} from './mistvale-evolution-beacon-hard-arsenal.mjs'
import {supply} from './mistvale-evolution-beacon-hard-policy.mjs'
import {turn} from './mistvale-evolution-beacon-hard-continuity.mjs'
const wall=type=>type==='armor'||type==='line'
export function choice(roster,counts,style){
  const {n,screen,medic,ranged}=counts
  const need=screen<.21*n,care=medic<.08*n,reach=ranged<.48*n
  const power=r=>Math.max(0,...r.attacks.map(t=>t.damage*t.strikes))
  const score=({role,r})=>{
    const mixed=style==='mixed'
    const priority=mixed?(wall(role)&&need?24:0)+(r.heal&&care?31:0)+(r.reach>=3&&reach?16:0):0
    const rapid=style==='wing'?r.mp*5:0
    return (priority+rapid+r.reach*9+r.hp*.35+power(r)+r.mp*1.5)/(r.cost+28)
  }
  return roster.toSorted((a,b)=>score(b)-score(a))[0]
}
export function reinforce(M,v,s,style){
  const options=[]
  for(const type of M.recruitTypes(s)){
    const unit=M.twilightUnit(s,{type,side:0,branch:0}),r=M.stats(unit)
    if(r.cost<=s.gold[0])options.push({type,role:M.formation(unit),r})
  }
  if(!options.length)return
  const cell=M.recruitCells(v).find(t=>!t.z&&(!s.fog||M.explored(s,t)))
  if(!cell)return
  const own=s.units.filter(t=>!t.side&&t.hp>0&&!t.guard&&t.type!=='leader')
  const counts={n:Math.max(1,own.length),screen:own.filter(t=>wall(M.formation(t))).length,
    medic:own.filter(t=>M.stats(t).heal>0).length,ranged:own.filter(t=>M.stats(t).reach>=3).length}
  const {type}=choice(options,counts,style)
  return {kind:'recruit',type,x:cell.x,y:cell.y,z:0}
}
export function command(M,ctx,model,task,log){
  const prior=turn(M,ctx,model,task.controller,[])
  const spec=task.spec
  return v=>{
    if(v.round<task.start||v.round>=task.start+spec.span)return prior(v)
    let driver,trade=0,store=0,called=0,done,ordered=false
    const served=new Set()
    const send=(action,reason)=>{
      const event={round:v.round,action,stage:'sentry',reason}
      log.push(event);ctx.notify(event)
      return action
    }
    return {next(live=v){
      if(!driver){
        const s=M.v4Visible(live)
        if(trade<spec.trade){
          const b=sell(M,s)
          if(b){trade++;return send(b.action,'sell')}
          trade=spec.trade
        }
        if(spec.care||spec.volley){
          const c=front(M,s)
          if(spec.care&&store<4){
            const a=supply(M,s,c,48)
            if(a){store++;return send(a,'care')}
          }
          if(spec.volley){
            if(!ordered){
              ordered=true
              const a=order(M,s,c,1)
              if(a)return send(a.action,'order')
            }
            if(served.size<3){
              const a=support(M,s,c,served)
              if(a){served.add(a.id);return send(a,'service')}
            }
          }
        }
        if(called<spec.open){
          const a=reinforce(M,live,s,spec.style)
          if(a){called++;return send(a,'pre')}
        }
        driver=prior(live)
      }
      const a=done??driver.next(live)
      if(a.kind==='end'&&called<spec.limit){
        done=a
        const b=reinforce(M,live,M.v4Visible(live),spec.style)
        if(b){called++;return send(b,'late')}
      }
      return a
    }}
  }
}
export const styles={
  mixed:{style:'mixed',trade:2,open:1,limit:5,care:true,span:36},
  wing:{style:'wing',trade:2,open:3,limit:5,span:42},
  salvo:{style:'mixed',trade:0,open:0,limit:0,care:true,volley:true,span:12},
  mass:{style:'reach',trade:2,open:3,limit:6,span:42},
}
