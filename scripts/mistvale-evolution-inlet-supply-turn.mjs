// Handoff is irreversible. Both approaches reconsider procurement once
// per turn on exactly the same public information as the active player.
import {release} from './mistvale-evolution-tideline-gate.mjs'
import {plans} from './mistvale-evolution-tideline-draft.mjs'
import {observe} from './mistvale-evolution-inlet-supply-signals.mjs'

export const variants=['cover','reserve']
export function decision(mode,x,miss){
  if(!variants.includes(mode))throw Error('Unknown reinforcement rule')
  if(x.absent||x.direct)return 'commander'
  if(x.urgent>x.kits)return 'heal'
  if(!x.available)return miss||x.engaged?'unavailable':null
  if(x.engaged&&x.arrival>1)return 'distant'
  const needGuard=x.exposed>0||x.guards*3<x.front
  const needHeal=x.unsupported>0||!x.meds
  const needShot=2*x.shots<x.front||x.shots<x.guards
  const fills=x.guard&&needGuard||x.healer&&needHeal||x.ranged&&needShot
  if(mode==='cover'){
    if(fills)return null
    if(x.engaged||x.front>=5||x.arrival>1)return 'covered'
    return null
  }
  // Reserve one income cycle's worth of flexibility. Never price
  // carried materials as cash or assume that a trade will be possible.
  const liquid=x.balance+x.income
  if(x.balance<0||liquid<18||!fills&&liquid<28)return 'reserve'
  if(x.engaged&&!fills)return 'contact'
  return null
}
export function schedule(path,mode){
  let miss=false
  for(const {round,x} of path){
    const stop=decision(mode,x,miss)
    if(stop)return {round,stop}
    miss=!x.available
  }
  return {round:null,stop:null}
}
export function dispatch(arm,mode){
  if(!variants.includes(mode)||!Object.hasOwn(plans,arm))throw Error('Invalid programme')
  return (M,ctx,base,record)=>{
    const drive=release(M,ctx,base,record,plans[arm])
    let stopped=false,miss=false
    return v=>{
      if(v.round<5||stopped||v.round>plans[arm].until)return base(v)
      if(v.round>5){
        const {x}=observe(M,v,arm),stop=decision(mode,x,miss)
        record({stage:'handoff',round:v.round,x,stop})
        miss=!x.available
        if(stop){stopped=true;return base(v)}
      }
      return drive(v)
    }
  }
}
