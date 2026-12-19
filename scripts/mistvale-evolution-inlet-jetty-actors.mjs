// Complete crossed experiment. All branches run the same V13.12 base.
// The personnel/budget stage finishes before tactical commitments.
import {invest} from './mistvale-evolution-inlet-jetty-invest.mjs'
import {escort} from './mistvale-evolution-inlet-jetty-escort.mjs'
export const investments=['base','staff','stores']
export const maneuvers=['base','screen','bait']
export const actions=['base','staff','stores','screen','bait','staff-screen','staff-bait','stores-screen','stores-bait']
export function parts(arm){
  if(!actions.includes(arm))throw Error('Unknown execution')
  const tokens=arm.split('-')
  return [investments.find(k=>tokens.includes(k))??'base',maneuvers.find(k=>tokens.includes(k))??'base']
}
export function execute(arm){
  const [funds,tactic]=parts(arm)
  return (M,ctx,base,record)=>{
    const battle=tactic==='base'?base:escort(tactic)(M,ctx,base,record)
    return funds==='base'?battle:invest(funds)(M,ctx,battle,record)
  }
}
