import {version} from './mistvale-evolution-jobs.mjs'
import {raid} from './mistvale-evolution-pivot-hard-raid.mjs'
import {trials,choices} from './mistvale-evolution-bastion-hard-source.mjs'
const revision=version([import.meta.url,...['bastion-hard-source','pivot-hard-raid','circuit-detachment',
 'detach-hard-planner','rally-field-policy','relief-hard-aim'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function run(opts={}){
  const jobs=[['split',19,.48,true],['city',20,.6,false],['escort',18,.41,false],
    ['lead',21,.7,true],['shift',17,.57,true]]
  return trials(raid,jobs.map(([arm,start,ratio,march])=>({id:'1-74',arm,start,spec:{span:19,remote:true,ratio,march}})),revision,opts)
}
if(import.meta.main)run(choices())
