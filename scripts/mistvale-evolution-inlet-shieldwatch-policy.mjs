// A short preparation phase BEFORE the existing turn planner. Both
// executions share the public alarm and preserve the same attack reserve.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {order,reinforce,inspire} from './mistvale-evolution-cairn-shelter.mjs'
import {fill} from './mistvale-evolution-cairn-formation.mjs'
import {control} from './mistvale-evolution-inlet-field.mjs'

export const methods=['escort','muster']
export function enabled(P,v){
  return [3,4].includes(v.config.sides)&&v.config.victory==='leaders'&&!P.townLimits(v).actions&&v.round>=5&&v.round<=13
}
export function alarm({x,hit,dead,risk}){
  if(x.direct||risk>=.5||dead>=.10||hit>=.16)return 'alert'
  if(x.wind||x.third&&x.guard===0)return 'approach'
  if(x.fog&&x.round>=7&&x.move<=6&&x.guard===0&&x.adj<3)return 'exposed'
  return null
}
export function reserve(funds){
  // At least the cost of a repeat, or as much as possible if poorer.
  return Math.min(funds,Math.max(70,funds-30))
}
function guard(P,u){
  return ['line','armor'].includes(P.formation(u))||P.abilities(u).includes('ward')||
    ['guard','magicDefense','physicalDefense'].includes(P.auraOf(u)?.stat)
}
function cast(P,b){
  for(const u of b.friends){
    if(u.acted||P.distance(u,b.lord)>2)continue
    for(const skill of ['ward','veil']){
      if(P.skillPreview(b.s,u.id,skill,b.lord.id))return {kind:'skill',id:u.id,target:b.lord.id,skill}
    }
  }
}
export function bolster(P,b,keep){
  const {s,lord:u}=b
  const type=P.stats(u).hp-u.hp>=12?'potion':!u.tonic?'oakbalm':null
  if(!type)return
  if(s.bag[type])return P.usable(s,u,type)?P.v11Orders.item(u,type):undefined
  if(P.v11Orders.funds(s)>keep)return P.v11Orders.craft(s,type,keep)
}
function picture(P,b){
  const near=b.friends.filter(u=>P.distance(u,b.lord)===1)
  return {adjacent:near.length,guards:near.filter(u=>guard(P,u)).length,
    money:b.s.gold[0],funds:P.v11Orders.funds(b.s),hp:b.lord.hp}
}
export function shieldwatch(M,ctx,base,record,player,method){
  if(!methods.includes(method))throw Error('Unknown defense')
  const P=masked(visible(M))
  let finished=false
  const incumbent=control(M,ctx,base,t=>{
    if(t.stage==='decision')finished=true
    record(t)
  },player,()=> 'prior')
  return live=>{
    if(finished||!enabled(P,live))return incumbent(live)
    let main,forecast,reason,keep,sent=0,positioned=false,helped=false
    function nextStep(v){
      const b=situation(P,v)
      if(!b)return
      const {lord,s,friends}=b,view=picture(P,b)
      if(!forecast){
        forecast=order(P,b,player.risk)
        reason=alarm(forecast)
        const {x,hit,dead,risk}=forecast
        keep=reserve(view.funds)
        record({stage:'shieldwatch-alert',round:s.round,reason,hit,dead,risk,near:x.near,visible:x.visible,...view,keep})
      }
      if(!reason)return
      const issue=(a,why)=>{
        sent++
        ctx.notify({stage:'shieldwatch',round:s.round,action:a,why,reason,method,keep,...view})
        return a
      }
      if(!positioned&&view.adjacent<4&&view.guards<2){
        // Recruit at the fort without displacing the offensive force.
        if(method==='muster'&&view.funds>keep){
          const a=fill(P,v,b,keep)
          if(a){
            if(a.kind==='recruit')positioned=true
            return issue(a,'reinforce')
          }
        }
        // Existing soldiers first. Never divert a promoted shooter.
        const defenders=friends.filter(u=>guard(P,u)&&!P.promotable(u)&&P.stats(u).reach<=1)
        const a=reinforce(P,{...b,friends:defenders},forecast)
        positioned=true
        if(a)return issue(a,'close')
      }
      if(!helped){
        const a=cast(P,b)
        if(a){helped=true;return issue(a,'cover')}
        if(method==='muster'){
          const a=inspire(P,b)
          if(a){helped=true;return issue(a,'anchor')}
        }else{
          const a=bolster(P,b,keep)
          if(a){if(a.kind==='use')helped=true;return issue(a,'protection')}
        }
        helped=true
      }
      const pool=s.commands[0]
      if(!pool.used&&pool.points>=P.commandTypes.ward.cost&&(b.direct||forecast.dead>=.18)&&
        P.recipients(s,lord.id,'ward').length)return issue({kind:'order',order:'ward',id:lord.id},'ward')
    }
    return {next(v=live){
      if(!main){
        const a=sent<18&&nextStep(v)
        if(a)return a
        const b=situation(P,v)
        if(sent&&b)record({stage:'shieldwatch-handoff',round:v.round,sent,...picture(P,b)})
        main=incumbent(v)
      }
      const a=main.next(v)
      if(sent&&a.kind==='end'){
        const b=situation(P,v)
        if(b)record({stage:'shieldwatch-end',round:v.round,...picture(P,b)})
      }
      return a
    }}
  }
}
