// Detect the first fall of an observed opposing commander. No archived
// offset, target, seed or result is provided to this live controller.
import {timing,outlook,withhold} from './mistvale-evolution-bay-timing-policy.mjs'
import {refuge} from './mistvale-evolution-bay-timing-refuge.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {duty} from './mistvale-evolution-harbor-retain.mjs'
import {revisit} from './mistvale-evolution-harbor-revisit-policy.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'

export const modes=['resupply','switch','rally']
export function decide(mode,x,age){
  if(mode==='switch')return 'immediate'
  if(x.finish)return 'volley'
  if(mode==='resupply'){
    if(age>=2&&x.waves>=2&&(x.reach>=2||x.hit))return 'rearmed'
    if(age>=5)return 'deadline'
  }else{
    if(age>=1&&(x.hit||x.nearby&&x.waves&&x.reach>=2))return 'intercept'
    if(age>=3)return 'formation'
  }
  return null
}
export function priority(P,c,b,skip){
  const d=P.distance
  const rows=c.ranked.filter(t=>t.goal&&t.side!==skip)
  return rows.map(t=>{
    const opposing=b.foes.filter(e=>e.u.side===t.side)
    const pressure=opposing.filter(({u,r})=>d(u,b.lord)<=2*r.mp+r.reach).length
    const ready=b.friends.filter(u=>!u.acted&&d(u,t.goal)<=u.mp+P.stats(u).reach).length
    const score=(t.lord?10:0)+3*pressure+5*ready-.4*d(b.lord,t.goal)
    return {side:t.side,pressure,ready,score,visible:!!t.lord}
  }).sort((a,b)=>b.score-a.score)
}
function post(P,b,used){
  const {s,friends,lord}=b,d=P.distance
  const field=publicField(P,s)
  let best
  for(const u of friends.filter(t=>!t.acted&&!used.has(t.id)&&t.mp>0&&!t.z&&d(t,lord)<=10)){
    const shield=['armor','line'].includes(P.formation(u)),r=P.stats(u)
    if(!shield&&r.reach<2)continue
    for(const p of landings(P,s,u.id,{root:true})){
      if(p.z||p.special||!field.safe(p)||d(p,lord)>6)continue
      const tile=field.tiles[p.y][p.x]
      if(!['f','h','k'].includes(tile))continue
      const exposed=b.foes.filter(({u:t,r:a})=>d(t,p)<=a.mp+a.reach).length
      const score=.4*P.evasion(s,{...u,x:p.x,y:p.y})-3*Math.abs(d(p,lord)-(shield?2:4))-
        (shield?1:5)*exposed-.35*p.cost+(p.hold?3:0)
      if(score>(best?.score??0))best={score,id:u.id,move:p.hold?null:P.v11Orders.move(u,p)}
    }
  }
  return best
}

export function follow(M,ctx,intent,source,mode,record,notes){
  const P=masked(visible(M)),prior=(source.policy==='refuge'?refuge:timing)(M,ctx,intent,source,record,()=>{})
  let pending,trigger,launched
  function resume(v){
    const b=situation(P,v)
    if(!b)return prior(v)
    const round=v.round,age=round-trigger.round
    const ranking=priority(P,P.v7Context(b.s),b,trigger.side)
    const first=ranking[0]?.side??null
    const api=Object.create(M,{v7Context:{value:s=>{
      const c=M.v7Context(s)
      return {...c,ranked:c.ranked.filter(t=>t.side!==trigger.side).sort((a,h)=>+(h.side===first)-+(a.side===first))}
    }}})
    const x=outlook(masked(visible(api)),v,b,{style:'visible'})
    const why=launched?null:decide(mode,x,age)
    if(why)launched=round
    const fast=mode==='switch',bank=!launched,rest=mode==='resupply'
    const ids=new Set(!fast&&!x.finish?duty(P,b,true):[])
    const spec={...source,start:round,span:1,stage:1,style:'visible',market:0,buy:10,
      launch:bank?round+2:round,hold:bank?2:0,mode:rest?'grove':'keep',
      width:rest?2:5,main:fast?25:16,extra:0,standoff:rest?17:11,wall:10,
      wind:10,quorum:fast||x.hit?1:2,keep:fast?0:1,volley:false}
    const next=revisit(api,ctx,intent,spec,record)
    notes.push({round,age,x,why,launched:launched??null,ranking,held:[...ids]})
    let driver
    return {next(live=v){
      if(rest&&bank&&!driver&&ids.size<5){
        const state=situation(P,live)
        if(state){
          const choice=post(P,state,ids)
          if(choice){
            ids.add(choice.id)
            if(choice.move){
              const event={round,action:choice.move,stage:'harbor-hard',reason:'regroup'}
              record(event);ctx.notify(event)
              return choice.move
            }
          }
        }
      }
      const view=withhold(live,[...ids],0)
      driver??=next(view)
      return driver.next(view)
    }}
  }
  return v=>{
    if(trigger)return resume(v)
    let driver
    return {next(live=v){
      if(pending&&!trigger){
        const current=P.v4Visible(live)
        if(!current.units.some(t=>t.id===pending.target&&t.hp>0)){
          trigger=pending
          driver=resume(live)
        }
        pending=null
      }
      driver??=prior(live)
      const a=driver.next(live)
      if(!trigger&&a.kind==='attack'){
        const lord=P.v4Visible(live).units.find(t=>t.id===a.target&&t.side&&t.type==='leader')
        if(lord)pending={target:lord.id,side:lord.side,round:live.round}
      }
      return a
    }}
  }
}
