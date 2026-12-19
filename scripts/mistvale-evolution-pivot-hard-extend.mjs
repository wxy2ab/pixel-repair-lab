import {version} from './mistvale-evolution-jobs.mjs'
import {trials,choices} from './mistvale-evolution-pivot-hard-source.mjs'
import {raid} from './mistvale-evolution-pivot-hard-raid.mjs'
import {survey} from './mistvale-evolution-detach-hard-survey.mjs'
const revision=version([import.meta.url,...['pivot-hard-source','pivot-hard-raid','detach-hard-survey']
  .map(t=>'mistvale-evolution-'+t+'.mjs')])
export function run(opts={}){
  const {pool,summary}=survey({verify:true})
  const roots={}
  for(const t of pool)if(['1-74','1-53'].includes(t.job.id)&&t.controller.kind==='prior')roots[t.job.id]=t
  const jobs=[['1-74','half',7,.5],['1-53','half',7,.5],['1-74','form',13,.5],
    ['1-53','form',10,.5],['1-74','push',14,.8]]
  const plans=jobs.map(([id,arm,start,ratio])=>({id,arm,start,spec:{span:15,remote:true,ratio,march:false}}))
  return trials(raid,plans,{revision,summary},opts,roots)
}
if(import.meta.main)run(choices())
