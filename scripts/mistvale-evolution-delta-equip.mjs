// Supplemental search only. Accelerate a second volley, or invest the
// same resources in commander resilience. Requote after each action.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {policy,frame} from './mistvale-evolution-delta-policy.mjs'
import {hire} from './mistvale-evolution-delta-cover.mjs'
export const options={
  magazine:{arm:'spear',start:3,horn:true},
  battery:{arm:'funded',start:4,horn:true},
  marksman:{arm:'pair',start:4,aim:true},
  picket:{arm:'spear',start:4,guard:true},
  reserve:{arm:'pair',start:5,guard:true,medic:true},
  mail:{arm:'funded',start:4,armor:true}
}
export function wardItem(P,b){
  const threats=b.foes.map(({u,r})=>{
    const distance=P.distance(b.lord,u)-r.reach
    const strength=Math.max(0,4.5-distance/Math.max(1,r.mp))
    const weapon=r.attacks.reduce((a,w)=>a.damage*a.strikes>=w.damage*w.strikes?a:w)
    return (weapon.magic?-1:1)*strength*weapon.damage*weapon.strikes
  })
  return threats.reduce((n,v)=>n+v,0)<0?'veilmist':'oakbalm'
}
export function acquire(P,v,q){
  const b=situation(P,v)
  if(!b)return
  const {s,lord}=b,{build,lesson,craft,item}=P.v11Orders
  const stock=(u,k,keep)=>P.usable(s,u,k)?item(u,k):!s.bag[k]&&craft(s,k,keep)
  if(q.guard)return hire(P,v,b,q.medic)
  if(q.armor){
    const tonic=wardItem(P,b)
    return lesson(s,lord,'vigor',22)||!lord.tonic&&stock(lord,tonic,24)||
      build(s,'academy',3,1,32)||lesson(s,lord,tonic==='oakbalm'?'ironhide':'warding',25)
  }
  const state=frame(P,v)
  if(!state?.x)return
  const u=state.routes[0].shooters[0].u
  if(q.horn){
    if(!s.bag.skyhorn){
      const invest=build(s,'sanctum',4,1,18)
      if(invest)return invest
      if(!state.x.horn&&P.capitalLevel(s,0)<2)return build(s,'capital',2,1,22)
      if(state.x.horn)return craft(s,'skyhorn',18)
    }
    return lesson(s,u,'flurry',18)
  }
  if(q.aim)return lesson(s,u,'flurry',18)||!u.tonic&&stock(u,'hawkbrew',24)||
    build(s,'academy',3,1,35)||lesson(s,u,'aimcraft',34)
}
export function invest(M,ctx,base,record,q){
  const P=masked(visible(M)),act=policy(M,ctx,base,record,()=>q.arm)
  return live=>{
    if(live.round<q.start||live.round>=q.start+3)return act(live)
    let driver,n=0
    return {next(v=live){
      if(!driver&&n++<26){
        const a=acquire(P,v,q)
        if(a){
          ctx.notify({stage:'invest',round:v.round,action:a})
          return a
        }
      }
      driver??=act(v)
      return driver.next(v)
    }}
  }
}
