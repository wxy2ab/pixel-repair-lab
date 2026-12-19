// The limited-town planner intentionally declines unrestricted towns.
// Use their actual legal menus, with an earlier purchase window.
import {dispatch} from './mistvale-evolution-inlet-supply-turn.mjs'
import {choose} from './mistvale-evolution-delta-draft.mjs'
import {clear} from './mistvale-evolution-tideline-gate.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'

export function role(M,b,mode){
  const {lord,friends,s}=b
  const close=friends.filter(t=>M.distance(t,lord)<=4)
  const guards=close.filter(t=>['line','armor'].includes(M.formation(t)))
  if(mode==='reserve'&&s.gold[0]+M.income(s,0)<28)return null
  if(!guards.length||mode==='cover'&&guards.length*3<close.length)return 'defend'
  if(mode==='cover'&&!close.some(t=>M.stats(t).heal>0))return 'support'
  return 'ranged'
}
export function openTown(program,mode){
  if(!['guild','line'].includes(program)||!['cover','reserve'].includes(mode))throw Error('Invalid plan')
  return (M,ctx,base,record)=>live=>{
    if(live.round<2||live.round>9)return base(live)
    let driver,paid=0,steps=0,moved=false
    return {next(v=live){
      if(!driver&&steps++<8&&paid<(mode==='reserve'?1:2)){
        const b=situation(M,v)
        if(b?.open&&!b.direct&&b.friends.length<19&&!M.atCapacity?.(v)){
          const job=role(M,b,mode)
          if(job){
            const free=!moved&&clear(M,v)
            const action=free||choose(M,v,{role:job},program==='guild'?'hero':'recruit')
            if(action){
              if(free)moved=true
              if(['recruit','hireHero'].includes(action.kind))paid++
              ctx.notify({stage:'open-purchase',round:v.round,action,job,mode,program})
              return action
            }
          }else record({stage:'liquidity',round:v.round,mode})
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
export function purchase(config,arm){
  const build=config.townLimits?.actions?dispatch:openTown
  return build(...arm.split('-'))
}
