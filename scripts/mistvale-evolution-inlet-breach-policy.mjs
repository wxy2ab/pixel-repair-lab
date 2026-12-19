// Dynamic branch: before a shot, reconsider whether a concentrated
// volley can still remove the target. Never reserve a town action.
import {battery,salvo,firstRound} from './mistvale-evolution-inlet-salvo-policy.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'

export const branches=['order','focus','fire']
export function contact(plans,round){
  if(!plans.length)return null
  const a=plans[0]
  return {round,urgent:plans.some(t=>t.urgent),charge:plans.some(t=>t.anchor!=null),
    lord:a.leader,ready:a.shots.length,pressure:a.damage/Math.max(1,a.shots[0].t.hp)}
}
export function choose(model,x){
  if(!x)return 'old'
  const local=model[x.charge?'ready':'low']
  return local??model.all??'old'
}
// Preserve exactly the same real opening and controller memory. Expose
// only the first common opportunity to the player, then commit to a policy.
export function pivot(M,ctx,base,record,choice){
  const P=masked(visible(M))
  let active
  return live=>{
    if(active)return active(live)
    if(live.round<firstRound||!P.townLimits(live).actions)return base(live)
    const x=contact(battery(P,P.v4Visible(live)),live.round)
    if(!x)return base(live)
    const mode=typeof choice==='string'?choice:choose(choice,x)
    record({stage:'openingFire',mode,x})
    active=mode==='old'?base:mode==='fire'?unboosted(P,ctx,base):salvo(M,ctx,base,record,mode)
    return active(live)
  }
}
function unboosted(P,ctx,base){
  return live=>{
    let aim,fired=0,driver
    return {next(v=live){
      if(!driver&&fired<3){
        const options=battery(P,P.v4Visible(v),aim)
        // Remove both the order itself and its speculative target bonus.
        const p=options.sort((a,b)=>(b.score-b.extra)-(a.score-a.extra))[0]
        if(p){
          const a=p.shots[0]
          aim=p.target
          const action={kind:'attack',id:a.u.id,target:aim,attack:a.weapon}
          ctx.notify({stage:'fire',round:v.round,action,why:'focus'})
          fired++
          return action
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
