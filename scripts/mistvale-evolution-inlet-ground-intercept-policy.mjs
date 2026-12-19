// Choose a squad before its members fan out. Wind is a prospective refill
// only. The existing volley planner rechecks all paths and attacks live.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {hold} from './mistvale-evolution-inlet-ground-hold.mjs'
import {wings} from './mistvale-evolution-estuary-hard-wings.mjs'

export function matrix(P,b,t,wind){
  return b.friends.filter(u=>!u.acted&&u.mp>0).map(u=>{
    const stats=P.stats(u),distance=P.distance(u,t.u)
    const range=u.mp+(wind?stats.mp:0)
    const weapons=stats.attacks.filter(w=>distance<=range+w.reach).map(w=>{
      const reply=t.r.attacks.filter(a=>a.range===w.range)
      const pressure=Math.max(0,...reply.map(a=>a.damage*a.strikes))
      // Disposable troops under counterfire may not get their last strike.
      const strikes=Math.min(w.strikes,1+(w.strikes-1)*Math.min(1,u.hp/Math.max(1,pressure)))
      return {strikes,damage:w.damage*strikes,bonus:2*strikes,reply:pressure,ranged:w.range==='ranged'}
    })
    const attack=weapons.sort((a,b)=>b.damage-a.damage)[0]
    return attack&&{id:u.id,distance,range,type:u.type,...attack}
  }).filter(Boolean)
}
export function prepare(P,v,mode){
  const b=situation(P,v)
  if(!b)return
  const {s,lord}=b,pool=s.commands?.[0]
  if(!pool||pool.used||pool.points<P.commandTypes.charge.cost)return
  const wind=Boolean(P.usable(s,lord,'tailwind')||P.v11Orders.craft(s,'tailwind'))
  const plans=[]
  for(const t of b.foes.filter(e=>e.u.type==='leader')){
    const rows=matrix(P,b,t,wind)
    for(const {id} of rows){
      const ids=P.recipients(s,id,'charge').map(u=>u.id)
      const group=rows.filter(r=>ids.includes(r.id))
      if(!group.length||mode==='squad'&&group.length<2)continue
      const benefit=group.reduce((n,r)=>n+r.bonus,0)
      const focus=group.reduce((n,r)=>n+(mode==='ranged'&&r.ranged?4*r.bonus:r.bonus),0)
      const fraction=rows.reduce((n,r)=>n+r.damage,benefit)/t.u.hp
      if(fraction<.8)continue
      plans.push({target:t.u.id,hp:t.u.hp,wind,benefit,focus,ids,rows,action:{kind:'order',order:'charge',id}})
    }
  }
  return plans.sort((a,b)=>b.focus-a.focus||a.action.id-b.action.id)[0]
}
export function intercept({q,at,mode}){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M)),defend=hold(q)(M,ctx,base,record)
    let attack
    return v=>{
      if(attack)return attack(v)
      if(v.round<=q.until||at&&v.round<at)return defend(v)
      const plan=prepare(P,v,mode)
      // A missing 'at' enables the first observed opportunity after staging.
      if(!at&&!plan)return defend(v)
      attack=wings(M,ctx,base,{start:v.round,fire:v.round,axis:0,size:5,wind:true})
      if(!plan)return attack(v)
      let issued=false,turn
      return {next(live=v){
        if(!issued){
          issued=true
          ctx.notify({stage:'intercept',round:live.round,...plan})
          return plan.action
        }
        turn??=attack(live)
        return turn.next(live)
      }}
    }
  }
}
