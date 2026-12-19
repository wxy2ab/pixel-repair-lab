import {options} from './mistvale-evolution-inlet-ferry-position.mjs'
import {raid} from './mistvale-evolution-inlet-ferry-raid.mjs'
import {policy} from './mistvale-evolution-inlet-ferry-formation.mjs'
import {plans,player} from './mistvale-evolution-inlet-ferry-economy-sprint.mjs'
export const gates=[1,4,6]
export const actions=[...['column','arrow'].map(arm=>({name:arm,arm,start:1})),...options]
export function execute({arm,start}){
  if(start===1)return player(plans[arm])
  if(arm==='raid')return raid({start,min:2})
  return policy({arm,start})
}
