import {version} from './mistvale-evolution-jobs.mjs'
import {trials,options} from './mistvale-evolution-sequence-hard-games.mjs'
import {restricted} from './mistvale-evolution-sequence-hard-menu.mjs'
const revision=version([import.meta.url,'mistvale-evolution-sequence-hard-menu.mjs','mistvale-evolution-sequence-hard-games.mjs'])
// Change duration or radius one at a time around an early improvement.
// No command or timing labels from these games enter the driver.
export const phases={
  hold:[['6-39',0,5,3],['6-39',0,5,4],['6-39',0,5,5],['6-39',0,5,7],
    ['1-20',0,5,4],['4-65',0,5,4],['1-119',0,5,4],['1-125',1,5,3],['2-103',1,5,3]],
  lane:[['6-39',0,4,2],['6-39',0,6,2],['6-39',0,7,2],['6-39',-1,5,2],
    ['1-20',-1,6,3],['4-65',-1,6,3],['1-119',-1,6,3],['1-125',-2,4,4],['2-103',-2,4,4]]
}
export function run({group='hold',...opts}={}){
  return trials(restricted,phases[group].map(([id,offset,radius,span],i)=>({id,offset,
    arm:group+'-'+i,spec:{radius,span}})),revision,opts)
}
if(import.meta.main)run(options())
